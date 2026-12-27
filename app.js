/* Xclusive Store frontend. Supabase auth session persistence is handled by supabase-js. */
(() => {
  'use strict';
  const db = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  const $ = id => document.getElementById(id);
  const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let products = [], categories = [], currentUser = null;
  let cart = [];
  try { cart = JSON.parse(localStorage.getItem('xs_cart') || '[]'); if (!Array.isArray(cart)) cart = []; } catch { cart = []; }
  let authBusy = false;
  const setMessage = (id, text, isError = false) => { const el = $(id); if (el) { el.textContent = text; el.style.color = isError ? '#ff9b9b' : ''; } };
  const setBusy = (button, busy, busyText, normalText) => { if (!button) return; button.disabled = busy; button.textContent = busy ? busyText : normalText; };

  async function refreshAuth() {
    const { data, error } = await db.auth.getSession();
    if (error) console.warn('Session check:', error.message);
    applyAuth(data?.session?.user || null);
  }
  function applyAuth(user) {
    currentUser = user;
    $('auth-view').hidden = !!user;
    $('signed-in-view').hidden = !user;
    if (user) {
      $('welcome-user').textContent = `Signed in as ${user.email || 'customer'}`;
      setMessage('login-message', 'Login successful! Welcome back.');
      loadProfile(); loadOrders();
    } else {
      $('welcome-user').textContent = '';
      $('my-orders').innerHTML = '<p class="muted">Sign in to view your orders.</p>';
    }
  }
  db.auth.onAuthStateChange((_event, session) => {
    // Avoid making Supabase calls directly inside the auth callback.
    queueMicrotask(() => applyAuth(session?.user || null));
  });

  $('signup-form').addEventListener('submit', async e => {
    e.preventDefault();
    if (authBusy) return;
    const name = $('auth-name').value.trim(), phone = $('auth-phone').value.trim();
    const email = $('signup-email').value.trim(), password = $('signup-password').value;
    if (!name || !phone || !email || password.length < 6) return setMessage('signup-message', 'Name, valid email and at least 6-character password are required.', true);
    authBusy = true; setBusy($('signup-btn'), true, 'Creating account…', 'Create account');
    setMessage('signup-message', 'Account creation request sent. Please wait…');
    try {
      const { data, error } = await db.auth.signUp({ email, password, options: { data: { full_name: name, phone } } });
      if (error) throw error;
      if (data.session && data.user) {
        const { error: profileError } = await db.from('profiles').upsert({ id: data.user.id, full_name: name, phone }, { onConflict: 'id' });
        if (profileError) console.warn('Profile save warning:', profileError.message);
        setMessage('signup-message', 'Account created and login successful!');
      } else {
        setMessage('signup-message', 'Account created. Check your email to verify it, then log in.');
      }
    } catch (err) {
      const msg = err?.message || 'Could not create account.';
      setMessage('signup-message', msg, true);
      if (/rate limit|security|seconds|too many requests/i.test(msg)) setMessage('signup-message', 'Security limit reached. Please wait before trying again. This limit is set by Supabase.', true);
    } finally { authBusy = false; setBusy($('signup-btn'), false, '', 'Create account'); }
  });

  $('login-form').addEventListener('submit', async e => {
    e.preventDefault();
    if (authBusy) return;
    const email = $('login-email').value.trim(), password = $('login-password').value;
    if (!email || !password) return setMessage('login-message', 'Enter your email and password.', true);
    authBusy = true; setBusy($('login-btn'), true, 'Signing in…', 'Login');
    setMessage('login-message', 'Login request sent. Please wait…');
    try {
      const { data, error } = await db.auth.signInWithPassword({ email, password });
      if (error) throw error;
      applyAuth(data.user || data.session?.user || null);
      setMessage('login-message', 'Login successful! Welcome back.');
      $('login-form').reset();
    } catch (err) { setMessage('login-message', err?.message || 'Login failed. Please try again.', true); }
    finally { authBusy = false; setBusy($('login-btn'), false, '', 'Login'); }
  });

  async function loadProfile() {
    if (!currentUser) return;
    const { data, error } = await db.from('profiles').select('phone,address,city,state,pincode').eq('id', currentUser.id).maybeSingle();
    if (error) { setMessage('profile-message', error.message, true); return; }
    $('profile-phone').value = data?.phone || currentUser.user_metadata?.phone || '';
    $('profile-address').value = data?.address || '';
    $('profile-city').value = data?.city || '';
    $('profile-state').value = data?.state || '';
    $('profile-pincode').value = data?.pincode || '';
  }
  $('delivery-form').addEventListener('submit', async e => {
    e.preventDefault(); if (!currentUser) return;
    const payload = { id: currentUser.id, phone: $('profile-phone').value.trim(), address: $('profile-address').value.trim(), city: $('profile-city').value.trim(), state: $('profile-state').value.trim(), pincode: $('profile-pincode').value.trim() };
    setMessage('profile-message', 'Saving delivery details…');
    const { error } = await db.from('profiles').upsert(payload, { onConflict: 'id' });
    setMessage('profile-message', error ? error.message : 'Delivery details saved.', !!error);
  });

  $('logout-btn').addEventListener('click', async () => {
    const b = $('logout-btn'); setBusy(b, true, 'Signing out…', 'Logout');
    const { error } = await db.auth.signOut();
    setBusy(b, false, '', 'Logout');
    if (error) alert(error.message); else { applyAuth(null); setMessage('login-message', 'You have been logged out.'); }
  });

  async function loadStore() {
    const [p, c] = await Promise.all([
      db.from('products').select('*').eq('is_available', true).order('created_at', { ascending: false }),
      db.from('categories').select('*').order('name')
    ]);
    if (p.error) { $('products').innerHTML = `<p class="muted">Could not load products: ${esc(p.error.message)}</p>`; return; }
    products = p.data || []; categories = c.data || [];
    $('category-filter').innerHTML = '<option value="">All categories</option>' + categories.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
    $('review-product').innerHTML = '<option value="">Select a product</option>' + products.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
    renderProducts(); renderCart();
  }
  function renderProducts() {
    const term = $('search').value.trim().toLowerCase(), cat = $('category-filter').value;
    const list = products.filter(p => String(p.name || '').toLowerCase().includes(term) && (!cat || p.category_id === cat));
    $('products').innerHTML = list.length ? list.map(p => `<article class="product-card"><div class="product-image-wrap"><img loading="lazy" src="${esc(p.image_url || '')}" alt="${esc(p.name)}" onerror="this.style.opacity='.25';this.alt='Image unavailable'"></div><div class="product-info"><h3>${esc(p.name)}</h3><p class="product-description">${esc(p.description || '')}</p><div class="price-row"><span class="price">${money(p.price)}</span>${p.old_price ? `<span class="old-price">${money(p.old_price)}</span>` : ''}</div><div class="stock">${p.is_preorder ? 'Pre-order available' : (Number(p.stock) > 0 ? `${Number(p.stock)} in stock` : 'Currently out of stock')}</div><div class="product-actions"><button class="button primary" type="button" data-add="${esc(p.id)}" ${(!p.is_preorder && Number(p.stock) <= 0) ? 'disabled' : ''}>Add to cart</button></div></div></article>`).join('') : '<p class="muted">No products found.</p>';
  }
  $('search').addEventListener('input', renderProducts);
  $('category-filter').addEventListener('change', renderProducts);
  $('products').addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) addToCart(b.dataset.add); });
  function saveCart() { localStorage.setItem('xs_cart', JSON.stringify(cart)); }
  function addToCart(id) { const p = products.find(x => x.id === id); if (!p) return; const item = cart.find(x => x.id === id); if (item) item.quantity += 1; else cart.push({ id, quantity: 1 }); saveCart(); renderCart(); }
  function renderCart() {
    const count = cart.reduce((s, x) => s + Number(x.quantity || 0), 0); $('cart-count').textContent = count;
    const rows = cart.map(x => { const p = products.find(z => z.id === x.id); return p ? { ...p, quantity: x.quantity } : null; }).filter(Boolean);
    const total = rows.reduce((s, p) => s + Number(p.price) * p.quantity, 0);
    $('cart-total').textContent = money(total);
    $('cart-items').innerHTML = rows.length ? rows.map(p => `<div class="cart-row"><div><strong>${esc(p.name)}</strong><small>${money(p.price)} each</small></div><div class="qty-controls"><button type="button" data-qty="-1" data-id="${esc(p.id)}" aria-label="Decrease quantity">−</button><span>${p.quantity}</span><button type="button" data-qty="1" data-id="${esc(p.id)}" aria-label="Increase quantity">+</button><button type="button" data-remove="${esc(p.id)}" aria-label="Remove item">Remove</button></div></div>`).join('') : '<p class="muted">Your cart is empty.</p>';
    $('cod-btn').disabled = !rows.length; $('upi-btn').disabled = !rows.length;
  }
  $('cart-items').addEventListener('click', e => { const q = e.target.closest('[data-qty]'), r = e.target.closest('[data-remove]'); if (q) { const x = cart.find(x => x.id === q.dataset.id); if (x) x.quantity = Math.max(1, x.quantity + Number(q.dataset.qty)); } if (r) cart = cart.filter(x => x.id !== r.dataset.remove); saveCart(); renderCart(); });

  async function placeOrder(method) {
    if (!currentUser) { setMessage('checkout-message', 'Please log in before placing an order.', true); $('account-section').scrollIntoView({ behavior: 'smooth' }); return; }
    const items = cart.map(x => ({ product_id: x.id, quantity: x.quantity }));
    if (!items.length) return setMessage('checkout-message', 'Your cart is empty.', true);
    const b = method === 'COD' ? $('cod-btn') : $('upi-btn'); setBusy(b, true, 'Placing order…', method === 'COD' ? 'Place COD order' : 'Place UPI order');
    setMessage('checkout-message', 'Order request sent. Please wait…');
    try {
      const { data: profile } = await db.from('profiles').select('*').eq('id', currentUser.id).maybeSingle();
      const name = profile?.full_name || currentUser.user_metadata?.full_name || currentUser.email;
      const phone = profile?.phone || currentUser.user_metadata?.phone || '';
      const address = profile?.address || '', city = profile?.city || '', state = profile?.state || '', pincode = profile?.pincode || '';
      if (!phone || !address || !city || !state || !pincode) throw new Error('Please complete your delivery details in your account profile before checkout.');
      const { data, error } = await db.rpc('create_store_order', { p_customer_name: name, p_phone: phone, p_address: address, p_city: city, p_state: state, p_pincode: pincode, p_items: items, p_payment_method: method });
      if (error) throw error;
      const orderId = data;
      cart = []; saveCart(); renderCart();
      if (method === 'UPI') {
        setMessage('checkout-message', `Order created (${String(orderId).slice(0,8)}). Opening configured UPI checkout…`);
        location.href = `upi-checkout.html?order=${encodeURIComponent(orderId)}`;
      } else {
        setMessage('checkout-message', `Order placed successfully! Order reference: ${String(orderId).slice(0,8)}.`);
        await loadOrders();
      }
    } catch (err) { setMessage('checkout-message', err?.message || 'Could not place order.', true); }
    finally { setBusy(b, false, '', method === 'COD' ? 'Place COD order' : 'Place UPI order'); }
  }
  $('cod-btn').addEventListener('click', () => placeOrder('COD'));
  $('upi-btn').addEventListener('click', () => placeOrder('UPI'));

  async function loadOrders() {
    if (!currentUser) return;
    const { data, error } = await db.from('orders').select('*').eq('customer_id', currentUser.id).order('created_at', { ascending: false });
    if (error) { $('my-orders').innerHTML = `<p class="muted">Could not load orders: ${esc(error.message)}</p>`; return; }
    $('my-orders').innerHTML = data?.length ? data.map(o => `<div class="order-card"><div class="order-top"><strong>Order ${esc(o.order_number || String(o.id).slice(0,8))}</strong><span class="tag">${esc(o.order_status || 'New')}</span></div><p class="muted">${new Date(o.created_at).toLocaleString('en-IN')} · ${esc(o.payment_method || 'COD')} · Payment: ${esc(o.payment_status || 'Pending')}</p><strong>${money(o.total)}</strong>${o.tracking_number ? `<p class="muted">Tracking: ${esc(o.courier_name || '')} ${esc(o.tracking_number)}</p>` : ''}</div>`).join('') : '<p class="muted">No orders yet.</p>';
  }
  $('refresh-orders').addEventListener('click', loadOrders);
  $('review-form').addEventListener('submit', async e => {
    e.preventDefault(); if (!currentUser) return setMessage('review-message', 'Please log in to submit a review.', true);
    const product_id = $('review-product').value, rating = Number($('review-rating').value), comment = $('review-comment').value.trim();
    if (!product_id) return setMessage('review-message', 'Select a product first.', true);
    setMessage('review-message', 'Submitting review…');
    const customer_name = currentUser.user_metadata?.full_name || currentUser.email || 'Customer';
    const { error } = await db.from('reviews').insert({ product_id, customer_id: currentUser.id, customer_name, rating, comment });
    setMessage('review-message', error ? error.message : 'Review submitted successfully.', !!error);
    if (!error) $('review-form').reset();
  });

  refreshAuth(); loadStore();
})();
