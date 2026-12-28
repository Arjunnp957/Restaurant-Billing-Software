from collections import defaultdict
from decimal import ROUND_HALF_UP, Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from orders.models import Order
from tables.models import Table

from .models import Bill, BillCounter, BillItem

PAISA = Decimal("0.01")


def next_bill_number():
    today = timezone.localdate()
    start = today.year if today.month >= 4 else today.year - 1
    year = f"{start % 100:02d}{(start + 1) % 100:02d}"
    counter, _ = BillCounter.objects.select_for_update().get_or_create(financial_year=year)
    counter.last_number += 1
    counter.save()
    return f"{year}/{counter.last_number:06d}"


@transaction.atomic
def create_bill(order, user):
    # Lock the table first, so a waiter can't add items while we bill
    if order.table_id:
        Table.objects.select_for_update().get(pk=order.table_id)
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status != Order.Status.OPEN:
        raise ValidationError({"order": "This order is not open."})

    # Combine repeated items into one line
    lines = defaultdict(int)
    for item in order.items.exclude(status="cancelled").select_related("menu_item__tax_rate"):
        key = (item.menu_item.name, item.unit_price, item.menu_item.tax_rate.percentage)
        lines[key] += item.quantity
    if not lines:
        raise ValidationError({"order": "There is nothing to bill."})

    taxable = defaultdict(Decimal)
    for (_, price, rate), quantity in lines.items():
        taxable[rate] += price * quantity

    subtotal = sum(taxable.values())
    # CGST and SGST are each half of the rate
    half_tax = sum(
        (amount * rate / 200).quantize(PAISA, ROUND_HALF_UP)
        for rate, amount in taxable.items()
    )
    exact = subtotal + half_tax * 2
    total = exact.quantize(Decimal("1"), ROUND_HALF_UP)

    bill = Bill.objects.create(
        number=next_bill_number(), order=order, created_by=user,
        subtotal=subtotal, cgst=half_tax, sgst=half_tax,
        round_off=total - exact, total=total,
    )
    for (name, price, rate), quantity in lines.items():
        BillItem.objects.create(
            bill=bill, name=name, quantity=quantity, unit_price=price,
            tax_percentage=rate, amount=price * quantity,
        )
    order.status = Order.Status.BILLED
    order.save(update_fields=["status"])
    return bill