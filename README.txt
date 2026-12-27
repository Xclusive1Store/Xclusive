Xclusive Store UI + Auth update (3 files)

Replace ONLY these existing repository-root files:
- index.html
- app.js
- style.css

Keep the existing config.js, admin.html, admin.js, UPI files, and SQL files unchanged.
Upload these three files directly into the Xclusive repository root and commit.

IMPORTANT CHECKOUT NOTE:
The current database schema in the project requires the customer's phone and delivery address fields to exist in public.profiles before checkout. This frontend uses the existing profiles fields: full_name, phone, address, city, state, pincode. It does not add or change database schema.

Auth notes:
- Supabase JS persists sessions with persistSession=true and autoRefreshToken=true.
- Signed-in users see the account status and Logout instead of the login/signup forms.
- The 20-second / rate limit is controlled by Supabase security settings; this update does not bypass it. It prevents repeated button clicks while a request is running and displays clear status messages.
- If email confirmation is enabled in Supabase, the user must verify email before signing in.

Test after deploy: signup, email verification if enabled, login, refresh page (session remains), logout, product cards, cart. Test checkout only after the profile has complete delivery details and the existing create_store_order RPC is installed.
