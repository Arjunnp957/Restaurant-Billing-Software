from django.db.models import Exists, OuterRef
from rest_framework import viewsets

from orders.models import Order

from .models import Floor, Table
from .serializers import FloorSerializer, TableSerializer


class FloorViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Floor.objects.all().order_by("id")
    serializer_class = FloorSerializer


class TableViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = (
        Table.objects.filter(is_active=True)
        .annotate(occupied=Exists(Order.objects.filter(table=OuterRef("pk"), status="open")))
        .order_by("floor_id", "id")
    )
    serializer_class = TableSerializer