const path = require("path");
const express = require("express");
const cookieSession = require("cookie-session");
const bcrypt = require("bcryptjs");
const { initDb, readDb, writeDb } = require("./db");

const app = express();
app.set("trust proxy", 1);
const PORT = process.env.PORT || 3000;
const dbReady = initDb();
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

const products = [
  { id: "nw-001", name: "Core Oversized Hoodie", category: "hoodies", price: 89, color: "Onyx", sizes: ["S", "M", "L", "XL"], image: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=900&q=85", description: "Heavyweight brushed cotton with a relaxed oversized silhouette." },
  { id: "nw-002", name: "Essential Boxy Tee", category: "tees", price: 45, color: "Bone", sizes: ["XS", "S", "M", "L", "XL"], image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=85", description: "Structured 240gsm cotton tee with a clean boxy fit." },
  { id: "nw-003", name: "Studio Cargo Pants", category: "pants", price: 110, color: "Olive", sizes: ["S", "M", "L", "XL"], image: "https://images.unsplash.com/photo-1517438476312-10d79c077509?auto=format&fit=crop&w=900&q=85", description: "Utility-inspired trousers with adjustable cuffs and roomy pockets." },
  { id: "nw-004", name: "Minimal Zip Jacket", category: "jackets", price: 135, color: "Stone", sizes: ["S", "M", "L", "XL"], image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=900&q=85", description: "A refined everyday jacket with a matte finish and minimal hardware." },
  { id: "nw-005", name: "Relaxed Denim Jeans", category: "pants", price: 98, color: "Indigo", sizes: ["28", "30", "32", "34", "36"], image: "https://images.unsplash.com/photo-1542272604-787c3835535d?auto=format&fit=crop&w=900&q=85", description: "Washed denim with a relaxed straight leg and vintage character." },
  { id: "nw-006", name: "Ribbed Knit Polo", category: "tees", price: 72, color: "Espresso", sizes: ["S", "M", "L", "XL"], image: "https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=900&q=85", description: "Soft ribbed knit polo with a modern open collar." },
  { id: "nw-007", name: "Everyday Crew Sweatshirt", category: "hoodies", price: 78, color: "Cloud", sizes: ["XS", "S", "M", "L", "XL"], image: "https://images.unsplash.com/photo-1578681994506-b8f463449011?auto=format&fit=crop&w=900&q=85", description: "A clean crewneck sweatshirt made from premium loopback cotton." },
  { id: "nw-008", name: "Technical Shell Jacket", category: "jackets", price: 165, color: "Black", sizes: ["S", "M", "L", "XL"], image: "https://images.unsplash.com/photo-1544022613-e87ca75a784a?auto=format&fit=crop&w=900&q=85", description: "Water-resistant shell with concealed vents and a tailored shape." },
  { id: "nw-009", name: "Signature Logo Tee", category: "tees", price: 52, color: "Black", sizes: ["XS", "S", "M", "L", "XL"], image: "https://images.unsplash.com/photo-1583743814966-8936f37f4678?auto=format&fit=crop&w=900&q=85", description: "Premium cotton tee with a subtle tonal signature mark." },
  { id: "nw-010", name: "Pleated Wide Leg Trouser", category: "pants", price: 125, color: "Taupe", sizes: ["XS", "S", "M", "L", "XL"], image: "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=900&q=85", description: "Fluid pleated trousers cut for movement and effortless drape." },
  { id: "nw-011", name: "Textured Knit Cardigan", category: "jackets", price: 118, color: "Cream", sizes: ["S", "M", "L", "XL"], image: "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?auto=format&fit=crop&w=900&q=85", description: "Soft textured knit with natural buttons and a relaxed shape." },
  { id: "nw-012", name: "Washed Oversized Hoodie", category: "hoodies", price: 94, color: "Faded Red", sizes: ["S", "M", "L", "XL"], image: "https://images.unsplash.com/photo-1620799140188-3b2a02fd9a77?auto=format&fit=crop&w=900&q=85", description: "Garment-washed heavyweight hoodie with a lived-in feel." }
];

function cleanUser(user) {
  return { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  })[character]);
}

async function sendContactEmail({ name, email, subject, message }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("Email service is not configured.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM_EMAIL || "NOVA WEAR <onboarding@resend.dev>",
      to: [process.env.CONTACT_TO_EMAIL || "mindgames765@gmail.com"],
      reply_to: email,
      subject: `[NOVA WEAR] ${subject || "General enquiry"} — ${name}`,
      html: `<h2>New NOVA WEAR contact message</h2><p><b>Name:</b> ${escapeHtml(name)}</p><p><b>Email:</b> ${escapeHtml(email)}</p><p><b>Subject:</b> ${escapeHtml(subject || "General enquiry")}</p><p><b>Message:</b></p><p>${escapeHtml(message).replace(/\n/g, "<br>")}</p>`
    })
  });
  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Email provider rejected the message (${response.status}). ${details.slice(0, 180)}`);
  }
}

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: "Please log in." });
  next();
}

app.use(express.json({ limit: "1mb" }));
app.use(async (_req, _res, next) => {
  try {
    await dbReady;
    next();
  } catch (error) {
    next(error);
  }
});
app.use(cookieSession({
  name: "nova_session",
  secret: process.env.SESSION_SECRET || "nova-wear-demo-session-secret",
  httpOnly: true,
  sameSite: "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000
}));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/products", (_req, res) => res.json(products));

app.post("/api/auth/signup", async (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (name.length < 2 || !email.includes("@") || password.length < 6) {
    return res.status(400).json({ error: "Enter your name, a valid email, and a password of at least 6 characters." });
  }
  const db = await readDb();
  if (db.users.some((u) => u.email === email)) return res.status(409).json({ error: "An account with this email already exists." });
  const user = { id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name, email, passwordHash: await bcrypt.hash(password, 10), createdAt: new Date().toISOString() };
  db.users.push(user);
  await writeDb(db);
  req.session.userId = user.id;
  res.status(201).json({ user: cleanUser(user) });
});

app.post("/api/auth/login", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  const db = await readDb();
  const user = db.users.find((u) => u.email === email);
  if (!user || !user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: "Email or password is incorrect." });
  req.session.userId = user.id;
  res.json({ user: cleanUser(user) });
});

app.post("/api/auth/logout", (req, res) => {
  req.session = null;
  res.json({ ok: true });
});

app.get("/api/auth/me", async (req, res) => {
  if (!req.session.userId) return res.json({ user: null });
  const db = await readDb();
  const user = db.users.find((u) => u.id === req.session.userId);
  res.json({ user: user ? cleanUser(user) : null });
});

app.get("/api/auth/google", (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${req.protocol}://${req.get("host")}/api/auth/google/callback`;
  if (!clientId) return res.status(503).send("Google sign-in is not configured yet.");
  const state = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  req.session.googleOAuthState = state;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    access_type: "online",
    prompt: "select_account",
    state
  });
  res.redirect(`${GOOGLE_AUTH_URL}?${params}`);
});

app.get("/api/auth/google/callback", async (req, res) => {
  const { code, state } = req.query;
  if (!code || !state || state !== req.session.googleOAuthState) return res.status(400).send("Google sign-in could not be verified. Please try again.");
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${req.protocol}://${req.get("host")}/api/auth/google/callback`;
  if (!clientId || !clientSecret) return res.status(503).send("Google sign-in is not configured yet.");
  try {
    const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: String(code),
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code"
      })
    });
    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenData.access_token) throw new Error(tokenData.error_description || "Google authorization failed.");
    const profileResponse = await fetch(GOOGLE_USERINFO_URL, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    const profile = await profileResponse.json();
    if (!profileResponse.ok || !profile.email || profile.email_verified === false) throw new Error(profile.error_description || "A verified Google email could not be loaded.");
    const email = String(profile.email).trim().toLowerCase();
    const db = await readDb();
    let user = db.users.find((item) => item.email === email);
    if (!user) {
      user = {
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: String(profile.name || email.split("@")[0]).trim(),
        email,
        passwordHash: null,
        googleId: profile.sub,
        createdAt: new Date().toISOString()
      };
      db.users.push(user);
    } else if (!user.googleId) {
      user.googleId = profile.sub;
    }
    await writeDb(db);
    req.session.userId = user.id;
    req.session.googleOAuthState = null;
    res.redirect("/?google=success");
  } catch (error) {
    console.error("Google sign-in failed:", error);
    res.redirect("/?google=error");
  }
});

app.post("/api/contact", async (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const subject = String(req.body.subject || "").trim();
  const message = String(req.body.message || "").trim();
  if (name.length < 2 || !email.includes("@") || message.length < 10) return res.status(400).json({ error: "Please complete your name, email, and message." });
  const db = await readDb();
  db.contacts.push({ id: `contact-${Date.now()}`, name, email, subject: subject || "General enquiry", message, createdAt: new Date().toISOString() });
  await writeDb(db);
  try {
    await sendContactEmail({ name, email, subject, message });
    res.status(201).json({ ok: true });
  } catch (error) {
    console.error("Contact email failed:", error);
    res.status(502).json({ error: "The message was saved, but email delivery failed. Please try again later." });
  }
});

app.post("/api/orders", async (req, res) => {
  const { items, customer } = req.body;
  if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ error: "Your cart is empty." });
  const required = ["name", "email", "address", "city", "postal", "country"];
  if (!customer || required.some((key) => !String(customer[key] || "").trim())) return res.status(400).json({ error: "Please complete the delivery details." });
  const email = String(customer.email).trim().toLowerCase();
  if (!email.includes("@")) return res.status(400).json({ error: "Enter a valid email address." });
  const db = await readDb();
  const orderItems = [];
  let subtotal = 0;
  for (const item of items) {
    const product = products.find((p) => p.id === item.id);
    if (!product || !product.sizes.includes(item.size) || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 10) return res.status(400).json({ error: "A cart item is invalid." });
    const line = { id: product.id, name: product.name, size: item.size, qty: item.qty, price: product.price, image: product.image };
    orderItems.push(line);
    subtotal += product.price * item.qty;
  }
  const shipping = subtotal >= 150 ? 0 : 12;
  const tax = Math.round(subtotal * 0.08 * 100) / 100;
  const total = Math.round((subtotal + shipping + tax) * 100) / 100;
  const orderNumber = `NW-${db.nextOrder++}`;
  const order = {
    orderNumber,
    userId: req.session.userId || null,
    customer: { name: String(customer.name).trim(), email, address: String(customer.address).trim(), city: String(customer.city).trim(), postal: String(customer.postal).trim(), country: String(customer.country).trim() },
    items: orderItems,
    subtotal,
    shipping,
    tax,
    total,
    payment: "Demo checkout — no money charged",
    status: "demo_paid",
    createdAt: new Date().toISOString()
  };
  db.orders.push(order);
  await writeDb(db);
  res.status(201).json({ order });
});

app.post("/api/orders/lookup", async (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const orderNumber = String(req.body.orderNumber || "").trim().toUpperCase();
  const db = await readDb();
  const order = db.orders.find((o) => o.customer.email === email && o.orderNumber === orderNumber);
  if (!order) return res.status(404).json({ error: "No matching order was found." });
  res.json({ order });
});

app.get("/api/orders/my", requireAuth, async (req, res) => {
  const db = await readDb();
  res.json({ orders: db.orders.filter((o) => o.userId === req.session.userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

if (require.main === module) {
  dbReady.then(() => app.listen(PORT, () => console.log(`NOVA WEAR is running at http://localhost:${PORT}`))).catch((error) => {
    console.error("Database initialization failed:", error);
    process.exit(1);
  });
}

module.exports = app;
