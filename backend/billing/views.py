from datetime import datetime, time, timedelta

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.generics import get_object_or_404
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import has_role

from .models import Bill, BillItem, Payment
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


def money(value):
    return f"{value or 0:.2f}"


class DailyReportView(APIView):
    permission_classes = [has_role("cashier", "admin")]

    def get(self, request):
        try:
            day = parse_date(request.query_params.get("date", "")) or timezone.localdate()
        except ValueError:
            raise ValidationError({"date": "Invalid date."})

        start = timezone.make_aware(datetime.combine(day, time.min))
        bills = Bill.objects.filter(created_at__gte=start, created_at__lt=start + timedelta(days=1))
        paid = bills.filter(status=Bill.Status.PAID)

        totals = paid.aggregate(
            subtotal=Sum("subtotal"), cgst=Sum("cgst"), sgst=Sum("sgst"), total=Sum("total")
        )
        payments = (
            Payment.objects.filter(bill__in=paid)
            .values("method").annotate(value=Sum("amount")).order_by("method")
        )
        items = (
            BillItem.objects.filter(bill__in=paid)
            .values("name").annotate(qty=Sum("quantity"), sales=Sum("amount")).order_by("-qty")[:10]
        )

        return Response({
            "date": day,
            "bill_count": paid.count(),
            "unpaid_count": bills.filter(status=Bill.Status.UNPAID).count(),
            **{key: money(value) for key, value in totals.items()},
            "payments": [{"method": p["method"], "amount": money(p["value"])} for p in payments],
            "items": [{"name": i["name"], "qty": i["qty"], "sales": money(i["sales"])} for i in items],
        })