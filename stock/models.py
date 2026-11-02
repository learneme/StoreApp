
# Block
# Sub Block
# Products
# Sock Updates

from django.db import models

class Blocks(models.Model):
    name = models.CharField(max_length=10)


class SubBlocks(models.Model):
    block = models.ForeignKey(Blocks, on_delete=models.CASCADE,related_name="parent")
    name = models.CharField(max_length=10)

class Products(models.Model):
    name = models.CharField(max_length=300)
    image = models.CharField(max_length=300)
    reference = models.CharField(max_length=300)
    cordinate = models.CharField(max_length=300)
    description = models.TextField()
    note = models.TextField()
    quantity = models.IntegerField()
    price = models.IntegerField()
    subblock = models.ForeignKey(SubBlocks, related_name="exist_at")

class Workers(models.Model):
    name = models.CharField(max_length=300)
    family_name = models.CharField(max_length=300)
    role = models.CharField(max_length=300)
    password = models.CharField(max_length=300)
    number = models.IntegerField()

class Stock_Updates(models.Model):
    update_date = models.DateField(auto_now_add=True)
    action_type = models.CharField(max_length=300)
    note = models.TextField()
    product = models.ForeignKey(Products, related_name="updated_at")
    worker = models.ForeignKey(Workers, related_name="actions_on_stock")
