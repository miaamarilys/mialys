import { formatPrice, getShippingRules } from "./products.js";

export const LEGAL_SLUGS = ["vendedor", "envios", "devoluciones", "privacidad", "terminos"];

export async function hydrateStoreSettings() {
  try {
    const res = await fetch("/api/store/settings");
    if (!res.ok) return null;
    const data = await res.json();
    if (data && typeof data === "object" && Object.keys(data).length) {
      localStorage.setItem("mialys_store_settings", JSON.stringify(data));
      window.dispatchEvent(new Event("mialys-settings-updated"));
      return data;
    }
  } catch {}
  return null;
}

export function getStoreProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem("mialys_store_settings") || "null");
    if (saved && typeof saved === "object") {
      return {
        storeName: saved.storeName || "Mialys Skin",
        city: saved.city || "Ecuador",
        whatsapp: saved.whatsapp || "0998444418",
        ruc: String(saved.ruc || "").trim(),
        legalEmail: String(saved.legalEmail || "").trim(),
      };
    }
  } catch {}
  return {
    storeName: "Mialys Skin",
    city: "Ecuador",
    whatsapp: "0998444418",
    ruc: "",
    legalEmail: "",
  };
}

export function legalNav() {
  return [
    { slug: "vendedor", title: "Quién vende" },
    { slug: "envios", title: "Envíos" },
    { slug: "devoluciones", title: "Cambios y devoluciones" },
    { slug: "privacidad", title: "Privacidad" },
    { slug: "terminos", title: "Términos y condiciones" },
  ];
}

export function getLegalPage(slug) {
  const profile = getStoreProfile();
  const ship = getShippingRules();
  const pages = {
    vendedor: {
      title: "Quién vende",
      summary: "Datos de la tienda para que sepas con quién compras.",
      blocks: [
        {
          heading: "Identidad",
          paragraphs: [
            `${profile.storeName} opera esta tienda en línea y también agenda tratamientos de belleza.`,
            `Atención: lunes a sábado, 9:00 a. m. a 7:00 p. m. WhatsApp ${profile.whatsapp}. Ciudad base: ${profile.city}.`,
            profile.ruc
              ? `Identificación tributaria (RUC): ${profile.ruc}.`
              : "La factura electrónica se emite al confirmar el pedido. Si la necesitas, envíanos cédula o RUC por WhatsApp o en el checkout.",
            profile.legalEmail ? `Correo: ${profile.legalEmail}.` : "",
          ].filter(Boolean),
        },
        {
          heading: "Qué vendemos",
          paragraphs: [
            "No somos tienda de una sola marca. Vendemos productos de varias líneas de belleza y reservas de tratamientos (piel, exfoliaciones y promociones de estética).",
            "Los precios se muestran en dólares de los Estados Unidos (USD), que es la moneda de curso legal en Ecuador.",
          ],
        },
      ],
    },
    envios: {
      title: "Envíos y entregas",
      summary: "Costo y plazos antes de pagar.",
      blocks: [
        {
          heading: "Tarifas",
          paragraphs: [
            `Envío a Quito: ${formatPrice(ship.standard)}. Fuera de Quito se suma ${formatPrice(ship.extraOutside)}.`,
            `Desde ${formatPrice(ship.freeMin)} el envío queda gratis a todo el país, Quito y fuera.`,
            "Despacho de lunes a sábado. Quito y ciudades principales: 2 a 4 días hábiles. El resto del país: hasta 5 días hábiles según courier.",
            "Al entregar el paquete te enviamos la guía por WhatsApp.",
          ],
        },
        {
          heading: "Tratamientos",
          paragraphs: [
            "Las reservas de tratamientos no se envían: se confirman fecha y hora desde el portal. Si cancelas con más de 24 horas, reprogramamos sin costo.",
          ],
        },
      ],
    },
    devoluciones: {
      title: "Cambios y devoluciones",
      summary: "Reglas para cosmética y para tratamientos.",
      blocks: [
        {
          heading: "Productos",
          paragraphs: [
            "Tienes 7 días desde que recibes el pedido para pedir un cambio.",
            "Por normas sanitarias, el producto debe estar sin usar, con sello y empaque original.",
            "Si llega dañado o equivocado, avísanos por WhatsApp en 24 horas con foto. Reponemos sin costo.",
          ],
        },
        {
          heading: "Tratamientos",
          paragraphs: [
            "Puedes cambiar la hora hasta 24 horas antes. Si no asistes sin aviso, la reserva queda cancelada y hay que volver a agendar.",
          ],
        },
      ],
    },
    privacidad: {
      title: "Política de privacidad",
      summary: "Qué datos usamos y para qué, según la LOPDP de Ecuador.",
      blocks: [
        {
          heading: "Qué datos guardamos",
          paragraphs: [
            "Cuenta: nombre, teléfono, correo y, si entras con Google, tu foto de perfil.",
            "Pedidos y reservas: dirección o fecha/hora del tratamiento, y el estado del pago.",
            "Chat de la tienda: los mensajes que envías para atenderte.",
            "Visitas: páginas vistas, para ver qué funciona en la tienda. No vendemos tu lista a terceros.",
          ],
        },
        {
          heading: "Para qué",
          paragraphs: [
            "Crear tu cuenta, confirmar compras y reservas, enviar el pedido, responder el chat y cumplir obligaciones tributarias (factura).",
            "La base legal es tu contrato de compra o reserva y, cuando aplica, tu consentimiento (por ejemplo al registrarte).",
          ],
        },
        {
          heading: "Tus derechos",
          paragraphs: [
            "Puedes pedir acceso, corrección o eliminación de tu cuenta desde “Tu cuenta” o por WhatsApp.",
            "El cobro con tarjeta se hace en PayPhone: el número de tarjeta no se escribe ni se guarda en Mialys.",
          ],
        },
      ],
    },
    terminos: {
      title: "Términos y condiciones",
      summary: "Condiciones de compra, pagos, reservas y uso de la tienda Mialys Skin.",
      blocks: [
        {
          heading: "Pedidos y precios",
          paragraphs: [
            "Todos los precios publicados en Mialys Skin están expresados en dólares de los Estados Unidos (USD).",
            "Los pedidos quedan confirmados una vez validado el pago por PayPhone o verificado el comprobante de transferencia Deuna.",
            "Nos reservamos el derecho de actualizar precios, stock y promociones sin previo aviso antes de la confirmación del pedido.",
          ],
        },
        {
          heading: "Envíos y responsabilidad",
          paragraphs: [
            "El cliente es responsable de proporcionar una dirección exacta y un número de WhatsApp activo para coordinar la entrega.",
            "Los tiempos de entrega son estimados según la ciudad y disponibilidad del courier.",
          ],
        },
        {
          heading: "Tratamientos y propiedad intelectual",
          paragraphs: [
            "Las reservas de tratamientos están sujetas a confirmación de horario por parte de nuestro equipo.",
            "Las marcas comercializadas pertenecen a sus respectivos fabricantes; Mialys Skin comercializa productos originales y tratamientos de estética.",
          ],
        },
      ],
    },
  };
  return pages[slug] || null;
}
