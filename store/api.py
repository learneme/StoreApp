from datetime import datetime, time, timedelta
from decimal import Decimal, InvalidOperation
from html import escape

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.db import transaction
from django.db.models import F, Q, Sum, ExpressionWrapper, DecimalField
from django.http import HttpResponse
from django.utils import timezone

from rest_framework import filters, mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import APIException, PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.response import Response

from stock.models import Product, Stock_Update

from .models import (
    Cart, CartItem, CustomerAddress, CustomerContact, CustomerProfile,
    Delivery, Payment, ProductPriceHistory, Proforma, ProformaItem,
    Sale, SaleItem, WishlistItem,
)
from .serializers import (
    CartSerializer, CustomerAddressSerializer, CustomerContactSerializer,
    CustomerProfileSerializer, CustomerRegistrationSerializer,
    DeliverySerializer, PaymentCreateSerializer, PaymentSerializer,
    ProductPriceHistorySerializer, ProformaCreateSerializer,
    ProformaSerializer, PublicProductSerializer, SaleCreateSerializer,
    SaleItemSerializer, SaleSerializer, StaffCustomerCreateSerializer, StaffProductSerializer,
    StockMovementInputSerializer, WishlistItemSerializer,
)

User = get_user_model()


# ---------------------------------------------------------------------------
# PERMISSIONS AND GENERAL HELPERS
# ---------------------------------------------------------------------------

class IsStoreStaff(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated
            and (request.user.is_staff or request.user.is_superuser)
        )


class IsStoreCustomer(BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated
            and not request.user.is_staff and not request.user.is_superuser
        )


def _is_staff(user):
    return bool(user.is_authenticated and (user.is_staff or user.is_superuser))


def _customer_profile(user):
    profile = getattr(user, "customer_profile", None)
    if profile is None:
        raise ValidationError("A customer profile is required before using the customer store features.")
    return profile


def _active_cart(user, create=True):
    cart = Cart.objects.filter(customer=user, status=Cart.Status.ACTIVE).prefetch_related("items__product").first()
    if cart or not create:
        return cart
    return Cart.objects.create(customer=user)


def _money(value, field_name):
    try:
        amount = Decimal(str(value)).quantize(Decimal("0.01"))
    except (InvalidOperation, TypeError, ValueError):
        raise ValidationError({field_name: "Enter a valid monetary amount."})
    if amount < 0:
        raise ValidationError({field_name: "Amount cannot be negative."})
    return amount


def _customer_snapshot(user):
    if not user:
        return {"customer_name": "Walk-in customer", "customer_email": "", "customer_phone": "", "customer_company_name": ""}
    profile = getattr(user, "customer_profile", None)
    if profile and profile.customer_type == CustomerProfile.CustomerType.COMPANY:
        name = profile.company_name
    else:
        name = user.get_full_name() or user.get_username()
    return {
        "customer_name": name,
        "customer_email": user.email or "",
        "customer_phone": profile.phone if profile else "",
        "customer_company_name": profile.company_name if profile and profile.customer_type == CustomerProfile.CustomerType.COMPANY else "",
    }


def _record_cash_payment(sale, amount, actor, note=""):
    amount = _money(amount, "cash_received")
    if amount == 0:
        return None
    if amount > sale.balance_due:
        raise ValidationError({"cash_received": f"Cash received exceeds the remaining balance ({sale.balance_due})."})
    payment = Payment.objects.create(sale=sale, amount=amount, note=note, received_by=actor)
    sale.refresh_payment_status()
    return payment


def _create_delivery_task(delivery, actor):
    """Create a task assigned to the Management app's Delivery group."""
    from django.apps import apps

    try:
        Task = apps.get_model("management", "Task")
    except LookupError as exc:
        raise ValidationError("The Management app and its Task model must be installed to create delivery tasks.") from exc

    group_name = getattr(settings, "STORE_DELIVERY_GROUP_NAME", "Delivery")
    group, _ = Group.objects.get_or_create(name=group_name)
    now = timezone.now()
    if delivery.estimated_delivery_date:
        due_naive = datetime.combine(delivery.estimated_delivery_date, time(23, 59))
        due_at = timezone.make_aware(due_naive, timezone.get_current_timezone()) if timezone.is_naive(due_naive) else due_naive
    else:
        due_at = now + timedelta(days=getattr(settings, "STORE_DELIVERY_TASK_DAYS", 7))
    if due_at < now:
        due_at = now + timedelta(days=1)

    item_lines = [
        f"{item.quantity} x {item.product_name} ({item.product_reference})"
        for item in delivery.sale.items.all()
    ]
    description = (
        f"Deliver sale {delivery.sale.reference}.\n"
        f"Recipient: {delivery.recipient_name}\n"
        f"Phone: {delivery.phone}\n"
        f"Address: {delivery.address_line}, {delivery.city}, {delivery.wilaya}\n"
        f"Provider: {delivery.get_provider_display()}\n"
        f"Tracking: {delivery.tracking_number or 'Not assigned'}\n"
        f"Items:\n" + "\n".join(item_lines)
    )
    task = Task.objects.create(
        name=f"Delivery {delivery.sale.reference}",
        description=description,
        start_date=now,
        end_date=due_at,
        assigned_group=group,
        created_by=actor,
    )
    delivery.management_task = task
    delivery.save(update_fields=["management_task", "updated_at"])
    return task


@transaction.atomic
def _create_sale(*, actor, customer, lines, fulfillment_method, delivery_data=None,
                 shipping_fee=Decimal("0.00"), customer_note="", internal_note="",
                 allow_discount=False, allow_below_cost=False, cash_received=Decimal("0.00")):
    """Create sale, snapshot prices, deduct stock and create optional delivery/task atomically."""
    if fulfillment_method not in Sale.FulfillmentMethod.values:
        raise ValidationError({"fulfillment_method": "Choose IN_STORE or DELIVERY."})
    if not lines:
        raise ValidationError({"items": "At least one product is required."})

    shipping_fee = _money(shipping_fee, "shipping_fee")
    prepared = []
    subtotal = Decimal("0.00")
    discount_total = Decimal("0.00")
    items_total = Decimal("0.00")

    # Combine repeated product rows before locking and validating stock.
    combined = {}
    for line in lines:
        product_id = line.get("product_id", line.get("product"))
        try:
            product_id = int(product_id)
            quantity = int(line.get("quantity", 0))
        except (TypeError, ValueError):
            raise ValidationError({"items": "Every item needs a valid product and quantity."})
        if quantity < 1:
            raise ValidationError({"items": "Item quantities must be at least 1."})
        if product_id not in combined:
            combined[product_id] = {"quantity": 0, "final_unit_price": line.get("final_unit_price"), "discount_reason": line.get("discount_reason", "")}
        else:
            # Avoid ambiguity if a client repeats a product with different discounted prices.
            if line.get("final_unit_price") not in (None, "", combined[product_id]["final_unit_price"]):
                raise ValidationError({"items": "Do not repeat a product with different prices; send one line per product."})
        combined[product_id]["quantity"] += quantity

    for product_id, line in combined.items():
        product = Product.objects.select_for_update().select_related("subblock", "subblock__block").filter(pk=product_id).first()
        if product is None:
            raise ValidationError({"items": f"Product {product_id} does not exist."})
        quantity = line["quantity"]
        if product.quantity < quantity:
            raise ValidationError({"items": f"Not enough stock for {product.name}. Available: {product.quantity}."})

        selling_price = _money(product.price, "price")
        purchase_price = _money(getattr(product, "purchase_price", Decimal("0.00")), "purchase_price")
        final_price = selling_price
        discount_reason = ""
        supplied_final = line.get("final_unit_price")
        if supplied_final not in (None, ""):
            if not allow_discount:
                raise PermissionDenied("Customers cannot set or reduce product prices.")
            final_price = _money(supplied_final, "final_unit_price")
            if final_price > selling_price:
                raise ValidationError({"items": f"Discounted price for {product.name} cannot exceed its listed selling price."})
            if final_price < purchase_price and not (actor.is_superuser or allow_below_cost):
                raise PermissionDenied(f"Only a superuser can approve a sale below purchase cost for {product.name}.")
            discount_reason = str(line.get("discount_reason", "")).strip()
            if final_price < selling_price and not discount_reason:
                raise ValidationError({"items": f"A discount reason is required for {product.name}."})

        subtotal += selling_price * quantity
        discount_total += (selling_price - final_price) * quantity
        items_total += final_price * quantity
        prepared.append({
            "product": product,
            "quantity": quantity,
            "purchase_price": purchase_price,
            "selling_price": selling_price,
            "final_unit_price": final_price,
            "discount_reason": discount_reason,
        })

    if fulfillment_method == Sale.FulfillmentMethod.DELIVERY:
        required = ("recipient_name", "phone", "address_line", "city", "wilaya")
        if not delivery_data or any(not str(delivery_data.get(field, "")).strip() for field in required):
            raise ValidationError({"delivery": "Recipient, phone, address, city and wilaya are required for delivery."})
        provider = delivery_data.get("provider", Delivery.Provider.IN_HOUSE)
        if provider not in Delivery.Provider.values:
            raise ValidationError({"delivery": "Choose a supported delivery provider."})

    sale = Sale.objects.create(
        customer=customer,
        **_customer_snapshot(customer),
        created_by=actor,
        fulfillment_method=fulfillment_method,
        status=Sale.Status.CONFIRMED,
        currency=getattr(settings, "STORE_CURRENCY", "DZD"),
        subtotal=subtotal,
        discount_total=discount_total,
        shipping_fee=shipping_fee,
        total=items_total + shipping_fee,
        customer_note=customer_note,
        internal_note=internal_note if _is_staff(actor) else "",
    )

    for row in prepared:
        product = row["product"]
        SaleItem.objects.create(
            sale=sale,
            product=product,
            product_name=product.name,
            product_reference=product.reference,
            quantity=row["quantity"],
            purchase_price=row["purchase_price"],
            selling_price=row["selling_price"],
            final_unit_price=row["final_unit_price"],
            discount_reason=row["discount_reason"],
        )
        # StockUpdate is the single source of truth for quantity changes.
        Stock_Update.objects.create(
            product=product,
            action_type="OUT",
            quantity=row["quantity"],
            note=f"Store sale {sale.reference}",
            user=actor,
        )

    if fulfillment_method == Sale.FulfillmentMethod.DELIVERY:
        data = delivery_data
        delivery = Delivery.objects.create(
            sale=sale,
            provider=data.get("provider", Delivery.Provider.IN_HOUSE),
            recipient_name=data["recipient_name"],
            phone=data["phone"],
            address_line=data["address_line"],
            city=data["city"],
            wilaya=data["wilaya"],
            postal_code=data.get("postal_code", ""),
            delivery_notes=data.get("delivery_notes", ""),
            estimated_delivery_date=data.get("estimated_delivery_date") or None,
        )
        _create_delivery_task(delivery, actor)

    if cash_received:
        if not _is_staff(actor):
            raise PermissionDenied("Only staff can record cash received.")
        _record_cash_payment(sale, cash_received, actor, note="Cash received at sale creation")

    return sale


def _create_proforma(*, actor, customer, payload, allow_discount=False):
    lines = payload.get("items", [])
    if not lines:
        raise ValidationError({"items": "At least one product is required."})

    prepared = []
    subtotal = Decimal("0.00")
    discount_total = Decimal("0.00")
    total = Decimal("0.00")
    for line in lines:
        try:
            product_id = int(line.get("product_id", line.get("product")))
            quantity = int(line.get("quantity", 0))
        except (TypeError, ValueError):
            raise ValidationError({"items": "Every item needs a valid product and quantity."})
        if quantity < 1:
            raise ValidationError({"items": "Item quantities must be at least 1."})
        product = Product.objects.filter(pk=product_id).first()
        if not product:
            raise ValidationError({"items": f"Product {product_id} does not exist."})
        unit_price = _money(product.price, "price")
        final_price = unit_price
        if line.get("final_unit_price") not in (None, ""):
            if not allow_discount:
                raise PermissionDenied("Customers cannot negotiate or set proforma prices through this endpoint.")
            final_price = _money(line["final_unit_price"], "final_unit_price")
            if final_price > unit_price:
                raise ValidationError({"items": "A proforma price cannot exceed the listed selling price."})
            if final_price < _money(getattr(product, "purchase_price", 0), "purchase_price") and not actor.is_superuser:
                raise PermissionDenied("Only a superuser can approve a proforma below purchase cost.")
        subtotal += unit_price * quantity
        discount_total += (unit_price - final_price) * quantity
        total += final_price * quantity
        prepared.append((product, quantity, unit_price, final_price))

    proforma = Proforma.objects.create(
        customer=customer,
        created_by=actor,
        status=Proforma.Status.ISSUED,
        currency=getattr(settings, "STORE_CURRENCY", "DZD"),
        subtotal=subtotal,
        discount_total=discount_total,
        total=total,
        valid_until=payload.get("valid_until"),
        note=payload.get("note", ""),
    )
    for product, quantity, unit_price, final_price in prepared:
        ProformaItem.objects.create(
            proforma=proforma,
            product=product,
            product_name=product.name,
            product_reference=product.reference,
            quantity=quantity,
            unit_price=unit_price,
            final_unit_price=final_price,
        )
    return proforma


def _document_html(obj, kind):
    is_sale = kind == "invoice"
    items = obj.items.select_related("product").all()
    reference = escape(obj.reference)
    title = "Sales invoice" if is_sale else "Proforma invoice"
    customer_name = obj.customer_name if is_sale else (obj.customer.get_full_name() or obj.customer.username)
    if not is_sale:
        profile = getattr(obj.customer, "customer_profile", None)
        if profile and profile.customer_type == CustomerProfile.CustomerType.COMPANY:
            customer_name = profile.company_name
    customer_name = escape(customer_name or "")
    customer_email = escape(obj.customer_email if is_sale else (obj.customer.email or ""))
    customer_phone = escape(obj.customer_phone if is_sale else (getattr(getattr(obj.customer, "customer_profile", None), "phone", "")))
    currency = escape(obj.currency)
    note = escape(obj.customer_note if is_sale else obj.note)
    rows = []
    for item in items:
        product_name = escape(item.product_name)
        product_ref = escape(item.product_reference)
        qty = item.quantity
        unit = item.final_unit_price
        line_total = item.line_total
        rows.append(
            f"<tr><td>{product_name}<br><small>{product_ref}</small></td>"
            f"<td>{qty}</td><td>{unit:,.2f} {currency}</td><td>{line_total:,.2f} {currency}</td></tr>"
        )
    total = obj.total
    payment_summary = ""
    if is_sale:
        payment_summary = (
            f"<p>Paid in cash: {obj.amount_paid:,.2f} {currency}</p>"
            f"<p>Balance due: {obj.balance_due:,.2f} {currency}</p>"
        )
    subtotal = obj.subtotal
    discount_total = obj.discount_total
    shipping_fee = getattr(obj, "shipping_fee", Decimal("0.00"))
    totals_html = (
        f"<p>Subtotal: {subtotal:,.2f} {currency}</p>"
        f"<p>Discounts: {discount_total:,.2f} {currency}</p>"
        + (f"<p>Delivery fee: {shipping_fee:,.2f} {currency}</p>" if is_sale and shipping_fee else "")
        + f"<p class=\"total\">Total: {total:,.2f} {currency}</p>"
    )
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>{escape(title)} {reference}</title>
<style>
body{{font-family:Arial,sans-serif;color:#20242b;margin:36px}}h1{{margin-bottom:4px}}.muted{{color:#687386}}
table{{width:100%;border-collapse:collapse;margin-top:28px}}th,td{{padding:12px;border-bottom:1px solid #dce1e8;text-align:left}}
th{{background:#f3f5f8}}.total{{text-align:right;font-size:1.2rem;font-weight:bold;margin-top:22px}}
@media print{{body{{margin:18mm}}}}
</style></head><body>
<h1>{escape(title)}</h1><p class="muted">{reference} · {obj.created_at:%Y-%m-%d %H:%M}</p>
<h3>Customer</h3><p>{customer_name}<br>{customer_email}<br>{customer_phone}</p>
<table><thead><tr><th>Product</th><th>Qty</th><th>Unit price</th><th>Total</th></tr></thead>
<tbody>{''.join(rows)}</tbody></table>
{totals_html}{payment_summary}<p>{note}</p>
<p class="muted">{ 'This is a proforma quotation, not a proof of payment.' if not is_sale else 'All receipts recorded for this sale are cash payments.' }</p>
</body></html>"""


def _document_response(obj, kind, as_pdf=False):
    html = _document_html(obj, kind)
    if not as_pdf:
        return HttpResponse(html, content_type="text/html; charset=utf-8")
    try:
        from weasyprint import HTML
    except ImportError as exc:
        raise APIException("PDF generation requires WeasyPrint. Install it with: pip install WeasyPrint") from exc
    pdf = HTML(string=html).write_pdf()
    response = HttpResponse(pdf, content_type="application/pdf")
    response["Content-Disposition"] = f'inline; filename="{obj.reference}.pdf"'
    return response


# ---------------------------------------------------------------------------
# CUSTOMER ACCOUNT, CONTACTS AND ADDRESSES
# ---------------------------------------------------------------------------

class CustomerRegisterView(viewsets.ViewSet):
    permission_classes = [AllowAny]

    def create(self, request):
        serializer = CustomerRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response({"user_id": user.pk, "username": user.username, "detail": "Account created. Please log in."}, status=status.HTTP_201_CREATED)


class CurrentCustomerView(viewsets.ViewSet):
    permission_classes = [IsStoreCustomer]

    def list(self, request):
        return Response(CustomerProfileSerializer(_customer_profile(request.user)).data)

    @action(detail=False, methods=["patch"], url_path="profile")
    def update_profile(self, request):
        profile = _customer_profile(request.user)
        serializer = CustomerProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class CustomerViewSet(viewsets.ModelViewSet):
    permission_classes = [IsStoreStaff]
    serializer_class = CustomerProfileSerializer
    queryset = CustomerProfile.objects.select_related("user").prefetch_related("contacts", "addresses")

    def get_queryset(self):
        queryset = super().get_queryset()
        search = self.request.query_params.get("search")
        if search:
            queryset = queryset.filter(
                Q(user__username__icontains=search) | Q(user__email__icontains=search)
                | Q(user__first_name__icontains=search) | Q(user__last_name__icontains=search)
                | Q(phone__icontains=search) | Q(company_name__icontains=search)
            )
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = StaffCustomerCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(CustomerProfileSerializer(user.customer_profile).data, status=status.HTTP_201_CREATED)

    def destroy(self, request, *args, **kwargs):
        profile = self.get_object()
        profile.user.is_active = False  # Preserve sales/invoice history and the foreign-key identity.
        profile.user.save(update_fields=["is_active"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class CustomerContactViewSet(viewsets.ModelViewSet):
    serializer_class = CustomerContactSerializer
    permission_classes = [IsStoreCustomer]

    def get_queryset(self):
        return CustomerContact.objects.filter(customer__user=self.request.user).select_related("customer")

    def perform_create(self, serializer):
        serializer.save(customer=_customer_profile(self.request.user))


class CustomerAddressViewSet(viewsets.ModelViewSet):
    serializer_class = CustomerAddressSerializer
    permission_classes = [IsStoreCustomer]

    def get_queryset(self):
        return CustomerAddress.objects.filter(customer__user=self.request.user).select_related("customer")

    def perform_create(self, serializer):
        serializer.save(customer=_customer_profile(self.request.user))


# ---------------------------------------------------------------------------
# PRODUCT CATALOGUE AND STAFF INVENTORY / PRICE CONTROLS
# ---------------------------------------------------------------------------

class ProductViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    queryset = Product.objects.select_related("subblock", "subblock__block")
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["name", "reference", "description", "subblock__name", "subblock__block__name"]
    ordering_fields = ["name", "price", "quantity"]
    ordering = ["name"]

    http_method_names = ["get", "put", "patch", "head", "options"]

    def get_permissions(self):
        if self.action in ("update", "partial_update"):
            return [IsStoreStaff()]
        return [AllowAny()]

    def get_serializer_class(self):
        if _is_staff(self.request.user):
            return StaffProductSerializer
        return PublicProductSerializer

    def get_queryset(self):
        queryset = super().get_queryset()
        in_stock = self.request.query_params.get("in_stock")
        if in_stock == "true":
            queryset = queryset.filter(quantity__gt=0)
        elif in_stock == "false":
            queryset = queryset.filter(quantity=0)
        block = self.request.query_params.get("block")
        subblock = self.request.query_params.get("subblock")
        if block:
            queryset = queryset.filter(subblock__block_id=block)
        if subblock:
            queryset = queryset.filter(subblock_id=subblock)
        return queryset

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        old_purchase = _money(getattr(instance, "purchase_price", 0), "purchase_price")
        old_selling = _money(instance.price, "price")
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        product = serializer.save()
        new_purchase = _money(getattr(product, "purchase_price", 0), "purchase_price")
        new_selling = _money(product.price, "price")
        if new_selling < new_purchase and not request.user.is_superuser:
            raise PermissionDenied("Only a superuser can set a selling price below purchase cost.")
        if old_purchase != new_purchase or old_selling != new_selling:
            ProductPriceHistory.objects.create(
                product=product,
                old_purchase_price=old_purchase,
                new_purchase_price=new_purchase,
                old_selling_price=old_selling,
                new_selling_price=new_selling,
                reason=request.data.get("price_change_reason", ""),
                changed_by=request.user,
            )
        return Response(serializer.data)

    def partial_update(self, request, *args, **kwargs):
        kwargs["partial"] = True
        return self.update(request, *args, **kwargs)


class StockMovementViewSet(viewsets.ViewSet):
    permission_classes = [IsStoreStaff]

    def list(self, request):
        from stock.models import Stock_Update
        queryset = Stock_Update.objects.select_related("product", "user").order_by("-update_date")
        product_id = request.query_params.get("product")
        if product_id:
            queryset = queryset.filter(product_id=product_id)
        return Response([
            {
                "id": row.pk,
                "product_id": row.product_id,
                "product_name": row.product.name,
                "reference": row.product.reference,
                "action_type": row.action_type,
                "quantity": row.quantity,
                "note": row.note,
                "user": row.user.get_username(),
                "update_date": row.update_date,
            }
            for row in queryset[:200]
        ])

    @transaction.atomic
    def create(self, request):
        from stock.models import Stock_Update
        serializer = StockMovementInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        product = Product.objects.select_for_update().get(pk=data["product"].pk)
        old_purchase = _money(getattr(product, "purchase_price", 0), "purchase_price")
        new_purchase = data.get("new_purchase_price", old_purchase)
        Stock_Update.objects.create(
            product=product,
            action_type=data["action_type"],
            quantity=data["quantity"],
            note=data.get("note", ""),
            user=request.user,
        )
        if new_purchase != old_purchase:
            product.purchase_price = new_purchase
            product.save(update_fields=["purchase_price"])
            ProductPriceHistory.objects.create(
                product=product,
                old_purchase_price=old_purchase,
                new_purchase_price=new_purchase,
                old_selling_price=product.price,
                new_selling_price=product.price,
                reason=data.get("note", "Stock received / cost update"),
                changed_by=request.user,
            )
        product.refresh_from_db()
        return Response({"product_id": product.pk, "quantity": product.quantity, "purchase_price": product.purchase_price}, status=status.HTTP_201_CREATED)


class ProductPriceHistoryViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ProductPriceHistorySerializer
    permission_classes = [IsStoreStaff]
    queryset = ProductPriceHistory.objects.select_related("product", "changed_by")

    def get_queryset(self):
        queryset = super().get_queryset()
        product = self.request.query_params.get("product")
        if product:
            queryset = queryset.filter(product_id=product)
        return queryset


# ---------------------------------------------------------------------------
# WISHLIST AND CART
# ---------------------------------------------------------------------------

class WishlistViewSet(viewsets.ModelViewSet):
    serializer_class = WishlistItemSerializer
    permission_classes = [IsStoreCustomer]
    http_method_names = ["get", "post", "delete", "head", "options"]

    def get_queryset(self):
        return WishlistItem.objects.filter(customer=self.request.user).select_related("product", "product__subblock", "product__subblock__block")

    def perform_create(self, serializer):
        serializer.save(customer=self.request.user)


class CartViewSet(viewsets.ViewSet):
    permission_classes = [IsStoreCustomer]

    def list(self, request):
        cart = _active_cart(request.user)
        return Response(CartSerializer(cart).data)

    @action(detail=False, methods=["post"], url_path="add-item")
    def add_item(self, request):
        cart = _active_cart(request.user)
        product_id = request.data.get("product_id")
        try:
            quantity = int(request.data.get("quantity", 1))
            product = Product.objects.get(pk=product_id)
        except (TypeError, ValueError, Product.DoesNotExist):
            raise ValidationError({"product_id": "Choose a valid product."})
        if quantity < 1:
            raise ValidationError({"quantity": "Quantity must be at least 1."})
        if quantity > product.quantity:
            raise ValidationError({"quantity": f"Only {product.quantity} units are available."})
        item, created = CartItem.objects.get_or_create(cart=cart, product=product, defaults={"quantity": quantity})
        if not created:
            new_quantity = item.quantity + quantity
            if new_quantity > product.quantity:
                raise ValidationError({"quantity": f"Only {product.quantity} units are available."})
            item.quantity = new_quantity
            item.save(update_fields=["quantity"])
        cart.refresh_from_db()
        return Response(CartSerializer(cart).data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)

    @action(detail=False, methods=["post"], url_path="checkout")
    def checkout(self, request):
        cart = _active_cart(request.user, create=False)
        if not cart or not cart.items.exists():
            raise ValidationError({"cart": "Your cart is empty."})
        data = request.data.copy()
        lines = [{"product_id": item.product_id, "quantity": item.quantity} for item in cart.items.all()]
        serializer = SaleCreateSerializer(data={
            "fulfillment_method": data.get("fulfillment_method", Sale.FulfillmentMethod.IN_STORE),
            "items": lines,
            "delivery": data.get("delivery"),
            "shipping_fee": data.get("shipping_fee", "0.00"),
            "customer_note": data.get("customer_note", ""),
            "cash_received": "0.00",
        }, context={"request": request})
        serializer.is_valid(raise_exception=True)
        sale = _create_sale(
            actor=request.user,
            customer=request.user,
            lines=lines,
            fulfillment_method=serializer.validated_data["fulfillment_method"],
            delivery_data=serializer.validated_data.get("delivery"),
            shipping_fee=serializer.validated_data.get("shipping_fee", Decimal("0.00")),
            customer_note=serializer.validated_data.get("customer_note", ""),
            allow_discount=False,
        )
        cart.status = Cart.Status.CHECKED_OUT
        cart.save(update_fields=["status", "updated_at"])
        return Response(SaleSerializer(sale).data, status=status.HTTP_201_CREATED)


class CartItemViewSet(viewsets.ModelViewSet):
    permission_classes = [IsStoreCustomer]
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return CartItem.objects.filter(cart__customer=self.request.user, cart__status=Cart.Status.ACTIVE).select_related("product")

    def get_serializer_class(self):
        # Reuse the read serializer; updates are handled with a small quantity-only branch.
        from .serializers import CartItemSerializer
        return CartItemSerializer

    def partial_update(self, request, *args, **kwargs):
        item = self.get_object()
        try:
            quantity = int(request.data.get("quantity"))
        except (TypeError, ValueError):
            raise ValidationError({"quantity": "Enter a valid quantity."})
        if quantity < 1:
            raise ValidationError({"quantity": "Quantity must be at least 1."})
        item.product.refresh_from_db(fields=["quantity"])
        if quantity > item.product.quantity:
            raise ValidationError({"quantity": f"Only {item.product.quantity} units are available."})
        item.quantity = quantity
        item.save(update_fields=["quantity"])
        return Response(self.get_serializer(item).data)


# ---------------------------------------------------------------------------
# SALES JOURNAL, CASH PAYMENTS AND DELIVERIES
# ---------------------------------------------------------------------------

class SaleViewSet(viewsets.ModelViewSet):
    serializer_class = None
    http_method_names = ["get", "post", "head", "options"]

    def get_permissions(self):
        if getattr(self, "action", None) in ("most_sold", "complete", "cancel"):
            return [IsStoreStaff()]
        return [IsAuthenticated()]

    def get_queryset(self):
        queryset = Sale.objects.select_related("customer", "created_by").prefetch_related("items", "payments")
        if not _is_staff(self.request.user):
            queryset = queryset.filter(customer=self.request.user)
        date_from = self.request.query_params.get("date_from")
        date_to = self.request.query_params.get("date_to")
        product_id = self.request.query_params.get("product")
        search = self.request.query_params.get("search")
        status_filter = self.request.query_params.get("status")
        payment_status = self.request.query_params.get("payment_status")
        if date_from:
            queryset = queryset.filter(created_at__date__gte=date_from)
        if date_to:
            queryset = queryset.filter(created_at__date__lte=date_to)
        if product_id:
            queryset = queryset.filter(items__product_id=product_id).distinct()
        if search:
            queryset = queryset.filter(
                Q(reference__icontains=search) | Q(customer_name__icontains=search)
                | Q(items__product_name__icontains=search) | Q(items__product_reference__icontains=search)
            ).distinct()
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        if payment_status:
            queryset = queryset.filter(payment_status=payment_status)
        return queryset

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        return Response(SaleSerializer(queryset, many=True).data)

    def retrieve(self, request, *args, **kwargs):
        sale = self.get_object()
        return Response(SaleSerializer(sale).data)

    def create(self, request, *args, **kwargs):
        serializer = SaleCreateSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if _is_staff(request.user):
            customer_id = data.get("customer_id")
            customer = User.objects.filter(pk=customer_id, is_staff=False, is_superuser=False).first() if customer_id else None
            if customer_id and customer is None:
                raise ValidationError({"customer_id": "Select a valid customer account."})
            if customer is not None and not hasattr(customer, "customer_profile"):
                raise ValidationError({"customer_id": "This user does not have a customer profile."})
        else:
            customer = request.user
            _customer_profile(customer)
        if data.get("cash_received", Decimal("0.00")) and not _is_staff(request.user):
            raise PermissionDenied("Only staff can record cash received.")
        sale = _create_sale(
            actor=request.user,
            customer=customer,
            lines=data["items"],
            fulfillment_method=data["fulfillment_method"],
            delivery_data=data.get("delivery"),
            shipping_fee=data.get("shipping_fee", Decimal("0.00")),
            customer_note=data.get("customer_note", ""),
            internal_note=data.get("internal_note", ""),
            allow_discount=_is_staff(request.user),
            cash_received=data.get("cash_received", Decimal("0.00")),
        )
        return Response(SaleSerializer(sale).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["get"], permission_classes=[IsStoreStaff], url_path="most-sold")
    def most_sold(self, request):
        queryset = SaleItem.objects.exclude(sale__status=Sale.Status.CANCELLED)
        date_from = request.query_params.get("date_from")
        date_to = request.query_params.get("date_to")
        if date_from:
            queryset = queryset.filter(sale__created_at__date__gte=date_from)
        if date_to:
            queryset = queryset.filter(sale__created_at__date__lte=date_to)
        rows = queryset.values("product_id", "product_name", "product_reference").annotate(
            units_sold=Sum("quantity"),
            revenue=Sum(ExpressionWrapper(F("final_unit_price") * F("quantity"), output_field=DecimalField(max_digits=16, decimal_places=2))),
        ).order_by("-units_sold")[:100]
        return Response(list(rows))

    @action(detail=True, methods=["get"], url_path="invoice-html")
    def invoice_html(self, request, pk=None):
        return _document_response(self.get_object(), "invoice", as_pdf=False)

    @action(detail=True, methods=["get"], url_path="invoice-pdf")
    def invoice_pdf(self, request, pk=None):
        return _document_response(self.get_object(), "invoice", as_pdf=True)

    @action(detail=True, methods=["post"], permission_classes=[IsStoreStaff], url_path="complete")
    def complete(self, request, pk=None):
        sale = self.get_object()
        if sale.status == Sale.Status.CANCELLED:
            raise ValidationError("A cancelled sale cannot be completed.")
        sale.status = Sale.Status.COMPLETED
        sale.completed_at = timezone.now()
        sale.save(update_fields=["status", "completed_at"])
        return Response(SaleSerializer(sale).data)

    @action(detail=True, methods=["post"], permission_classes=[IsStoreStaff], url_path="cancel")
    @transaction.atomic
    def cancel(self, request, pk=None):
        sale = Sale.objects.select_for_update().get(pk=self.get_object().pk)
        if sale.status == Sale.Status.CANCELLED:
            raise ValidationError("This sale is already cancelled.")
        if sale.amount_paid > 0:
            raise ValidationError(
                "This sale has cash payments. Complete a cash refund workflow before cancelling it; "
                "the current version only restores stock for unpaid sales."
            )
        for item in sale.items.select_related("product").all():
            Stock_Update.objects.create(
                product=item.product,
                action_type="IN",
                quantity=item.quantity,
                note=f"Stock returned for cancelled sale {sale.reference}",
                user=request.user,
            )
        sale.status = Sale.Status.CANCELLED
        sale.cancelled_at = timezone.now()
        sale.save(update_fields=["status", "cancelled_at"])
        if hasattr(sale, "delivery"):
            delivery = sale.delivery
            delivery.status = Delivery.Status.CANCELLED
            delivery.save(update_fields=["status", "updated_at"])
            if delivery.management_task_id:
                task = delivery.management_task
                task.is_completed = True
                task.completed_at = timezone.now()
                task.completed_by = request.user
                task.description = (task.description + "\nDelivery cancelled because the sale was cancelled.").strip()
                task.save(update_fields=["is_completed", "completed_at", "completed_by", "description"])
        return Response(SaleSerializer(sale).data)


class PaymentViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = PaymentSerializer
    permission_classes = [IsStoreStaff]
    queryset = Payment.objects.select_related("sale", "received_by")

    def get_queryset(self):
        queryset = super().get_queryset()
        sale_id = self.request.query_params.get("sale")
        date_from = self.request.query_params.get("date_from")
        date_to = self.request.query_params.get("date_to")
        if sale_id:
            queryset = queryset.filter(sale_id=sale_id)
        if date_from:
            queryset = queryset.filter(received_at__date__gte=date_from)
        if date_to:
            queryset = queryset.filter(received_at__date__lte=date_to)
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = PaymentCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        with transaction.atomic():
            sale = Sale.objects.select_for_update().get(pk=data["sale"].pk)
            if data["amount"] > sale.balance_due:
                raise ValidationError({"amount": f"Amount exceeds the remaining balance ({sale.balance_due})."})
            payment = Payment.objects.create(
                sale=sale,
                amount=data["amount"],
                note=data.get("note", ""),
                received_by=request.user,
            )
            sale.refresh_payment_status()
        return Response(PaymentSerializer(payment).data, status=status.HTTP_201_CREATED)


class DeliveryViewSet(viewsets.ModelViewSet):
    serializer_class = DeliverySerializer
    http_method_names = ["get", "patch", "put", "head", "options"]

    def get_permissions(self):
        if self.action in ("update", "partial_update"):
            return [IsStoreStaff()]
        return [IsAuthenticated()]

    def get_queryset(self):
        queryset = Delivery.objects.select_related("sale", "sale__customer", "management_task")
        if not _is_staff(self.request.user):
            queryset = queryset.filter(sale__customer=self.request.user)
        status_filter = self.request.query_params.get("status")
        provider = self.request.query_params.get("provider")
        if status_filter:
            queryset = queryset.filter(status=status_filter)
        if provider:
            queryset = queryset.filter(provider=provider)
        return queryset

    def perform_update(self, serializer):
        instance = self.get_object()
        new_status = serializer.validated_data.get("status", instance.status)
        if new_status == Delivery.Status.SHIPPED and not instance.shipped_at:
            instance.shipped_at = timezone.now()
        if new_status == Delivery.Status.DELIVERED and not instance.delivered_at:
            instance.delivered_at = timezone.now()
        updated = serializer.save(
            shipped_at=instance.shipped_at,
            delivered_at=instance.delivered_at,
        )
        if updated.status == Delivery.Status.DELIVERED and updated.sale.status != Sale.Status.CANCELLED:
            updated.sale.status = Sale.Status.COMPLETED
            updated.sale.completed_at = timezone.now()
            updated.sale.save(update_fields=["status", "completed_at"])


# ---------------------------------------------------------------------------
# PROFORMA QUOTATIONS
# ---------------------------------------------------------------------------

class ProformaViewSet(viewsets.ViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = Proforma.objects.select_related("customer", "created_by").prefetch_related("items")
        if not _is_staff(self.request.user):
            queryset = queryset.filter(customer=self.request.user)
        return queryset

    def list(self, request):
        return Response(ProformaSerializer(self.get_queryset(), many=True).data)

    def retrieve(self, request, pk=None):
        proforma = self.get_queryset().filter(pk=pk).first()
        if not proforma:
            from rest_framework.exceptions import NotFound
            raise NotFound("Proforma not found.")
        return Response(ProformaSerializer(proforma).data)

    def create(self, request):
        serializer = ProformaCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if _is_staff(request.user):
            customer = User.objects.filter(pk=data.get("customer_id"), is_staff=False, is_superuser=False).first() if data.get("customer_id") else None
            if customer is None or not hasattr(customer, "customer_profile"):
                raise ValidationError({"customer_id": "Select a valid customer account."})
            allow_discount = True
        else:
            customer = request.user
            _customer_profile(customer)
            allow_discount = False
        proforma = _create_proforma(
            actor=request.user,
            customer=customer,
            payload=data,
            allow_discount=allow_discount,
        )
        return Response(ProformaSerializer(proforma).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"], url_path="html")
    def html(self, request, pk=None):
        proforma = self.get_queryset().filter(pk=pk).first()
        if not proforma:
            from rest_framework.exceptions import NotFound
            raise NotFound("Proforma not found.")
        return _document_response(proforma, "proforma", as_pdf=False)

    @action(detail=True, methods=["get"], url_path="pdf")
    def pdf(self, request, pk=None):
        proforma = self.get_queryset().filter(pk=pk).first()
        if not proforma:
            from rest_framework.exceptions import NotFound
            raise NotFound("Proforma not found.")
        return _document_response(proforma, "proforma", as_pdf=True)

    @action(detail=True, methods=["post"], url_path="convert")
    def convert(self, request, pk=None):
        proforma = self.get_queryset().filter(pk=pk).first()
        if not proforma:
            from rest_framework.exceptions import NotFound
            raise NotFound("Proforma not found.")
        if proforma.valid_until and proforma.valid_until < timezone.localdate():
            Proforma.objects.filter(pk=proforma.pk).update(status=Proforma.Status.EXPIRED)
            raise ValidationError("This proforma has expired.")
        with transaction.atomic():
            proforma = Proforma.objects.select_for_update().get(pk=proforma.pk)
            if proforma.converted_sale_id:
                raise ValidationError("This proforma has already been converted to a sale.")
            if proforma.status not in (Proforma.Status.ISSUED, Proforma.Status.ACCEPTED):
                raise ValidationError("Only an issued or accepted proforma can be converted.")
            fulfillment = request.data.get("fulfillment_method", Sale.FulfillmentMethod.IN_STORE)
            sale = _create_sale(
                actor=request.user,
                customer=proforma.customer,
                lines=[
                    {"product_id": row.product_id, "quantity": row.quantity,
                     "final_unit_price": str(row.final_unit_price),
                     "discount_reason": "Proforma agreed price"}
                    for row in proforma.items.all()
                ],
                fulfillment_method=fulfillment,
                delivery_data=request.data.get("delivery"),
                shipping_fee=request.data.get("shipping_fee", "0.00"),
                customer_note=f"Created from proforma {proforma.reference}",
                allow_discount=True,
                allow_below_cost=True,  # The approved proforma price is being honored.
                cash_received=request.data.get("cash_received", "0.00") if _is_staff(request.user) else "0.00",
            )
            proforma.status = Proforma.Status.CONVERTED
            proforma.converted_sale = sale
            proforma.save(update_fields=["status", "converted_sale"])
        return Response({"proforma": ProformaSerializer(proforma).data, "sale": SaleSerializer(sale).data}, status=status.HTTP_201_CREATED)