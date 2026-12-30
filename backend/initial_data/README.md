# Initial catalogue

`catalogue.json` and `media/` are the shop's categories, products, product images, FAQs and site settings, exported
from the local database. The hosted server loads them once, the first time it starts with an empty database
(`python manage.py load_catalogue`). No customer accounts, orders or messages are in here.

After that, manage products in the admin on the live site. To re-export from your local database (from `backend/`):

```bash
python -X utf8 manage.py dumpdata store.Category store.Product store.ProductImage core.SiteSettings core.FAQ core.SiteContent --indent 1 -o initial_data/catalogue.json
```

then copy each image named in it from `media/` to `initial_data/media/`, keeping its folder.
