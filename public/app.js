const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const money = (n) => `$${Number(n).toFixed(2)}`;
const app = $("#app");
let products = [];
let cart = JSON.parse(localStorage.getItem("novaCart") || "[]");
let user = null;
let currentFilter = "all";

async function api(path, options = {}) {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

function toast(message) {
  const el = $("#toast"); el.textContent = message; el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2300);
}

function saveCart() { localStorage.setItem("novaCart", JSON.stringify(cart)); renderCart(); }
function cartCount() { return cart.reduce((n, x) => n + x.qty, 0); }
function cartSubtotal() { return cart.reduce((n, x) => n + products.find(p => p.id === x.id)?.price * x.qty, 0); }

function renderCart() {
  $("#cartCount").textContent = cartCount();
  const items = $("#cartItems");
  if (!cart.length) { items.innerHTML = '<div class="empty">Your bag is empty.<br><br><button class="text-btn" data-view="shop">Start shopping →</button></div>'; $("#cartFooter").innerHTML = ""; return; }
  items.innerHTML = cart.map((x, i) => {
    const p = products.find(v => v.id === x.id);
    return `<div class="cart-line"><img src="${p.image}" alt="${p.name}"><div><h4>${p.name}</h4><p>${p.color} / ${x.size}</p><p>${money(p.price)}</p><div class="qty"><button data-cart-minus="${i}">−</button><span>${x.qty}</span><button data-cart-plus="${i}">+</button></div></div><button class="text-btn" data-cart-remove="${i}">Remove</button></div>`;
  }).join("");
  $("#cartFooter").innerHTML = `<div class="subtotal"><span>Subtotal</span><span>${money(cartSubtotal())}</span></div><p class="muted">Shipping and tax calculated at checkout.</p><button class="btn btn-dark" id="checkoutBtn">Checkout →</button>`;
}

function openCart() { $("#cartDrawer").classList.add("open"); $("#drawerOverlay").classList.add("open"); }
function closeCart() { $("#cartDrawer").classList.remove("open"); $("#drawerOverlay").classList.remove("open"); }

function addToCart(id, size) {
  const p = products.find(v => v.id === id);
  if (!p) return;
  const selected = size || p.sizes[0];
  const existing = cart.find(x => x.id === id && x.size === selected);
  if (existing) existing.qty++;
  else cart.push({ id, size: selected, qty: 1 });
  saveCart(); toast(`${p.name} added to bag`);
}

function productCard(p) {
  return `<button class="product-card" data-product="${p.id}"><div class="product-img"><img src="${p.image}" alt="${p.name}"><span class="quick-add" data-quick="${p.id}">Quick add +</span></div><h3>${p.name}</h3><p>${p.color}</p><p class="price">${money(p.price)}</p></button>`;
}

function renderFeatured() { $("#featuredGrid").innerHTML = products.slice(0, 8).map(productCard).join(""); }

function openProduct(id) {
  const p = products.find(v => v.id === id); if (!p) return;
  $("#productView").innerHTML = `<div class="product-wrap"><img src="${p.image}" alt="${p.name}"><div class="product-info"><p class="eyebrow">${p.category.toUpperCase()}</p><h2>${p.name}</h2><p class="price">${money(p.price)}</p><p class="description">${p.description}</p><p class="muted">Color: ${p.color}</p><label class="eyebrow">Select size</label><div class="size-grid">${p.sizes.map(s => `<button data-size="${s}">${s}</button>`).join("")}</div><button class="btn btn-dark" id="productAdd" disabled>Select a size</button></div></div>`;
  $("#productDialog").showModal();
  let selected = null;
  $$(".size-grid button", $("#productView")).forEach(btn => btn.onclick = () => {
    $$(".size-grid button", $("#productView")).forEach(x => x.classList.remove("selected")); btn.classList.add("selected"); selected = btn.dataset.size;
    $("#productAdd").disabled = false; $("#productAdd").textContent = "Add to bag →";
  });
  $("#productAdd").onclick = () => { if (selected) { addToCart(p.id, selected); $("#productDialog").close(); } };
}

function renderShop(filter = "all") {
  currentFilter = filter;
  const categories = ["all", "new", "hoodies", "tees", "pants", "jackets"];
  app.innerHTML = `<section class="shop-page"><div class="shop-top"><div><p class="eyebrow">NOVA WEAR / COLLECTION</p><h1>Shop all</h1></div><p class="muted">${products.length} pieces</p></div><div class="filter-bar">${categories.map(c => `<button class="${currentFilter===c?'active':''}" data-filter="${c}">${c==="new"?"New arrivals":c[0].toUpperCase()+c.slice(1)}</button>`).join("")}</div><div class="product-grid" id="shopGrid"></div></section>`;
  const filtered = filter === "all" ? products : filter === "new" ? products.slice(0, 6) : products.filter(p => p.category === filter);
  $("#shopGrid").innerHTML = filtered.map(productCard).join("");
}

function renderContact() {
  app.innerHTML = `<section class="contact-page"><div class="contact-layout"><div class="contact-copy"><p class="eyebrow">WE'RE HERE TO HELP</p><h1>Let's talk.</h1><p>Questions about sizing, shipping, returns, or a current order? Send us a note and our studio team will reply within 1–2 business days.</p><p><b>Email</b><br>mindgames765@gmail.com</p><p><b>Studio hours</b><br>Mon–Fri / 9am–6pm</p></div><form class="contact-form" id="contactForm"><div class="form-grid"><div><label>Name</label><input name="name" required></div><div><label>Email</label><input name="email" type="email" required></div><div class="full"><label>Subject</label><select name="subject"><option>General enquiry</option><option>Order help</option><option>Shipping & returns</option><option>Size guide</option></select></div><div class="full"><label>Message</label><textarea name="message" required minlength="10"></textarea></div></div><button class="contact-submit">Send message →</button><div id="contactResult"></div></form></div></section>`;
  $("#contactForm").onsubmit = async e => {
    e.preventDefault(); const form = e.currentTarget; const data = Object.fromEntries(new FormData(form));
    try { await api("/api/contact", { method:"POST", body:JSON.stringify(data) }); $("#contactResult").innerHTML = '<p class="success">Message received. Our studio team will be in touch soon.</p>'; form.reset(); } catch(err) { $("#contactResult").innerHTML = `<p class="error">${err.message}</p>`; }
  };
}

function renderOrders() {
  app.innerHTML = `<section class="orders-page"><p class="eyebrow">ORDER SUPPORT</p><h1>Track an order</h1><p class="muted">Enter the email used at checkout and your order number.</p><form class="lookup-form" id="lookupForm"><div class="form-grid"><div><label>Email</label><input name="email" type="email" required></div><div><label>Order number</label><input name="orderNumber" placeholder="NW-1001" required></div></div><button class="contact-submit">Find order →</button></form><div id="lookupResult"></div>${user?'<div class="account-orders" id="accountOrders"></div>':''}</section>`;
  $("#lookupForm").onsubmit = async e => { e.preventDefault(); const data = Object.fromEntries(new FormData(e.currentTarget)); try { const r = await api("/api/orders/lookup",{method:"POST",body:JSON.stringify(data)}); renderOrderCard(r.order,$("#lookupResult")); } catch(err) { $("#lookupResult").innerHTML=`<p class="error">${err.message}</p>`; } };
  if (user) loadAccountOrders();
}

function renderOrderCard(o, root) {
  root.innerHTML = `<div class="order-card"><h3>${o.orderNumber} · ${o.status==="demo_paid"?"Demo payment complete":"Processing"}</h3><p class="muted">${new Date(o.createdAt).toLocaleDateString()} · ${o.items.length} item(s)</p>${o.items.map(i=>`<div class="order-card-line"><span>${i.qty} × ${i.name} / ${i.size}</span><b>${money(i.price*i.qty)}</b></div>`).join("")}<div class="order-card-line"><span>Total</span><b>${money(o.total)}</b></div><p class="muted">Delivery: ${o.customer.address}, ${o.customer.city}, ${o.customer.postal}, ${o.customer.country}</p></div>`;
}

async function loadAccountOrders() {
  try { const r = await api("/api/orders/my"); $("#accountOrders").innerHTML = `<h2>Your orders</h2>${r.orders.length?r.orders.map(o=>`<div class="order-card"><h3>${o.orderNumber}</h3><p>${new Date(o.createdAt).toLocaleDateString()} · ${money(o.total)} · Demo complete</p></div>`).join(""):'<p class="muted">No orders yet.</p>'}`; } catch {}
}

function navigate(view, filter) {
  closeCart();
  if (view==="shop") renderShop(filter || "all");
  else if (view==="contact") renderContact();
  else if (view==="orders") renderOrders();
  else location.reload();
  window.scrollTo({top:0,behavior:"smooth"});
}

function openAuth(mode="login") {
  const login = mode==="login";
  $("#authView").innerHTML = `<div class="auth-wrap"><p class="eyebrow">${login?"WELCOME BACK":"CREATE AN ACCOUNT"}</p><h2>${login?"Log in":"Sign up"}</h2><p class="muted">${login?"Access your orders and save your details.":"Create an account for a faster checkout."}</p><button class="google-btn" id="googleLogin"><span class="google-g">G</span> Continue with Google</button><div class="auth-divider"><span>or use email</span></div><form id="authForm"><div class="form-grid">${login?"":'<div class="full"><label>Name</label><input name="name" required minlength="2"></div>'}<div class="full"><label>Email</label><input name="email" type="email" required></div><div class="full"><label>Password</label><input name="password" type="password" required minlength="6"></div></div><button class="auth-submit">${login?"Log in":"Create account"} →</button><div id="authError"></div></form><p class="form-switch">${login?"New here?":"Already have an account?"} <button id="authSwitch">${login?"Create an account":"Log in"}</button></p></div>`;
  $("#authDialog").showModal();
  $("#authSwitch").onclick = () => openAuth(login?"signup":"login");
  $("#googleLogin").onclick = () => { location.href = "/api/auth/google"; };
  $("#authForm").onsubmit = async e => { e.preventDefault(); const data=Object.fromEntries(new FormData(e.currentTarget)); try { const r=await api(login?"/api/auth/login":"/api/auth/signup",{method:"POST",body:JSON.stringify(data)}); user=r.user; $("#authDialog").close(); toast(login?"Welcome back":"Account created"); } catch(err) { $("#authError").innerHTML=`<p class="error">${err.message}</p>`; } };
}

function openCheckout() {
  if (!cart.length) return openCart();
  closeCart();
  const shipping = cartSubtotal() >= 150 ? 0 : 12; const tax = Math.round(cartSubtotal()*0.08*100)/100; const total = cartSubtotal()+shipping+tax;
  $("#checkoutView").innerHTML = `<div class="checkout-wrap"><p class="eyebrow">SECURE DEMO CHECKOUT</p><h2>Checkout</h2><div class="demo-note"><b>Demo mode:</b> No real payment is taken. Use any made-up card details or choose “Demo payment”.</div><form id="checkoutForm"><div class="checkout-layout"><div><div class="form-grid"><div class="full"><label>Full name</label><input name="name" value="${user?.name||""}" required></div><div class="full"><label>Email</label><input name="email" type="email" value="${user?.email||""}" required></div><div class="full"><label>Address</label><input name="address" required></div><div><label>City</label><input name="city" required></div><div><label>Postal code</label><input name="postal" required></div><div class="full"><label>Country</label><select name="country"><option>United States</option><option>United Kingdom</option><option>Canada</option><option>Australia</option><option>United Arab Emirates</option><option>Other</option></select></div><div class="full"><label>Demo payment method</label><select name="payment"><option>Demo card — no charge</option><option>Demo bank account — no charge</option></select></div><div class="full"><label>Card / account details</label><input placeholder="Any made-up details — demo only" required></div></div></div><div class="summary"><h3>Order summary</h3>${cart.map(x=>{const p=products.find(v=>v.id===x.id);return `<div class="summary-line"><span>${x.qty} × ${p.name}<br><small>${x.size}</small></span><b>${money(p.price*x.qty)}</b></div>`}).join("")}<div class="summary-line"><span>Subtotal</span><b>${money(cartSubtotal())}</b></div><div class="summary-line"><span>Shipping</span><b>${shipping?money(shipping):"Free"}</b></div><div class="summary-line"><span>Tax</span><b>${money(tax)}</b></div><div class="summary-line summary-total"><span>Total</span><b>${money(total)}</b></div><button class="checkout-submit">Place demo order →</button><div id="checkoutError"></div></div></div></form></div>`;
  $("#checkoutDialog").showModal();
  $("#checkoutForm").onsubmit = async e => { e.preventDefault(); const data=Object.fromEntries(new FormData(e.currentTarget)); const customer={name:data.name,email:data.email,address:data.address,city:data.city,postal:data.postal,country:data.country}; try { const r=await api("/api/orders",{method:"POST",body:JSON.stringify({items:cart,customer})}); cart=[];saveCart(); $("#checkoutView").innerHTML=`<div class="order-success"><p class="eyebrow">ORDER CONFIRMED</p><h2>Thank you,<br>${r.order.customer.name.split(" ")[0]}.</h2><p>Your demo order has been placed successfully.</p><div class="order-number">${r.order.orderNumber}</div><p class="muted">Save this order number to track your order. No payment was charged.</p><button class="btn btn-dark" data-close-success>Continue shopping</button></div>`; $("[data-close-success]").onclick=()=>{$("#checkoutDialog").close();navigate("shop");}; } catch(err){ $("#checkoutError").innerHTML=`<p class="error">${err.message}</p>`; } };
}

async function init() {
  products = await api("/api/products");
  const me = await api("/api/auth/me"); user=me.user;
  const params = new URLSearchParams(location.search);
  if (params.get("google") === "success") toast("Signed in with Google");
  if (params.get("google") === "error") toast("Google sign-in failed. Please try again.");
  renderFeatured(); renderCart();
  $("#cartBtn").onclick=openCart; $("#closeCart").onclick=closeCart; $("#drawerOverlay").onclick=closeCart;
  $("#accountBtn").onclick=()=>user?showAccount():openAuth("login");
  $("#menuBtn").onclick=()=>$("#nav").classList.toggle("open");
  $("#newsletterForm").onsubmit=e=>{e.preventDefault();$("#newsletterMessage").textContent="You're on the list. Welcome to NOVA.";e.currentTarget.reset();};
  document.addEventListener("click",e=>{
    const view=e.target.closest("[data-view]"); if(view){e.preventDefault();navigate(view.dataset.view,view.dataset.filter);}
    const cat=e.target.closest("[data-category]"); if(cat){navigate("shop",cat.dataset.category);}
    const product=e.target.closest("[data-product]"); if(product&&!e.target.closest("[data-quick]"))openProduct(product.dataset.product);
    const quick=e.target.closest("[data-quick]"); if(quick){e.stopPropagation();addToCart(quick.dataset.quick);}
    const minus=e.target.closest("[data-cart-minus]"); if(minus){cart[+minus.dataset.cartMinus].qty--;if(cart[+minus.dataset.cartMinus].qty<1)cart.splice(+minus.dataset.cartMinus,1);saveCart();}
    const plus=e.target.closest("[data-cart-plus]"); if(plus){cart[+plus.dataset.cartPlus].qty++;saveCart();}
    const remove=e.target.closest("[data-cart-remove]"); if(remove){cart.splice(+remove.dataset.cartRemove,1);saveCart();}
    const filter=e.target.closest("[data-filter]"); if(filter&&e.target.closest(".filter-bar"))renderShop(filter.dataset.filter);
    if(e.target.closest("#checkoutBtn"))openCheckout();
    if(e.target.closest("[data-close]"))$("#"+e.target.closest("[data-close]").dataset.close).close();
  });
  document.addEventListener("keydown",e=>{if(e.key==="Escape")closeCart();});
}

function showAccount() {
  $("#authView").innerHTML=`<div class="auth-wrap"><p class="eyebrow">YOUR ACCOUNT</p><h2>Hello, ${user.name.split(" ")[0]}.</h2><p>${user.email}</p><button class="contact-submit" id="accountOrdersBtn">View order history</button><button class="text-btn" id="logoutBtn" style="margin-top:20px">Log out</button></div>`;
  $("#authDialog").showModal();
  $("#logoutBtn").onclick=async()=>{await api("/api/auth/logout",{method:"POST"});user=null;$("#authDialog").close();toast("Logged out");};
  $("#accountOrdersBtn").onclick=()=>{$("#authDialog").close();navigate("orders");};
}

init().catch(err => { app.innerHTML=`<section class="shop-page"><h1>Unable to load the shop.</h1><p>${err.message}</p></section>`; });
