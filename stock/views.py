from django.shortcuts import render
from django.contrib.auth.decorators import user_passes_test


def can_access_stock(user):
    return user.is_authenticated and (
        user.is_staff or user.is_superuser
    )


@user_passes_test(
    can_access_stock,
    login_url="/admin/django/login/",
    redirect_field_name=None
)
def index(request):
    return render(request, 'stock/index.html')