export function toast(message){const el=document.createElement('div');el.className='toast';el.textContent=message;document.body.append(el);setTimeout(()=>el.remove(),3000)}
export function money(v){return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(Number(v)||0)}
export function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
export function nav(){document.querySelector('.menu-toggle')?.addEventListener('click',()=>document.querySelector('.site-header nav')?.classList.toggle('open'));document.querySelector('#year')&&(document.querySelector('#year').textContent=new Date().getFullYear())}
export function cartCount(){const update=()=>{const n=JSON.parse(localStorage.getItem('xclusive_cart_v1')||'[]').reduce((s,x)=>s+x.quantity,0);document.querySelectorAll('#cart-count').forEach(e=>e.textContent=n)};update();window.addEventListener('cart:changed',update)}
export function errorMessage(e){return e?.message||'Something went wrong. Please try again.'}
