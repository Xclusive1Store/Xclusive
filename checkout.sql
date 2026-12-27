```sql
-- ==========================================
-- XCLUSIVE STORE
-- COD + UPI ORDER FUNCTION
-- ==========================================

DROP FUNCTION IF EXISTS public.create_store_order(
  text,text,text,text,text,text,jsonb
);

CREATE OR REPLACE FUNCTION public.create_store_order(
  p_customer_name text,
  p_phone text,
  p_address text,
  p_city text,
  p_state text,
  p_pincode text,
  p_items jsonb,
  p_payment_method text DEFAULT 'COD'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id uuid;
  v_number text;
  v_item jsonb;
  v_product public.products%ROWTYPE;
  v_qty integer;
  v_subtotal numeric := 0;
  v_total numeric;
  v_shipping numeric := 0;
  v_method text;
BEGIN

  -- LOGIN CHECK
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Please login first';
  END IF;

  -- PAYMENT METHOD CHECK
  v_method := upper(trim(p_payment_method));

  IF v_method NOT IN ('COD','UPI') THEN
    RAISE EXCEPTION 'Invalid payment method';
  END IF;

  -- CUSTOMER DETAILS
  IF p_customer_name IS NULL OR trim(p_customer_name) = ''
     OR p_phone IS NULL OR trim(p_phone) = ''
     OR p_address IS NULL OR trim(p_address) = '' THEN
    RAISE EXCEPTION 'Customer details are required';
  END IF;

  -- CART CHECK
  IF p_items IS NULL
     OR jsonb_typeof(p_items) <> 'array'
     OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cart is empty';
  END IF;

  -- CALCULATE TOTAL AND CHECK STOCK
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP

    IF NOT (v_item ? 'product_id')
       OR NOT (v_item ? 'quantity') THEN
      RAISE EXCEPTION 'Invalid cart item';
    END IF;

    IF (v_item->>'quantity') !~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'Invalid quantity';
    END IF;

    v_qty := (v_item->>'quantity')::integer;

    IF v_qty < 1 OR v_qty > 100 THEN
      RAISE EXCEPTION 'Invalid quantity';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::uuid
    FOR UPDATE;

    IF NOT FOUND OR v_product.is_available IS NOT TRUE THEN
      RAISE EXCEPTION 'Product unavailable';
    END IF;

    IF v_product.is_preorder IS NOT TRUE
       AND v_product.stock < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for %', v_product.name;
    END IF;

    v_subtotal := v_subtotal + (v_product.price * v_qty);

  END LOOP;

  -- TOTAL
  v_total := v_subtotal + v_shipping;

  v_number := 'XS-' ||
    upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));

  -- CREATE ORDER
  INSERT INTO public.orders (
    order_number,
    customer_id,
    customer_name,
    phone,
    address,
    city,
    state,
    pincode,
    payment_method,
    payment_status,
    order_status,
    subtotal,
    shipping_charge,
    total
  )
  VALUES (
    v_number,
    auth.uid(),
    p_customer_name,
    p_phone,
    p_address,
    p_city,
    p_state,
    p_pincode,
    v_method,
    'Pending',
    'New',
    v_subtotal,
    v_shipping,
    v_total
  )
  RETURNING id INTO v_order_id;

  -- INSERT ORDER ITEMS AND UPDATE STOCK
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP

    v_qty := (v_item->>'quantity')::integer;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'product_id')::uuid
    FOR UPDATE;

    INSERT INTO public.order_items (
      order_id,
      product_id,
      product_name,
      product_image,
      price,
      quantity
    )
    VALUES (
      v_order_id,
      v_product.id,
      v_product.name,
      v_product.image_url,
      v_product.price,
      v_qty
    );

    IF v_product.is_preorder IS NOT TRUE THEN

      UPDATE public.products
      SET
        stock = stock - v_qty,
        is_available = CASE
          WHEN stock - v_qty <= 0 THEN false
          ELSE true
        END
      WHERE id = v_product.id;

    END IF;

  END LOOP;

  RETURN v_order_id;

END;
$$;

-- PERMISSIONS
REVOKE ALL ON FUNCTION public.create_store_order(
  text,text,text,text,text,text,jsonb,text
) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_store_order(
  text,text,text,text,text,text