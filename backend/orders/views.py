from django.db import transaction
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.generics import get_object_or_404
from rest_framework.response import Response

from accounts.permissions import has_role

from .models import Order, OrderItem
from .serializers import OrderItemSerializer, OrderSerializer

# (current status, new status): roles allowed to make the change
TRANSITIONS = {
    ("pending", "preparing"): ["kitchen", "admin"],
    ("preparing", "ready"): ["kitchen", "admin"],
    ("ready", "served"): ["waiter", "cashier", "admin"],
    ("pending", "cancelled"): ["cashier", "admin"],
}


class OrderViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin,
                   mixins.CreateModelMixin, viewsets.GenericViewSet):
    queryset = Order.objects.filter(status="open").prefetch_related("items__menu_item")
    serializer_class = OrderSerializer

    def get_permissions(self):
        if self.action == "create":
            return [has_role("waiter", "cashier", "admin")()]
        return super().get_permissions()

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class OrderItemViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    queryset = (
        OrderItem.objects.filter(order__status__in=["open","billed"],
                                 status__in=["pending", "preparing", "ready"])
        .select_related("menu_item", "order__table")
        .order_by("created_at")
    )
    serializer_class = OrderItemSerializer

    @action(detail=True, methods=["post"], url_path="status")
    @transaction.atomic
    def set_status(self, request, pk=None):
        item = get_object_or_404(self.get_queryset().select_for_update(), pk=pk)
        new_status = request.data.get("status")
        allowed = TRANSITIONS.get((item.status, str(new_status)))
        if allowed is None:
            raise ValidationError({"status": "This change is not allowed."})
        if request.user.role not in allowed:
            raise PermissionDenied()
        if new_status == "cancelled" and item.order.status != "open":
            raise ValidationError({"status": "This order is already billed."})
        item.status = new_status
        item.save(update_fields=["status"])
        return Response(self.get_serializer(item).data)