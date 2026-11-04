
from django.db import models
from stock import models as StockModel
from django.conf import settings

class Client(models.Model):
    name = models.CharField(max_length=300)
    family_name = models.CharField(max_length=300)
    company = models.CharField(max_length=300)
    number = models.CharField(max_length=30, unique=True)

    def __str__(self):
        return f"{self.name} {self.family_name}"


class Sell(models.Model):
    sold_date = models.DateField(auto_now_add=True)
    note = models.TextField(blank=True, null=True)
    quantity = models.IntegerField()

    product = models.ForeignKey(
        StockModel.Product,
        on_delete=models.PROTECT,
        related_name="sold_at"
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="sells",
        null=True,
        blank=True
    )

    client = models.ForeignKey(
        Client,
        on_delete=models.PROTECT,
        related_name="bought"
    )

    def __str__(self):
        return (
            f"{self.product} x {self.quantity} "
            f"sold to {self.client} by {self.user}"
        )
