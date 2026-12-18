export async function getPaymentStatus() {
  try {
    const res = await fetch("/api/payments/status", { credentials: "same-origin" });
    if (!res.ok) return { configured: false, provider: "payphone" };
    return await res.json();
  } catch {
    return { configured: false, provider: "payphone" };
  }
}

export async function prepareCardPayment(payload) {
  const res = await fetch("/api/payments/prepare", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || "No se pudo iniciar el cobro con tarjeta" };
  }
  return data;
}

export async function savePayphoneCredentials({ token, storeId }) {
  const res = await fetch("/api/payments/credentials", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, storeId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    return { ok: false, error: data.error || "No se pudieron guardar las credenciales de PayPhone" };
  }
  return data;
}

export async function confirmCardPayment({ id, clientTxId }) {
  const res = await fetch("/api/payments/confirm", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, clientTxId }),
  });
  return res.json().catch(() => ({ approved: false }));
}
