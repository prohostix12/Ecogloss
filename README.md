# EcoGloss store

React (Vite + Tailwind) storefront + Django REST Framework API, styled after https://ecogloss.vercel.app/
(Inter, `#F5F5F3` canvas, `#8BC34A` accent, `#1a1a1a` footer).

## Run it

```bash
# 1. API  (http://localhost:8000)
cd backend
python -m venv .venv && .venv\Scripts\activate      # Windows; use source .venv/bin/activate elsewhere
pip install -r requirements.txt
python manage.py migrate
python manage.py seed                # demo catalogue using the client images in seed_assets/
python manage.py createsuperuser     # optional: manage products/orders at /admin
python manage.py runserver

# 2. Storefront  (http://localhost:5173, proxies /api and /media to Django)
cd frontend
npm install
npm run dev
```

## Deploy

The storefront goes on **Vercel**, the API on **Render** (config in `render.yaml`), product images on **Cloudinary**.

1. **Cloudinary** (free): sign up, then copy the `cloudinary://…` API environment variable from the dashboard.
2. **Render**: New > Blueprint > pick this repo. Fill in `CLOUDINARY_URL`, an admin username, email and password,
   and leave `CORS_ALLOWED_ORIGINS` blank for now. On first start it loads the catalogue from
   `backend/initial_data/`. Note the address, e.g. `https://ecogloss-api.onrender.com`.
3. **Vercel**: Add New > Project > import this repo. Root Directory `frontend` (Vite is detected), and add the
   environment variable `VITE_API_URL` = `https://<your-render-address>/api`. Deploy.
4. Back in Render, set `CORS_ALLOWED_ORIGINS` to your Vercel address (e.g. `https://your-shop.vercel.app`, no
   trailing slash; separate several with commas) and save; it redeploys.

Every push to `main` then redeploys both. Payment and SMS keys from `backend/.env.example` go in Render's
Environment tab; Razorpay's webhook address becomes `https://<your-render-address>/api/orders/razorpay-webhook/`.

## API
| Method | Path | Notes |
|---|---|---|
| GET | `/api/products/` | `?category__slug=`, `?is_featured=true`, `?search=`, `?ordering=price\|-price\|name`, paginated |
| GET | `/api/products/<slug>/` | detail with gallery, features, stock |
| GET | `/api/categories/` | |
| POST | `/api/auth/register/code/` | sign-up step 1 when `PHONE_VERIFICATION=1`: checks the details and texts a code |
| POST | `/api/auth/register/` · `/login/` · `/refresh/` | JWT (email + password); register also needs `phone`, and `code` when `PHONE_VERIFICATION=1` |
| GET/PATCH | `/api/auth/me/` | |
| POST | `/api/orders/` | guest or signed-in checkout; prices/stock/shipping computed server-side |
| GET | `/api/orders/`, `/api/orders/<id>/` | signed-in user's own orders |

## Admin panel
Open **http://localhost:5173/admin** and sign in with a staff account (create one with `python manage.py createsuperuser`,
or promote a customer from *Admin > Customers*). Staff also get an "Admin panel" link on their Account page.

| Section | What you can do |
|---|---|
| Dashboard | revenue, orders, customers, 14-day revenue chart, orders by status, recent orders, low-stock alerts |
| Products | add / edit / delete, upload & remove images, price, sale price, stock, show/hide, feature, position in the store (drag, arrows or a number) and photo order |
| Categories | add, rename, delete (only when empty) |
| Orders | filter & search, view details, change status (cancelling returns stock) |
| Delivery areas | search all Indian PIN codes by number, range, district or state; block or unblock delivery for one, several or a whole area; add a missing code |
| Customers | search, suspend / reactivate, grant admin (superusers only) |
| Website content | every word and picture on the site: logos, tab title & icon, menu, home banner, video, about / contact / shipping pages, footer, sign-in window, and text pages such as Terms and Privacy (add your own). Upload pictures and videos, reorder lists, restore any field or section to the original. Defaults live in `frontend/src/content/schema.js` |
| Messages | contact-form inbox: read/unread, reply by email, delete |
| Settings | shipping rate, free-shipping threshold, contact email / phone / hours (live on the storefront) |

The admin API lives under `/api/admin/` (staff-only, JWT). Django's built-in `/admin/` is still available as a fallback.

## Structure
`backend/{config,store,accounts,orders}` · `frontend/src/{components,pages,context,lib}`

## PIN codes
`orders/data/pincodes.txt` holds every PIN code from India Post's directory and GeoNames. To refresh it, download the *All India Pincode Directory* CSV from data.gov.in and https://download.geonames.org/export/zip/IN.zip, then run `python manage.py update_pincodes <csv> <zip>` and restart.

## Before launch
- **Mobile verification:** off for now (`PHONE_VERIFICATION=0`): sign-up checks the number is a valid Indian mobile not used by another account, but sends no SMS. To switch it on, set an SMS provider (`SMS_PROVIDER`, see `accounts/sms.py`) and `PHONE_VERIFICATION=1` in `backend/.env`, then restart the backend.
- **Online payments:** copy `backend/.env.example` to `backend/.env` and add your Razorpay keys and webhook secret. Without keys, development shows a pretend payment and a live site (`DJANGO_DEBUG=0`) offers cash on delivery only. Run `python manage.py release_unpaid_orders` every few minutes to free stock held by abandoned payments.
- **Current location at checkout:** browsers only allow it on `https://` sites (and localhost). Set `GOOGLE_MAPS_KEY`, or `GEOCODER_USER_AGENT` to keep using OpenStreetMap. Mention it in the privacy policy.
- **SMS:** sign-up texts a code to the customer's mobile. In development it is printed in the backend window. Live, set `SMS_PROVIDER=twilio` with `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`, or add another provider in `accounts/sms.py`. Without one, sign-up is refused when `DJANGO_DEBUG=0`. `SMS_DAILY_LIMIT` (300) caps the bill.
- Behind a proxy or load balancer, set `NUM_PROXIES` to how many there are, so request limits count each visitor separately.
- Replace placeholder product names/prices/copy (`store/management/commands/seed.py`, `pages/InfoPage.jsx`) and add the client's real product photos via `/admin`.
- Contact form is not wired to email yet.
- Set `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=0`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`; switch to Postgres and serve media from storage for production.
- Shipping rule (₹4.99, free over ₹50) lives in `orders/serializers.py` and `components/Summary.jsx`.
