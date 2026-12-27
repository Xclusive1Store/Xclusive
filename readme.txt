XCLUSIVE STORE — COMPLETE PROJECT

FILES INCLUDED
- index.html / style.css / app.js: customer storefront, account, cart, checkout, orders and reviews
- admin.html / admin.js: admin login, products, order management, manual payment verification, returns
- upi-admin.html / upi-admin.js: admin-only UPI ID, payee and QR settings
- upi-checkout.html / upi-checkout.js: store UPI details page
- UPI.html: legacy redirect to the configured UPI page
- config.js: existing Supabase project URL and publishable key
- checkout.sql: COD + UPI order RPC (8 parameters)
- upi-setup.sql: payment settings table/bucket/policies setup
- style.css: shared responsive theme
- DEPLOYMENT-CHECKLIST.txt: deployment and test instructions

IMPORTANT CONFIGURATION
config.js contains the Supabase project URL and publishable/anon key. These are intended for a browser app. NEVER put a Supabase service_role key or secret key in this repository.

DEPLOYMENT
1. Back up/download the current GitHub repository before replacing files.
2. Upload all files from this ZIP to the ROOT of the existing Xclusive repository (same folder as index.html).
3. Keep the repository path and filename capitalization unchanged.
4. Do not run SQL just because it is included. The order function was already reported successful in the conversation. checkout.sql is supplied as a corrected reference/update script. Run only if you intentionally need to update the function.
5. upi-setup.sql is the UPI database/storage setup. If already run successfully, do not rerun unnecessarily.

AUTHENTICATION
Each customer creates their own Supabase Auth account using their own email/password. Admin access is separate and is controlled by the admin_users table. The project owner's dashboard login does not automatically create a customer account. Supabase email confirmation settings may require the customer to verify their email before logging in.

PAYMENTS
UPI is a manual-verification flow. The website creates an order with payment_status Pending, displays the configured UPI ID/QR and an app intent. Admin must independently confirm receipt in the merchant UPI/bank account before changing payment status to Paid. This static GitHub Pages site does not receive authoritative UPI payment callbacks and does not automatically verify payments.

BEFORE REAL CUSTOMER LAUNCH
Test customer signup/confirmation/login/logout, admin login, product listing, image upload, COD order, UPI order, QR display, stock changes, customer order history, manual payment status update, mobile layout, and RLS policies. Test with low-value/test data first. This ZIP has not been connected to or tested against the live Supabase project from here; successful file generation is not a live production certification.
