from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

from .api import (
    BlockViewSet,
    ProductCategoryViewSet,
    SubBlockViewSet,
    ProductViewSet,
    StockUpdateViewSet,
)
app_name = 'stock'

router = DefaultRouter()

router.register("blocks", BlockViewSet, basename="block")
router.register("subblocks", SubBlockViewSet, basename="subblock")
router.register(
    "product-categories", ProductCategoryViewSet, basename="product-category"
)
router.register("products", ProductViewSet, basename="product")
router.register("stock-updates", StockUpdateViewSet, basename="stock-update")


urlpatterns = [
    path('api/', include(router.urls)),
    path('', views.index, name='index'),
]