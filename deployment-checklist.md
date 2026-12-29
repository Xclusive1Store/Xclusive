# Deployment checklist

- [ ] Confirm HEX codes for background, border, image container.
- [ ] Add Supabase Publishable key to config.js.
- [ ] Inspect current table columns and policies.
- [ ] Run additive migration in a reviewed maintenance window.
- [ ] Create `product-images` bucket and admin-only write policies.
- [ ] Provision at least one trusted admin UUID.
- [ ] Test signup, login, session persistence, logout.
- [ ] Test customer cannot read another customer's bookings.
- [ ] Test non-admin cannot enter admin pages or mutate products/bookings.
- [ ] Test upload size limits and image rendering.
- [ ] Test mobile layouts and keyboard accessibility.
