/** Página pública a la que apunta el código QR. */
export const STORE_URL = "https://mialys.vercel.app";

/**
 * Enlace de cobro con tarjeta (PayPhone, Kushki o link de pago del banco).
 * Vacío: el cliente pide el enlace por WhatsApp y la tienda no muestra la cuenta ni el titular.
 */
export const CARD_PAYMENT_URL = "";

/** Enlace o correo de PayPal Business. Vacío: el cobro se coordina por WhatsApp. */
export const PAYPAL_URL = "";

/** Cobro por transferencia: código Deuna. El titular no se escribe en la página. */
export const TRANSFER_URL = "https://pagar.deuna.app/H92p/person?id=v1e_6R11DMMCDK68SM63";
export const TRANSFER_QR = "/transfer-qr.png";
