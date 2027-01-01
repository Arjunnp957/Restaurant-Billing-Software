from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models


class Order(models.Model):
    class Type(models.TextChoices):
        DINE_IN = "dine_in", "Dine in"
        TAKEAWAY = "takeaway", "Takeaway"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        BILLED = "billed", "Billed"
        CANCELLED = "cancelled", "Cancelled"

    order_type = models.CharField(max_length=10, choices=Type.choices, default=Type.DINE_IN)
    table = models.ForeignKey("tables.Table", on_delete=models.PROTECT, null=True, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.OPEN)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Order {self.pk}"


class OrderItem(models.Model):
    class KitchenStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        PREPARING = "preparing", "Preparing"
        READY = "ready", "Ready"
        SERVED = "served", "Served"
        CANCELLED = "cancelled", "Cancelled"

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    menu_item = models.ForeignKey("menu.MenuItem", on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField(default=1, validators=[MinValueValidator(1)])
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    note = models.CharField(max_length=200, blank=True)
    status = models.CharField(
        max_length=10, choices=KitchenStatus.choices, default=KitchenStatus.PENDING
    )
    created_at = models.DateTimeField(auto_now_add=True)
    portion_name = models.CharField(max_length=10, blank=True)

    @property
    def display_name(self):
        if self.portion_name:
            return f"{self.menu_item.name} ({self.portion_name})"
        return self.menu_item.name