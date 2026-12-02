/** Página pública a la que apunta el código QR. */
export const STORE_URL = "https://mialys.vercel.app";

/**
 * Enlace de cobro extra (opcional). El cobro real de tarjeta usa PayPhone
 * con PAYPHONE_TOKEN y PAYPHONE_STORE_ID en .env.
 */
export const CARD_PAYMENT_URL = "";

/** Enlace o correo de PayPal Business. Vacío: el cobro se coordina por WhatsApp. */
export const PAYPAL_URL = "";

/** Cobro por transferencia: código Deuna. El titular no se escribe en la página. */
export const TRANSFER_URL = "https://pagar.deuna.app/H92p/person?id=v1e_6R11DMMCDK68SM63";
export const TRANSFER_QR = "/transfer-qr.png";
