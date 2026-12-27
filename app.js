const db = supabase.createClient(
  window.SUPABASE_URL,
  window.SUPABASE_ANON_KEY
);

let products = [];
let categories = [];
let cart = JSON.parse(localStorage.getItem("xs_cart") || "[]");

const money = n => "₹" + Number(n).toLocaleString("en-IN");

async function signup(){
  const name = document.getElementById("auth-name").value.trim();
  const phone = document.getElementById("auth-phone").value.trim();
  const email = document.getElementById("auth-email").value.trim();
  const password = document.getElementById("auth-password").value;

  if(!name || !email || password.length < 6){
    return message("auth-message","Name, email and 6-character password required.");
  }

  const {data,error} = await db.auth.signUp({email,password});
  if(error) return message("auth-message",error.message);

  if(data.user){
    const {error:e} = await db.from("profiles").upsert({
      id:data.user.id,full_name:name,phone
    });
    if(e) return message("auth-message",e.message);
  }
  message("auth-message","Account created. Verify your email if requested.");
}

async function login(){
  const email=document.getElementById("auth-email").value.trim();
  const password=document.getElementById("auth-password").value;
  const {error}=await db.auth.signInWithPassword({email,password});
  message("auth-message",error ? error.message : "Login successful.");
}

async function logout(){
  const {error}=await db.auth.signOut();
  message("auth-message",error ? error.message : "Logged out.");
}

function message(id,text){
  document.getElementById(id).textContent=text;
}

async function loadStore(){
  const [p,c]=await Promise.all([
    db.from("products").select("*").eq("is_available",true).order("created_at",{ascending:false}),
    db.from("categories").select("*").order("name")
  ]);

  if(p.error){console.error(p.error);return message("products",p.error.message)}
  products=p.data || [];
  categories=c.data || [];

  const filter=document.getElementById("category-filter");
  filter.innerHTML='<option value="">All Categories</option>';
  categories.forEach(x=>{
    filter.innerHTML+=`<option value="${x.id}">${escapeHTML(x.name)}</option>`;
  });
  renderProducts();
}

function escapeHTML(value){
  return String(value ?? "").replace(/[&<>"']/g,c=>({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
}

function renderProducts(){
  const term=document.getElementById("search").value.toLowerCase();
  const cat=document.getElementById("category-filter").value;
  const list=products.filter(p=>
    p.name.toLowerCase().includes(term) && (!cat || p.category_id===cat)
  );

  document.getElementById("products").innerHTML=list.map(p=>`
    <article class="product">
      <img src="${escapeHTML(p.image_url || "")}" alt="${escapeHTML(p.name)}">
      <h3>${escapeHTML(p.name)}</h3>
      <p>${escapeHTML(p.description)}</p>
      <p class="price">${money(p.price)}</p>
      ${p.old_price ? `<p class="old-price">${money(p.old_price)}</p>`:""}
      <p>${p.is_preorder ? "Pre-order" : "Stock: "+p.stock}</p>
      <button onclick="addToCart('${p.id}')">Add to Cart</button>
      <button onclick="showReviews('${p.id}')">Reviews</button>
      <div id="reviews-${p.id}"></div>
    </article>
  `).join("") || "<p>No products found.</p>";
}

function saveCart(){
  localStorage.setItem("xs_cart",JSON.stringify(cart));
  renderCart();
}

function addToCart(id){
  const p=products.find(x=>x.id===id);
  if(!p)return;
  const existing=cart.find(x=>x.id===id);
  if(existing) existing.quantity++;
  else cart.push({id,quantity:1});
  saveCart();
}

function changeQty(id,delta){
  const item=cart.find(x=>x.id===id);
  if(!item)return;
  item.quantity+=delta;
  if(item.quantity<=0)cart=cart.filter(x=>x.id!==id);
  saveCart();
}

function renderCart(){
  const box=document.getElementById("cart-items");
  let total=0;
  box.innerHTML=cart.map(item=>{
    const p=products.find(x=>x.id===item.id);
    if(!p)return "";
    total+=Number(p.price)*item.quantity;
    return `<div class="product">
      ${escapeHTML(p.name)} — ${money(p.price)} × ${item.quantity}
      <button onclick="changeQty('${p.id}',-1)">−</button>
      <button onclick="changeQty('${p.id}',1)">+</button>
    </div>`;
  }).join("") || "<p>Your cart is empty.</p>";
  document.getElementById("cart-total").textContent="Total: "+money(total);
  document.getElementById("cart-count").textContent=
    cart.reduce((n,x)=>n+x.quantity,0);
}

async function checkout(){
  const {data:{user}}=await db.auth.getUser();
  if(!user)return message("checkout-message","Please login before checkout.");
  if(!cart.length)return message("checkout-message","Your cart is empty.");

  const fields=["auth-name","auth-phone"];
  const name=document.getElementById(fields[0]).value.trim();
  const phone=document.getElementById(fields[1]).value.trim();

  const {data:profile}=await db.from("profiles")
    .select("*").eq("id",user.id).maybeSingle();

  const customerName=name || profile?.full_name || "";
  const customerPhone=phone || profile?.phone || "";

  const address=prompt("Enter delivery address:",profile?.address || "");
  if(!address)return;
  const city=prompt("Enter city:",profile?.city || "") || "";
  const state=prompt("Enter state:",profile?.state || "") || "";
  const pincode=prompt("Enter PIN code:",profile?.pincode || "") || "";

  if(!customerName || !customerPhone)
    return message("checkout-message","Name and phone are required.");

  const {data,error}=await db.rpc("create_store_order",{
    p_customer_name:customerName,
    p_phone:customerPhone,
    p_address:address,
    p_city:city,
    p_state:state,
    p_pincode:pincode,
    p_items:cart.map(x=>({product_id:x.id,quantity:x.quantity}))
  });

  if(error)return message("checkout-message",error.message);

  cart=[];
  saveCart();
  message("checkout-message","Order placed successfully! Order ID: "+data);
  loadMyOrders();
}

async function loadMyOrders(){
  const {data:{user}}=await db.auth.getUser();
  if(!user)return message("my-orders","Please login first.");

  const {data,error}=await db.from("orders")
    .select("*,order_items(*)")
    .eq("customer_id",user.id)
    .order("created_at",{ascending:false});

  if(error)return message("my-orders",error.message);

  document.getElementById("my-orders").innerHTML=(data||[]).map(o=>`
    <div class="product">
      <h3>${escapeHTML(o.order_number)}</h3>
      <p>Status: ${escapeHTML(o.order_status)}</p>
      <p>Payment: ${escapeHTML(o.payment_status)}</p>
      <p>Total: ${money(o.total)}</p>
      <p>Courier: ${escapeHTML(o.courier_name || "Not assigned")}</p>
      <p>Tracking: ${escapeHTML(o.tracking_number || "Not available")}</p>
      ${(o.order_items||[]).map(i=>
        `<p>${escapeHTML(i.product_name)} × ${i.quantity}</p>`
      ).join("")}
    </div>
  `).join("") || "No orders yet.";
}

async function submitReview(){
  const {data:{user}}=await db.auth.getUser();
  if(!user)return message("review-message","Please login first.");

  const product_id=document.getElementById("review-product").value.trim();
  const rating=Number(document.getElementById("review-rating").value);
  const comment=document.getElementById("review-comment").value.trim();

  if(!product_id || rating<1 || rating>5)
    return message("review-message","Enter a valid Product ID and rating 1–5.");

  const {data:profile}=await db.from("profiles")
    .select("full_name").eq("id",user.id).maybeSingle();

  const {error}=await db.from("reviews").insert({
    product_id,customer_id:user.id,
    customer_name:profile?.full_name || "Customer",
    rating,comment
  });
  message("review-message",error ? error.message : "Review submitted.");
}

async function showReviews(id){
  const {data,error}=await db.from("reviews")
    .select("*").eq("product_id",id).order("created_at",{ascending:false});
  const box=document.getElementById("reviews-"+id);
  if(error){box.textContent=error.message;return}
  box.innerHTML=(data||[]).map(r=>
    `<p>⭐ ${r.rating}/5 — ${escapeHTML(r.customer_name)}: ${escapeHTML(r.comment)}</p>`
  ).join("") || "No reviews yet.";
}

db.auth.onAuthStateChange(()=>{});
loadStore();
renderCart();