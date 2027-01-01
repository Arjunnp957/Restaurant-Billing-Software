from django.contrib import admin

from .models import Category, MenuItem, Portion, TaxRate


class PortionInline(admin.TabularInline):
    model = Portion
    extra = 0


@admin.register(MenuItem)
class MenuItemAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "price", "tax_rate", "is_available")
    list_filter = ("category", "is_veg", "is_available")
    search_fields = ("name",)
    inlines = [PortionInline]


admin.site.register(Category)
admin.site.register(TaxRate)