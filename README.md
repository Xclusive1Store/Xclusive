# XCLUSIVE STORE — Store Pre-Booking Website

A responsive storefront and admin starter project for **reserve online, pay at store**. This project deliberately contains no payment gateway, UPI, QR, online checkout, or payment collection flow.

## Important setup before launch
1. The three requested colour numbers (42, 17, 25) do not identify HEX values without your original colour chart. The current CSS uses temporary editable placeholders (`--bg`, `--line`, `--image`). Replace them only after confirming your HEX codes.
2. The supplied Supabase URL is configured. Add your **Supabase Publishable key** in `assets/js/config.js`. Never use a service-role/secret key in frontend files.
3. Review the actual legacy table columns and RLS policies in your Supabase project before running SQL. Migrations are additive and do not reset legacy tables.
4. This is a static frontend. Supabase auth, database, storage and RLS must be configured in your own project for live functionality.

## Run locally
Use a local static server (ES modules do not reliably work from `file://`):
- VS Code: install/use Live Server and open `index.html`.
- Or run `python -m http.server 8000` from this folder and visit `http://localhost:8000`.

## Supabase setup
1. Open the Supabase project: https://xkdwvrnfahsowcuzcnic.supabase.co
2. In Project Settings → API, copy the **Publishable key** (or legacy anon public key if your project still labels it that way).
3. Paste it into `SUPABASE_PUBLISHABLE_KEY` in `assets/js/config.js`.
4. Open SQL Editor. Inspect your existing schema and policies first.
5. Run `database/migrations.sql`. This creates `bookings`, `booking_items`, and secure admin helper/policies without dropping old data.
6. Review and apply `database/rls-policies.sql` after checking whether your profiles table uses the expected `id` column.
7. Ensure `products` has the columns documented in `database/schema.sql`; adapt queries/migration safely if your actual schema differs.
8. Create a Storage bucket named `product-images`. Set public read only if product images are intended to be public. Apply admin-only insert/update/delete policies from `database/rls-policies.sql`.
9. Create an admin user through Supabase Authentication. Then insert that user's auth UUID into `public.admin_users` from the SQL Editor:
   `insert into public.admin_users(user_id) values ('AUTH-USER-UUID-HERE');`
   Never let customers self-assign admin access.
10. Test with separate customer and admin accounts.

## Authentication and privacy
Supabase Auth uses email + password and browser-local persisted sessions. Sessions are stored per browser profile/device by Supabase Auth; they are not intentionally shared across devices. Customer email addresses are not rendered in public catalogue or booking cards. RLS policies restrict customer booking reads to their own rows and admin access to authorized admin users.

## Pre-booking flow
Customers add products to a browser cart, sign in, submit name/phone/pickup details, and create a booking with status `New`. Admins can update status to `Confirmed`, `Ready for Pickup`, `Completed`, or `Cancelled`. Payment is collected at the physical store only.

## Deployment
### GitHub Pages
1. Create a GitHub repository and upload the contents of this project (not the containing parent folder).
2. In repository Settings → Pages, choose Deploy from a branch.
3. Select `main` and `/ (root)`, then Save.
4. Wait for the published URL. Ensure Supabase Auth → URL Configuration includes the deployed site URL and any redirect URLs required by your setup.
5. GitHub Pages is static hosting; it does not run server-side code. Supabase enforces database access.

### Other static hosting
Upload the project folder contents to your static host's document root. Configure Supabase Auth allowed URLs for that domain.

## Upload limits
The starter limit is 10 MB in `assets/js/config.js`. The 50 MB option is intentionally not enabled. Raise it only after checking the Supabase project plan, Storage bucket/file limits, and any proxy/host limits. For larger uploads, use resumable/TUS uploads and server-side validation.

## Files
- Customer pages: `index.html`, `products.html`, `product-details.html`, `cart.html`, `prebook.html`, `bookings.html`, `profile.html`, `login.html`, `signup.html`, `contact.html`
- Admin pages: `admin-login.html`, `admin.html`, `admin-products.html`, `admin-bookings.html`, `admin-settings.html`
- Frontend modules: `assets/js/`
- Styles: `assets/css/`
- Database SQL: `database/`

## Verification status and known limitations
Local static source/path checks can be performed, but this archive has **not** been connected to your Supabase project or tested against its live schema. Live signup/login, RLS, product reads, storage uploads, booking creation and admin updates require configuration and end-to-end testing. The admin product/category fields assume the schema described in `database/schema.sql`; reconcile with the real database before production. The product upload progress currently reports completion after the upload call returns (not byte-by-byte transfer progress). Booking creation and item insertion are two requests; for production-grade atomicity, use a transaction-backed RPC after validating stock and price server-side. The cart price is a display snapshot and must not be trusted for final pricing without server-side validation.
