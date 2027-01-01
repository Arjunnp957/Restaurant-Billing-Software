from decimal import Decimal

from django.core.validators import MinValueValidator
from django.db import models


class TaxRate(models.Model):
    name = models.CharField(max_length=50, unique=True)
    percentage = models.DecimalField(
        max_digits=5, decimal_places=2,
        validators=[MinValueValidator(Decimal("0"))],
    )

    def __str__(self):
        return self.name


class Category(models.Model):
    name = models.CharField(max_length=100, unique=True)
    display_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["display_order", "name"]
        verbose_name_plural = "categories"

    def __str__(self):
        return self.name


class MenuItem(models.Model):
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="items")
    tax_rate = models.ForeignKey(TaxRate, on_delete=models.PROTECT)
    name = models.CharField(max_length=150)
    price = models.DecimalField(
        max_digits=10, decimal_places=2,
        validators=[MinValueValidator(Decimal("0"))],
    )
    is_veg = models.BooleanField(default=True)
    is_available = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(fields=["category", "name"], name="unique_item_per_category")
        ]

    def __str__(self):
        return self.name
class Portion(models.Model):
    class Size(models.TextChoices):
        QUARTER = "Quarter"
        HALF = "Half"
        FULL = "Full"

    menu_item = models.ForeignKey(MenuItem, on_delete=models.CASCADE, related_name="portions")
    name = models.CharField(max_length=10, choices=Size.choices)
    price = models.DecimalField(
        max_digits=10, decimal_places=2,
        validators=[MinValueValidator(Decimal("0"))],
    )

    class Meta:
        ordering = ["price"]
        constraints = [
            models.UniqueConstraint(fields=["menu_item", "name"], name="unique_portion_per_item")
        ]

    def __str__(self):
        return f"{self.menu_item.name} ({self.name})"