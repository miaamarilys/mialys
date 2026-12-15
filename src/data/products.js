export const WHATSAPP_DISPLAY = "0998444418";
export const WHATSAPP_NUMBER = "593984444418";

export const BRANDS = ["Avon", "Natura"];
export const BRAND_FILTERS = ["Natura", "Avon", "Chronos", "Tododia", "Ekos"];

export const SKIN_TYPES = ["Piel Seca", "Piel Grasa", "Piel Mixta", "Piel Sensible"];

export const FREE_SHIPPING_THRESHOLD = 35.0;
export const STANDARD_SHIPPING = 3.5;
export const OUTSIDE_QUITO_EXTRA = 2.5;

export function getShippingRules() {
  try {
    const saved = JSON.parse(localStorage.getItem("mialys_store_settings") || "null");
    return {
      standard: Number(saved?.standardShipping ?? STANDARD_SHIPPING),
      extraOutside: Number(saved?.outsideQuitoExtra ?? OUTSIDE_QUITO_EXTRA),
      freeMin: Number(saved?.freeShippingMin ?? FREE_SHIPPING_THRESHOLD),
    };
  } catch {
    return {
      standard: STANDARD_SHIPPING,
      extraOutside: OUTSIDE_QUITO_EXTRA,
      freeMin: FREE_SHIPPING_THRESHOLD,
    };
  }
}

export function isQuitoZone(value) {
  return String(value || "").toLowerCase().includes("quito");
}

export const COUPONS = {
  BIENVENIDA10: {
    code: "BIENVENIDA10",
    description: "10% de descuento en tu compra",
    type: "percent",
    value: 10,
    minSubtotal: 0,
  },
  ENVIOGRATIS: {
    code: "ENVIOGRATIS",
    description: "Envío gratis garantizado",
    type: "free_shipping",
    value: 0,
    minSubtotal: 0,
  },
  MIALYS5: {
    code: "MIALYS5",
    description: "$5.00 de descuento en compras mayores a $20",
    type: "fixed",
    value: 5.0,
    minSubtotal: 20.0,
  },
};

export function productMatchesBrand(product, brandFilter) {
  if (!brandFilter) return true;
  const brand = (product.brand || "").toLowerCase();
  const line = (product.line || "").toLowerCase();
  const label = (product.label || "").toLowerCase();
  const name = (product.name || "").toLowerCase();
  const variant = (product.variant || "").toLowerCase();

  switch (brandFilter) {
    case "Natura":
      return brand.includes("natura");
    case "Avon":
      return brand.includes("avon");
    case "Chronos":
      return line.includes("chronos") || name.includes("chronos") || variant.includes("chronos");
    case "Tododia":
      return label.includes("tododia") || name.includes("tododia") || variant.includes("tododia");
    case "Ekos":
      return line.includes("ekos") || label.includes("ekos") || name.includes("ekos") || variant.includes("ekos");
    default:
      return true;
  }
}

export const featured = [
  { id: "ambar", name: "Crema corporal nutrición prebiótica Avellana y casis", price: 17, image: "/productos/crema-avellana-casis.jpg", stock: 12 },
  { id: "bruma", name: "Crema nocturna Todanoite Té de manzanilla y lavanda", price: 17, image: "/productos/natura-todanoite-lavanda.jpg", stock: 8 },
  { id: "lino", name: "Crema corporal antiestrés Ekos Maracuyá", price: 17, image: "/productos/ekos-maracuja.jpg", stock: 2 },
  { id: "equilibrio", name: "Crema para las manos Ekos Castanha", price: 6, image: "/productos/ekos-castanha-manos.jpg", stock: 15 },
];

export const products = [
{
    id: "nube", brand: "Natura", badge: "Más vendido",
    name: "Crema corporal nutrición prebiótica",
    variant: "Fresa y vainilla dorada",
    label: "Tododia",
    price: 17,
    stock: 9,
    skin: "Piel Seca",
    description: "Nutre e hidrata la piel con prebióticos que cuidan su barrera natural. Aroma dulce de fresa con vainilla dorada.",
    body: "#F7E7D6",
    cap: "#C6A27A",
    wash: "#F3E2D2",
    image: "/carrusel/nube.jpg",
  },
{
    id: "ambar", brand: "Natura", badge: "Nuevo aroma",
    name: "Crema corporal nutrición prebiótica",
    variant: "Avellana y casis",
    label: "Tododia",
    price: 17,
    stock: 12,
    skin: "Piel Seca",
    description: "Textura cremosa que nutre la piel con prebióticos y la deja suave. Aroma envolvente de avellana con casis.",
    body: "#E7D3BE",
    cap: "#8C6239",
    wash: "#EAD9C8",
    image: "/productos/crema-avellana-casis.jpg",
  },
{
    id: "bruma", brand: "Natura", badge: "Nuevo aroma",
    name: "Crema nocturna Todanoite nutrición prebiótica",
    variant: "Té de manzanilla y lavanda",
    label: "Tododia",
    price: 17,
    stock: 8,
    skin: "Piel Grasa",
    description: "Hidrata y calma la piel con prebióticos + B5 que recuperan tu piel mientras duermes. Aroma relajante de té de manzanilla.",
    body: "#F4F7F2",
    cap: "#5F7364",
    wash: "#E4EFE6",
    image: "/productos/natura-todanoite-lavanda.jpg",
  },
{
    id: "lino", brand: "Natura", line: "Ekos", badge: "Pocas unidades",
    name: "Crema corporal antiestrés",
    variant: "Maracuyá",
    variantLabel: "Línea",
    label: "Ekos",
    price: 17,
    stock: 2,
    skin: "Piel Grasa",
    description: "Potencia antiestrés que calma y reequilibra la piel con néctar de maracuyá 400ml.",
    body: "#F6F1E6",
    cap: "#A89878",
    wash: "#E7E2D6",
    image: "/productos/ekos-maracuja.jpg",
  },
{
    id: "equilibrio", brand: "Natura", line: "Ekos", badge: "Más vendido",
    name: "Crema hidratante para las manos",
    variant: "Castanha",
    variantLabel: "Línea",
    label: "Ekos",
    price: 6,
    stock: 15,
    skin: "Piel Mixta",
    description: "Potencia antirressecamento que nutre profundamente la piel de las manos con aceite de castanha 75g.",
    body: "#F8EBE3",
    cap: "#C9897C",
    wash: "#F3E5DC",
    image: "/productos/ekos-castanha-manos.jpg",
  },
{
    id: "perfume-rosa", brand: "Natura", badge: "Pocas unidades", category: "Perfumes",
    name: "Body Splash Fresa y Vainilla Dorada", variant: "Fresa y vainilla dorada 200ml", price: 32, stock: 1,
    description: "Deliciosa e irresistible con notas dulces de fresa y vainilla dorada 200ml.",
    image: "/productos/natura-bodysplash-fresa-vainilla.png"
  },
{
    id: "deo-roll", brand: "Natura", badge: "Más vendido", category: "Desodorantes",
    name: "Desodorante Roll-on", hideName: true,
    variant: "Desodorante antitranspirante Roll-on Avellana y Cassis", variantLabel: "Tipo", price: 6, stock: 14,
    description: "Protección con performance 72h con acción prebiótica. Secado rápido 70ml.",
    image: "/productos/deo-avellana-casis.jpg"
  },
{
    id: "deo-algodao", brand: "Natura", badge: "Nuevo", category: "Desodorantes",
    name: "Desodorante roll-on Leche de algodón",
    variant: "Tododia Leite de Algodão 70ml",
    label: "Tododia",
    price: 6,
    stock: 10,
    description: "Antitranspirante roll-on 72h con acción prebiótica. Aroma suave a leche de algodón. Secado rápido, no mancha la ropa.",
    image: "/productos/deo-leche-algodon.jpg",
  },
{
    id: "deo-piel", brand: "Natura", category: "Desodorantes",
    name: "Desodorante roll-on Piel uniforme",
    variant: "Tododia Pele Uniforme 70ml",
    label: "Tododia",
    price: 6,
    stock: 10,
    description: "Antitranspirante roll-on 72h que ayuda a prevenir el oscurecimiento irregular de la piel. Secado rápido.",
    image: "/productos/deo-piel-uniforme.png",
  },
{
    id: "deo-erva", brand: "Natura", category: "Desodorantes",
    name: "Desodorante roll-on Erva Doce",
    variant: "Natura Erva Doce 70ml",
    price: 6,
    stock: 9,
    description: "Antitranspirante roll-on 72h con aroma fresco a hinojo. Secado rápido y no mancha la ropa.",
    image: "/productos/deo-erva-doce.jpg",
  },
{
    id: "pitanga", brand: "Natura", line: "Ekos", badge: "Nuevo", category: "Cremas",
    name: "Crema corporal antioxidante",
    variant: "Ekos Pitanga 400ml",
    label: "Ekos",
    price: 17,
    stock: 8,
    skin: "Piel Mixta",
    description: "Crema corporal con pitanga que unifica el tono y aporta antioxidantes a la piel. 400ml.",
    image: "/productos/ekos-pitanga.jpg",
  },
{
    id: "avon-toronja", brand: "Avon", badge: "Nuevo", category: "Skincare",
    name: "Mascarilla facial 3 en 1",
    variant: "Avon Care con toronja 75g",
    price: 9,
    stock: 8,
    skin: "Piel Mixta",
    description: "Mascarilla facial que ilumina, aclara e hidrata. Con toronja, para todo tipo de piel. 75g.",
    image: "/productos/avon-care-mascarilla-toronja.png",
  },
{
    id: "avon-cold", brand: "Avon", category: "Skincare",
    name: "Cold cream limpiadora facial",
    variant: "Avon Care 3 en 1",
    price: 11,
    stock: 7,
    skin: "Piel Seca",
    description: "Crema limpiadora 3 en 1: desmaquilla, nutre e hidrata. Con aceite de soya.",
    image: "/productos/avon-care-cold-cream.jpg",
  },
{
    id: "cap-acond-murumuru", brand: "Natura", line: "Ekos", category: "Capilar",
    name: "Acondicionador Murumuru",
    variant: "Ekos Murumuru 300ml",
    price: 16,
    stock: 8,
    description: "Acondicionador de la línea Ekos Murumuru que desenreda y nutre el cabello junto al shampoo reconstructor.",
    image: "/productos/ekos-murumuru-kit.png",
  },
{
    id: "cap-shampoo", brand: "Natura", line: "Ekos", category: "Capilar",
    name: "Shampoo Reconstructor Murumuru", variant: "Ekos Murumuru 300ml", price: 16, stock: 11,
    description: "Limpia suavemente y prepara el cabello para la reconstrucción profunda.",
    image: "/productos/ekos-murumuru-kit.png"
  },
{
    id: "cap-mascarilla", brand: "Natura", line: "Ekos", badge: "Más vendido", category: "Capilar",
    name: "Mascarilla Capilar Murumuru", variant: "Tratamiento intensivo Ekos 200g", price: 18, stock: 7,
    description: "Penetra en la fibra capilar reduciendo las puntas abiertas y el quiebre.",
    image: "/productos/ekos-murumuru-kit.png"
  },
{
    id: "cap-ocho", brand: "Natura", line: "Ekos", badge: "Pocas unidades", category: "Capilar",
    name: "Crema para peinar Murumuru", variant: "Ekos Murumuru 150ml", price: 13.5, stock: 2,
    description: "Desenreda, controla el frizz y sella las cutículas del cabello.",
    image: "/productos/ekos-murumuru-kit.png"
  },
{
    id: "skin-limpiador", brand: "Natura", line: "Chronos", badge: "Nuevo aroma", category: "Skincare",
    name: "Mousse de Limpieza Intensiva", variant: "Biociencia Chronos 85g", price: 18, stock: 10,
    description: "Espuma cremosa y suave que limpia profundamente eliminando impurezas y controlando la oleosidad.",
    image: "/productos/natura-chronos-mousse-limpieza.jpg"
  },
{
    id: "skin-serum", brand: "Natura", line: "Chronos", badge: "Más vendido", category: "Skincare",
    name: "Desmaquillante Bifásico Intensivo", variant: "Biociencia Chronos 150ml", price: 22, stock: 8,
    description: "Retira hasta el maquillaje a prueba de agua sin agredir la piel ni dejar residuo oleoso.",
    image: "/productos/natura-chronos-desmaquillante-bifasico.jpg"
  },
{
    id: "skin-tonico", brand: "Natura", line: "Chronos", category: "Skincare",
    name: "Agua Micelar Desmaquillante Suave", variant: "Biociencia Chronos 150ml", price: 16, stock: 9,
    description: "Fórmula suave sin enjuague que limpia, desmaquilla, protege la microbiota e hidrata por 8 horas.",
    image: "/productos/natura-chronos-agua-micelar.jpg"
  },
{
    id: "skin-mascarilla", brand: "Natura", line: "Chronos", badge: "Descuento por tiempo limitado", category: "Skincare",
    name: "Aceite de Limpieza Desmaquillante", variant: "Biociencia Chronos 100ml", price: 24, stock: 5,
    description: "Aceite limpiador que disuelve suavemente maquillaje, protector solar e impurezas dejando la piel sedosa.",
    image: "/productos/natura-chronos-aceite-limpieza.png"
  },
{
    id: "set-regalo", brand: "Natura", badge: "Descuento por tiempo limitado", category: "Sets",
    name: "Set de cuidado diario", variant: "5 jabones + crema corporal + body splash de fresa y vainilla dorada",
    variantLabel: "Incluye", price: 50, stock: 4,
    description: "5 jabones + crema corporal + body splash de fresa y vainilla dorada.",
    image: "/productos/set-fresa-vainilla.jpg"
  },
{
    id: "set-facial", brand: "Natura", badge: "Más vendido", category: "Sets",
    name: "Set Cuidado Diario Avellana y Cassis", variant: "5 jabones + crema corporal + desodorante",
    variantLabel: "Incluye", price: 34, stock: 6,
    description: "Kit completo Tododia: 5 jabones en barra de 90g + crema corporal nutrición prebiótica 400ml + desodorante roll-on 70ml.",
    image: "/productos/set-avellana-casis.jpg"
  },
{
    id: "set-viaje", brand: "Natura", badge: "Pocas unidades", category: "Sets",
    name: "Set Tododia Todanoite", variant: "Crema corporal nocturna + Desodorante roll-on",
    variantLabel: "Incluye", price: 23, stock: 2,
    description: "Crema nocturna para el cuerpo Nutrición Prebiótica + B5 Té de Manzanilla y Lavanda 400ml + Desodorante antitranspirante roll-on.",
    image: "/productos/set-todanoite-algodao.jpg"
  },
{
    id: "set-cinco", brand: "Natura", line: "Ekos", badge: "Pocas unidades", category: "Sets",
    name: "Set Capilar Reconstructor Murumuru", variant: "Shampoo + Acondicionador + Máscara + Crema peinar",
    variantLabel: "Incluye", price: 43, stock: 3,
    description: "Tratamiento capilar completo con manteca de murumuru que reconstruye la fibra capilar desde la raíz hasta las puntas.",
    image: "/productos/ekos-murumuru-kit.png"
  }
];

export function formatPrice(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(value);
}

export function whatsappLink(message) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

function resolveLiveCoupon(code) {
  const clean = String(code || "").trim().toUpperCase();
  if (!clean) return null;
  try {
    const saved = JSON.parse(localStorage.getItem("mialys_custom_coupons") || "null");
    if (Array.isArray(saved)) {
      const found = saved.find((item) => String(item.code || "").toUpperCase() === clean);
      if (found) return found.active === false ? null : found;
    }
  } catch {}
  return COUPONS[clean] || null;
}

export function calculateCartSummary(items, couponCode = null, zone = "quito") {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  let discount = 0;
  let couponApplied = null;
  const rules = getShippingRules();
  const outside = zone === "fuera";

  const coupon = resolveLiveCoupon(couponCode);
  if (coupon && subtotal >= Number(coupon.minSubtotal || 0)) {
    couponApplied = coupon;
    if (coupon.type === "percent") {
      discount = Number(((subtotal * coupon.value) / 100).toFixed(2));
    } else if (coupon.type === "fixed") {
      discount = Math.min(coupon.value, subtotal);
    }
  }

  const freeShippingByThreshold = subtotal >= rules.freeMin;
  const freeShippingByCoupon = couponApplied?.type === "free_shipping";
  const isFreeShipping = (freeShippingByThreshold || freeShippingByCoupon) && subtotal > 0;
  const baseShipping = subtotal === 0 || isFreeShipping ? 0 : rules.standard;
  const outsideExtra = subtotal === 0 || !outside || isFreeShipping ? 0 : rules.extraOutside;
  const shipping = Number((baseShipping + outsideExtra).toFixed(2));
  const total = Math.max(0, Number((subtotal - discount + shipping).toFixed(2)));
  const quitoRate = rules.standard;
  const fueraRate = Number((rules.standard + rules.extraOutside).toFixed(2));

  return {
    subtotal,
    discount,
    shipping,
    baseShipping,
    outsideExtra,
    zone: outside ? "fuera" : "quito",
    total,
    isFreeShipping,
    freeMin: rules.freeMin,
    quitoRate,
    fueraRate,
    couponApplied,
    neededForFreeShipping: Math.max(0, Number((rules.freeMin - subtotal).toFixed(2))),
    progressPercent: Math.min(100, Math.round((subtotal / rules.freeMin) * 100)),
  };
}
