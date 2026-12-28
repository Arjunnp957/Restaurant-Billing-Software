from rest_framework import viewsets

from accounts.permissions import IsAdminOrReadOnly

from .models import Category, MenuItem, TaxRate
from .serializers import CategorySerializer, MenuItemSerializer, TaxRateSerializer


class TaxRateViewSet(viewsets.ModelViewSet):
    queryset = TaxRate.objects.all().order_by("percentage")
    serializer_class = TaxRateSerializer
    permission_classes = [IsAdminOrReadOnly]


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [IsAdminOrReadOnly]


class MenuItemViewSet(viewsets.ModelViewSet):
    queryset = MenuItem.objects.all()
    serializer_class = MenuItemSerializer
    permission_classes = [IsAdminOrReadOnly]