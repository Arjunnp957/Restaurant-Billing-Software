from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from menu.views import CategoryViewSet, MenuItemViewSet, TaxRateViewSet

router = DefaultRouter()
router.register("tax-rates", TaxRateViewSet)
router.register("categories", CategoryViewSet)
router.register("menu-items", MenuItemViewSet)

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/token/", TokenObtainPairView.as_view()),
    path("api/token/refresh/", TokenRefreshView.as_view()),
    path("api/", include(router.urls)),
]