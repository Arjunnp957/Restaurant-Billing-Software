from rest_framework import serializers

from .models import Category, MenuItem, Portion, TaxRate


class TaxRateSerializer(serializers.ModelSerializer):
    class Meta:
        model = TaxRate
        fields = ["id", "name", "percentage"]


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "display_order", "is_active"]


class PortionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Portion
        fields = ["id", "name", "price"]


class MenuItemSerializer(serializers.ModelSerializer):
    portions = PortionSerializer(many=True, read_only=True)

    class Meta:
        model = MenuItem
        fields = ["id", "category", "tax_rate", "name", "price", "is_veg",
                  "is_available", "portions"]