from django.db import models


class Floor(models.Model):
    name = models.CharField(max_length=50, unique=True)

    def __str__(self):
        return self.name


class Table(models.Model):
    floor = models.ForeignKey(Floor, on_delete=models.PROTECT, related_name="tables")
    number = models.CharField(max_length=10, unique=True)
    seats = models.PositiveSmallIntegerField(default=4)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.floor} - {self.number}"