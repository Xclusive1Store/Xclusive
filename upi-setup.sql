-- =====================================
-- XCLUSIVE STORE - UPI PAYMENT SETUP
-- =====================================

-- 1. UPI Settings table
CREATE TABLE IF NOT EXISTS public.payment_settings (
    id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id = TRUE),
    upi_id TEXT,
    payee_name TEXT,
    qr_image_url TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create default settings row
INSERT INTO public.payment_settings (id)
VALUES (TRUE)
ON CONFLICT (id) DO NOTHING;

-- 2. Enable RLS
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;

-- 3. Anyone can view UPI details at checkout
DROP POLICY IF EXISTS "Public can view payment settings"
ON public.payment_settings;

CREATE POLICY "Public can view payment settings"
ON public.payment_settings
FOR SELECT
TO anon, authenticated
USING (TRUE);

-- 4. Only admin can change UPI details
DROP POLICY IF EXISTS "Admin can manage payment settings"
ON public.payment_settings;

CREATE POLICY "Admin can manage payment settings"
ON public.payment_settings
FOR ALL
TO authenticated
USING (public.is_admin())
WITH CHECK (public.is_admin());

-- =====================================
-- STORAGE BUCKET FOR UPI QR
-- =====================================

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'payment-qr',
    'payment-qr',
    TRUE,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id)
DO UPDATE SET
    public = TRUE,
    file_size_limit = 5242880,
    allowed_mime_types =
    ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- 5. Customers can view QR image
DROP POLICY IF EXISTS "Public can view payment QR"
ON storage.objects;

CREATE POLICY "Public can view payment QR"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (bucket_id = 'payment-qr');

-- 6. Only admin can upload QR
DROP POLICY IF EXISTS "Admin can upload payment QR"
ON storage.objects;

CREATE POLICY "Admin can upload payment QR"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'payment-qr'
    AND public.is_admin()
);

-- 7. Only admin can update QR
DROP POLICY IF EXISTS "Admin can update payment QR"
ON storage.objects;

CREATE POLICY "Admin can update payment QR"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
    bucket_id = 'payment-qr'
    AND public.is_admin()
)
WITH CHECK (
    bucket_id = 'payment-qr'
    AND public.is_admin()
);

-- 8. Only admin can delete QR
DROP POLICY IF EXISTS "Admin can delete payment QR"
ON storage.objects;

CREATE POLICY "Admin can delete payment QR"
ON storage.objects
FOR DELETE
TO authenticated
USING (
    bucket_id = 'payment-qr'
    AND public.is_admin()
);

-- =====================================
-- SETUP COMPLETE
-- =====================================