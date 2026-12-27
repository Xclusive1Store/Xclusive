/* Xclusive Store customer application. No secret/service-role key belongs here. */
const db = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

let products = [];
let categories = [];
let cart = [];
try { const saved = JSON.parse(localStorage.getItem('xs_cart') || '[]'); cart = Array.isArray(saved) ? saved : []; }
catch { cart = []; }

const $ = id => document.getElementById(id);
const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');
function message(id, text) { const el=$(id); if(el) el.textContent=text || ''; }
function esc(v) { return String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function persistCart(){ localStorage.setItem('xs_cart', JSON.stringify(cart)); renderCart(); }
function cartItemId(item){ return item.product_id || item.id; }
function cartQuantity(item){ return Number(item.quantity ?? item.qty ?? 1); }
function updateAuthUI(user){
  if($('auth-logged-out')) $('auth-logged-out').hidden=!!user;
  if($('auth-logged-in')) $('auth-logged-in').hidden=!user;
  if(user){
    const label=user.user_metadata?.full_name || user.email || 'Customer';
    message('auth-welcome', `Welcome, ${label}`);
  } else message('auth-welcome','');
}

async function saveProfile(user, name='', phone=''){
  if(!user) return;
  const profile={id:user.id, full_name:name || user.user_metadata?.full_name || '', phone:phone || user.user_metadata?.phone || ''};
  const {error}=await db.from('profiles').upsert(profile,{onConflict:'id'});
  if(error) console.warn('Profile save:',error.message);
}

async function signup(){
  const name=$('auth-name')?.value.trim() || '';
  const phone=$('auth-phone')?.value.trim() || '';
  const email=$('auth-email')?.value.trim() || '';
  const password=$('auth-password')?.value || '';
  if(!name || !email || password.length<6) return message('auth-message','Enter your name, email and a password of at least 6 characters.');
  const {data,error}=await db.auth.signUp({email,password,options:{data:{full_name:name,phone}}});
  if(error) return message('auth-message',error.message);
  if(data.session && data.user){
    await saveProfile(data.user,name,phone); updateAuthUI(data.user); message('auth-message','Account created and logged in.'); await loadMyOrders();
  } else {
    message('auth-message','Account created. Check your email to confirm it, then log in. If confirmation is disabled, you may be logged in automatically.');
  }
}

async function login(){
  const email=$('auth-email')?.value.trim() || '';
  const password=$('auth-password')?.value || '';
  if(!email || !password) return message('auth-message','Enter your email and password.');
  const {data,error}=await db.auth.signInWithPassword({email,password});
  if(error) return message('auth-message',error.message);
  updateAuthUI(data.user); await saveProfile(data.user); await loadMyOrders();
  message('auth-message','Login successful.');
}

async function logout(){
  const {error}=await db.auth.signOut();
  if(error) return message('auth-message',error.message);
  updateAuthUI(null); message('auth-message','Logged out successfully.');
  message('my-orders','Log in to see your orders.');
  if($('upi-payment-box')) $('upi-payment-box').hidden=true;
}

async function loadStore(){
  if(!window.SUPABASE_URL || !window.SUPABASE_ANON_KEY) return message('products','Supabase configuration is missing. Check config.js.');
  const [p,c]=await Promise.all([
    db.from('products').select('*').eq('is_available',true).order('created_at',{ascending:false}),
    db.from('categories').select('*').order('name')
  ]);
  if(p.error){ console.error(p.error); return message('products','Could not load products: '+p.error.message); }
  products=p.data || []; categories=c.data || [];
  const filter=$('category-filter');
  if(filter) filter.innerHTML='<option value="">All Categories</option>'+categories.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
  const reviewSelect=$('review-product');
  if(reviewSelect) reviewSelect.innerHTML='<option value="">Select a product</option>'+products.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
  renderProducts(); renderCart();
}

function renderProducts(){
  const box=$('products'); if(!box) return;
  const term=($('search')?.value || '').toLowerCase();
  const cat=$('category-filter')?.value || '';
  const list=products.filter(p=>String(p.name||'').toLowerCase().includes(term) && (!cat || p.category_id===cat));
  box.innerHTML=list.map(p=>`<article class="product">
    ${p.image_url?`<img src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy">`:''}
    <h3>${esc(p.name)}</h3><p>${esc(p.description||'')}</p><p class="price">${money(p.price)}</p>
    ${p.old_price?`<p class="old-price">${money(p.old_price)}</p>`:''}
    <p>${p.is_preorder?'Pre-order':`Stock: ${Number(p.stock||0)}`}</p>
    <button type="button" ${(!p.is_preorder && Number(p.stock||0)<=0)?'disabled':''} onclick="addToCart('${esc(p.id)}')">Add to Cart</button>
  </article>`).join('') || '<p>No products found.</p>';
}

function addToCart(id){
  const p=products.find(x=>x.id===id); if(!p) return;
  const found=cart.find(x=>cartItemId(x)===id);
  if(found) found.quantity=cartQuantity(found)+1; else cart.push({product_id:id,quantity:1});
  persistCart(); message('checkout-message',`${p.name} added to cart.`);
}
function changeQty(id,delta){
  const item=cart.find(x=>cartItemId(x)===id); if(!item) return;
  item.quantity=cartQuantity(item)+delta;
  if(item.quantity<=0) cart=cart.filter(x=>cartItemId(x)!==id);
  persistCart();
}
function renderCart(){
  const box=$('cart-items'); if(!box) return;
  let total=0,count=0;
  const rows=cart.map(item=>{
    const id=cartItemId(item), qty=cartQuantity(item), p=products.find(x=>x.id===id);
    if(!p) return `<div class="product"><p>Unavailable item</p><button type="button" onclick="changeQty('${esc(id)}',-999)">Remove</button></div>`;
    const line=Number(p.price||0)*qty; total+=line; count+=qty;
    return `<div class="product"><strong>${esc(p.name)}</strong><p>${money(p.price)} × ${qty} = ${money(line)}</p>
      <button type="button" onclick="changeQty('${esc(id)}',-1)">−</button><button type="button" onclick="changeQty('${esc(id)}',1)">+</button><button type="button" onclick="changeQty('${esc(id)}',-999)">Remove</button></div>`;
  });
  box.innerHTML=rows.join('') || '<p>Your cart is empty.</p>';
  message('cart-total','Total: '+money(total)); message('cart-count',String(count));
}

async function getUPISettings(){
  const {data,error}=await db.from('payment_settings').select('upi_id,payee_name,qr_image_url').eq('id',true).maybeSingle();
  if(error) throw new Error('Could not load UPI settings: '+error.message);
  if(!data?.upi_id) throw new Error('UPI has not been configured by the store administrator yet.');
  return data;
}

async function checkout(method='COD'){
  const {data:{user},error:userError}=await db.auth.getUser();
  if(userError || !user){ message('checkout-message','Please create a customer account or log in first.'); $('account')?.scrollIntoView({behavior:'smooth'}); return; }
  const items=cart.map(x=>({product_id:cartItemId(x),quantity:cartQuantity(x)})).filter(x=>x.product_id && Number.isInteger(x.quantity) && x.quantity>0);
  if(!items.length) return message('checkout-message','Your cart is empty.');
  method=String(method).toUpperCase();
  let upi=null;
  if(method==='UPI'){ try{upi=await getUPISettings();}catch(e){return message('checkout-message',e.message);} }
  if(!['COD','UPI'].includes(method)) return message('checkout-message','Invalid payment method.');

  let profile={};
  const pr=await db.from('profiles').select('full_name,phone,address,city,state,pincode').eq('id',user.id).maybeSingle();
  if(!pr.error && pr.data) profile=pr.data;
  const name=prompt('Customer name:',profile.full_name||user.user_metadata?.full_name||''); if(name===null)return;
  const phone=prompt('Phone number:',profile.phone||user.user_metadata?.phone||''); if(phone===null)return;
  const address=prompt('Full delivery address:',profile.address||''); if(address===null)return;
  const city=prompt('City:',profile.city||''); if(city===null)return;
  const state=prompt('State:',profile.state||''); if(state===null)return;
  const pincode=prompt('PIN code:',profile.pincode||''); if(pincode===null)return;
  if(!name.trim()||!phone.trim()||!address.trim()) return message('checkout-message','Name, phone and delivery address are required.');

  const {data:orderId,error}=await db.rpc('create_store_order',{
    p_customer_name:name.trim(),p_phone:phone.trim(),p_address:address.trim(),
    p_city:city.trim(),p_state:state.trim(),p_pincode:pincode.trim(),
    p_items:items,p_payment_method:method
  });
  if(error){console.error(error);return message('checkout-message','Order failed: '+error.message);}
  const {data:order}=await db.from('orders').select('order_number,total').eq('id',orderId).maybeSingle();
  const orderNumber=order?.order_number || orderId;
  let amount=Number(order?.total);
  if(!Number.isFinite(amount)||amount<=0) amount=items.reduce((sum,item)=>sum+Number(products.find(p=>p.id===item.product_id)?.price||0)*item.quantity,0);
  cart=[]; persistCart(); await loadMyOrders();
  if(method==='UPI'){
    showUPIPayment(upi,amount,orderNumber);
    message('checkout-message',`Order ${orderNumber} created. Payment is Pending until the admin verifies it.`);
  }else{
    if($('upi-payment-box')) $('upi-payment-box').hidden=true;
    message('checkout-message',`Order ${orderNumber} placed successfully. Payment status: Pending.`);
  }
}

function showUPIPayment(settings,amount,orderNumber){
  const box=$('upi-payment-box'); if(!box)return;
  message('checkout-upi-id',settings.upi_id); message('checkout-upi-payee',settings.payee_name||'Xclusive Store');
  message('checkout-upi-amount',money(amount)); message('checkout-upi-order',orderNumber);
  const qr=$('checkout-upi-qr');
  if(settings.qr_image_url){qr.src=settings.qr_image_url;qr.hidden=false;} else qr.hidden=true;
  const params=new URLSearchParams({pa:settings.upi_id,pn:settings.payee_name||'Xclusive Store',am:Number(amount).toFixed(2),cu:'INR',tn:`Xclusive Store ${orderNumber}`});
  $('checkout-upi-link').href='upi://pay?'+params.toString();
  box.hidden=false; box.scrollIntoView({behavior:'smooth',block:'center'});
}

async function loadMyOrders(){
  const box=$('my-orders'); if(!box)return;
  const {data:{user},error:authError}=await db.auth.getUser();
  if(authError||!user){box.textContent='Log in to see your orders.';return;}
  const {data,error}=await db.from('orders').select('order_number,total,payment_method,payment_status,order_status,created_at,courier_name,tracking_number').eq('customer_id',user.id).order('created_at',{ascending:false});
  if(error){box.textContent='Could not load orders: '+error.message;return;}
  box.innerHTML=(data||[]).map(o=>`<div class="product"><h3>${esc(o.order_number)}</h3><p>Total: ${money(o.total)}</p><p>Payment: ${esc(o.payment_method)} / ${esc(o.payment_status)}</p><p>Order status: ${esc(o.order_status)}</p>${o.courier_name?`<p>Courier: ${esc(o.courier_name)}</p>`:''}${o.tracking_number?`<p>Tracking: ${esc(o.tracking_number)}</p>`:''}<p class="small">${o.created_at?new Date(o.created_at).toLocaleString('en-IN'):''}</p></div>`).join('')||'<p>No orders yet.</p>';
}

async function submitReview(){
  const {data:{user}}=await db.auth.getUser(); if(!user)return message('review-message','Please log in before submitting a review.');
  const productId=$('review-product')?.value||''; const rating=Number($('review-rating')?.value); const comment=$('review-comment')?.value.trim()||'';
  if(!productId||!Number.isInteger(rating)||rating<1||rating>5)return message('review-message','Select a product and enter a rating from 1 to 5.');
  const {error}=await db.from('reviews').insert({product_id:productId,customer_id:user.id,customer_name:user.user_metadata?.full_name||user.email||'Customer',rating,comment});
  if(error)return message('review-message',error.message);
  message('review-message','Thank you! Your review has been submitted.'); $('review-comment').value='';
}

// Restore the customer's persisted session on every page visit.
db.auth.onAuthStateChange((_event,session)=>{
  updateAuthUI(session?.user||null);
  if(session?.user) setTimeout(()=>loadMyOrders(),0);
  else message('my-orders','Log in to see your orders.');
});

document.addEventListener('DOMContentLoaded',async()=>{
  await loadStore();
  const {data:{session}}=await db.auth.getSession();
  updateAuthUI(session?.user||null);
  if(session?.user){await saveProfile(session.user);await loadMyOrders();}
});
