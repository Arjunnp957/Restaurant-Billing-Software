from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    class Role(models.TextChoices):
        ADMIN = "admin", "Admin"
        CASHIER = "cashier", "Cashier"
        WAITER = "waiter", "Waiter"
        KITCHEN = "kitchen", "Kitchen"

    role = models.CharField(max_length=10, choices=Role.choices, default=Role.WAITER)

    def save(self, *args, **kwargs):
        if self.is_superuser:
            self.role = self.Role.ADMIN
        super().save(*args, **kwargs)