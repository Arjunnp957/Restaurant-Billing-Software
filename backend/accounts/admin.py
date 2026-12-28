from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import User


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    list_display = ("username", "first_name", "role", "is_active")
    fieldsets = UserAdmin.fieldsets + (("Restaurant", {"fields": ("role",)}),)
    add_fieldsets = UserAdmin.add_fieldsets + (("Restaurant", {"fields": ("role",)}),)