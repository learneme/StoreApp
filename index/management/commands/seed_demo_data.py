"""Populate a development/staging database with realistic sample content.

The command is safe to re-run: every record is looked up by a natural key and
only created when it is missing. Use ``--reset`` to remove only the records this
command owns and rebuild them, or ``--clear`` to remove them without recreating.

It intentionally never touches records that were not created by this command,
so it can run next to real data without overwriting it.
"""

import os
from datetime import time as dt_time
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management.base import BaseCommand
from django.db import transaction
from django.db.models import Q, ProtectedError
from django.utils import timezone

from articles.models import Article, ArticleCategory, ArticleTag
from formations.models import (
    Attendance,
    Category as FormationCategory,
    ClassSession,
    Enrollment,
    EnrollmentStatusHistory,
    Formation,
    FormationComponent,
    Payment as FormationPayment,
    Program,
    ProgramFormation,
    Season,
    StudentProfile,
    Tag as FormationTag,
    Teacher,
    WishlistEntry,
)
from management.models import Reminder, Task
from stock.models import Block, Product, ProductCategory, Stock_Update, SubBlock
from store.models import (
    Cart,
    CartItem,
    CustomerAddress,
    CustomerContact,
    CustomerProfile,
    Delivery,
    Payment as StorePayment,
    Proforma,
    ProformaItem,
    Sale,
    SaleItem,
    Wishlist,
    WishlistItem,
)

DEMO_ADMIN = "demo_admin"
DEMO_STAFF = "demo_staff"
DEMO_STUDENTS = ["demo_student_1", "demo_student_2", "demo_student_3"]
DEMO_CUSTOMERS = ["demo_customer_1", "demo_customer_2"]
DEMO_USERNAMES = [DEMO_ADMIN, DEMO_STAFF, *DEMO_STUDENTS, *DEMO_CUSTOMERS]

DEMO_GROUP_NAMES = ["Demo Teaching Team", "Demo Shop Team"]

DEMO_ARTICLE_CATEGORY_NAMES = ["Buying guides", "Workshop notes"]
DEMO_ARTICLE_TAG_NAMES = ["Arduino", "Soldering", "Robotics", "Beginner"]
DEMO_ARTICLE_SLUGS = [
    "choosing-your-first-soldering-iron",
    "five-arduino-projects-for-beginners",
    "inside-the-learn-me-electronics-workshop",
    "preparing-for-the-new-school-season",
]

DEMO_BLOCK_NAMES = ["Electronics", "Tools & Consumables"]
DEMO_SUBBLOCKS = {
    "Electronics": ["Microcontrollers", "Sensors", "Prototyping"],
    "Tools & Consumables": ["Soldering", "Measurement"],
}
DEMO_PRODUCT_REFS = [
    "DEMO-ARD-UNO",
    "DEMO-SEN-DHT22",
    "DEMO-ESP32",
    "DEMO-SOL-60W",
    "DEMO-MUL-001",
    "DEMO-JMP-WIRE",
    "DEMO-BRD-830",
    "DEMO-LED-KIT",
]
DEMO_PRODUCT_CATEGORIES = {
    "Development boards": "لوحات التطوير",
    "Sensors & modules": "الحساسات والوحدات",
    "Tools": "الأدوات",
    "Measurement": "القياس",
    "Prototyping supplies": "مستلزمات النماذج الأولية",
    "Learning kits": "حقائب التعلم",
}
DEMO_PRODUCT_CATEGORY_PARENTS = {
    "Development boards": "Electronics",
    "Sensors & modules": "Electronics",
    "Tools": "Tools & equipment",
    "Measurement": "Tools & equipment",
    "Prototyping supplies": "Learning & prototyping",
    "Learning kits": "Learning & prototyping",
}
DEMO_PRODUCT_PARENT_CATEGORY_NAMES = {
    "Electronics": "الإلكترونيات",
    "Tools & equipment": "الأدوات والمعدات",
    "Learning & prototyping": "التعلم والنماذج الأولية",
}
DEMO_SALE_MARKER = "Demo seed"
DEMO_PROFORMA_MARKER = "Demo seed"

DEMO_FORMATION_CATEGORY_NAMES = ["Electronics", "Programming"]
DEMO_FORMATION_TAG_NAMES = ["Beginner", "Hands-on", "Robotics"]
DEMO_PROGRAM_SLUGS = [
    "electronics-technician-starter",
    "smart-home-installer",
]
DEMO_FORMATION_SLUGS = [
    "electronics-basics",
    "arduino-and-sensors",
    "soldering-and-repair",
]
DEMO_TEACHER_NAMES = ["Yacine Haddad", "Nadia Cherif"]
DEMO_SEASON_NAMES = [
    "Demo · Electronics Basics · Next intake",
    "Demo · Technician Program · Next intake",
    "Demo · Arduino & Sensors · Current class",
]
DEMO_TASK_NAMES = [
    "Demo · Restock sensors",
    "Demo · Prepare Arduino classroom",
    "Demo · Publish next intake",
]
DEMO_REMINDER_NAMES = [
    "Demo · Call pending applicants",
    "Demo · Review supplier prices",
]


class Command(BaseCommand):
    help = (
        "Create idempotent sample data for every app (articles, stock, store, "
        "formations, management) so the interface can be previewed."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete only this command's demo records, then recreate them.",
        )
        parser.add_argument(
            "--clear",
            action="store_true",
            help="Delete only this command's demo records and stop.",
        )
        parser.add_argument(
            "--password",
            default=None,
            help="Password for the demo accounts (default: DEMO_PASSWORD or demo12345).",
        )

    def handle(self, *args, **options):
        self.password = (
            options.get("password")
            or os.environ.get("DEMO_PASSWORD")
            or "demo12345"
        )
        self.created = 0
        self.skipped = 0

        if options["reset"] or options["clear"]:
            self.stdout.write("Removing existing demo data...")
            self._reset_demo_data()

        if options["clear"]:
            self.stdout.write(
                self.style.SUCCESS("Demo data cleared. No records were recreated.")
            )
            return

        with transaction.atomic():
            self._seed()

        self.stdout.write("")
        self.stdout.write(
            self.style.SUCCESS(
                f"Demo data ready: {self.created} records created, "
                f"{self.skipped} already present and left unchanged."
            )
        )
        self.stdout.write(
            f"Demo sign-in for accounts created by this run: "
            f"{DEMO_STAFF} / {self.password} (staff) · "
            f"{DEMO_ADMIN} / {self.password} (superuser). "
            "Existing accounts keep their current password."
        )
        if self.password == "demo12345":
            self.stdout.write(
                self.style.WARNING(
                    "The demo password is the default one. Pass --password or set "
                    "DEMO_PASSWORD if this database is not a throwaway demo."
                )
            )

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _first_or_create(self, model, lookup, defaults=None):
        obj = model.objects.filter(**lookup).first()
        if obj is not None:
            self.skipped += 1
            return obj, False
        obj = model.objects.create(**lookup, **(defaults or {}))
        self.created += 1
        return obj, True

    def _ensure_user(
        self, username, *, staff=False, superuser=False, email="",
        first_name="", last_name="",
    ):
        User = get_user_model()
        user = User.objects.filter(username=username).first()
        if user is not None:
            self.skipped += 1
            return user
        if superuser:
            user = User.objects.create_superuser(
                username=username,
                email=email,
                password=self.password,
                first_name=first_name,
                last_name=last_name,
            )
        else:
            user = User.objects.create_user(
                username=username,
                email=email,
                password=self.password,
                first_name=first_name,
                last_name=last_name,
            )
            if staff:
                user.is_staff = True
                user.save(update_fields=["is_staff"])
        self.created += 1
        return user

    def _safe_delete(self, queryset, label):
        try:
            deleted, _ = queryset.delete()
        except ProtectedError as exc:
            self.stderr.write(
                f"  kept {label}: still referenced by {len(exc.protected_objects)} "
                "record(s) outside the demo set."
            )
            return
        if deleted:
            self.stdout.write(f"  removed {deleted} {label}")

    # ------------------------------------------------------------------
    # Teardown (only demo-owned records)
    # ------------------------------------------------------------------

    def _reset_demo_data(self):
        # Learning records, deepest first.
        self._safe_delete(
            Attendance.objects.filter(session__season__name__in=DEMO_SEASON_NAMES),
            "formation attendance records",
        )
        self._safe_delete(
            ClassSession.objects.filter(season__name__in=DEMO_SEASON_NAMES),
            "class sessions",
        )
        self._safe_delete(
            FormationPayment.objects.filter(enrollment__season__name__in=DEMO_SEASON_NAMES),
            "formation payments",
        )
        self._safe_delete(
            EnrollmentStatusHistory.objects.filter(enrollment__season__name__in=DEMO_SEASON_NAMES),
            "enrollment history",
        )
        self._safe_delete(
            WishlistEntry.objects.filter(student__user__username__in=DEMO_STUDENTS),
            "formation wishlist entries",
        )
        self._safe_delete(
            Enrollment.objects.filter(season__name__in=DEMO_SEASON_NAMES),
            "enrollments",
        )
        self._safe_delete(
            Season.objects.filter(name__in=DEMO_SEASON_NAMES),
            "seasons",
        )
        self._safe_delete(
            FormationComponent.objects.filter(formation__slug__in=DEMO_FORMATION_SLUGS),
            "formation components",
        )
        self._safe_delete(
            ProgramFormation.objects.filter(
                Q(formation__slug__in=DEMO_FORMATION_SLUGS)
                | Q(program__slug__in=DEMO_PROGRAM_SLUGS)
            ),
            "program/formation links",
        )
        self._safe_delete(
            Formation.objects.filter(slug__in=DEMO_FORMATION_SLUGS),
            "formations",
        )
        self._safe_delete(
            Program.objects.filter(slug__in=DEMO_PROGRAM_SLUGS),
            "programs",
        )
        self._safe_delete(
            Teacher.objects.filter(name__in=DEMO_TEACHER_NAMES),
            "teachers",
        )

        # Store records.
        self._safe_delete(
            StorePayment.objects.filter(sale__internal_note__startswith=DEMO_SALE_MARKER),
            "store payments",
        )
        self._safe_delete(
            Delivery.objects.filter(sale__internal_note__startswith=DEMO_SALE_MARKER),
            "deliveries",
        )
        self._safe_delete(
            SaleItem.objects.filter(sale__internal_note__startswith=DEMO_SALE_MARKER),
            "sale items",
        )
        self._safe_delete(
            Sale.objects.filter(internal_note__startswith=DEMO_SALE_MARKER),
            "sales",
        )
        self._safe_delete(
            ProformaItem.objects.filter(proforma__note__startswith=DEMO_PROFORMA_MARKER),
            "proforma items",
        )
        self._safe_delete(
            Proforma.objects.filter(note__startswith=DEMO_PROFORMA_MARKER),
            "proformas",
        )
        self._safe_delete(
            CartItem.objects.filter(cart__customer__username__in=DEMO_CUSTOMERS),
            "cart items",
        )
        self._safe_delete(
            Cart.objects.filter(customer__username__in=DEMO_CUSTOMERS),
            "carts",
        )
        self._safe_delete(
            WishlistItem.objects.filter(customer__username__in=DEMO_CUSTOMERS),
            "store wishlist entries",
        )
        self._safe_delete(
            Wishlist.objects.filter(customer__username__in=DEMO_CUSTOMERS),
            "store wishlists",
        )
        self._safe_delete(
            CustomerAddress.objects.filter(customer__user__username__in=DEMO_CUSTOMERS),
            "customer addresses",
        )
        self._safe_delete(
            CustomerContact.objects.filter(customer__user__username__in=DEMO_CUSTOMERS),
            "customer contacts",
        )
        self._safe_delete(
            CustomerProfile.objects.filter(user__username__in=DEMO_CUSTOMERS),
            "customer profiles",
        )

        # Warehouse records.
        self._safe_delete(
            Stock_Update.objects.filter(product__reference__in=DEMO_PRODUCT_REFS),
            "stock movements",
        )
        self._safe_delete(
            Product.objects.filter(reference__in=DEMO_PRODUCT_REFS),
            "products",
        )
        for category in ProductCategory.objects.filter(
            name__in=list(DEMO_PRODUCT_CATEGORIES) + list(DEMO_PRODUCT_PARENT_CATEGORY_NAMES)
        ).order_by("-parent_id"):
            if category.products.exists() or category.products_as_subcategory.exists():
                self.stderr.write(
                    f"  kept product category {category.name}: still used by "
                    "other products."
                )
                continue
            if category.children.exists():
                self.stderr.write(
                    f"  kept product category {category.name}: still has subcategories."
                )
                continue
            category.delete()
            self.stdout.write(f"  removed product category {category.name}")
        for block_name, subblock_names in DEMO_SUBBLOCKS.items():
            self._safe_delete(
                SubBlock.objects.filter(block__name=block_name, name__in=subblock_names),
                f"subblocks in {block_name}",
            )
        self._safe_delete(
            Block.objects.filter(name__in=DEMO_BLOCK_NAMES),
            "blocks",
        )

        # Editorial records.
        self._safe_delete(
            Article.objects.filter(slug__in=DEMO_ARTICLE_SLUGS),
            "articles",
        )

        # Office records.
        self._safe_delete(
            Reminder.objects.filter(
                name__in=DEMO_REMINDER_NAMES,
                user__username__in=DEMO_USERNAMES,
            ),
            "reminders",
        )
        self._safe_delete(Task.objects.filter(name__in=DEMO_TASK_NAMES), "tasks")
        for group in Group.objects.filter(name__in=DEMO_GROUP_NAMES):
            if group.management_tasks.exists():
                self.stderr.write(
                    f"  kept group {group.name}: still assigned to other tasks."
                )
                continue
            group.delete()
            self.stdout.write(f"  removed group {group.name}")

        # Shared taxonomy is removed only when nothing else uses it.
        for category in FormationCategory.objects.filter(
            name__in=DEMO_FORMATION_CATEGORY_NAMES
        ):
            if not category.formations.exists():
                category.delete()
        for tag in FormationTag.objects.filter(name__in=DEMO_FORMATION_TAG_NAMES):
            if not tag.formations.exists():
                tag.delete()
        for category in ArticleCategory.objects.filter(
            name__in=DEMO_ARTICLE_CATEGORY_NAMES
        ):
            if not category.articles.exists():
                category.delete()
        for tag in ArticleTag.objects.filter(name__in=DEMO_ARTICLE_TAG_NAMES):
            if not tag.articles.exists():
                tag.delete()

        # Accounts last: content above may still protect them.
        self._safe_delete(
            StudentProfile.objects.filter(user__username__in=DEMO_STUDENTS),
            "student profiles",
        )
        self._safe_delete(
            get_user_model().objects.filter(username__in=DEMO_USERNAMES),
            "demo accounts",
        )

    # ------------------------------------------------------------------
    # Seed
    # ------------------------------------------------------------------

    def _seed(self):
        today = timezone.localdate()
        now = timezone.now()

        admin = self._ensure_user(
            DEMO_ADMIN,
            superuser=True,
            email="demo-admin@learnme.local",
            first_name="Demo",
            last_name="Administrator",
        )
        staff = self._ensure_user(
            DEMO_STAFF,
            staff=True,
            email="demo-staff@learnme.local",
            first_name="Demo",
            last_name="Staff",
        )
        students = [
            self._ensure_user(
                username,
                email=f"{username}@learnme.local",
                first_name=first_name,
                last_name=last_name,
            )
            for username, first_name, last_name in (
                (DEMO_STUDENTS[0], "Amine", "Boudiaf"),
                (DEMO_STUDENTS[1], "Lina", "Mansouri"),
                (DEMO_STUDENTS[2], "Karim", "Saidi"),
            )
        ]
        customers = [
            self._ensure_user(
                username,
                email=f"{username}@learnme.local",
                first_name=first_name,
                last_name=last_name,
            )
            for username, first_name, last_name in (
                (DEMO_CUSTOMERS[0], "Sami", "Khelifi"),
                (DEMO_CUSTOMERS[1], "Sara", "Bensalem"),
            )
        ]

        teaching_group, _ = self._first_or_create(
            Group, {"name": DEMO_GROUP_NAMES[0]}
        )
        shop_group, _ = self._first_or_create(
            Group, {"name": DEMO_GROUP_NAMES[1]}
        )
        teaching_group.user_set.add(staff)
        shop_group.user_set.add(staff)

        # ---------------- Articles ----------------
        article_categories = {}
        for name, name_ar, description in (
            ("Buying guides", "أدلة الشراء", "Advice for choosing tools and components."),
            ("Workshop notes", "ملاحظات الورشة", "Stories and updates from the workshop."),
        ):
            article_categories[name], _ = self._first_or_create(
                ArticleCategory,
                {"name": name},
                {"name_ar": name_ar, "description": description},
            )
        article_tags = {}
        for name, name_ar in (
            ("Arduino", "أردوينو"),
            ("Soldering", "اللحام"),
            ("Robotics", "الروبوتات"),
            ("Beginner", "مبتدئ"),
        ):
            article_tags[name], _ = self._first_or_create(
                ArticleTag, {"name": name}, {"name_ar": name_ar}
            )

        article_specs = [
            {
                "slug": DEMO_ARTICLE_SLUGS[0],
                "title": "How to choose your first soldering iron",
                "title_ar": "كيف تختار أول مكواة لحام",
                "summary": "Wattage, tips, temperature control and the small extras that make learning to solder much easier.",
                "summary_ar": "القدرة والرؤوس والتحكم في الحرارة والإضافات الصغيرة التي تسهّل تعلم اللحام.",
                "content": (
                    "<p>A soldering iron is the first serious tool most electronics "
                    "students buy. For learning, a 40–60 W iron with adjustable "
                    "temperature and a fine conical tip is a comfortable start.</p>"
                    "<h2>What matters most</h2>"
                    "<ul><li>Adjustable temperature so you do not burn pads.</li>"
                    "<li>Replaceable tips, because the tip wears out first.</li>"
                    "<li>A stand and a damp sponge or brass wool.</li></ul>"
                    "<p>Pair it with lead-free solder and a simple practice board. "
                    "Skill comes from short, repeated sessions, not from an "
                    "expensive station on the first day.</p>"
                ),
                "content_ar": (
                    "<p>مكواة اللحام هي أول أداة جدية يشتريها معظم طلاب الإلكترونيات. "
                    "للتعلم، ابدأ بمكواة بقدرة 40 إلى 60 واط مع تحكم في الحرارة ورأس دقيق.</p>"
                ),
                "categories": ["Buying guides"],
                "tags": ["Soldering", "Beginner"],
                "is_featured": True,
            },
            {
                "slug": DEMO_ARTICLE_SLUGS[1],
                "title": "Five Arduino projects for beginners",
                "title_ar": "خمسة مشاريع أردوينو للمبتدئين",
                "summary": "Small projects that teach inputs, outputs, sensors and timing without a wall of wiring.",
                "summary_ar": "مشاريع صغيرة تعلّم المدخلات والمخرجات والحساسات والتوقيت دون تعقيد الأسلاك.",
                "content": (
                    "<p>The fastest way to understand a microcontroller is to make "
                    "it react to the world. These five projects each introduce one "
                    "new idea.</p>"
                    "<ol><li>Blink an LED and change the rhythm.</li>"
                    "<li>Read a button and debounce it.</li>"
                    "<li>Measure temperature with a DHT22 sensor.</li>"
                    "<li>Drive a small servo with a potentiometer.</li>"
                    "<li>Build a light-activated night lamp.</li></ol>"
                    "<p>Keep the wiring short, label your wires, and change one "
                    "thing at a time. That habit prevents most beginner mistakes.</p>"
                ),
                "content_ar": (
                    "<p>أسرع طريقة لفهم المتحكم الدقيق هي جعله يتفاعل مع العالم. "
                    "كل مشروع من هذه المشاريع يقدّم فكرة جديدة واحدة.</p>"
                ),
                "categories": ["Workshop notes"],
                "tags": ["Arduino", "Robotics", "Beginner"],
            },
            {
                "slug": DEMO_ARTICLE_SLUGS[2],
                "title": "Inside the Learn Me electronics workshop",
                "title_ar": "داخل ورشة Learn Me للإلكترونيات",
                "summary": "A short tour of the benches, the component wall and how students share the space.",
                "summary_ar": "جولة قصيرة في الطاولات وجدار المكونات وكيف يتشارك الطلاب المساحة.",
                "content": (
                    "<p>Our workshop is arranged so a student can move from reading "
                    "a schematic to testing a circuit in a few steps. The component "
                    "wall is grouped by block, and every drawer has a reference "
                    "number that matches the stock screen.</p>"
                    "<p>Soldering benches sit away from the computer desks, and the "
                    "measurement corner keeps multimeters and power supplies within "
                    "reach. At the end of each session, tools return to the same "
                    "place so the next group starts with a clean bench.</p>"
                ),
                "content_ar": (
                    "<p>تم ترتيب ورشتنا بحيث ينتقل الطالب من قراءة المخطط إلى اختبار "
                    "الدائرة في خطوات قليلة.</p>"
                ),
                "categories": ["Workshop notes"],
                "tags": ["Soldering"],
            },
            {
                "slug": DEMO_ARTICLE_SLUGS[3],
                "title": "Preparing for the new school season",
                "title_ar": "الاستعداد لموسم الدراسة الجديد",
                "summary": "A staff-facing draft checklist for opening a new intake.",
                "summary_ar": "قائمة تحقق أولية للطاقم لفتح دفعة جديدة.",
                "content": (
                    "<p>This draft collects the steps the office follows before a "
                    "season opens: confirm the teacher, check the room capacity, "
                    "publish the programme dates, and verify that the required "
                    "components are in stock.</p>"
                ),
                "categories": ["Workshop notes"],
                "tags": ["Beginner"],
                "is_published": False,
            },
        ]
        articles = {}
        for spec in article_specs:
            slug = spec["slug"]
            defaults = {
                "title": spec["title"],
                "title_ar": spec.get("title_ar", ""),
                "summary": spec["summary"],
                "summary_ar": spec.get("summary_ar", ""),
                "content": spec["content"],
                "content_ar": spec.get("content_ar", ""),
                "language": "both" if spec.get("title_ar") else "en",
                "author": staff,
                "is_published": spec.get("is_published", True),
                "is_featured": spec.get("is_featured", False),
            }
            article, _ = self._first_or_create(
                Article, {"slug": slug}, defaults
            )
            articles[slug] = article
            for category_name in spec["categories"]:
                article.categories.add(article_categories[category_name])
            for tag_name in spec["tags"]:
                article.tags.add(article_tags[tag_name])
        if len(articles) >= 3:
            articles[DEMO_ARTICLE_SLUGS[0]].related_articles.add(
                articles[DEMO_ARTICLE_SLUGS[1]],
                articles[DEMO_ARTICLE_SLUGS[2]],
            )

        # ---------------- Stock ----------------
        blocks = {}
        subblocks = {}
        for block_name, subblock_names in DEMO_SUBBLOCKS.items():
            blocks[block_name], _ = self._first_or_create(
                Block, {"name": block_name}, {"name_ar": block_name}
            )
            for subblock_name in subblock_names:
                key = (block_name, subblock_name)
                subblocks[key], _ = self._first_or_create(
                    SubBlock,
                    {"block": blocks[block_name], "name": subblock_name},
                    {"name_ar": subblock_name},
                )

        product_parent_categories = {}
        for name, name_ar in DEMO_PRODUCT_PARENT_CATEGORY_NAMES.items():
            product_parent_categories[name], _ = self._first_or_create(
                ProductCategory,
                {"name": name, "parent": None},
                {"name_ar": name_ar},
            )

        product_categories = {}
        for name, name_ar in DEMO_PRODUCT_CATEGORIES.items():
            parent_name = DEMO_PRODUCT_CATEGORY_PARENTS.get(name)
            parent = product_parent_categories.get(parent_name)
            product_categories[name], _ = self._first_or_create(
                ProductCategory,
                {"name": name, "parent": parent},
                {"name_ar": name_ar},
            )

        product_specs = [
            ("DEMO-ARD-UNO", "Arduino Uno R3 compatible board", "Microcontrollers", "Development boards", 2500, 1800, 40, "ATmega328P board for learning and prototyping."),
            ("DEMO-SEN-DHT22", "DHT22 temperature & humidity sensor", "Sensors", "Sensors & modules", 1200, 750, 60, "Digital temperature and humidity sensor with a calibrated output."),
            ("DEMO-ESP32", "ESP32 development board", "Microcontrollers", "Development boards", 3200, 2200, 30, "Wi-Fi and Bluetooth development board for connected projects."),
            ("DEMO-SOL-60W", "60 W adjustable soldering iron", "Soldering", "Tools", 4500, 3200, 25, "Temperature-controlled soldering station for student benches."),
            ("DEMO-MUL-001", "Digital multimeter", "Measurement", "Measurement", 3800, 2600, 18, "Compact multimeter for voltage, current and continuity checks."),
            ("DEMO-JMP-WIRE", "Jumper wire set (120 pieces)", "Prototyping", "Prototyping supplies", 900, 500, 80, "Mixed male/male and male/female jumper wires."),
            ("DEMO-BRD-830", "830-point breadboard", "Prototyping", "Prototyping supplies", 700, 400, 90, "Solderless breadboard for quick circuit tests."),
            ("DEMO-LED-KIT", "LED & resistor starter kit", "Prototyping", "Learning kits", 1500, 900, 50, "Assorted LEDs, resistors and a small storage box."),
        ]
        products = {}
        for index, (
            reference, name, subblock_name, category_name, price, purchase_price, quantity, description,
        ) in enumerate(product_specs, start=1):
            subblock = next(
                value for (block_name, value_name), value in subblocks.items()
                if value_name == subblock_name
            )
            category = product_categories[category_name]
            parent_category = category.parent or category
            product, created = self._first_or_create(
                Product,
                {"reference": reference},
                {
                    "name": name,
                    "name_ar": "",
                    "subblock": subblock,
                    "category": parent_category,
                    "subcategory": category if category.parent_id else None,
                    "coordinate": index,
                    "description": description,
                    "quantity": 0,
                    "price": Decimal(price),
                    "purchase_price": Decimal(purchase_price),
                },
            )
            products[reference] = product
            if (
                product.category_id != parent_category.pk
                or product.subcategory_id != (category.pk if category.parent_id else None)
            ):
                product.category = parent_category
                product.subcategory = category if category.parent_id else None
                product.save(update_fields=["category", "subcategory"])
            if created:
                Stock_Update.objects.create(
                    product=product,
                    action_type="IN",
                    quantity=quantity,
                    note="Demo opening stock",
                    user=staff,
                )

        # ---------------- Store ----------------
        customer_one, customer_two = customers
        profile_one, _ = self._first_or_create(
            CustomerProfile,
            {"user": customer_one},
            {
                "customer_type": CustomerProfile.CustomerType.INDIVIDUAL,
                "phone": "+213 555 010 101",
            },
        )
        profile_two, _ = self._first_or_create(
            CustomerProfile,
            {"user": customer_two},
            {
                "customer_type": CustomerProfile.CustomerType.COMPANY,
                "company_name": "Atlas Robotics SARL",
                "phone": "+213 555 010 202",
            },
        )
        self._first_or_create(
            CustomerContact,
            {"customer": profile_one, "contact_type": CustomerContact.ContactType.PHONE, "value": "+213 555 010 101"},
            {"label": "Mobile", "is_primary": True},
        )
        self._first_or_create(
            CustomerContact,
            {"customer": profile_two, "contact_type": CustomerContact.ContactType.WHATSAPP, "value": "+213 555 010 202"},
            {"label": "Orders", "is_primary": True},
        )
        address_one, _ = self._first_or_create(
            CustomerAddress,
            {"customer": profile_one, "label": "Home"},
            {
                "recipient_name": customer_one.get_full_name(),
                "phone": "+213 555 010 101",
                "address_line": "12 Rue des Oliviers",
                "city": "Algiers",
                "wilaya": "Alger",
                "postal_code": "16000",
                "is_default": True,
            },
        )
        self._first_or_create(
            CustomerAddress,
            {"customer": profile_two, "label": "Office"},
            {
                "recipient_name": customer_two.get_full_name(),
                "phone": "+213 555 010 202",
                "address_line": "Zone industrielle, Lot 7",
                "city": "Oran",
                "wilaya": "Oran",
                "postal_code": "31000",
                "delivery_notes": "Call the office before arriving.",
                "is_default": True,
            },
        )

        demo_wishlist, _ = self._first_or_create(
            Wishlist,
            {"customer": customer_one, "name": "Demo · Project ideas"},
            {"is_public": True},
        )
        self._first_or_create(
            WishlistItem,
            {"wishlist": demo_wishlist, "product": products["DEMO-ESP32"]},
            {"customer": customer_one, "quantity": 2},
        )
        cart, _ = self._first_or_create(
            Cart,
            {"customer": customer_one, "status": Cart.Status.ACTIVE},
        )
        for reference, quantity in (("DEMO-BRD-830", 2), ("DEMO-LED-KIT", 1)):
            self._first_or_create(
                CartItem,
                {"cart": cart, "product": products[reference]},
                {"quantity": quantity},
            )

        self._ensure_demo_sale(
            customer_one,
            profile_one,
            staff,
            [
                ("DEMO-ARD-UNO", 1),
                ("DEMO-SEN-DHT22", 2),
            ],
            fulfillment=Sale.FulfillmentMethod.DELIVERY,
            delivery_address=address_one,
            note="Delivered order used to preview invoices and deliveries.",
        )
        self._ensure_demo_sale(
            customer_two,
            profile_two,
            staff,
            [("DEMO-SOL-60W", 1)],
            fulfillment=Sale.FulfillmentMethod.IN_STORE,
            note="In-store sale used to preview receipts and stock history.",
        )
        self._ensure_demo_proforma(
            customer_two,
            profile_two,
            staff,
            [("DEMO-MUL-001", 2), ("DEMO-JMP-WIRE", 1)],
        )

        # ---------------- Formations ----------------
        formation_categories = {}
        for name, name_ar in (
            ("Electronics", "الإلكترونيات"),
            ("Programming", "البرمجة"),
        ):
            formation_categories[name], _ = self._first_or_create(
                FormationCategory,
                {"name": name},
                {"name_ar": name_ar, "slug": name.lower()},
            )
        formation_tags = {}
        for name, name_ar in (
            ("Beginner", "مبتدئ"),
            ("Hands-on", "تطبيقي"),
            ("Robotics", "الروبوتات"),
        ):
            formation_tags[name], _ = self._first_or_create(
                FormationTag,
                {"name": name},
                {"name_ar": name_ar, "slug": name.lower()},
            )

        teachers = {}
        for name, email, phone in (
            ("Yacine Haddad", "yacine.haddad@learnme.local", "+213 555 020 101"),
            ("Nadia Cherif", "nadia.cherif@learnme.local", "+213 555 020 202"),
        ):
            teachers[name], _ = self._first_or_create(
                Teacher,
                {"name": name},
                {"email": email, "phone": phone, "is_active": True},
            )

        programs = {}
        for slug, title, title_ar, description, price, entrance_fee in (
            (
                "electronics-technician-starter",
                "Electronics Technician Starter",
                "بداية تقني الإلكترونيات",
                "A guided path from safe tool use to building and testing a complete small project.",
                60000,
                8000,
            ),
            (
                "smart-home-installer",
                "Smart Home Installer",
                "تركيب المنزل الذكي",
                "Practical training for installing connected switches, sensors and a simple home hub.",
                45000,
                6000,
            ),
        ):
            programs[slug], _ = self._first_or_create(
                Program,
                {"slug": slug},
                {
                    "title": title,
                    "title_ar": title_ar,
                    "description": description,
                    "price": Decimal(price),
                    "entrance_fee": Decimal(entrance_fee),
                    "is_published": True,
                },
            )

        formations = {}
        extra_specs = [
            (
                "electronics-basics",
                "Electronics Basics",
                "أساسيات الإلكترونيات",
                "Start with safety, measurement and the core components, then build your first working circuit.",
                "Electronics",
                "BEGINNER",
                40,
                8,
                18000,
                3000,
                "Yacine Haddad",
                ["Beginner", "Hands-on"],
            ),
            (
                "arduino-and-sensors",
                "Arduino & Sensors",
                "أردوينو والحساسات",
                "Read real-world signals, control outputs and finish with a small sensor-driven project.",
                "Programming",
                "INTERMEDIATE",
                48,
                10,
                24000,
                4000,
                "Nadia Cherif",
                ["Hands-on", "Robotics"],
            ),
            (
                "soldering-and-repair",
                "Soldering & Repair",
                "اللحام والإصلاح",
                "Learn clean soldering, desoldering and safe repair habits on practice boards and real devices.",
                "Electronics",
                "ALL_LEVELS",
                24,
                6,
                15000,
                2500,
                "Yacine Haddad",
                ["Beginner", "Hands-on"],
            ),
        ]
        for (
            slug, title, title_ar, short_description, category_name, level,
            duration_hours, duration_weeks, price, entrance_fee, teacher_name, tag_names,
        ) in extra_specs:
            formation, _ = self._first_or_create(
                Formation,
                {"slug": slug},
                {
                    "title": title,
                    "title_ar": title_ar,
                    "short_description": short_description,
                    "short_description_ar": "",
                    "description": (
                        f"<p>{short_description}</p>"
                        "<p>The course combines short demonstrations with supervised "
                        "practice. Students work at their own bench and leave with a "
                        "completed project and a component list for the next step.</p>"
                    ),
                    "description_ar": "",
                    "teacher": teachers[teacher_name],
                    "level": level,
                    "duration_hours": duration_hours,
                    "duration_weeks": duration_weeks,
                    "price": Decimal(price),
                    "entrance_fee": Decimal(entrance_fee),
                    "is_published": True,
                },
            )
            formations[slug] = formation
            formation.categories.add(formation_categories[category_name])
            for tag_name in tag_names:
                formation.tags.add(formation_tags[tag_name])

        program_formations = {
            "electronics-technician-starter": [
                "electronics-basics",
                "arduino-and-sensors",
                "soldering-and-repair",
            ],
            "smart-home-installer": ["arduino-and-sensors"],
        }
        for program_slug, formation_slugs in program_formations.items():
            for position, formation_slug in enumerate(formation_slugs, start=1):
                self._first_or_create(
                    ProgramFormation,
                    {
                        "program": programs[program_slug],
                        "formation": formations[formation_slug],
                    },
                    {"position": position},
                )

        component_specs = [
            ("electronics-basics", "DEMO-BRD-830", 1, False, "Breadboard for class exercises."),
            ("electronics-basics", "DEMO-LED-KIT", 1, False, "LEDs and resistors for the first circuit."),
            ("electronics-basics", "DEMO-MUL-001", 1, True, "The workshop can lend a multimeter."),
            ("arduino-and-sensors", "DEMO-ARD-UNO", 1, False, "Main board for the course."),
            ("arduino-and-sensors", "DEMO-SEN-DHT22", 1, False, "Sensor used in the final project."),
            ("arduino-and-sensors", "DEMO-JMP-WIRE", 1, False, "Wiring set."),
            ("soldering-and-repair", "DEMO-SOL-60W", 1, False, "Soldering station."),
            ("soldering-and-repair", "DEMO-LED-KIT", 1, True, "Optional practice components."),
        ]
        for formation_slug, reference, quantity, is_optional, note in component_specs:
            self._first_or_create(
                FormationComponent,
                {"formation": formations[formation_slug], "product": products[reference]},
                {"quantity": quantity, "is_optional": is_optional, "note": note},
            )

        # Student profiles and wishlists.
        student_profiles = []
        phone_numbers = ["+213 555 030 101", "+213 555 030 202", "+213 555 030 303"]
        for index, user in enumerate(students):
            profile, _ = self._first_or_create(
                StudentProfile,
                {"user": user},
                {"phone_number": phone_numbers[index]},
            )
            student_profiles.append(profile)
        self._first_or_create(
            WishlistEntry,
            {"student": student_profiles[0], "formation": formations["electronics-basics"]},
        )

        # Seasons: one open formation intake, one open programme intake, and
        # one class in progress so sessions/attendance have data.
        open_formation_season, _ = self._first_or_create(
            Season,
            {"name": DEMO_SEASON_NAMES[0]},
            {
                "formation": formations["electronics-basics"],
                "starts_on": today + timedelta(days=14),
                "ends_on": today + timedelta(days=70),
                "capacity": 12,
                "status": Season.Status.OPEN,
                "created_by": staff,
            },
        )
        open_program_season, _ = self._first_or_create(
            Season,
            {"name": DEMO_SEASON_NAMES[1]},
            {
                "program": programs["electronics-technician-starter"],
                "starts_on": today + timedelta(days=28),
                "ends_on": today + timedelta(days=140),
                "capacity": 10,
                "status": Season.Status.OPEN,
                "created_by": staff,
            },
        )
        started_season, _ = self._first_or_create(
            Season,
            {"name": DEMO_SEASON_NAMES[2]},
            {
                "formation": formations["arduino-and-sensors"],
                "starts_on": today - timedelta(days=28),
                "ends_on": today + timedelta(days=28),
                "capacity": 10,
                "status": Season.Status.STARTED,
                "force_started": True,
                "started_at": now - timedelta(days=28),
                "started_by": staff,
                "created_by": staff,
            },
        )

        # Enrollments: APPLIED, IN_PROGRESS and CONFIRMED examples.
        enrollment_specs = [
            (student_profiles[2], open_formation_season, Enrollment.Status.APPLIED, Decimal("0.00")),
            (student_profiles[0], started_season, Enrollment.Status.IN_PROGRESS, started_season.effective_entrance_fee),
            (student_profiles[1], started_season, Enrollment.Status.CONFIRMED, started_season.effective_price),
            (student_profiles[0], open_program_season, Enrollment.Status.SELECTED, Decimal("0.00")),
        ]
        enrollments = []
        for student, season, status, paid in enrollment_specs:
            enrollment, _ = self._first_or_create(
                Enrollment,
                {"student": student, "season": season},
                {
                    "status": status,
                    "price_at_enrollment": season.effective_price,
                    "entrance_fee_at_enrollment": season.effective_entrance_fee,
                    "internal_notes": "Created by the demo data command.",
                },
            )
            enrollments.append(enrollment)
            if paid > 0:
                kind = (
                    FormationPayment.Kind.FULL
                    if paid >= season.effective_price
                    else FormationPayment.Kind.ENTRANCE_FEE
                )
                self._first_or_create(
                    FormationPayment,
                    {
                        "enrollment": enrollment,
                        "amount": paid,
                        "kind": kind,
                    },
                    {"method": FormationPayment.Method.CASH, "received_by": staff, "note": "Demo payment"},
                )
            self._first_or_create(
                EnrollmentStatusHistory,
                {
                    "enrollment": enrollment,
                    "old_status": "",
                    "new_status": status,
                },
                {"changed_by": staff, "note": "Initial demo status."},
            )

        # Class sessions for the in-progress season.
        session_specs = [
            (1, today - timedelta(days=21), "Safety, tools and the first measurement", True, "3.00"),
            (2, today - timedelta(days=14), "Digital inputs, buttons and debouncing", True, "3.00"),
            (3, today + timedelta(days=7), "Sensors and the final project brief", False, None),
        ]
        for session_number, session_date, topic, is_completed, hours in session_specs:
            session, _ = self._first_or_create(
                ClassSession,
                {"season": started_season, "session_number": session_number},
                {
                    "teacher": teachers["Nadia Cherif"],
                    "hours": Decimal(hours) if hours else None,
                    "is_completed": is_completed,
                    "date": session_date,
                    "starts_at": dt_time(9, 0),
                    "ends_at": dt_time(12, 0),
                    "topic": topic,
                    "notes": "Demo class session.",
                },
            )
            if is_completed:
                for enrollment in enrollments[1:3]:
                    self._first_or_create(
                        Attendance,
                        {"session": session, "enrollment": enrollment},
                        {
                            "status": Attendance.Status.PRESENT,
                            "marked_by": staff,
                            "note": "Present for the demo session.",
                        },
                    )

        # ---------------- Management ----------------
        self._first_or_create(
            Task,
            {"name": DEMO_TASK_NAMES[0]},
            {
                "description": "Check the low-stock sensor drawer and create a purchase list.",
                "start_date": now,
                "end_date": now + timedelta(days=3),
                "assigned_to": staff,
                "created_by": staff,
            },
        )
        self._first_or_create(
            Task,
            {"name": DEMO_TASK_NAMES[1]},
            {
                "description": "Set up breadboards and test the Arduino kits before the next class.",
                "start_date": now,
                "end_date": now + timedelta(days=7),
                "assigned_group": teaching_group,
                "created_by": staff,
            },
        )
        self._first_or_create(
            Task,
            {"name": DEMO_TASK_NAMES[2]},
            {
                "description": "Publish the next intake dates and confirm the entrance fee.",
                "start_date": now - timedelta(days=5),
                "end_date": now - timedelta(days=1),
                "assigned_to": staff,
                "created_by": staff,
                "is_completed": True,
                "completed_at": now - timedelta(days=1),
                "completed_by": admin,
            },
        )
        self._first_or_create(
            Reminder,
            {"name": DEMO_REMINDER_NAMES[0], "user": staff},
            {
                "description": "Contact the applicants who have not paid the entrance fee.",
                "due_date": now + timedelta(days=2),
            },
        )
        self._first_or_create(
            Reminder,
            {"name": DEMO_REMINDER_NAMES[1], "user": staff},
            {
                "description": "Compare supplier prices for Arduino boards and sensors.",
                "due_date": now + timedelta(days=5),
            },
        )

    # ------------------------------------------------------------------
    # Store helpers
    # ------------------------------------------------------------------

    def _customer_snapshot(self, user, profile):
        if profile.customer_type == CustomerProfile.CustomerType.COMPANY:
            name = profile.company_name
        else:
            name = user.get_full_name() or user.get_username()
        return {
            "customer_name": name,
            "customer_email": user.email,
            "customer_phone": profile.phone,
            "customer_company_name": (
                profile.company_name
                if profile.customer_type == CustomerProfile.CustomerType.COMPANY
                else ""
            ),
        }

    def _ensure_demo_sale(
        self, customer, profile, actor, lines, *, fulfillment, delivery_address=None,
        note="",
    ):
        existing = Sale.objects.filter(
            customer=customer,
            internal_note__startswith=DEMO_SALE_MARKER,
        ).first()
        if existing is not None:
            self.skipped += 1
            return existing

        subtotal = Decimal("0.00")
        prepared = []
        for reference, quantity in lines:
            product = Product.objects.get(reference=reference)
            unit_price = product.price
            subtotal += unit_price * quantity
            prepared.append((product, quantity, unit_price))

        sale = Sale.objects.create(
            customer=customer,
            **self._customer_snapshot(customer, profile),
            created_by=actor,
            fulfillment_method=fulfillment,
            status=Sale.Status.COMPLETED,
            payment_status=Sale.PaymentStatus.PAID,
            currency="DZD",
            subtotal=subtotal,
            discount_total=Decimal("0.00"),
            shipping_fee=Decimal("0.00"),
            total=subtotal,
            customer_note=note,
            internal_note=f"{DEMO_SALE_MARKER} · {note}",
            completed_at=timezone.now(),
        )
        self.created += 1
        for product, quantity, unit_price in prepared:
            SaleItem.objects.create(
                sale=sale,
                product=product,
                product_name=product.name,
                product_reference=product.reference,
                quantity=quantity,
                purchase_price=product.purchase_price,
                selling_price=unit_price,
                final_unit_price=unit_price,
            )
            Stock_Update.objects.create(
                product=product,
                action_type="OUT",
                quantity=quantity,
                note=f"Store sale {sale.reference}",
                user=actor,
            )
            self.created += 2
        StorePayment.objects.create(
            sale=sale,
            amount=subtotal,
            note="Demo cash payment",
            received_by=actor,
        )
        self.created += 1
        if fulfillment == Sale.FulfillmentMethod.DELIVERY:
            Delivery.objects.create(
                sale=sale,
                provider=Delivery.Provider.IN_HOUSE,
                status=Delivery.Status.DELIVERED,
                recipient_name=delivery_address.recipient_name,
                phone=delivery_address.phone,
                address_line=delivery_address.address_line,
                city=delivery_address.city,
                wilaya=delivery_address.wilaya,
                postal_code=delivery_address.postal_code,
                delivery_notes=delivery_address.delivery_notes,
                tracking_number="DEMO-TRACK-001",
                estimated_delivery_date=(timezone.localdate() - timedelta(days=2)),
                shipped_at=timezone.now() - timedelta(days=3),
                delivered_at=timezone.now() - timedelta(days=1),
            )
            self.created += 1
        return sale

    def _ensure_demo_proforma(self, customer, profile, actor, lines):
        existing = Proforma.objects.filter(
            customer=customer,
            note__startswith=DEMO_PROFORMA_MARKER,
        ).first()
        if existing is not None:
            self.skipped += 1
            return existing

        subtotal = Decimal("0.00")
        prepared = []
        for reference, quantity in lines:
            product = Product.objects.get(reference=reference)
            subtotal += product.price * quantity
            prepared.append((product, quantity, product.price))

        proforma = Proforma.objects.create(
            customer=customer,
            created_by=actor,
            status=Proforma.Status.ISSUED,
            currency="DZD",
            subtotal=subtotal,
            discount_total=Decimal("0.00"),
            total=subtotal,
            valid_until=timezone.localdate() + timedelta(days=30),
            note=f"{DEMO_PROFORMA_MARKER} · Quotation for a school lab order.",
        )
        self.created += 1
        for product, quantity, unit_price in prepared:
            ProformaItem.objects.create(
                proforma=proforma,
                product=product,
                product_name=product.name,
                product_reference=product.reference,
                quantity=quantity,
                unit_price=unit_price,
                final_unit_price=unit_price,
            )
            self.created += 1
        return proforma
