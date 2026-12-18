from django.db import migrations, models


def keep_current_order(apps, schema_editor):
    """Start from the order the store showed before positions existed: featured first, then newest."""
    Product = apps.get_model("store", "Product")
    for i, p in enumerate(Product.objects.order_by("-is_featured", "-created_at"), start=1):
        Product.objects.filter(pk=p.pk).update(position=i)


class Migration(migrations.Migration):

    dependencies = [
        ("store", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="product",
            name="position",
            field=models.PositiveIntegerField(db_default=0, db_index=True, default=0, help_text="Order in the store, 1 shows first"),
        ),
        migrations.AlterModelOptions(
            name="product",
            options={"ordering": ["position", "-created_at"]},
        ),
        migrations.RunPython(keep_current_order, migrations.RunPython.noop),
    ]
