const dbAdmin=supabase.createClient(
  window.SUPABASE_URL,
  window.SUPABASE_ANON_KEY
);

let isAdmin=false;

const $=id=>document.getElementById(id);

async function adminLogin(){
  const {error}=await dbAdmin.auth.signInWithPassword({
    email:$("email").value.trim(),
    password:$("password").value
  });
  if(error)return msg(error.message);
  await checkAdmin();
}

async function adminLogout(){
  await dbAdmin.auth.signOut();
  isAdmin=false;
  $("dashboard").hidden=true;
  msg("Logged out.");
}

function msg(text){
  $("admin-message").textContent=text;
}

async function checkAdmin(){
  const {data:{user}}=await dbAdmin.auth.getUser();
  if(!user){$("dashboard").hidden=true;return}

  const {data,error}=await dbAdmin.from("admin_users")
    .select("user_id").eq("user_id",user.id).maybeSingle();

  if(error || !data){
    $("dashboard").hidden=true;
    msg("This account is not an authorized admin.");
    return;
  }

  isAdmin=true;
  $("dashboard").hidden=false;
  msg("Admin login successful.");
  await loadAdminData();
}

async function loadAdminData(){
  if(!isAdmin)return;
  await Promise.all([
    loadAdminProducts(),
    loadAdminOrders(),
    loadAdminReturns(),
    loadAdminCategories()
  ]);
}

async function loadAdminCategories(){
  const {data,error}=await dbAdmin.from("categories").select("*");
  if(error)return msg(error.message);

  $("product-category").innerHTML=
    '<option value="">No category</option>'+
    (data||[]).map(c=>
      `<option value="${c.id}">${esc(c.name)}</option>`
    ).join("");
}

async function loadAdminProducts(){
  const {data,error}=await dbAdmin.from("products")
    .select("*").order("created_at",{ascending:false});

  if(error)return msg(error.message);

  $("admin-products").innerHTML=(data||[]).map(p=>`
    <div class="product">
      <img src="${esc(p.image_url||"")}" alt="">
      <h3>${esc(p.name)}</h3>
      <p>Price: ₹${p.price} | Stock: ${p.stock}</p>
      <p>Available: ${p.is_available}</p>
      <button onclick="editProduct('${p.id}')">Edit</button>
      <button onclick="deleteProduct('${p.id}')">Delete</button>
    </div>
  `).join("") || "No products.";
}

async function saveProduct(){
  if(!isAdmin)return msg("Admin login required.");

  const id=$("product-id").value.trim();
  const name=$("product-name").value.trim();
  const price=Number($("product-price").value);
  const stock=Number($("product-stock").value);

  if(!name || !Number.isFinite(price) || price<0 ||
     !Number.isInteger(stock) || stock<0){
    return msg("Enter a valid product name, price and stock.");
  }

  let image_url=null;
  const file=$("product-image").files[0];

  if(file){
    if(file.size>5*1024*1024)
      return msg("Image must be 5 MB or smaller.");

    if(!["image/jpeg","image/png","image/webp"].includes(file.type))
      return msg("Only JPG, PNG and WEBP images are allowed.");

    const path=crypto.randomUUID()+"-"+file.name.replace(/[^a-zA-Z0-9._-]/g,"_");

    const {error}=await dbAdmin.storage.from(window.STORAGE_BUCKET)
      .upload(path,file,{contentType:file.type,upsert:false});

    if(error)return msg("Image upload failed: "+error.message);

    const {data}=dbAdmin.storage.from(window.STORAGE_BUCKET)
      .getPublicUrl(path);
    image_url=data.publicUrl;
  }

  const payload={
    name,
    description:$("product-description").value,
    price,
    old_price:$("product-old-price").value ?
      Number($("product-old-price").value):null,
    stock,
    category_id:$("product-category").value || null,
    is_available:true,
    is_preorder:$("product-preorder").checked,
    return_allowed:$("product-return").checked,
    exchange_allowed:$("product-exchange").checked
  };

  if(image_url)payload.image_url=image_url;

  let result;
  if(id){
    result=await dbAdmin.from("products").update(payload).eq("id",id);
  }else{
    result=await dbAdmin.from("products").insert(payload);
  }

  if(result.error)return msg(result.error.message);

  msg("Product saved successfully.");
  clearProductForm();
  await loadAdminProducts();
}

async function editProduct(id){
  const {data,error}=await dbAdmin.from("products")
    .select("*").eq("id",id).single();
  if(error)return msg(error.message);

  $("product-id").value=data.id;
  $("product-name").value=data.name;
  $("product-description").value=data.description||"";
  $("product-price").value=data.price;
  $("product-old-price").value=data.old_price??"";
  $("product-stock").value=data.stock;
  $("product-category").value=data.category_id||"";
  $("product-preorder").checked=data.is_preorder;
  $("product-return").checked=data.return_allowed;
  $("product-exchange").checked=data.exchange_allowed;

  window.scrollTo({top:0,behavior:"smooth"});
}

function clearProductForm(){
  ["product-id","product-name","product-description",
   "product-price","product-old-price","product-stock"]
   .forEach(id=>$(id).value="");

  $("product-image").value="";
  $("product-category").value="";
  $("product-preorder").checked=false;
  $("product-return").checked=false;
  $("product-exchange").checked=false;
}

async function deleteProduct(id){
  if(!confirm("Delete this product?"))return;

  const {error}=await dbAdmin.from("products").delete().eq("id",id);
  if(error)return msg(error.message);

  msg("Product deleted.");
  loadAdminProducts();
}

async function loadAdminOrders(){
  const {data,error}=await dbAdmin.from("orders")
    .select("*").order("created_at",{ascending:false});

  if(error)return msg(error.message);

  $("admin-orders").innerHTML=(data||[]).map(o=>`
    <div class="product">
      <h3>${esc(o.order_number)}</h3>
      <p>${esc(o.customer_name)} | ${esc(o.phone)}</p>
      <p>${esc(o.address)}, ${esc(o.city||"")}, ${esc(o.pincode||"")}</p>
      <p>Total: ₹${o.total} | Payment: ${esc(o.payment_status)}</p>
      <p>Status: ${esc(o.order_status)}</p>
      <input id="status-${o.id}" value="${esc(o.order_status)}"
        placeholder="New order status">
      <input id="courier-${o.id}" value="${esc(o.courier_name||"")}"
        placeholder="Courier name">
      <input id="tracking-${o.id}" value="${esc(o.tracking_number||"")}"
        placeholder="Tracking number">
      <button onclick="updateOrder('${o.id}')">Update Order</button>
    </div>
  `).join("") || "No orders yet.";
}

async function updateOrder(id){
  const {error}=await dbAdmin.from("orders").update({
    order_status:$("status-"+id).value.trim(),
    courier_name:$("courier-"+id).value.trim()||null,
    tracking_number:$("tracking-"+id).value.trim()||null
  }).eq("id",id);

  if(error)return msg(error.message);
  msg("Order updated.");
  loadAdminOrders();
}

async function loadAdminReturns(){
  const {data,error}=await dbAdmin.from("return_requests")
    .select("*").order("created_at",{ascending:false});

  if(error)return msg(error.message);

  $("admin-returns").innerHTML=(data||[]).map(r=>`
    <div class="product">
      <p>Request: ${esc(r.request_type)}</p>
      <p>Reason: ${esc(r.reason||"Not provided")}</p>
      <p>Status: ${esc(r.request_status)}</p>
      <input id="return-${r.id}" value="${esc(r.request_status)}">
      <button onclick="updateReturn('${r.id}')">Update Request</button>
    </div>
  `).join("") || "No requests.";
}

async function updateReturn(id){
  const {error}=await dbAdmin.from("return_requests")
    .update({request_status:$("return-"+id).value.trim()})
    .eq("id",id);

  if(error)return msg(error.message);
  msg("Return request updated.");
  loadAdminReturns();
}

function esc(value){
  return String(value??"").replace(/[&<>"']/g,c=>({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
}

dbAdmin.auth.onAuthStateChange(()=>checkAdmin());
checkAdmin();