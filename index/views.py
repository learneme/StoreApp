from django.shortcuts import render


def index(request):
    """Public landing page for Learn Me school and Circuit Store."""
    return render(request, "index/index.html")
