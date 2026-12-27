const $ = s => document.querySelector(s);
const read = (k,d=[]) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? d; }
  catch { return d; }
};
const save = (k,v) => localStorage.setItem(k,JSON.stringify(v));
const money = n => '₹'+Number(n||0).toLocaleString('en-IN');
const esc = s => String(s??'').replace(/[&<>"']/g,c=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
}[c]));

let products=[],cart=[],wishlist=[],orders=[],reviews=[];

function sync(){
  products=read('xclusiveProducts');
  cart=read('xclusiveCart');
  wishlist=read('xclusiveWishlist');
  orders=read('xclusiveOrders');
  reviews=read('xclusiveReviews');
  $('#cartCount').textContent=cart.reduce((a,x)=>a+x.qty,0);
  $('#wishCount').textContent=wishlist.length;
}

function toast(msg){
  const el=$('#toast');
  el.textContent=msg;
  el.classList.add('show');
  setTimeout(()=>el.classList.remove('show'),2200);
}

function render(){
  sync();
  const q=$('#searchInput').value.toLowerCase();
  const cat=$('#categoryFilter').value;
  const sort=$('#sortFilter').value;

  const cats=[...new Set(products.map(p=>p.category||'General'))];
  $('#categoryFilter').innerHTML='<option value="">All Categories</option>'+
    cats.map(c=>`<option value="${esc(c)}" ${cat===c?'selected':''}>${esc(c)}</option>`).join('');

  let list=products.filter(p=>p.available!==false &&
    (!q||(p.name+' '+p.description+' '+p.category).toLowerCase().includes(q)) &&
    (!cat||p.category===cat));

  if(sort==='low') list.sort((a,b)=>a.price-b.price);
  if(sort==='high') list.sort((a,b)=>b.price-a.price);

  $('#productGrid').innerHTML=list.map(p=>`
    <article class="product-card">
      <span class="tag">${p.preorder?'PRE-ORDER':'FEATURED'}</span>
      <div class="product-image">${p.image?
        `<img src="${p.image}" alt="${esc(p.name)}">`:
        '<span class="placeholder">✦</span>'}</div>
      <div class="product-info">
        <h3>${esc(p.name)}</h3>
        <div class="rating">★★★★★ <span class="muted">(${Number(p.rating||0).toFixed(1)})</span></div>
        <div class="price">${money(p.price)}
          ${p.oldPrice?`<span class="old-price">${money(p.oldPrice)}</span>`:''}
        </div>
        <div class="product-meta">
          ${p.preorder?'Pre-order':'In stock'} ·
          ${p.returnAllowed?'Return allowed':'No return'} ·
          ${p.exchangeAllowed?'Exchange allowed':'No exchange'}
        </div>
        <div class="product-buttons">
          <button class="add-btn" onclick="addCart('${p.id}')">Add to Cart</button>
          <button class="heart-btn" onclick="toggleWish('${p.id}')">${wishlist.includes(p.id)?'♥':'♡'}</button>
        </div>
      </div>
    </article>`).join('');

  $('#emptyProducts').classList.toggle('hidden',list.length>0);

  $('#reviewList').innerHTML=reviews.slice(-6).reverse().map(r=>`
    <article class="review-card">
      <b>${esc(r.name)}</b>
      <small> · ${'★'.repeat(Number(r.rating||5))}</small>
      <p>${esc(r.message)}</p>
      <small>${esc(r.product||'Product review')}</small>
    </article>`).join('') || '<p class="muted">No reviews yet.</p>';
}

function addCart(id){
  sync();
  let p=products.find(x=>x.id===id);
  if(!p)return;
  let item=cart.find(x=>x.id===id);
  if(item)item.qty++;
  else cart.push({id,qty:1});
  save('xclusiveCart',cart);
  render();toast('Added to cart');
}

function toggleWish(id){
  sync();
  wishlist.includes(id)?
    wishlist=wishlist.filter(x=>x!==id):wishlist.push(id);
  save('xclusiveWishlist',wishlist);
  render();
}

function openDrawer(title,html){
  $('#drawerTitle').textContent=title;
  $('#drawerBody').innerHTML=html;
  $('#overlay').classList.remove('hidden');
}
function closeDrawer(){ $('#overlay').classList.add('hidden'); }

function cartView(){
  sync();
  let lines=cart.map(x=>{
    let p=products.find(p=>p.id===x.id);
    if(!p)return '';
    return `<div class="cart-line">
      <div><b>${esc(p.name)}</b><br><small>${money(p.price)} each</small>
        <div class="qty">
          <button onclick="changeQty('${p.id}',-1)">−</button>
          ${x.qty}
          <button onclick="changeQty('${p.id}',1)">+</button>
          <button onclick="removeCart('${p.id}')">Remove</button>
        </div>
      </div><b>${money(p.price*x.qty)}</b>
    </div>`;
  }).join('');

  let total=cart.reduce((a,x)=>a+(products.find(p=>p.id===x.id)?.price||0)*x.qty,0);

  openDrawer('Shopping Cart',lines?
    `${lines}
     <div class="total-row"><span>Subtotal</span><span>${money(total)}</span></div>
     <button class="primary full" onclick="checkoutView()">Proceed to Checkout</button>`:
    '<p class="empty">Your cart is empty.</p>');
}

function changeQty(id,d){
  sync();
  let x=cart.find(x=>x.id===id);
  if(x)x.qty+=d;
  cart=cart.filter(x=>x.qty>0);
  save('xclusiveCart',cart);
  cartView();render();
}
function removeCart(id){
  cart=read('xclusiveCart').filter(x=>x.id!==id);
  save('xclusiveCart',cart);
  cartView();render();
}

function checkoutView(){
  sync();
  if(!cart.length)return toast('Cart is empty');
  let total=cart.reduce((a,x)=>a+(products.find(p=>p.id===x.id)?.price||0)*x.qty,0);

  openDrawer('Cash on Delivery Checkout',`
    <p class="muted">Order Total: <b>${money(total)}</b></p>
    <form id="checkoutForm" class="form-grid">
      <input name="name" placeholder="Full Name" required maxlength="80">
      <input name="phone" placeholder="10-digit Mobile Number" required pattern="[6-9][0-9]{9}">
      <textarea name="address" placeholder="Full Delivery Address" required></textarea>
      <input name="pincode" placeholder="6-digit PIN Code" required pattern="[0-9]{6}">
      <button class="primary full">Place COD Order</button>
    </form>`);

  $('#checkoutForm').onsubmit=e=>{
    e.preventDefault();
    let f=new FormData(e.target);
    if(!/^[6-9]\d{9}$/.test(f.get('phone')))return toast('Enter a valid mobile number');

    let items=cart.map(x=>{
      let p=products.find(p=>p.id===x.id);
      return {
        id:x.id,name:p.name,price:p.price,qty:x.qty,
        returnAllowed:!!p.returnAllowed,
        exchangeAllowed:!!p.exchangeAllowed
      };
    });

    let order={
      id:'XS'+Date.now().toString().slice(-8),
      name:f.get('name'),phone:f.get('phone'),
      address:f.get('address')+', '+f.get('pincode'),
      items,total,status:'New',payment:'Cash on Delivery',
      trackingNo:'',courier:'',createdAt:new Date().toISOString(),
      returns:[]
    };

    orders=read('xclusiveOrders');
    orders.push(order);
    save('xclusiveOrders',orders);
    cart=[];
    save('xclusiveCart',cart);
    render();

    openDrawer('Order Placed',`
      <div class="empty">
        <h2>Thank You!</h2>
        <p>Your demo order has been placed.</p>
        <b>${order.id}</b>
        <p>${money(total)} · Cash on Delivery</p>
        <button class="primary full" onclick="ordersView()">View My Orders</button>
      </div>`);
  };
}

function ordersView(){
  orders=read('xclusiveOrders');
  let html=orders.slice().reverse().map(o=>`
    <div class="order-card">
      <b>Order ${esc(o.id)}</b>
      <span class="status">${esc(o.status)}</span>
      <p class="muted">${new Date(o.createdAt).toLocaleString()} · ${money(o.total)}</p>
      ${o.items.map(i=>`
        <p><b>${esc(i.name)}</b> × ${i.qty}</p>
        <div class="product-buttons">
          ${i.returnAllowed?`<button class="secondary" onclick="requestReturn('${o.id}','${i.id}','Return')">Return</button>`:''}
          ${i.exchangeAllowed?`<button class="secondary" onclick="requestReturn('${o.id}','${i.id}','Exchange')">Exchange</button>`:''}
        </div>`).join('')}
      <p class="muted">${esc(o.courier||'Courier not assigned')} · ${esc(o.trackingNo||'Tracking not available')}</p>
      <button class="secondary" onclick="trackOrder('${o.id}')">Track Parcel</button>
    </div>`).join('') || '<p class="empty">No orders yet.</p>';

  openDrawer('My Orders',html);
}

function trackOrder(id){
  let o=read('xclusiveOrders').find(x=>x.id===id);
  if(!o)return;
  openDrawer('Track Parcel',`
    <div class="order-card">
      <b>Order ${esc(o.id)}</b>
      <p><span class="status">${esc(o.status)}</span></p>
      <p>Courier: ${esc(o.courier||'Not assigned')}</p>
      <p>Tracking / AWB: ${esc(o.trackingNo||'Not available yet')}</p>
      <p class="muted">Live courier tracking needs a courier API. This page shows the latest status entered by the store admin.</p>
    </div>`);
}

function requestReturn(orderId,productId,type){
  let orders=read('xclusiveOrders');
  let o=orders.find(x=>x.id===orderId);
  let item=o?.items.find(x=>x.id===productId);
  if(!o||!item)return;
  if(type==='Return'&&!item.returnAllowed)return toast('Return not allowed');
  if(type==='Exchange'&&!item.exchangeAllowed)return toast('Exchange not allowed');

  openDrawer(type+' Request',`
    <p><b>${esc(item.name)}</b></p>
    <form id="returnForm" class="form-grid">
      <select name="reason" required>
        <option value="">Select reason</option>
        <option>Damaged product</option>
        <option>Wrong product received</option>
        <option>Product not as described</option>
        <option>Size or fit issue</option>
        <option>Other</option>
      </select>
      <textarea name="details" placeholder="Additional details (optional)"></textarea>
      <button class="primary full">Submit ${type} Request</button>
    </form>`);

  $('#returnForm').onsubmit=e=>{
    e.preventDefault();
    let f=new FormData(e.target);
    o.returns=o.returns||[];
    o.returns.push({
      id:'R'+Date.now().toString().slice(-7),
      productId,productName:item.name,type,
      reason:f.get('reason'),details:f.get('details'),
      status:'Requested',createdAt:new Date().toISOString()
    });
    save('xclusiveOrders',orders);
    ordersView();
    toast(type+' request submitted');
  };
}

function wishlistView(){
  let ids=read('xclusiveWishlist');
  openDrawer('Wishlist',ids.map(id=>{
    let p=products.find(p=>p.id===id);
    return p?`<div class="cart-line">
      <div><b>${esc(p.name)}</b><p>${money(p.price)}</p>
      <button class="add-btn" onclick="addCart('${p.id}')">Add to Cart</button></div>
      <button onclick="toggleWish('${p.id}');wishlistView()">Remove</button>
    </div>`:'';
  }).join('')||'<p class="empty">Wishlist is empty.</p>');
}

function reviewView(){
  let opts=products.map(p=>`<option>${esc(p.name)}</option>`).join('');
  openDrawer('Write a Review',`
    <form id="reviewForm" class="form-grid">
      <input name="name" placeholder="Your Name" required>
      <select name="product">${opts}</select>
      <select name="rating">
        <option value="5">★★★★★ Excellent</option>
        <option value="4">★★★★ Good</option>
        <option value="3">★★★ Average</option>
        <option value="2">★★ Poor</option>
        <option value="1">★ Very Poor</option>
      </select>
      <textarea name="message" placeholder="Write your review" required></textarea>
      <button class="primary full">Submit Review</button>
    </form>`);

  $('#reviewForm').onsubmit=e=>{
    e.preventDefault();
    let f=new FormData(e.target);
    reviews=read('xclusiveReviews');
    reviews.push({
      name:f.get('name'),product:f.get('product'),
      rating:+f.get('rating'),message:f.get('message'),
      date:new Date().toISOString()
    });
    save('xclusiveReviews',reviews);
    render();closeDrawer();toast('Review submitted');
  };
}

$('#cartBtn').onclick=cartView;
$('#wishlistBtn').onclick=wishlistView;
$('#ordersBtn').onclick=ordersView;
$('#writeReviewBtn').onclick=reviewView;
$('#accountBtn').onclick=()=>openDrawer('Account',
  '<p class="muted">Demo account. Orders are stored in this browser.</p><button class="primary full" onclick="ordersView()">My Orders</button>');
$('#closeDrawer').onclick=closeDrawer;
$('#overlay').onclick=e=>{if(e.target.id==='overlay')closeDrawer()};
$('#searchBtn').onclick=render;
$('#searchInput').oninput=render;
$('#categoryFilter').onchange=render;
$('#sortFilter').onchange=render;
$('#preorderBtn').onclick=()=>{
  $('#searchInput').value='';
  render();
  document.querySelectorAll('.product-card').forEach(card=>{
    if(!card.querySelector('.tag')?.textContent.includes('PRE-ORDER'))card.style.display='none';
  });
  $('#products').scrollIntoView({behavior:'smooth'});
};

render();