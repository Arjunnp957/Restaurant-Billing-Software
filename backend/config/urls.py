from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from orders.views import OrderItemViewSet, OrderViewSet
from tables.views import FloorViewSet, TableViewSet
from menu.views import CategoryViewSet, MenuItemViewSet, TaxRateViewSet
from billing.views import BillViewSet

router = DefaultRouter()
router.register("tax-rates", TaxRateViewSet)
router.register("categories", CategoryViewSet)
router.register("menu-items", MenuItemViewSet)
router.register("floors", FloorViewSet)
router.register("tables", TableViewSet)
router.register("orders", OrderViewSet)
router.register("order-items", OrderItemViewSet)
router.register("bills", BillViewSet)

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/token/", TokenObtainPairView.as_view()),
    path("api/token/refresh/", TokenRefreshView.as_view()),
    path("api/", include(router.urls)),
]