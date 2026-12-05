from django.contrib.auth import login, logout
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.authentication import SessionAuthentication
from rest_framework_simplejwt.authentication import JWTAuthentication


@method_decorator(ensure_csrf_cookie, name="dispatch")
class AccountView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        user = request.user
        authenticated = user.is_authenticated
        return Response({
            "authenticated": authenticated,
            "is_staff": bool(authenticated and (user.is_staff or user.is_superuser)),
            "is_superuser": bool(authenticated and user.is_superuser),
            "name": (user.get_full_name() or user.get_username()) if authenticated else "",
        })


class AccountSessionView(APIView):
    """Let the existing JWT sign-in also work across Django staff pages."""
    authentication_classes = [JWTAuthentication]
    permission_classes = [IsAuthenticated]

    def post(self, request):
        login(request._request, request.user, backend="django.contrib.auth.backends.ModelBackend")
        return Response({"authenticated": True})


class AccountLogoutView(APIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [AllowAny]

    def post(self, request):
        logout(request._request)
        return Response({"authenticated": False})
