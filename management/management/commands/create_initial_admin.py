import os

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Create the initial administrator if one does not exist."

    def handle(self, *args, **options):
        User = get_user_model()
        username = os.environ.get("DJANGO_SUPERUSER_USERNAME", "admin")
        password = os.environ.get("DJANGO_SUPERUSER_PASSWORD")
        email = os.environ.get("DJANGO_SUPERUSER_EMAIL", "admin@example.com")

        if not password:
            raise CommandError(
                "DJANGO_SUPERUSER_PASSWORD is not set. Add it to the environment "
                "or .env and restart the container."
            )

        user = User.objects.filter(username=username).first()
        if user:
            if not user.is_superuser:
                raise CommandError(
                    f"Username '{username}' already exists but is not a superuser. "
                    "Set DJANGO_SUPERUSER_USERNAME to a different name, or promote "
                    "that account in the Django admin, then restart."
                )
            self.stdout.write("Administrator already exists.")
            return

        User.objects.create_superuser(username=username, email=email, password=password)
        self.stdout.write(self.style.SUCCESS("Administrator created successfully."))
