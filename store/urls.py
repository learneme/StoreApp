
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from . import views

from .api import (
    CartItemViewSet, CartViewSet, CustomerAddressViewSet, CustomerContactViewSet,
    CustomerRegisterView, CustomerViewSet, CurrentCustomerView, DeliveryViewSet,
    PaymentViewSet, ProductPriceHistoryViewSet, ProductViewSet, ProformaViewSet,
    SaleViewSet, StockMovementViewSet, WishlistViewSet,
)

app_name = 'store'

router = DefaultRouter()
router.register("register", CustomerRegisterView, basename="store-register")
router.register("me", CurrentCustomerView, basename="store-me")
router.register("customers", CustomerViewSet, basename="store-customer")
router.register("contacts", CustomerContactViewSet, basename="store-contact")
router.register("addresses", CustomerAddressViewSet, basename="store-address")
router.register("products", ProductViewSet, basename="store-product")
router.register("stock-movements", StockMovementViewSet, basename="store-stock-movement")
router.register("price-history", ProductPriceHistoryViewSet, basename="store-price-history")
router.register("wishlist", WishlistViewSet, basename="store-wishlist")
router.register("cart", CartViewSet, basename="store-cart")
router.register("cart-items", CartItemViewSet, basename="store-cart-item")
router.register("sales", SaleViewSet, basename="store-sale")
router.register("payments", PaymentViewSet, basename="store-payment")
router.register("deliveries", DeliveryViewSet, basename="store-delivery")
router.register("proformas", ProformaViewSet, basename="store-proforma")

urlpatterns = [path("api/", include(router.urls)),path('', views.index, name='index'),]