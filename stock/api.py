from rest_framework import viewsets, filters, mixins
from rest_framework.permissions import IsAuthenticated

from .models import Block, SubBlock, Product, Stock_Update

from .serializers import (
    BlockSerializer,
    SubBlockSerializer,
    ProductSerializer,
    StockUpdateSerializer,
)


# -------------------------
# BLOCK VIEWSET
# -------------------------

class BlockViewSet(viewsets.ModelViewSet):

    queryset = Block.objects.prefetch_related("subblocks")

    serializer_class = BlockSerializer

    permission_classes = [IsAuthenticated]


# -------------------------
# SUBBLOCK VIEWSET
# -------------------------

class SubBlockViewSet(viewsets.ModelViewSet):

    queryset = SubBlock.objects.select_related(
        "block"
    ).prefetch_related("products")

    serializer_class = SubBlockSerializer

    permission_classes = [IsAuthenticated]
    pagination_class = None

# -------------------------
# PRODUCT VIEWSET
# -------------------------

class ProductViewSet(viewsets.ModelViewSet):

    queryset = Product.objects.select_related(
        "subblock",
        "subblock__block"
    )

    serializer_class = ProductSerializer

    permission_classes = [IsAuthenticated]

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = [
        "name",
        "name_ar",
        "reference",
        "description",
        "description_ar",
        "note",
        "note_ar",
        "subblock__name",
        "subblock__name_ar",
        "subblock__block__name",
        "subblock__block__name_ar",
    ]

    ordering_fields = [
        "name",
        "reference",
        "quantity",
        "price",
    ]

    ordering = ["name"]
    def get_queryset(self):
        queryset = super().get_queryset()

        block_id = self.request.query_params.get("block")
        subblock_id = self.request.query_params.get("subblock")

        if block_id:
            queryset = queryset.filter(subblock__block_id=block_id)

        if subblock_id:
            queryset = queryset.filter(subblock_id=subblock_id)

        return queryset


# -------------------------
# STOCK UPDATE VIEWSET
# -------------------------

class StockUpdateViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet
):

    queryset = Stock_Update.objects.select_related(
        "product",
        "user"
    )

    serializer_class = StockUpdateSerializer

    permission_classes = [IsAuthenticated]

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = [
        "product__name",
        "product__name_ar",
        "product__reference",
        "note",
        "note_ar",
        "user__username",
    ]

    ordering_fields = [
        "update_date",
        "quantity",
    ]

    ordering = ["-update_date"]

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)