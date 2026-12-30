from orders.models import Order


def has_bought(user, product):
    """Has this customer ordered this product? Orders that were cancelled or never paid for don't count."""
    return bool(user and user.is_authenticated) and Order.objects.filter(user=user, items__product=product).exclude(
        status__in=[Order.Status.CANCELLED, Order.Status.AWAITING]
    ).exists()
