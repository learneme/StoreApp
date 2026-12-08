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

    def test_location_crud_and_validation(self):
        self.client.force_authenticate(self.staff)
        created = self.client.post("/stock/api/blocks/", {"name": "Workshop"}, format="json")
        self.assertEqual(created.status_code, 201, created.data)
        block_id = created.data["id"]
        self.assertEqual(self.client.post("/stock/api/blocks/", {"name": "Workshop"}, format="json").status_code, 400)
        self.assertEqual(self.client.post("/stock/api/subblocks/", {"name": "Shelf", "block": 99999}, format="json").status_code, 400)
        created = self.client.post("/stock/api/subblocks/", {"name": "Shelf", "block": block_id}, format="json")
        self.assertEqual(created.status_code, 201, created.data)
        sub_id = created.data["id"]
        self.assertEqual(self.client.post("/stock/api/subblocks/", {"name": "Shelf", "block": block_id}, format="json").status_code, 400)
        self.assertEqual(self.client.patch(f"/stock/api/subblocks/{sub_id}/", {"name": "Shelf B"}, format="json").status_code, 200)
        self.assertEqual(self.client.delete(f"/stock/api/subblocks/{sub_id}/").status_code, 204)
        self.assertEqual(self.client.delete(f"/stock/api/blocks/{block_id}/").status_code, 204)

    def test_deleting_occupied_locations_returns_validation_error(self):
        self.client.force_authenticate(self.staff)
        for url in (f"/stock/api/blocks/{self.block.pk}/", f"/stock/api/subblocks/{self.subblock.pk}/"):
            self.assertEqual(self.client.delete(url).status_code, 400)
        self.assertTrue(Product.objects.filter(pk=self.product.pk).exists())
