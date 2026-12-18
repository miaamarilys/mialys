const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

// Isolate test storage from real .data and live Firestore
const testTmp = fs.mkdtempSync(path.join(os.tmpdir(), "mialys-test-"));
process.env.TMP = testTmp;
process.env.TEMP = testTmp;
process.env.VERCEL = "1";
process.env.VITE_FIREBASE_PROJECT_ID = "";
process.env.FIREBASE_PROJECT_ID = "";
process.env.VITE_FIREBASE_API_KEY = "";
process.env.FIREBASE_API_KEY = "";
process.env.SESSION_SECRET = "automated-test-session-secret-0123456789";

const { handleApiRequest } = require("../server/apiHandler.cjs");

async function callApi(method, url, body = null, cookie = "") {
  const req = {
    method,
    url,
    headers: {
      host: "mialys.vercel.app",
      "x-forwarded-proto": "https",
      ...(cookie ? { cookie } : {}),
    },
    body: body || undefined,
    socket: { remoteAddress: "127.0.0.1" },
  };
  let statusCode = 200;
  const headers = {};
  let raw = "";
  const res = {
    get statusCode() {
      return statusCode;
    },
    set statusCode(v) {
      statusCode = v;
    },
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    getHeader(k) {
      return headers[k.toLowerCase()];
    },
    end(chunk = "") {
      raw += String(chunk || "");
      this.writableEnded = true;
    },
    writableEnded: false,
  };
  await handleApiRequest(req, res);
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    data = raw;
  }
  const setCookie = headers["set-cookie"];
  const cookiePair = Array.isArray(setCookie)
    ? setCookie[0].split(";")[0]
    : typeof setCookie === "string"
      ? setCookie.split(";")[0]
      : "";
  return { status: statusCode, data, headers, cookiePair };
}

let customerCookie = "";
let firstOrderId = "";

test("unauthenticated requests cannot access protected endpoints", async () => {
  assert.equal((await callApi("GET", "/api/auth/accounts?actorEmail=admin@mialys.com")).status, 401);
  assert.equal((await callApi("POST", "/api/payments/credentials", { token: "x", storeId: "y" })).status, 401);
  assert.equal(
    (await callApi("POST", "/api/auth/link-phone", { email: "a@b.com", phone: "0991112222", password: "Password123!" })).status,
    401
  );
  assert.equal((await callApi("GET", "/api/store/orders")).status, 401);
  assert.equal((await callApi("POST", "/api/store/products", { id: "x", name: "X", price: 1 })).status, 401);
  assert.equal((await callApi("GET", "/api/visits/stats")).status, 401);
  assert.equal((await callApi("POST", "/api/whatsapp/send", { to: "0998444418", text: "hi" })).status, 401);
  assert.equal((await callApi("GET", "/api/whatsapp/conversations")).status, 401);
});

test("registration enforces 8+ char password and issues HttpOnly signed cookie", async () => {
  const weak = await callApi("POST", "/api/auth/register", {
    name: "Ana",
    phone: "0991234567",
    email: "ana@test.com",
    password: "1234",
  });
  assert.equal(weak.status, 400);

  const ok = await callApi("POST", "/api/auth/register", {
    name: "Ana",
    phone: "0991234567",
    email: "ana@test.com",
    password: "Password123!",
  });
  assert.equal(ok.status, 200);
  assert.match(String(ok.headers["set-cookie"]), /HttpOnly/);
  customerCookie = ok.cookiePair;

  const me = await callApi("GET", "/api/auth/me", null, customerCookie);
  assert.equal(me.status, 200);
  assert.equal(me.data.authenticated, true);
  assert.equal(me.data.user.email, "ana@test.com");

  const forbidden = await callApi("GET", "/api/auth/accounts", null, customerCookie);
  assert.equal(forbidden.status, 403);
});

test("orders recalculate server-side prices, prevent status spoof, and never collide IDs", async () => {
  const o1 = await callApi(
    "POST",
    "/api/store/orders",
    {
      customer_name: "Ana",
      customer_phone: "0991234567",
      customer_address: "Av. Amazonas, Quito",
      items: [{ id: "nube", name: "Crema", qty: 1, price: 0.01 }],
      total: 0.01,
      shipping_zone: "quito",
      status: "Pagado",
    },
    customerCookie
  );
  assert.equal(o1.status, 200);
  assert.equal(o1.data.order.total, 20.5);
  assert.equal(o1.data.order.status, "Pendiente de comprobante");
  firstOrderId = o1.data.order.id;

  const o2 = await callApi(
    "POST",
    "/api/store/orders",
    {
      customer_name: "Ana",
      customer_phone: "0991234567",
      customer_address: "Cuenca",
      items: [{ id: "nube", name: "Crema", qty: 1, price: 17 }],
      shipping_zone: "fuera",
      coupon_code: "BIENVENIDA10",
    },
    customerCookie
  );
  assert.equal(o2.status, 200);
  assert.notEqual(o2.data.order.id, firstOrderId);
  assert.equal(o2.data.order.total, 21.3);

  const mine = await callApi("GET", "/api/store/orders/mine", null, customerCookie);
  assert.equal(mine.status, 200);
  assert.equal(mine.data.orders.length, 2);
});

test("Deuna receipt upload enforces ownership and image validation", async () => {
  const tinyJpg = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==";

  const wrongPhone = await callApi("POST", `/api/store/orders/${firstOrderId}/receipt`, {
    phone: "0990000000",
    receiptUrl: tinyJpg,
  });
  assert.equal(wrongPhone.status, 403);

  const badFormat = await callApi(
    "POST",
    `/api/store/orders/${firstOrderId}/receipt`,
    { phone: "0991234567", receiptUrl: "javascript:alert(1)" },
    customerCookie
  );
  assert.equal(badFormat.status, 400);

  const good = await callApi(
    "POST",
    `/api/store/orders/${firstOrderId}/receipt`,
    { phone: "0991234567", receiptUrl: tinyJpg },
    customerCookie
  );
  assert.equal(good.status, 200);
  assert.equal(good.data.order.status, "Comprobante recibido");
});

test("public bookings and reviews endpoints persist records", async () => {
  const booking = await callApi("POST", "/api/store/bookings", {
    name: "Ana",
    phone: "0991234567",
    treatmentTitle: "Exfoliación",
  });
  assert.equal(booking.status, 200);
  assert.ok(booking.data.booking.id);

  const review = await callApi("POST", "/api/store/reviews", {
    productId: "nube",
    name: "Ana",
    rating: 5,
    text: "Excelente producto",
  });
  assert.equal(review.status, 200);
  assert.ok(review.data.review.id);
});

test("store chat accepts valid image uploads and rejects unsafe image URLs", async () => {
  const tinyJpg = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==";

  const badImg = await callApi("POST", "/api/whatsapp/inbound", {
    phone: "0991234567",
    name: "Ana",
    text: "",
    image: "javascript:alert(1)",
  });
  assert.equal(badImg.status, 400);

  const okImg = await callApi("POST", "/api/whatsapp/inbound", {
    phone: "0991234567",
    name: "Ana",
    text: "Aquí está mi foto",
    image: tinyJpg,
  });
  assert.equal(okImg.status, 200);
  const lastMsg = okImg.data.conversation.messages.at(-1);
  assert.equal(lastMsg.image, tinyJpg);
  assert.equal(lastMsg.text, "Aquí está mi foto");
});

test.after(() => {
  try {
    fs.rmSync(testTmp, { recursive: true, force: true });
  } catch {}
});
