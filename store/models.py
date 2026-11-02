
# Clients
# Sells

from django.db import models
from stock import models.Workers    
from stock import models.Products

class Clients(models.Model):
    name = models.CharField(max_length=300)
    family_name = models.CharField(max_length=300)
    company = models.CharField(max_length=300)
    number = models.IntegerField()


class Sells(models.Model):
    update_date = models.DateField(auto_now_add=True)
    action_type = models.CharField(max_length=300)
    note = models.TextField()
    product = models.ForeignKey(Products, related_name="sold_at")
    worker = models.ForeignKey(Workers, related_name="sells")
    client = models.ForeignKey(Clients, related_name="bought")
