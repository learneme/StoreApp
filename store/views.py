from django.shortcuts import render


def index(request, **_kwargs):
    # Friendly deep links (/product/<id>/, /wishlist/<token>/) render the same
    # single-page app; the React router reads the path and opens the right view.
    return render(request, 'store/index.html')
