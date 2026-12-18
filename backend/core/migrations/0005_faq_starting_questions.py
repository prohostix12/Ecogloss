from django.db import migrations

# The questions the site showed before FAQs could be edited, so the store looks the same after this update
START = [
    ("What makes EcoGloss different?", "EcoGloss car shampoos are formulated with premium pH-balanced ingredients that safely clean all paint types while protecting ceramic coatings and wax finishes. Our eco-friendly, biodegradable formula delivers professional results without harming the environment."),
    ("How do I use EcoGloss shampoo?", "Add the recommended amount to a bucket of water, or dilute in a foam cannon. Rinse the vehicle first, wash panel by panel from top to bottom, then rinse thoroughly and dry with a clean microfibre towel."),
    ("Is it safe for all car finishes?", "Yes. EcoGloss is pH-balanced and safe on paint, clear coat, ceramic coatings, wax and sealants, as well as glass, trim and wheels."),
    ("How much product should I use per wash?", "Our concentrated formula goes a long way: roughly 30 ml (two capfuls) in a 10 L bucket. For foam cannons use 30–50 ml topped up with water."),
    ("Can it be used with foam cannons?", "Absolutely. EcoGloss produces thick, clinging foam with foam cannons, and works just as well with wash mitts or the traditional bucket method."),
]


def add(apps, schema_editor):
    FAQ = apps.get_model("core", "FAQ")
    if not FAQ.objects.exists():
        FAQ.objects.bulk_create(FAQ(question=q, answer=a, position=n) for n, (q, a) in enumerate(START, start=1))


class Migration(migrations.Migration):
    dependencies = [("core", "0004_faq")]
    operations = [migrations.RunPython(add, migrations.RunPython.noop)]
