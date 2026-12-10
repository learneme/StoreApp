from django.shortcuts import render


def index(request, **_kwargs):
    # /formation/<slug>/ and /program/<slug>/ are friendly share links that
    # render the same SPA; the React app reads the path and opens the item.
    return render(request, 'formations/index.html')
