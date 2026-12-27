```javascript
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

  if(!name || !email || password.length < 6)
    return message("auth-message","Name, email and 6-character password required.");

  const {data,error} = await db.auth.signUp({email,password});
  if(error) return message("auth-message",error.message);

  if(data.user){
    const {error:e} = await db.from("profiles").upsert({
      id:data.user.id,
      full_name:name,
      phone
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
  const el=document.getElementById(id);
  if(el) el.textContent=text;
}

function escapeHTML(value){
  return String(value ?? "").replace(/[&<>"']/g,c=>({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
}

async function loadStore(){
  const [p,c]=await Promise.all([
    db.from("products").select("*")
      .eq("is_available",true)
      .order("created_at",{ascending:false}),
    db.from("categories").select("*").order("name")
  ]);

  if(p.error){
    console.error(p.error);
    return message("products",p.error.message);
  }

  products=p.data || [];
  categories=c.data || [];

  const filter=document.getElementById("category-filter");
  filter.innerHTML='<option value="">All Categories</option>';

  categories.forEach(x=>{
    filter.innerHTML+=`<option value="${x.id}">${escapeHTML(x.name)}</option>`;
  });

  renderProducts();
}

function renderProducts(){
  const term=document.getElementById("search").value.toLowerCase();
  const cat=document.getElementById("category-filter").value;

  const list=products.filter(p=>
    p.name.toLowerCase().includes(term) &&
    (!cat || p.category_id===cat)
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
      <button onclick="show