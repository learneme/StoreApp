
# Clients
# Sells

from django.db import models
from stock import models.Workers    
from stock import models.Products


class Formations(models.Model):
    name = models.CharField(max_length=300)
    description = models.TextField()
    level = models.CharField(max_length=300)
    price = models.IntegerField()



class Seasons(models.Model):
    start_date = models.DateField(auto_now_add=True)
    end_date = models.DateField(auto_now_add=True)
    formation = models.ForeignKey(Formations, related_name="season")


class Students(models.Model):
    name = models.CharField(max_length=300)
    family_name = models.CharField(max_length=300)
    education = models.CharField(max_length=300)
    note = models.TextField()
    number = models.IntegerField()
    formation = models.ManyToManyField(Season, related_name="active_formation",blank=True)