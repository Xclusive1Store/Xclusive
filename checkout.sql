-- XCLUSIVE STORE: COD + UPI ORDER FUNCTION
-- Safe to re-run: no DROP TABLE, DROP FUNCTION, DELETE or TRUNCATE.
-- Uses the existing public.products, public.orders and public.order_items tables.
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
AS $function$
DECLARE
  v_order_id uuid;
  v_order_number text;
  v_method text;
  v_total numeric := 0;
  v_line record;
  v_product public.products%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Please login first'; END IF;
  IF COALESCE(trim(p_customer_name),'')='' OR COALESCE(trim(p_phone),'')='' OR COALESCE(trim(p_address),'')='' THEN
    RAISE EXCEPTION 'Customer name, phone and address are required';
  END IF;
  v_method := upper(trim(COALESCE(p_payment_method,'COD')));
  IF v_method NOT IN ('COD','UPI') THEN RAISE EXCEPTION 'Invalid payment method'; END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items)<>'array' OR jsonb_array_length(p_items)=0 THEN
    RAISE EXCEPTION 'Cart is empty';
  END IF;
  -- Validate every cart row before locking products.
  FOR v_line IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    IF COALESCE(v_line.value->>'product_id',v_line.value->>'id') IS NULL THEN RAISE EXCEPTION 'Product ID missing'; END IF;
    IF COALESCE(v_line.value->>'quantity','') !~ '^[0-9]+$' THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
    IF (v_line.value->>'quantity')::integer < 1 OR (v_line.value->>'quantity')::integer > 100 THEN RAISE EXCEPTION 'Invalid quantity'; END IF;
    PERFORM COALESCE(v_line.value->>'product_id',v_line.value->>'id')::uuid;
  END LOOP;
  -- Group duplicate product rows, lock products in stable order and calculate DB-side total.
  FOR v_line IN
    SELECT COALESCE(value->>'product_id',value->>'id')::uuid AS product_id,
           SUM((value->>'quantity')::integer)::integer AS quantity
    FROM jsonb_array_elements(p_items)
    GROUP BY COALESCE(value->>'product_id',value->>'id')::uuid
    ORDER BY COALESCE(value->>'product_id',value->>'id')::uuid
  LOOP
    SELECT * INTO v_product FROM public.products
    WHERE id=v_line.product_id AND is_available IS TRUE FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Product unavailable: %',v_line.product_id; END IF;
    IF COALESCE(v_product.is_preorder,false)=false AND COALESCE(v_product.stock,0)<v_line.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for %',v_product.name;
    END IF;
    IF v_product.price IS NULL OR v_product.price<0 THEN RAISE EXCEPTION 'Invalid product price'; END IF;
    v_total := v_total + (v_product.price*v_line.quantity);
  END LOOP;
  v_order_number := 'XS-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,12));
  INSERT INTO public.orders(order_number,customer_id,customer_name,phone,address,city,state,pincode,payment_method,payment_status,order_status,subtotal,shipping_charge,total)
  VALUES(v_order_number,auth.uid(),trim(p_customer_name),trim(p_phone),trim(p_address),p_city,p_state,p_pincode,v_method,'Pending','New',v_total,0,v_total)
  RETURNING id INTO v_order_id;
  FOR v_line IN
    SELECT COALESCE(value->>'product_id',value->>'id')::uuid AS product_id,
           SUM((value->>'quantity')::integer)::integer AS quantity
    FROM jsonb_array_elements(p_items)
    GROUP BY COALESCE(value->>'product_id',value->>'id')::uuid
    ORDER BY COALESCE(value->>'product_id',value->>'id')::uuid
  LOOP
    SELECT * INTO v_product FROM public.products WHERE id=v_line.product_id;
    INSERT INTO public.order_items(order_id,product_id,product_name,product_image,price,quantity)
    VALUES(v_order_id,v_product.id,v_product.name,v_product.image_url,v_product.price,v_line.quantity);
    IF COALESCE(v_product.is_preorder,false)=false THEN
      UPDATE public.products SET stock=stock-v_line.quantity,
        is_available=CASE WHEN stock-v_line.quantity<=0 THEN false ELSE true END
      WHERE id=v_product.id;
    END IF;
  END LOOP;
  RETURN v_order_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.create_store_order(text,text,text,text,text,text,jsonb,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_store_order(text,text,text,text,text,text,jsonb,text) TO authenticated;
