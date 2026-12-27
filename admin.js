const $=s=>document.querySelector(s);

const read=(k,d=[])=>{
  try{return JSON.parse(localStorage.getItem(k))??d}
  catch{return d}
};
const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
const money=n=>'₹'+Number(n||0).toLocaleString('en-IN');

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
}[c]));

let products=[],orders=[],reviews=[],editing=null;

function toast(msg){
  let el=$('#adminToast');
  el.textContent=msg;
  el.classList.add('show');
  setTimeout(()=>el.classList.remove('show'),2200);
}

function refresh(){
  products=read('xclusiveProducts');
  orders=read('xclusiveOrders');
  reviews=read('xclusiveReviews');

  $('#statProducts').textContent=products.length;
  $('#statOrders').textContent=orders.length;
  $('#statReturns').textContent=orders.reduce(
    (n,o)=>n+(o.returns||[]).length,0
  );
  $('#statReviews').textContent=reviews.length;

  $('#recentOrders').innerHTML=tableOrders(orders.slice(-5).reverse());

  $('#productTable').innerHTML=products.length?`
    <table class="data-table">
      <thead><tr>
        <th>Product</th><th>Price</th><th>Type</th>
        <th>Return</th><th>Exchange</th><th>Availability</th><th>Actions</th>
      </tr></thead>
      <tbody>
      ${products.map(p=>`
        <tr>
          <td><b>${esc(p.name)}</b><br><small>${esc(p.category||'General')}</small></td>
          <td>${money(p.price)}</td>
          <td>${p.preorder?'Pre-order':'Regular'}</td>
          <td>${p.returnAllowed?'Allowed':'Not Allowed'}</td>
          <td>${p.exchangeAllowed?'Allowed':'Not Allowed'}</td>
          <td>${p.available===false?'Hidden':'Active'}</td>
          <td>
            <button class="action" onclick="editProduct('${p.id}')">Edit</button>
            <button class="action danger" onclick="deleteProduct('${p.id}')">Delete</button>
          </td>
        </tr>`).join('')}
      </tbody>
    </table>`:'<div class="empty">No products yet.</div>';

  $('#ordersTable').innerHTML=tableOrders(orders.slice().reverse());

  renderReturns();

  $('#reviewsTable').innerHTML=reviews.length?`
    <table class="data-table">
      <thead><tr><th>Customer</th><th>Product</th><th>Rating</th><th>Review</th><th>Action</th></tr></thead>
      <tbody>
      ${reviews.map((r,i)=>`
        <tr>
          <td>${esc(r.name)}</td>
          <td>${esc(r.product)}</td>
          <td>${'★'.repeat(Number(r.rating)||5)}</td>
          <td>${esc(r.message)}</td>
          <td><button class="action danger" onclick="deleteReview(${i})">Delete</button></td>
        </tr>`).join('')}
      </tbody>
    </table>`:'<div class="empty">No reviews.</div>';
}

function tableOrders(list){
  if(!list.length)return '<div class="empty">No orders yet.</div>';

  return `
  <table class="data-table">
    <thead><tr>
      <th>Order</th><th>Customer</th><th>Items / Total</th>
      <th>Status</th><th>Courier</th><th>Tracking / AWB</th>
    </tr></thead>
    <tbody>
    ${list.map(o=>`
      <tr>
        <td><b>${esc(o.id)}</b><br>
          <small>${new Date(o.createdAt).toLocaleDateString()}</small>
        </td>
        <td>${esc(o.name)}<br><small>${esc(o.phone)}</small><br><small>${esc(o.address)}</small></td>
        <td>
          ${o.items.map(i=>`${esc(i.name)} × ${i.qty}`).join('<br>')}
          <br><b>${money(o.total)}</b>
        </td>
        <td>
          <select onchange="updateOrder('${o.id}','status',this.value)">
            ${['New','Confirmed','Packed','Shipped','Out for Delivery','Delivered','Cancelled']
              .map(s=>`<option ${o.status===s?'selected':''}>${s}</option>`).join('')}
          </select>
        </td>
        <td>
          <input value="${esc(o.courier||'')}" placeholder="Courier"
          onchange="updateOrder('${o.id}','courier',this.value)">
        </td>
        <td>
          <input value="${esc(o.trackingNo||'')}" placeholder="AWB Number"
          onchange="updateOrder('${o.id}','trackingNo',this.value)">
        </td>
      </tr>`).join('')}
    </tbody>
  </table>`;
}

function updateOrder(id,key,value){
  orders=read('xclusiveOrders');
  let order=orders.find(o=>o.id===id);

  if(order){
    order[key]=value;
    save('xclusiveOrders',orders);
    refresh();
    toast('Order updated');
  }
}

function renderReturns(){
  let rows=[];

  orders.forEach(o=>{
    (o.returns||[]).forEach((r,i)=>{
      rows.push({o,r,i});
    });
  });

  $('#returnsTable').innerHTML=rows.length?`
    <table class="data-table">
      <thead><tr>
        <th>Request</th><th>Order / Customer</th>
        <th>Product</th><th>Type / Reason</th>
        <th>Status</th><th>Update</th>
      </tr></thead>
      <tbody>
      ${rows.map(({o,r,i})=>`
        <tr>
          <td>${esc(r.id||'Request')}</td>
          <td>${esc(o.id)}<br>${esc(o.name)}</td>
          <td>${esc(r.productName)}</td>
          <td>${esc(r.type)}<br><small>${esc(r.reason)}</small></td>
          <td><span class="status">${esc(r.status)}</span></td>
          <td>
            <select onchange="updateReturn('${o.id}',${i},this.value)">
              ${[
                'Requested',
                'Approved',
                'Rejected',
                'Pickup Scheduled',
                'Received',
                'Refund Completed',
                'Exchange Completed'
              ].map(s=>`<option ${r.status===s?'selected':''}>${s}</option>`).join('')}
            </select>
          </td>
        </tr>`).join('')}
      </tbody>
    </table>`:'<div class="empty">No return or exchange requests.</div>';
}

function updateReturn(orderId,index,status){
  orders=read('xclusiveOrders');
  let order=orders.find(o=>o.id===orderId);

  if(order&&order.returns&&order.returns[index]){
    order.returns[index].status=status;
    save('xclusiveOrders',orders);
    refresh();
    toast('Return / Refund status updated');
  }
}

function resetForm(){
  editing=null;
  $('#productForm').reset();
  $('#productFormTitle').textContent='Add New Product';
  $('#cancelEdit').classList.add('hidden');
}

function editProduct(id){
  products=read('xclusiveProducts');
  let p=products.find(x=>x.id===id);
  if(!p)return;

  editing=id;
  let f=$('#productForm');

  [
    'name','price','oldPrice','category','imageUrl','description',
    'preorder','available','returnAllowed','exchangeAllowed'
  ].forEach(k=>{
    let el=f.elements[k];
    if(!el)return;
    if(el.type==='checkbox')el.checked=!!p[k];
    else el.value=p[k]??'';
  });

  $('#productFormTitle').textContent='Edit Product';
  $('#cancelEdit').classList.remove('hidden');

  document.querySelector('[data-tab="products"]').click();
  window.scrollTo(0,0);
}

function deleteProduct(id){
  if(!confirm('Delete this product?'))return;

  products=read('xclusiveProducts').filter(p=>p.id!==id);
  save('xclusiveProducts',products);
  refresh();
  toast('Product deleted');
}

function deleteReview(index){
  reviews=read('xclusiveReviews');
  reviews.splice(index,1);
  save('xclusiveReviews',reviews);
  refresh();
  toast('Review deleted');
}

$('#productForm').onsubmit=async e=>{
  e.preventDefault();

  let f=e.target;
  let d=new FormData(f);
  let image=d.get('imageUrl')||'';

  let file=f.elements.imageFile.files[0];

  if(file){
    if(file.size>700000){
      toast('Please use an image smaller than 700 KB');
      return;
    }

    image=await new Promise((resolve,reject)=>{
      let reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=reject;
      reader.readAsDataURL(file);
    });
  }

  products=read('xclusiveProducts');

  let old=products.find(p=>p.id===editing);

  let product={
    id:editing||'p'+Date.now(),
    name:d.get('name').trim(),
    price:Number(d.get('price')),
    oldPrice:Number(d.get('oldPrice'))||0,
    category:d.get('category')||'General',
    image:image||old?.image||'',
    description:d.get('description')||'',
    preorder:f.elements.preorder.checked,
    available:f.elements.available.checked,
    returnAllowed:f.elements.returnAllowed.checked,
    exchangeAllowed:f.elements.exchangeAllowed.checked,
    rating:old?.rating||0
  };

  if(editing){
    products=products.map(p=>p.id===editing?product:p);
  }else{
    products.push(product);
  }

  save('xclusiveProducts',products);
  resetForm();
  refresh();
  toast('Product saved successfully');
};

$('#cancelEdit').onclick=resetForm;

document.querySelectorAll('[data-tab]').forEach(button=>{
  button.onclick=()=>{
    document.querySelectorAll('.side-link').forEach(x=>x.classList.remove('active'));
    button.classList.add('active');

    document.querySelectorAll('.tab-panel').forEach(x=>x.classList.add('hidden'));
    $('#'+button.dataset.tab).classList.remove('hidden');

    $('#pageTitle').textContent=
      button.textContent.replace(/[▦▣▤↩★]/g,'').trim();

    refresh();
  };
});

$('#loginForm').onsubmit=e=>{
  e.preventDefault();

  if($('#adminPassword').value==='Xclusive@2026'){
    sessionStorage.setItem('xclusiveAdminDemo','1');
    showApp();
  }else{
    toast('Incorrect password');
  }
};

function showApp(){
  if(sessionStorage.getItem('xclusiveAdminDemo')==='1'){
    $('#loginScreen').classList.add('hidden');
    $('#adminApp').classList.remove('hidden');
    refresh();
  }
}

$('#logoutBtn').onclick=()=>{
  sessionStorage.removeItem('xclusiveAdminDemo');
  location.reload();
};

showApp();