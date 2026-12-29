-- Supplemental policy checklist / examples. Review existing policies before applying.
-- Ensure profiles are private: customers may read/update only their own profile.
alter table if exists public.profiles enable row level security;
do $$ begin
 if to_regclass('public.profiles') is not null then
  execute 'drop policy if exists "profile owner read" on public.profiles';
  execute 'create policy "profile owner read" on public.profiles for select to authenticated using (id = auth.uid())';
  execute 'drop policy if exists "profile owner update" on public.profiles';
  execute 'create policy "profile owner update" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid())';
 end if;
end $$;
-- Never grant customers access to admin_users rows other than the minimal self-check policy.
-- Public product browsing can use SELECT for anon/authenticated only if the products table contains no private fields.
-- Storage: create a bucket named product-images. Public read is suitable for public catalogue images.
-- Restrict uploads/deletes to admins with Storage policies; sample:
-- create policy "admin product image upload" on storage.objects for insert to authenticated
-- with check (bucket_id='product-images' and public.is_store_admin());
-- create policy "admin product image update" on storage.objects for update to authenticated
-- using (bucket_id='product-images' and public.is_store_admin());
-- create policy "admin product image delete" on storage.objects for delete to authenticated
-- using (bucket_id='product-images' and public.is_store_admin());
