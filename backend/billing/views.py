from django.db import transaction
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.generics import get_object_or_404
from rest_framework.response import Response

from accounts.permissions import has_role

from .models import Bill, Payment
from .serializers import BillSerializer, CreateBillSerializer, PaySerializer
from .services import create_bill


class BillViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    queryset = (
        Bill.objects.select_related("order__table")
        .prefetch_related("items", "payments")
        .order_by("-id")
    )
    serializer_class = BillSerializer
    permission_classes = [has_role("cashier", "admin")]

    def get_queryset(self):
        queryset = super().get_queryset()
        status = self.request.query_params.get("status")
        return queryset.filter(status=status) if status else queryset

    def create(self, request):
        data = CreateBillSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        bill = create_bill(data.validated_data["order"], request.user)
        return Response(BillSerializer(bill).data, status=201)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def pay(self, request, pk=None):
        bill = get_object_or_404(Bill.objects.select_for_update(), pk=pk)
        if bill.status == Bill.Status.PAID:
            raise ValidationError({"bill": "This bill is already paid."})
        data = PaySerializer(data=request.data)
        data.is_valid(raise_exception=True)
        payments = data.validated_data["payments"]
        if sum(p["amount"] for p in payments) != bill.total:
            raise ValidationError({"payments": f"Payments must add up to {bill.total}."})
        for payment in payments:
            Payment.objects.create(bill=bill, **payment)
        bill.status = Bill.Status.PAID
        bill.save(update_fields=["status"])
        return Response(BillSerializer(bill).data)