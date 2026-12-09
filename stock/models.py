

from django.db import models, transaction
from django.core.validators import MinValueValidator
from django.core.exceptions import ValidationError
from django.conf import settings

class Block(models.Model):
    name = models.CharField(max_length=50, unique=True)
    name_ar = models.CharField(max_length=50, blank=True, verbose_name="Arabic name")

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class SubBlock(models.Model):
    name = models.CharField(max_length=50)
    name_ar = models.CharField(max_length=50, blank=True, verbose_name="Arabic name")
    block = models.ForeignKey(
        Block,
        on_delete=models.CASCADE,
        related_name="subblocks"
    )

    class Meta:
        ordering = ["block__name", "name"]
        unique_together = ("name", "block")

    def __str__(self):
        return f"{self.block.name} / {self.name}"


class ProductCategory(models.Model):
    """Catalogue grouping for products, independent of where they are stored."""

    name = models.CharField(max_length=100, unique=True)
    name_ar = models.CharField(max_length=100, blank=True, verbose_name="Arabic name")

    class Meta:
        ordering = ["name"]
        verbose_name = "product category"
        verbose_name_plural = "product categories"

    def __str__(self):
        return self.name


class Product(models.Model):
    name = models.CharField(max_length=200)
    name_ar = models.CharField(max_length=200, blank=True, verbose_name="Arabic name")
    image = models.ImageField(upload_to="products/", blank=True, null=True)
    reference = models.CharField(max_length=100, unique=True)
    coordinate = models.PositiveIntegerField(default=0)
    description = models.TextField(blank=True)
    description_ar = models.TextField(blank=True, verbose_name="Arabic description")
    note = models.TextField(blank=True)
    note_ar = models.TextField(blank=True, verbose_name="Arabic internal note")

    quantity = models.PositiveIntegerField(default=0)

    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(0)]
    )
    purchase_price = models.DecimalField(
    max_digits=10,
    decimal_places=2,
    default=0,
    validators=[MinValueValidator(0)],
    help_text="The unit cost paid by the store when purchasing this product.",
)
    subblock = models.ForeignKey(
        SubBlock,
        on_delete=models.PROTECT,
        related_name="products"
    )
    category = models.ForeignKey(
        ProductCategory,
        on_delete=models.SET_NULL,
        related_name="products",
        null=True,
        blank=True,
        help_text="Optional catalogue category. Storage placement stays in block/subblock.",
    )

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return f"{self.reference} - {self.name} (Stock: {self.quantity})"

# Use user
#class Worker(models.Model):
#    name = models.CharField(max_length=100)
#    family_name = models.CharField(max_length=100)
#
#    role = models.CharField(max_length=100)
#
#    number = models.CharField(max_length=30, unique=True)
#
#    class Meta:
#        ordering = ["family_name", "name"]
#
#    def __str__(self):
#        return f"{self.name} {self.family_name} - {self.role}"


class Stock_Update(models.Model):

    ACTION_CHOICES = [
        ("IN", "Stock In"),
        ("OUT", "Stock Out"),
        ("ADJUSTMENT", "Stock Adjustment"),
    ]

    update_date = models.DateTimeField(auto_now_add=True)

    action_type = models.CharField(
        max_length=20,
        choices=ACTION_CHOICES
    )

    note = models.TextField(blank=True)

    quantity = models.PositiveIntegerField(
        validators=[MinValueValidator(1)]
    )

    product = models.ForeignKey(
        Product,
        on_delete=models.PROTECT,
        related_name="stock_updates"
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="stock_updates",
        null=True,
        blank=True
    )

    class Meta:
        ordering = ["-update_date"]

    def __str__(self):
        return (
            f"{self.product.reference} - "
            f"{self.get_action_type_display()} - "
            f"{self.update_date:%Y-%m-%d}"
        )

    def save(self, *args, **kwargs):
        if self.pk:
            raise ValidationError(
                "Stock updates cannot be modified. Create a correction instead."
            )

        with transaction.atomic():
            product = Product.objects.select_for_update().get(
                pk=self.product_id
            )

            if self.action_type == "OUT":
                if product.quantity < self.quantity:
                    raise ValidationError(
                        "Not enough stock available."
                    )
                product.quantity -= self.quantity

            elif self.action_type == "IN":
                product.quantity += self.quantity

            elif self.action_type == "ADJUSTMENT":
                product.quantity = self.quantity

            else:
                raise ValidationError("Invalid stock action.")

            product.save(update_fields=["quantity"])

            super().save(*args, **kwargs)
