
from django.contrib import admin
from .models import Client, Sell


@admin.register(Client)
class ClientAdmin(admin.ModelAdmin):
    list_display = (
        'name',
        'family_name',
        'company',
        'number',
    )

    search_fields = (
        'name',
        'family_name',
        'company',
        'number',
    )


@admin.register(Sell)
class SellAdmin(admin.ModelAdmin):
    list_display = (
        'product',
        'quantity',
        'sold_date',
        'worker',
        'client',
    )

    search_fields = (
        'sold_date',
        'product__name',
        'worker__name',
        'client__name',
        'client__family_name',
    )

    list_filter = (
        'worker',
        'client',
        'product',
        'sold_date',
    )

    date_hierarchy = 'sold_date'

    raw_id_fields = (
        'product',
        'worker',
        'client',
    )
