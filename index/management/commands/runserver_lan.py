"""Development server bound to every network interface.

``python manage.py runserver`` only listens on 127.0.0.1, so phones and other
computers on the same Wi-Fi cannot reach it. This command is the same server
bound to 0.0.0.0, which makes the site available at ``http://<lan-ip>:8000/``.
"""

from django.core.management import call_command
from django.core.management.base import BaseCommand


class Command(BaseCommand):
    help = (
        "Run the Django development server on 0.0.0.0 so devices on the same "
        "Wi-Fi/hotspot can open the site."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--port",
            default="8000",
            help="Port to listen on (default: 8000).",
        )
        parser.add_argument(
            "--noreload",
            action="store_true",
            help="Disable the automatic code reloader.",
        )

    def handle(self, *args, **options):
        address = f"0.0.0.0:{options['port']}"
        self.stdout.write(
            self.style.SUCCESS(
                f"Starting Learn Me on {address}. "
                "Open http://<this-computer-lan-ip>:"
                f"{options['port']}/ from another device."
            )
        )
        call_command(
            "runserver",
            address,
            use_reloader=not options["noreload"],
        )
