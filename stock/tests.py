from django.contrib.auth import get_user_model
from rest_framework.test import APITestCase

from .models import Block, SubBlock, Product


class InventoryAccessTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        User = get_user_model()
        cls.staff = User.objects.create_user("inventory-staff", is_staff=True)
        cls.customer = User.objects.create_user("inventory-customer")
        cls.block = Block.objects.create(name="Components")
        cls.subblock = SubBlock.objects.create(name="Boards", block=cls.block)
        cls.product = Product.objects.create(
            name="Controller", reference="TEST-001", subblock=cls.subblock, price="100",
        )

    def test_guests_and_customers_cannot_read_or_modify_inventory(self):
        for user in (None, self.customer):
            self.client.force_authenticate(user=user)
            for path in ("blocks", "subblocks", "products", "stock-updates"):
                with self.subTest(user=user, path=path):
                    url = f"/stock/api/{path}/"
                    self.assertEqual(self.client.get(url).status_code, 403)
                    self.assertEqual(self.client.post(url, {}, format="json").status_code, 403)
            self.assertEqual(self.client.patch(
                f"/stock/api/products/{self.product.pk}/", {"price": "1"}, format="json",
            ).status_code, 403)
            self.assertEqual(self.client.delete(f"/stock/api/products/{self.product.pk}/").status_code, 403)

    def test_staff_can_load_and_create_inventory_with_initial_stock(self):
        self.client.force_authenticate(user=self.staff)
        self.assertEqual(self.client.get("/stock/api/products/").status_code, 200)
        response = self.client.post("/stock/api/products/", {
            "name": "Sensor", "reference": "TEST-002", "subblock": self.subblock.pk,
            "price": "250", "initial_quantity": 12,
        }, format="json")
        self.assertEqual(response.status_code, 201, response.data)
        product = Product.objects.get(pk=response.data["id"])
        self.assertEqual(product.quantity, 12)
        self.assertEqual(product.stock_updates.get().user, self.staff)
        self.assertEqual(self.client.get("/stock/api/stock-updates/?search=Sensor").status_code, 200)
