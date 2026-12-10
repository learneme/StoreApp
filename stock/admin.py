
from django.contrib import admin
from .models import Block, ProductCategory, SubBlock, Product, Stock_Update


# -------------------------
# PRODUCT CATEGORY ADMIN
# -------------------------

@admin.register(ProductCategory)
class ProductCategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'name_ar', 'parent', 'product_count', 'subcategory_count')
    list_filter = ('parent',)
    search_fields = ('name', 'name_ar')
    ordering = ('name',)

    @admin.display(description="Products")
    def product_count(self, obj):
        return obj.products.count()

    @admin.display(description="Subcategories")
    def subcategory_count(self, obj):
        return obj.children.count()


# -------------------------
# BLOCK ADMIN
# -------------------------

@admin.register(Block)
class BlockAdmin(admin.ModelAdmin):

    list_display = ('name', 'name_ar', 'subblock_count')
    search_fields = ('name', 'name_ar')
    ordering = ('name',)

    def subblock_count(self, obj):
        return obj.subblocks.count()

    subblock_count.short_description = "SubBlocks"


# -------------------------
# SUBBLOCK ADMIN
# -------------------------

@admin.register(SubBlock)
class SubBlockAdmin(admin.ModelAdmin):

    list_display = ('name', 'name_ar', 'block', 'product_count')
    search_fields = ('name', 'name_ar', 'block__name', 'block__name_ar')
    list_filter = ('block',)

    autocomplete_fields = ('block',)

    ordering = ('block__name', 'name')

    def product_count(self, obj):
        return obj.products.count()

    product_count.short_description = "Products"


# -------------------------
# PRODUCT ADMIN
# -------------------------

@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):

    list_display = (
    "name", "name_ar", "reference", "quantity", "purchase_price", "price",
    "subblock", "category", "subcategory", "coordinate", "image_preview",
)
    list_editable = ("purchase_price", "price")
    readonly_fields = ("quantity", "image_preview")

    search_fields = (
        'name',
        'name_ar',
        'reference',
        'description',
        'description_ar',
        'note_ar',
        'subblock__name',
        'subblock__name_ar',
        'subblock__block__name',
        'subblock__block__name_ar',
        'category__name',
        'category__name_ar',
        'subcategory__name',
        'subcategory__name_ar',
    )

    list_filter = (
        'subblock__block',
        'subblock',
        'category',
        'subcategory',
    )

    autocomplete_fields = ('subblock', 'category', 'subcategory')

    list_per_page = 30

    list_editable = ('quantity', 'price')

    readonly_fields = ('image_preview',)

    ordering = ('name',)

    @admin.display(description="Block")
    def block_name(self, obj):
        return obj.subblock.block.name

    @admin.display(description="Image")
    def image_preview(self, obj):
        if obj.image:
            from django.utils.html import format_html
            return format_html(
                '<img src="{}" width="50" height="50" '
                'style="object-fit:cover;border-radius:5px;" />',
                obj.image.url
            )
        return "No image"


# -------------------------
# WORKER ADMIN
# -------------------------

#@admin.register(Worker)
#class WorkerAdmin(admin.ModelAdmin):

#    list_display = (
#        'name',
#        'family_name',
#        'role',
#        'number',
#    )
#
#    search_fields = (
#        'name',
#        'family_name',
#        'number',
#    )
#
#    list_filter = ('role',)
#
#    ordering = ('family_name', 'name')


# -------------------------
# STOCK UPDATE ADMIN
# -------------------------

@admin.register(Stock_Update)
class StockUpdateAdmin(admin.ModelAdmin):

    list_display = (
        'update_date',
        'action_type',
        'product',
        'quantity',
        "user",
    )

    search_fields = (
        "product__name",
        "product__name_ar",
        "product__reference",
        "user__username",
    )

    list_filter = (
        "action_type",
        "update_date",
        "product__subblock__block",
        "user",
    )

    autocomplete_fields = (
        'product',
    )

    # The user is assigned automatically from the logged-in admin user.
    exclude = ("user",)

    date_hierarchy = 'update_date'

    list_per_page = 30

    readonly_fields = ('update_date',)

    ordering = ('-update_date',)

    def has_delete_permission(self, request, obj=None):
        # Avoid accidental deletion of stock history
        return False
