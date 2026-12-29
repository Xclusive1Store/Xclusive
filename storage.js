const KEY='xclusive_cart_v1';
export function getCart(){try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch{return []}}
export function saveCart(items){localStorage.setItem(KEY,JSON.stringify(items));window.dispatchEvent(new Event('cart:changed'))}
export function addToCart(product){const items=getCart();const found=items.find(x=>x.id===product.id);if(found)found.quantity+=1;else items.push({...product,quantity:1});saveCart(items)}
export function clearCart(){saveCart([])}
export function money(v){return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(Number(v)||0)}
