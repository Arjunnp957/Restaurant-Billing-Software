from django.conf import settings
from rest_framework import serializers

from orders.models import Order

from .models import Bill, BillItem, Payment


class BillItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = BillItem
        fields = ["name", "quantity", "unit_price", "tax_percentage", "amount"]


class PaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = ["method", "amount"]


class BillSerializer(serializers.ModelSerializer):
    items = BillItemSerializer(many=True, read_only=True)
    payments = PaymentSerializer(many=True, read_only=True)
    table = serializers.CharField(source="order.table.number", read_only=True)
    restaurant = serializers.SerializerMethodField()

    class Meta:
        model = Bill
        fields = ["id", "restaurant", "number", "order", "table", "items", "subtotal",
                  "cgst", "sgst", "round_off", "total", "status", "payments", "created_at"]

    def get_restaurant(self, bill):
        return settings.RESTAURANT


class CreateBillSerializer(serializers.Serializer):
    order = serializers.PrimaryKeyRelatedField(queryset=Order.objects.all())


class PaySerializer(serializers.Serializer):
    payments = PaymentSerializer(many=True, allow_empty=False)