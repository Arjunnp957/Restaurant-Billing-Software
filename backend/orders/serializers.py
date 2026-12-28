from django.db import transaction
from rest_framework import serializers

from menu.models import MenuItem
from tables.models import Table

from .models import Order, OrderItem


class OrderItemSerializer(serializers.ModelSerializer):
    menu_item = serializers.PrimaryKeyRelatedField(
        queryset=MenuItem.objects.filter(is_available=True, category__is_active=True)
    )
    name = serializers.CharField(source="menu_item.name", read_only=True)
    table = serializers.CharField(source="order.table.number", read_only=True)

    class Meta:
        model = OrderItem
        fields = ["id", "order", "table", "menu_item", "name", "quantity",
                  "unit_price", "note", "status", "created_at"]
        read_only_fields = ["order", "unit_price", "status", "created_at"]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, allow_empty=False)

    class Meta:
        model = Order
        fields = ["id", "order_type", "table", "status", "created_by", "created_at", "items"]
        read_only_fields = ["status", "created_by", "created_at"]
        extra_kwargs = {"table": {"queryset": Table.objects.filter(is_active=True)}}

    def validate(self, data):
        order_type = data.get("order_type", Order.Type.DINE_IN)
        if order_type == Order.Type.DINE_IN and not data.get("table"):
            raise serializers.ValidationError({"table": "Select a table."})
        if order_type == Order.Type.TAKEAWAY and data.get("table"):
            raise serializers.ValidationError({"table": "Takeaway has no table."})
        return data

    @transaction.atomic
    def create(self, data):
        items = data.pop("items")
        table = data.get("table")
        order = None
        if table:
            # Lock the table so two waiters can't open two orders for it
            Table.objects.select_for_update().get(pk=table.pk)
            order = Order.objects.filter(table=table, status=Order.Status.OPEN).first()
        if order is None:
            order = Order.objects.create(**data)
        for item in items:
            OrderItem.objects.create(order=order, unit_price=item["menu_item"].price, **item)
        return order