def contains(items, value):
    for item in items:
        if item == value:
            return True
    return False


def common(a, b):
    found = []
    for x in a:
        if contains(b, x):
            found.append(x)
    return found


def restock(orders, stock):
    """Return the ordered items that are in stock."""
    return common(orders, stock)
