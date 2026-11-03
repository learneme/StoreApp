
# Clients
# Sells

from django.db import models

class Formation(models.Model):
    name = models.CharField(max_length=300)
    description = models.TextField()
    level = models.CharField(max_length=300)
    price = models.IntegerField()



class Season(models.Model):
    start_date = models.DateField(auto_now_add=True)
    end_date = models.DateField(auto_now_add=True)
    formation = models.ForeignKey(Formation,on_delete=models.PROTECT, related_name="season")


class Student(models.Model):
    name = models.CharField(max_length=300)
    family_name = models.CharField(max_length=300)
    education = models.CharField(max_length=300)
    note = models.TextField()
    number = models.IntegerField()
    formation = models.ManyToManyField(Season, related_name="active_formation",blank=True)