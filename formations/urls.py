# a fixe
from django.urls import path
from . import views

app_name = 'formations'

urlpatterns = [
    path('', views.index, name='index'),
]