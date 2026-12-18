import { useState, useEffect, useMemo, useRef } from "react";
import { getOrders, updateOrder, formatOrderNumber, orderSlaLevel } from "../services/orderService.js";
import {
  getProducts,
  updateProduct,
  createProduct,
  toggleProductPause,
  toggleProductFeatured,
  deleteProduct,
} from "../services/productService.js";
import { formatPrice } from "../services/cartService.js";
import {
  buildActivityBuckets,
  dayKeyFrom,
  emptyVisitStats,
  fetchVisitStats,
  hourKeyFrom,
  monthKeyFrom,
  tzParts,
  visitsForBucket,
} from "../services/visitService.js";
import { getWhatsAppConversations, sendWhatsAppMessage } from "../services/whatsappService.js";
import { getLocalConversations, subscribeChats, totalUnread } from "../services/chatService.js";
import WhatsAppInbox from "./WhatsAppInbox.jsx";
import ChatScriptsPage from "./ChatScriptsPage.jsx";
import { BRAND_FILTERS } from "../data/products.js";
import { deleteCouponRemote, generateCouponCode, hydrateCoupons, loadCoupons, saveCoupons } from "../services/couponService.js";
import PortalBookings from "./PortalBookings.jsx";
import PortalPromos from "./PortalPromos.jsx";
import { getPaymentStatus, savePayphoneCredentials } from "../services/paymentService.js";
import {
  DashboardIcon,
  PackageIcon,
  SparklesIcon,
  TicketIcon,
  SettingsIcon,
  StoreIcon,
  LogoutIcon,
  StarIcon,
  EyeIcon,
  EyeOffIcon,
  PencilIcon,
  CopyIcon,
  TrashIcon,
  WhatsAppIcon,
  ChatScriptsIcon,
  SearchIcon,
  DownloadIcon,
  PlusIcon,
  CloseIcon,
  CheckIcon,
  MoneyIcon,
  AlertTriangleIcon,
  UserIcon,
  UsersIcon,
  CreditCardIcon,
  PhoneIcon,
  TruckIcon,
  BagIcon,
  ChevronDownIcon,
  MenuIcon,
  FilterIcon,
  CalendarIcon,
} from "./Icons.jsx";
import {
  deleteAccount,
  getCustomer,
  getPortalOperator,
  isPortalSession,
  isStaffUser,
  isSuperAdmin,
  listAccounts,
  saveAccount,
  staffRoleLabel,
} from "../services/customerAuth.js";
const MONTH_SHORT = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

const ORDER_STATUS_MAP = {
  "Pendiente de pago": { label: "Pendiente de pago", badgeClass: "status-wait" },
  "Pendiente de comprobante": { label: "Pendiente de comprobante", badgeClass: "status-wait" },
  "Comprobante recibido": { label: "Comprobante recibido", badgeClass: "status-paid" },
  "En preparación": { label: "En preparación", badgeClass: "status-prep" },
  "Enviado": { label: "Enviado en camino", badgeClass: "status-sent" },
  "Entregado": { label: "Completado", badgeClass: "status-done" },
  "Pagado": { label: "Pagado (Por despachar)", badgeClass: "status-paid" },
  "Cancelado": { label: "Cancelado", badgeClass: "status-cancelled" },
};

const ORDER_FILTERS = [
  ["todos", "Todos los pedidos"],
  ["atrasados", "Atrasados"],
  ["Pendiente de pago", "Pendiente de pago"],
  ["por-despachar", "Por despachar"],
  ["Enviado", "En camino"],
  ["Entregado", "Entregado"],
  ["Cancelado", "Cancelado"],
];

function orderZone(order) {
  if (order?.shipping_zone === "quito" || order?.shipping_zone === "fuera") return order.shipping_zone;
  const text = `${order?.city || ""} ${order?.customer_address || ""}`.toLowerCase();
  return text.includes("quito") ? "quito" : "fuera";
}

function orderZoneLabel(order) {
  return orderZone(order) === "quito" ? "Dentro de Quito" : "Fuera de Quito";
}

function paymentTypeLabel(order) {
  const raw = String(order?.payment_method || "").split("(")[0].trim();
  return raw || "No registrado";
}

function canCompleteOrder(order) {
  return order?.status !== "Entregado" && order?.status !== "Cancelado";
}

function getStatusIcon(status, size = 15) {
  switch (status) {
    case "Pendiente de pago":
      return <CreditCardIcon size={size} />;
    case "En preparación":
      return <PackageIcon size={size} />;
    case "Enviado":
      return <TruckIcon size={size} />;
    case "Entregado":
      return <CheckIcon size={size} />;
    case "Pagado":
      return <CreditCardIcon size={size} />;
    case "Cancelado":
      return <CloseIcon size={size} />;
    default:
      return <PackageIcon size={size} />;
  }
}

const IMAGE_PRESETS = [
  { label: "Tododia Fresa & Vainilla", url: "/carrusel/nube.jpg" },
  { label: "Tododia Avellana & Casis", url: "/carrusel/ambar.jpg" },
  { label: "Tododia Manzanilla & Lavanda", url: "/carrusel/bruma.jpg" },
  { label: "Ekos Maracuyá Antiestrés", url: "/carrusel/lino.jpg" },
  { label: "Ekos Castanha Hidratante", url: "/carrusel/equilibrio.jpg" },
  { label: "Local Atención / Set", url: "/local/local-atencion.jpg" },
  { label: "Local Productos / Detalle", url: "/local/local-productos.jpg" },
];

function readPortalAuthed() {
  return isPortalSession();
}

export default function PortalEmpresarial({ onBackToStore, onLogout }) {
  // Autenticación
  const [isAuthenticated, setIsAuthenticated] = useState(() => readPortalAuthed());

  const PORTAL_TABS = ["dashboard", "orders", "bookings", "contacts", "users", "chat", "scripts", "catalog", "coupons", "settings"];
  const PORTAL_TAB_KEY = "mialys_portal_tab";

  function readPortalTab() {
    const fromUrl = new URLSearchParams(window.location.search).get("tab");
    if (PORTAL_TABS.includes(fromUrl)) return fromUrl;
    const saved = localStorage.getItem(PORTAL_TAB_KEY);
    if (PORTAL_TABS.includes(saved)) return saved;
    return "dashboard";
  }

  const [activeTab, setActiveTab] = useState(() => readPortalTab());
  const [navMin, setNavMin] = useState(
    () => window.innerWidth > 860 && localStorage.getItem("mialys_nav_min") === "true"
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [orderFiltersOpen, setOrderFiltersOpen] = useState(false);
  const [catalogFiltersOpen, setCatalogFiltersOpen] = useState(false);
  const orderFilterWrapRef = useRef(null);
  const catalogFilterWrapRef = useRef(null);

  useEffect(() => {
    if (!orderFiltersOpen && !catalogFiltersOpen) return undefined;
    function handleClickOutside(event) {
      if (orderFiltersOpen && !orderFilterWrapRef.current?.contains(event.target)) {
        setOrderFiltersOpen(false);
      }
      if (catalogFiltersOpen && !catalogFilterWrapRef.current?.contains(event.target)) {
        setCatalogFiltersOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [orderFiltersOpen, catalogFiltersOpen]);

  function goTab(tab) {
    if (!PORTAL_TABS.includes(tab)) return;
    setActiveTab(tab);
    setMobileNavOpen(false);
    localStorage.setItem(PORTAL_TAB_KEY, tab);
    const params = new URLSearchParams();
    params.set("admin", "true");
    if (tab !== "dashboard") params.set("tab", tab);
    window.history.replaceState(null, "", `/?${params.toString()}`);
  }

  function toggleNavMin() {
    setNavMin((current) => {
      const next = !current;
      localStorage.setItem("mialys_nav_min", String(next));
      return next;
    });
  }

  // Notificaciones Toast
  const [toast, setToast] = useState("");
  const [visitStats, setVisitStats] = useState(() => emptyVisitStats());
  const [activityView, setActivityView] = useState("month");
  const [activityCursor, setActivityCursor] = useState(() => new Date());
  const [stockAlertOpen, setStockAlertOpen] = useState(false);
  const [stockAlertHidden, setStockAlertHidden] = useState(false);
  const [chatUnread, setChatUnread] = useState(0);

  // -------------------------------------------------------------
  // ESTADOS DE PEDIDOS
  // -------------------------------------------------------------
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [orderFilter, setOrderFilter] = useState("todos");
  const [orderSearch, setOrderSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);

  // -------------------------------------------------------------
  // ESTADOS DE CATÁLOGO E INVENTARIO
  // -------------------------------------------------------------
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState("Todas");
  const [categoryFilter, setCategoryFilter] = useState("Todas");
  const [stockStatusFilter, setStockStatusFilter] = useState("todos"); // "todos" | "in_stock" | "low_stock" | "out_of_stock" | "featured" | "paused"
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  // Formulario de Producto (Crear / Editar)
  const [productForm, setProductForm] = useState({
    name: "",
    brand: "",
    category: "Cremas",
    price: 18,
    stock: 12,
    variant: "",
    skin: "Piel Seca",
    description: "",
    badge: "Más vendido",
    featured: true,
    image: "/carrusel/nube.jpg",
  });

  // -------------------------------------------------------------
  // ESTADOS DE CONTACTOS
  // -------------------------------------------------------------
  const [customContacts, setCustomContacts] = useState(() => {
    try {
      const saved = localStorage.getItem("mialys_custom_contacts");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [accounts, setAccounts] = useState([]);
  const [accountSearch, setAccountSearch] = useState("");
  const [accountBusyId, setAccountBusyId] = useState("");
  const [editingAccount, setEditingAccount] = useState(null);
  const [accountForm, setAccountForm] = useState({ name: "", email: "", phone: "", role: "customer" });
  const [accountToDelete, setAccountToDelete] = useState(null);
  const [editingContact, setEditingContact] = useState(null);
  const operator = getPortalOperator();
  const operatorIsSuper = isSuperAdmin(operator);
  const [contactSearch, setContactSearch] = useState("");
  const [contactSourceFilter, setContactSourceFilter] = useState("todos");
  const [showContactModal, setShowContactModal] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: "",
    phone: "",
    email: "",
    city: "",
    address: "",
    notes: "",
  });

  // -------------------------------------------------------------
  // ESTADOS DE CUPONES Y CONFIGURACIÓN
  // -------------------------------------------------------------
  const [coupons, setCoupons] = useState(() => loadCoupons());
  const [newCouponType, setNewCouponType] = useState("percent");
  const [newCouponVal, setNewCouponVal] = useState(10);
  const [newCouponDesc, setNewCouponDesc] = useState("");
  const [couponError, setCouponError] = useState("");
  const [editingCoupon, setEditingCoupon] = useState("");
  const [copiedCode, setCopiedCode] = useState("");
  const [couponFormOpen, setCouponFormOpen] = useState(false);
  const [couponToDelete, setCouponToDelete] = useState("");
  const [productToDelete, setProductToDelete] = useState(null);
  const [payphoneForm, setPayphoneForm] = useState({ token: "", storeId: "" });
  const [payphoneStatus, setPayphoneStatus] = useState({ configured: false, hasToken: false, hasStoreId: false });

  // Configuración general
  const [storeSettings, setStoreSettings] = useState(() => {
    try {
      const saved = localStorage.getItem("mialys_store_settings");
      return saved
        ? JSON.parse(saved)
        : {
            whatsapp: "0998444418",
            freeShippingMin: 35.0,
            standardShipping: 3.5,
            outsideQuitoExtra: 2.5,
            storeName: "Mialys Skin Cosméticos",
            city: "Guayaquil / Quito, Ecuador",
          };
    } catch {
      return {
        whatsapp: "0998444418",
        freeShippingMin: 35.0,
        standardShipping: 3.5,
        outsideQuitoExtra: 2.5,
        storeName: "Mialys Skin Cosméticos",
        city: "Guayaquil / Quito, Ecuador",
      };
    }
  });

  // Cargar datos al autenticar
  useEffect(() => {
    if (isAuthenticated) {
      loadData();
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    function paintBadge() {
      setChatUnread(totalUnread(getLocalConversations()));
    }
    async function refreshChatBadge() {
      paintBadge();
      await getWhatsAppConversations().catch(() => []);
      paintBadge();
    }
    paintBadge();
    const timer = window.setInterval(refreshChatBadge, 4000);
    const stop = subscribeChats(paintBadge);
    refreshChatBadge();
    return () => {
      window.clearInterval(timer);
      stop();
    };
  }, [isAuthenticated]);

  async function loadData() {
    setLoadingOrders(true);
    setLoadingProducts(true);
    listAccounts()
      .then((data) => setAccounts(data || []))
      .catch(() => setAccounts([]));
    hydrateCoupons()
      .then((liveCoupons) => {
        if (Array.isArray(liveCoupons) && liveCoupons.length) setCoupons(liveCoupons);
      })
      .catch(() => {});
    fetch("/api/store/settings", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((liveSettings) => {
        if (liveSettings && typeof liveSettings === "object" && Object.keys(liveSettings).length) {
          setStoreSettings((prev) => ({ ...prev, ...liveSettings }));
          localStorage.setItem("mialys_store_settings", JSON.stringify(liveSettings));
        }
      })
      .catch(() => {});
    const [ordersData, productsData] = await Promise.all([
      getOrders().catch(() => []),
      getProducts(true).catch(() => []),
    ]);
    setOrders(ordersData || []);
    setProducts(productsData || []);
    fetchVisitStats({ view: activityView })
      .then((data) => setVisitStats(data))
      .catch(() => setVisitStats(emptyVisitStats()));
    try {
      const status = await getPaymentStatus();
      setPayphoneStatus(status);
    } catch {}
    setLoadingOrders(false);
    setLoadingProducts(false);
  }

  function showToastMsg(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  }

  // -------------------------------------------------------------
  // AUTENTICACIÓN
  // -------------------------------------------------------------
  function handleLogout() {
    setSelectedOrder(null);
    onLogout?.();
  }

  // -------------------------------------------------------------
  // ACCIONES DE PEDIDOS
  // -------------------------------------------------------------
  async function handleUpdateOrderStatus(orderId, nextStatus) {
    const updated = await updateOrder(orderId, { status: nextStatus });
    setOrders(updated);
    const current = updated.find((o) => o.id === orderId);
    if (selectedOrder?.id === orderId) {
      setSelectedOrder(current);
    }
    showToastMsg(`Estado de pedido actualizado a: ${nextStatus}`);

    if (nextStatus === "Enviado" && current) {
      sendWhatsAppTracking(current);
    }
  }

  async function handleSaveShippingData(orderId, updates) {
    const updated = await updateOrder(orderId, updates);
    setOrders(updated);
    if (selectedOrder?.id === orderId) {
      setSelectedOrder((prev) => ({ ...prev, ...updates }));
    }
    showToastMsg("Datos de transporte guardados");
  }

  async function sendWhatsAppTracking(order) {
    const cleanPhone = (order.customer_phone || "").replace(/\D/g, "");
    const targetPhone = cleanPhone.startsWith("0")
      ? `593${cleanPhone.slice(1)}`
      : cleanPhone.length === 9
      ? `593${cleanPhone}`
      : cleanPhone;

    let text = "";
    if (order.status === "Enviado") {
      text = `Hola ${order.customer_name}, tu pedido #${formatOrderNumber(order.id)} ya va en camino. ¡Gracias por tu compra en Mialys Skin!`;
    } else if (order.status === "Entregado") {
      text = `Hola ${order.customer_name}, tu pedido #${formatOrderNumber(order.id)} ha sido entregado. ¡Esperamos que disfrutes tus productos Mialys Skin!`;
    } else {
      text = `Hola ${order.customer_name}, tu pedido #${formatOrderNumber(order.id)} está en revisión. Te avisamos cuando salga. ¡Gracias por confiar en Mialys Skin!`;
    }

    const apiResult = await sendWhatsAppMessage({
      to: targetPhone,
      text,
      name: order.customer_name,
      source: `order-${order.id}`,
    });
    if (apiResult.ok) {
      showToastMsg("Mensaje enviado al chat de la tienda");
      goTab("chat");
      return;
    }
    showToastMsg(apiResult.error || "No se pudo guardar el mensaje");
  }

  function exportOrdersToCSV() {
    if (!orders.length) {
      showToastMsg("No hay pedidos registrados para exportar.");
      return;
    }

    const headers = [
      "ID Pedido",
      "Fecha Creación",
      "Cliente",
      "Teléfono",
      "Email",
      "Dirección Entrega",
      "Productos",
      "Total USD",
      "Método Pago",
      "Estado",
      "Notas",
    ];

    const rows = orders.map((o) => {
      const itemsList = (o.items || []).map((i) => `${i.name} (x${i.qty})`).join("; ");
      const dateStr = o.created_at ? new Date(o.created_at).toLocaleString("es-EC") : "";
      return [
        `"${o.id || ""}"`,
        `"${dateStr}"`,
        `"${(o.customer_name || "").replace(/"/g, '""')}"`,
        `"${o.customer_phone || ""}"`,
        `"${o.customer_email || ""}"`,
        `"${(o.customer_address || "").replace(/"/g, '""')}"`,
        `"${itemsList.replace(/"/g, '""')}"`,
        `"${o.total || 0}"`,
        `"${(o.payment_method || "").replace(/"/g, '""')}"`,
        `"${o.status || ""}"`,
        `"${(o.notes || "").replace(/"/g, '""')}"`,
      ].join(",");
    });

    const csvContent = "\uFEFF" + [headers.join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Mialys_Reporte_Pedidos_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToastMsg("Reporte de pedidos exportado a Excel exitosamente");
  }

  // -------------------------------------------------------------
  // ACCIONES DE CATÁLOGO E INVENTARIO
  // -------------------------------------------------------------
  async function handleToggleProductPause(prodId) {
    const updated = await toggleProductPause(prodId);
    setProducts(updated);
    showToastMsg("Visibilidad del producto en tienda actualizada");
  }

  async function handleToggleFeatured(prodId) {
    const updated = await toggleProductFeatured(prodId);
    setProducts(updated);
    const target = updated.find((p) => p.id === prodId);
    if (target?.featured) {
      showToastMsg(`⭐ "${target.name}" se agregó a la Página Principal`);
    } else {
      showToastMsg(`Retirado de la Página Principal`);
    }
  }

  async function handleQuickStockChange(prodId, delta) {
    const target = products.find((p) => p.id === prodId);
    if (!target) return;
    const newStock = Math.max(0, (target.stock ?? 10) + delta);
    const updated = await updateProduct(prodId, { stock: newStock });
    setProducts(updated);
    showToastMsg(`Stock actualizado: ${newStock} unidades`);
  }

  async function handleSetStockZero(prodId) {
    const updated = await updateProduct(prodId, { stock: 0 });
    setProducts(updated);
    showToastMsg(`Producto marcado como AGOTADO`);
  }

  async function handleQuickUpdateProduct(prodId, updates) {
    const updated = await updateProduct(prodId, updates);
    setProducts(updated);
    showToastMsg("Cambio de producto guardado");
  }

  function handleDeleteProduct(prodId, prodName) {
    setProductToDelete({ id: prodId, name: prodName });
  }

  async function confirmDeleteProduct() {
    if (!productToDelete) return;
    const { id, name } = productToDelete;
    const updated = await deleteProduct(id);
    setProducts(updated);
    setProductToDelete(null);
    showToastMsg(`Producto "${name}" eliminado definitivamente`);
  }

  function handleOpenCreateProduct() {
    setEditingProduct(null);
    setProductForm({
      name: "",
      brand: "",
      category: "Cremas",
      price: 18,
      stock: 12,
      variant: "",
      skin: "Todo tipo de piel",
      description: "",
      badge: "Más vendido",
      featured: true, // Por defecto se puede poner en portada
      image: "/carrusel/nube.jpg",
    });
    setShowProductModal(true);
  }

  function handleOpenEditProduct(prod) {
    setEditingProduct(prod);
    setProductForm({
      name: prod.name || "",
      brand: prod.brand || "",
      category: prod.category || "Cremas",
      price: prod.price || 0,
      stock: prod.stock ?? 10,
      variant: prod.variant || "",
      skin: prod.skin || "Todo tipo de piel",
      description: prod.description || "",
      badge: prod.badge || "Más vendido",
      featured: Boolean(prod.featured),
      image: prod.image || "/carrusel/nube.jpg",
    });
    setShowProductModal(true);
  }

  async function handleSaveProductForm(e) {
    e.preventDefault();
    if (!productForm.name.trim()) {
      alert("Por favor ingresa un nombre para el producto.");
      return;
    }

    if (editingProduct) {
      const updated = await updateProduct(editingProduct.id, {
        ...productForm,
        price: Number(productForm.price),
        stock: Number(productForm.stock),
        featured: Boolean(productForm.featured),
      });
      setProducts(updated);
      showToastMsg(`"${productForm.name}" actualizado correctamente`);
    } else {
      const updated = await createProduct({
        ...productForm,
        price: Number(productForm.price),
        stock: Number(productForm.stock),
        featured: Boolean(productForm.featured),
      });
      setProducts(updated);
      showToastMsg(`Nuevo producto "${productForm.name}" agregado y publicado`);
    }

    setShowProductModal(false);
    setEditingProduct(null);
  }

  // -------------------------------------------------------------
  // ACCIONES DE CUPONES
  // -------------------------------------------------------------
  function persistCoupons(nextList) {
    const saved = saveCoupons(nextList);
    setCoupons(saved);
    return saved;
  }

  function resetCouponForm() {
    setEditingCoupon("");
    setNewCouponType("percent");
    setNewCouponVal(10);
    setNewCouponDesc("");
    setCouponError("");
    setCouponFormOpen(false);
  }

  function openCreateCoupon() {
    setEditingCoupon("");
    setNewCouponType("percent");
    setNewCouponVal(10);
    setNewCouponDesc("");
    setCouponError("");
    setCouponFormOpen(true);
  }

  function uniqueCouponCode() {
    const used = new Set(coupons.map((c) => c.code));
    let code = generateCouponCode();
    while (used.has(code)) code = generateCouponCode();
    return code;
  }

  function handleAddCoupon(e) {
    e.preventDefault();
    const codeClean = editingCoupon || uniqueCouponCode();
    if (newCouponType !== "free_shipping" && Number(newCouponVal) <= 0) {
      setCouponError("Indica un valor de descuento mayor a 0.");
      return;
    }

    const payload = {
      code: codeClean,
      type: newCouponType,
      value: newCouponType === "free_shipping" ? 0 : Number(newCouponVal),
      description:
        newCouponDesc.trim() ||
        (newCouponType === "percent"
          ? `${newCouponVal}% de descuento`
          : newCouponType === "fixed"
          ? `$${Number(newCouponVal).toFixed(2)} de descuento`
          : "Envío gratis"),
      minSubtotal: 0,
      active: true,
    };

    const nextList = editingCoupon
      ? coupons.map((c) => (c.code === editingCoupon ? { ...c, ...payload } : c))
      : [...coupons, payload];

    persistCoupons(nextList);
    showToastMsg(editingCoupon ? `Cupón ${codeClean} actualizado` : `Cupón ${codeClean} creado`);
    resetCouponForm();
  }

  function handleEditCoupon(coupon) {
    setEditingCoupon(coupon.code);
    setNewCouponType(coupon.type || "percent");
    setNewCouponVal(coupon.value || 10);
    setNewCouponDesc(coupon.description || "");
    setCouponError("");
    setCouponFormOpen(true);
  }

  function handleToggleCoupon(code) {
    const nextList = coupons.map((c) =>
      c.code === code ? { ...c, active: c.active === false } : c
    );
    persistCoupons(nextList);
    showToastMsg("Estado de cupón actualizado");
  }

  function handleDeleteCoupon(code) {
    setCouponToDelete(code);
  }

  function confirmDeleteCoupon() {
    const code = couponToDelete;
    if (!code) return;
    persistCoupons(coupons.filter((c) => c.code !== code));
    if (editingCoupon === code) resetCouponForm();
    deleteCouponRemote(code);
    setCouponToDelete("");
    showToastMsg(`Cupón ${code} eliminado`);
  }

  async function handleCopyCoupon(code) {
    try {
      await navigator.clipboard.writeText(code);
    } catch {}
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(""), 1600);
    showToastMsg(`Código ${code} copiado`);
  }

  // -------------------------------------------------------------
  // CONFIGURACIÓN DE TIENDA
  // -------------------------------------------------------------
  function handleSaveSettings(e) {
    e.preventDefault();
    localStorage.setItem("mialys_store_settings", JSON.stringify(storeSettings));
    try {
      fetch("/api/store/settings", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(storeSettings),
      });
    } catch {}
    showToastMsg("Configuración de tienda guardada");
  }

  async function handleSavePayphone(e) {
    e.preventDefault();
    const result = await savePayphoneCredentials(payphoneForm);
    if (!result.ok) {
      showToastMsg(result.error || "No se pudo conectar PayPhone");
      return;
    }
    setPayphoneStatus({ configured: true, hasToken: true, hasStoreId: true });
    setPayphoneForm({ token: "", storeId: "" });
    showToastMsg("PayPhone conectado. Ya puedes probar el pago con tarjeta.");
  }

  // -------------------------------------------------------------
  // CÁLCULOS DE MÉTRICAS (KPIs)
  // -------------------------------------------------------------
  const metrics = useMemo(() => {
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const isThisMonth = (dateStr) => {
      if (!dateStr) return false;
      const d = new Date(dateStr);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    };
    const isPaidStatus = (status) =>
      status !== "Cancelado" && status !== "Pendiente de pago";

    const monthlyOrders = orders.filter((o) => isThisMonth(o.created_at) && isPaidStatus(o.status));
    const monthlyPurchases = orders.filter((o) => isThisMonth(o.created_at) && o.status !== "Cancelado");
    const monthlyTotal = monthlyOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const monthlyUnits = monthlyPurchases.reduce(
      (sum, o) => sum + (o.items || []).reduce((n, item) => n + Number(item.qty || 1), 0),
      0
    );
    const avgTicket = monthlyOrders.length > 0 ? monthlyTotal / monthlyOrders.length : 0;

    const awaitingPayment = orders.filter((o) => o.status === "Pendiente de pago");
    const pendingOrders = orders.filter((o) => o.status === "En preparación" || o.status === "Pagado");
    const inTransitOrders = orders.filter((o) => o.status === "Enviado");
    const deliveredMonth = orders.filter((o) => o.status === "Entregado" && isThisMonth(o.created_at));
    const cancelledMonth = orders.filter((o) => o.status === "Cancelado" && isThisMonth(o.created_at));
    const sumTotals = (list) => list.reduce((sum, o) => sum + Number(o.total || 0), 0);

    const quitoOrders = orders.filter((o) => o.status !== "Cancelado" && orderZone(o) === "quito");
    const outsideOrders = orders.filter((o) => o.status !== "Cancelado" && orderZone(o) === "fuera");

    const productSales = {};
    orders.forEach((o) => {
      if (o.status === "Cancelado" || !o.items) return;
      o.items.forEach((item) => {
        const key = item.name || item.id || "Producto";
        if (!productSales[key]) productSales[key] = { name: key, qty: 0, revenue: 0 };
        const qty = Number(item.qty || 1);
        productSales[key].qty += qty;
        productSales[key].revenue += qty * Number(item.price || 0);
      });
    });
    const topProducts = Object.values(productSales)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
    const topProduct = topProducts[0] || { name: "Aún sin ventas", qty: 0, revenue: 0 };
    const maxTopQty = topProducts[0]?.qty || 1;

    const visitsMonth = visitStats.monthCount || 0;
    const conversion = visitsMonth > 0 ? (monthlyPurchases.length / visitsMonth) * 100 : 0;
    const uniqueCustomers = new Set(
      monthlyPurchases.map((o) => (o.customer_phone || o.customer_name || "").trim()).filter(Boolean)
    ).size;

    const inStockCount = products.filter((p) => (p.stock ?? 10) > 0 && !p.paused).length;
    const lowStockItems = products
      .filter((p) => (p.stock ?? 10) > 0 && (p.stock ?? 10) <= 3)
      .sort((a, b) => (a.stock ?? 10) - (b.stock ?? 10));
    const outOfStockItems = products
      .filter((p) => (p.stock ?? 10) === 0)
      .sort((a, b) => String(a.name).localeCompare(String(b.name), "es"));
    const lowStockCount = lowStockItems.length;
    const outOfStockCount = outOfStockItems.length;
    const featuredCount = products.filter((p) => Boolean(p.featured)).length;
    const pausedCount = products.filter((p) => Boolean(p.paused)).length;

    return {
      monthLabel: now.toLocaleDateString("es-EC", { month: "long", year: "numeric" }),
      monthlyTotal,
      monthlyCount: monthlyOrders.length,
      monthlyPurchases: monthlyPurchases.length,
      monthlyUnits,
      avgTicket,
      uniqueCustomers,
      visitsMonth,
      visitsToday: visitStats.todayCount || 0,
      conversion,
      pendingCount: pendingOrders.length,
      pendingAmount: sumTotals(pendingOrders),
      awaitingPaymentCount: awaitingPayment.length,
      awaitingPaymentAmount: sumTotals(awaitingPayment),
      inTransitCount: inTransitOrders.length,
      inTransitAmount: sumTotals(inTransitOrders),
      deliveredMonthCount: deliveredMonth.length,
      cancelledMonthCount: cancelledMonth.length,
      quitoCount: quitoOrders.length,
      outsideCount: outsideOrders.length,
      topProduct,
      topProducts,
      maxTopQty,
      visitsYear: visitStats.yearCount || 0,
      totalProducts: products.length,
      inStockCount,
      lowStockItems,
      outOfStockItems,
      lowStockCount,
      outOfStockCount,
      featuredCount,
      pausedCount,
      slaWarnCount: orders.filter((o) => orderSlaLevel(o) === "warn").length,
      slaDangerCount: orders.filter((o) => orderSlaLevel(o) === "danger").length,
      accountsCount: accounts.length,
      staffCount: accounts.filter((user) => user.role === "admin" || user.role === "super_admin").length,
      googleCount: accounts.filter((user) => user.googleId).length,
    };
  }, [orders, products, visitStats, accounts]);

  const activitySeries = useMemo(() => {
    const buckets = buildActivityBuckets(activityView, activityCursor);
    const nowParts = tzParts(new Date());
    const cursorParts = tzParts(activityCursor);
    const sameYear = nowParts && cursorParts && nowParts.year === cursorParts.year;
    const sameMonth = sameYear && nowParts.month === cursorParts.month;
    const sameDay = sameMonth && nowParts.day === cursorParts.day;
    const visibleBuckets = buckets.filter((bucket) => {
      if (activityView === "day" && sameDay) return Number(bucket.label) <= Number(nowParts.hour);
      if (activityView === "month" && sameMonth) return Number(bucket.label) <= Number(nowParts.day);
      if (activityView === "year" && sameYear) return Number(bucket.label) <= Number(nowParts.month);
      return true;
    });
    const points = visibleBuckets.map((bucket) => {
      let ordersCount = 0;
      let units = 0;
      let revenue = 0;
      orders.forEach((order) => {
        if (!order.created_at || order.status === "Cancelado") return;
        const key =
          activityView === "day"
            ? hourKeyFrom(order.created_at)
            : activityView === "year"
            ? monthKeyFrom(order.created_at)
            : dayKeyFrom(order.created_at);
        if (key !== bucket.key) return;
        ordersCount += 1;
        revenue += Number(order.total || 0);
        units += (order.items || []).reduce((sum, item) => sum + Number(item.qty || 1), 0);
      });
      let label = bucket.label;
      let sub = bucket.sub;
      if (activityView === "year") {
        label = MONTH_SHORT[Number(bucket.label) - 1] || bucket.label;
        sub = String(tzParts(activityCursor)?.year || "");
      } else if (activityView === "month") {
        sub = new Date(`${bucket.key}T12:00:00`).toLocaleDateString("es-EC", { weekday: "short" }).replace(".", "");
      } else {
        sub = "h";
      }
      return {
        ...bucket,
        label,
        sub,
        visits: visitsForBucket(visitStats, bucket.key, activityView),
        orders: ordersCount,
        units,
        revenue,
      };
    });
    const max = Math.max(1, ...points.map((point) => Math.max(point.visits, point.orders)));
    const visitsTotal = points.reduce((sum, point) => sum + point.visits, 0);
    const ordersTotal = points.reduce((sum, point) => sum + point.orders, 0);
    return { points, max, visitsTotal, ordersTotal };
  }, [orders, visitStats, activityView, activityCursor]);

  function activityPeriodLabel() {
    const parts = tzParts(activityCursor);
    if (!parts) return "";
    if (activityView === "day") {
      return new Date(`${parts.year}-${parts.month}-${parts.day}T12:00:00`).toLocaleDateString("es-EC", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
    if (activityView === "year") return parts.year;
    return new Date(`${parts.year}-${parts.month}-01T12:00:00`).toLocaleDateString("es-EC", {
      month: "long",
      year: "numeric",
    });
  }

  function isCurrentActivityPeriod() {
    const current = tzParts(activityCursor);
    const now = tzParts(new Date());
    if (!current || !now) return true;
    if (activityView === "day") {
      return current.year === now.year && current.month === now.month && current.day === now.day;
    }
    if (activityView === "year") return current.year === now.year;
    return current.year === now.year && current.month === now.month;
  }

  function shiftActivity(delta) {
    const next = new Date(activityCursor);
    if (activityView === "day") next.setDate(next.getDate() + delta);
    else if (activityView === "year") next.setFullYear(next.getFullYear() + delta);
    else next.setMonth(next.getMonth() + delta);
    if (next > new Date()) {
      setActivityCursor(new Date());
      return;
    }
    setActivityCursor(next);
  }

  // Filtro de pedidos
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderFilter === "atrasados") {
        if (orderSlaLevel(o) === "ok") return false;
      } else if (orderFilter === "por-despachar") {
        if (o.status !== "En preparación" && o.status !== "Pagado") return false;
      } else if (orderFilter !== "todos" && o.status !== orderFilter) return false;
      if (orderSearch.trim()) {
        const q = orderSearch.toLowerCase();
        const matchesName = (o.customer_name || "").toLowerCase().includes(q);
        const matchesId = (o.id || "").toLowerCase().includes(q);
        const matchesPhone = (o.customer_phone || "").includes(q);
        return matchesName || matchesId || matchesPhone;
      }
      return true;
    });
  }, [orders, orderFilter, orderSearch]);

  // Filtro de catálogo e inventario
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      // Filtro de marca
      if (brandFilter !== "Todas" && (p.brand || "").toLowerCase() !== brandFilter.toLowerCase()) return false;
      // Filtro de categoría
      if (categoryFilter !== "Todas" && (p.category || "").toLowerCase() !== categoryFilter.toLowerCase())
        return false;

      // Filtro de estado de inventario / disponibilidad
      const stock = p.stock ?? 10;
      if (stockStatusFilter === "in_stock" && (stock <= 0 || p.paused)) return false;
      if (stockStatusFilter === "low_stock" && (stock <= 0 || stock > 3)) return false;
      if (stockStatusFilter === "out_of_stock" && stock > 0) return false;
      if (stockStatusFilter === "featured" && !p.featured) return false;
      if (stockStatusFilter === "paused" && !p.paused) return false;

      // Buscador por nombre, aroma o marca
      if (catalogSearch.trim()) {
        const q = catalogSearch.toLowerCase();
        const nameMatch = (p.name || "").toLowerCase().includes(q);
        const brandMatch = (p.brand || "").toLowerCase().includes(q);
        const catMatch = (p.category || "").toLowerCase().includes(q);
        const varMatch = (p.variant || "").toLowerCase().includes(q);
        return nameMatch || brandMatch || catMatch || varMatch;
      }
      return true;
    });
  }, [products, brandFilter, categoryFilter, stockStatusFilter, catalogSearch]);

  // -------------------------------------------------------------
  // LÓGICA Y DIRECTORIO DE CONTACTOS (SOLO CONTACTOS)
  // -------------------------------------------------------------
  const contactsList = useMemo(() => {
    const map = new Map();

    function upsert(entry, extra = {}) {
      const phoneKey = String(entry.phone || "").replace(/\D/g, "");
      const emailKey = String(entry.email || "").trim().toLowerCase();
      const nameKey = String(entry.name || "").trim().toLowerCase();
      const existingKey =
        (phoneKey && [...map.keys()].find((k) => k === `p:${phoneKey}` || map.get(k).phone?.replace(/\D/g, "") === phoneKey)) ||
        (emailKey && emailKey !== "—" && [...map.keys()].find((k) => k === `e:${emailKey}` || String(map.get(k).email || "").toLowerCase() === emailKey)) ||
        "";
      const key = existingKey || (phoneKey ? `p:${phoneKey}` : emailKey && emailKey !== "—" ? `e:${emailKey}` : `n:${nameKey || entry.id}`);
      if (!map.has(key)) {
        map.set(key, {
          id: entry.id,
          name: entry.name || "Cliente",
          phone: entry.phone || "Sin teléfono",
          email: entry.email || "—",
          picture: entry.picture || "",
          address: entry.address || "—",
          ordersCount: 0,
          totalSpent: 0,
          lastOrderDate: extra.lastOrderDate || "—",
          notes: extra.notes || "",
          isCustom: Boolean(extra.isCustom),
          isRegistered: Boolean(extra.isRegistered),
          source: extra.source || "pedido",
          role: extra.role || "",
        });
      }
      const item = map.get(key);
      if (entry.name && item.name === "Cliente") item.name = entry.name;
      if (entry.name && extra.isRegistered) item.name = entry.name;
      if (entry.phone && item.phone === "Sin teléfono") item.phone = entry.phone;
      if (entry.email && (item.email === "—" || !item.email)) item.email = entry.email;
      if (entry.picture) item.picture = entry.picture;
      if (entry.address && (item.address === "—" || !item.address)) item.address = entry.address;
      if (extra.notes) item.notes = extra.notes;
      if (extra.isCustom) item.isCustom = true;
      if (extra.isRegistered) {
        item.isRegistered = true;
        item.id = entry.id;
      }
      if (extra.source === "registrado" || (item.source !== "registrado" && extra.source)) {
        if (extra.isRegistered) item.source = "registrado";
        else if (item.source !== "registrado") item.source = extra.source;
      }
      if (extra.role) item.role = extra.role;
      if (extra.addOrder) {
        item.ordersCount += 1;
        item.totalSpent += Number(extra.total || 0);
        item.lastOrderDate = extra.lastOrderDate || item.lastOrderDate;
      }
      return item;
    }

    orders.forEach((o) => {
      upsert(
        {
          id: `order-contact-${o.id}`,
          name: o.customer_name,
          phone: o.customer_phone,
          email: o.customer_email,
          address: o.customer_address,
        },
        {
          source: "pedido",
          addOrder: true,
          total: o.total,
          lastOrderDate: o.created_at ? new Date(o.created_at).toLocaleDateString("es-EC") : "Hoy",
        }
      );
    });

    accounts.forEach((user) => {
      upsert(
        {
          id: user.id,
          name: user.name,
          phone: user.phone,
          email: user.email,
          picture: user.picture,
        },
        {
          source: "registrado",
          isRegistered: true,
          role: user.role,
          lastOrderDate: user.createdAt ? new Date(user.createdAt).toLocaleDateString("es-EC") : "Cuenta",
        }
      );
    });

    customContacts.forEach((c) => {
      upsert(
        {
          id: c.id,
          name: c.name,
          phone: c.phone,
          email: c.email,
          address: c.address,
        },
        {
          source: "manual",
          isCustom: true,
          notes: c.notes || "",
          lastOrderDate: "Manual",
        }
      );
    });

    return Array.from(map.values()).sort((a, b) => String(a.name).localeCompare(String(b.name), "es"));
  }, [orders, customContacts, accounts]);

  // Filtrado de contactos
  const filteredContacts = useMemo(() => {
    return contactsList.filter((c) => {
      if (contactSourceFilter === "registrado" && !c.isRegistered) return false;
      if (contactSourceFilter === "pedido" && !(c.ordersCount > 0)) return false;
      if (contactSourceFilter === "manual" && !c.isCustom) return false;
      if (!contactSearch.trim()) return true;
      const q = contactSearch.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q)
      );
    });
  }, [contactsList, contactSearch, contactSourceFilter]);

  const filteredAccounts = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    return accounts.filter((user) => {
      if (!q) return true;
      return (
        String(user.name || "").toLowerCase().includes(q) ||
        String(user.email || "").toLowerCase().includes(q) ||
        String(user.phone || "").toLowerCase().includes(q) ||
        String(user.role || "").toLowerCase().includes(q)
      );
    });
  }, [accounts, accountSearch]);

  async function handleSaveContactForm(e) {
    e.preventDefault();
    if (!contactForm.name.trim() || (!editingContact?.isRegistered && !contactForm.phone.trim())) {
      showToastMsg("Nombre y teléfono son obligatorios");
      return;
    }

    const payload = {
      name: contactForm.name.trim(),
      phone: contactForm.phone.trim(),
      email: contactForm.email.trim() || "—",
      address: contactForm.address.trim() || (contactForm.city.trim() || "—"),
      city: contactForm.city.trim(),
      notes: contactForm.notes.trim(),
    };

    if (editingContact?.isRegistered && operatorIsSuper) {
      const result = await saveAccount({
        actorEmail: operator?.email,
        userId: editingContact.id,
        name: payload.name,
        email: payload.email === "—" ? "" : payload.email,
        phone: payload.phone,
      });
      if (!result.ok) {
        showToastMsg(result.error);
        return;
      }
      setAccounts((current) =>
        current.map((entry) => (entry.id === editingContact.id ? { ...entry, ...result.user, googleId: entry.googleId } : entry))
      );
      showToastMsg("Cuenta corregida");
    } else if (editingContact) {
      const updated = customContacts.map((c) =>
        c.id === editingContact.id || (c.email && c.email === editingContact.email)
          ? { ...c, ...payload }
          : c
      );
      const exists = customContacts.some(
        (c) => c.id === editingContact.id || (c.email && c.email === editingContact.email)
      );
      const next = exists ? updated : [{ id: editingContact.id || `custom-${Date.now()}`, ...payload, createdAt: new Date().toISOString() }, ...customContacts];
      setCustomContacts(next);
      localStorage.setItem("mialys_custom_contacts", JSON.stringify(next));
      showToastMsg("Contacto actualizado");
    } else {
      const newContact = {
        id: `custom-${Date.now()}`,
        ...payload,
        createdAt: new Date().toISOString(),
      };
      const updated = [newContact, ...customContacts];
      setCustomContacts(updated);
      localStorage.setItem("mialys_custom_contacts", JSON.stringify(updated));
      showToastMsg("Contacto guardado en el directorio");
    }

    setShowContactModal(false);
    setEditingContact(null);
    setContactForm({ name: "", phone: "", email: "", city: "", address: "", notes: "" });
  }

  function handleDeleteCustomContact(contact) {
    const phone = String(contact.phone || "").replace(/\D/g, "");
    const email = String(contact.email || "").trim().toLowerCase();
    const updated = customContacts.filter((c) => {
      if (c.id && contact.id && c.id === contact.id) return false;
      const samePhone = phone && String(c.phone || "").replace(/\D/g, "") === phone;
      const sameEmail = email && email !== "—" && String(c.email || "").trim().toLowerCase() === email;
      return !(samePhone || sameEmail);
    });
    setCustomContacts(updated);
    localStorage.setItem("mialys_custom_contacts", JSON.stringify(updated));
    showToastMsg("Contacto manual eliminado");
  }

  function openContactOrders(contact) {
    setOrderSearch(contact.phone && contact.phone !== "Sin teléfono" ? contact.phone : contact.name);
    setOrderFilter("todos");
    goTab("orders");
  }

  function openEditAccount(user) {
    setEditingAccount(user);
    setAccountForm({
      name: user.name || "",
      email: user.email || "",
      phone: user.phone || "",
      role: user.role || "customer",
    });
  }

  async function handleSaveAccountForm(e) {
    e.preventDefault();
    if (!editingAccount) return;
    setAccountBusyId(editingAccount.id);
    const result = await saveAccount({
      actorEmail: operator?.email,
      userId: editingAccount.id,
      name: accountForm.name,
      email: accountForm.email,
      phone: accountForm.phone,
      role: accountForm.role,
    });
    setAccountBusyId("");
    if (!result.ok) {
      showToastMsg(result.error);
      return;
    }
    setAccounts((current) =>
      current.map((entry) =>
        entry.id === editingAccount.id ? { ...entry, ...result.user, googleId: entry.googleId } : entry
      )
    );
    setEditingAccount(null);
    showToastMsg("Cuenta actualizada");
  }

  async function handleDeleteAccountConfirm() {
    const user = accountToDelete;
    if (!user) return;
    setAccountBusyId(user.id);
    const result = await deleteAccount({ actorEmail: operator?.email, userId: user.id });
    setAccountBusyId("");
    if (!result.ok) {
      showToastMsg(result.error);
      setAccountToDelete(null);
      return;
    }
    setAccounts((current) => current.filter((entry) => entry.id !== user.id));
    setAccountToDelete(null);
    showToastMsg("Cuenta eliminada");
  }

  function openEditContact(contact) {
    setEditingContact(contact);
    setContactForm({
      name: contact.name || "",
      phone: contact.phone === "Sin teléfono" ? "" : contact.phone || "",
      email: contact.email === "—" ? "" : contact.email || "",
      city: contact.city || "",
      address: contact.address === "—" ? "" : contact.address || "",
      notes: contact.notes || "",
    });
    setShowContactModal(true);
  }

  function exportContactsToCSV() {
    if (!contactsList.length) {
      showToastMsg("No hay contactos registrados para exportar.");
      return;
    }

    const headers = [
      "Nombre",
      "Teléfono / WhatsApp",
      "Correo Electrónico",
      "Dirección / Ubicación",
      "Pedidos Realizados",
      "Total Comprado USD",
      "Último Pedido",
    ];

    const rows = contactsList.map((c) => [
      `"${(c.name || "").replace(/"/g, '""')}"`,
      `"${c.phone || ""}"`,
      `"${c.email || ""}"`,
      `"${(c.address || "").replace(/"/g, '""')}"`,
      `"${c.ordersCount || 0}"`,
      `"${Number(c.totalSpent || 0).toFixed(2)}"`,
      `"${c.lastOrderDate || ""}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8,\uFEFF" +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Contactos_Mialys_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToastMsg("Directorio de contactos exportado a Excel exitosamente");
  }

  function openWhatsAppContact(c) {
    let clean = (c.phone || "").replace(/\D/g, "");
    if (!clean) {
      showToastMsg("Este contacto no tiene teléfono registrado");
      return;
    }
    if (clean.startsWith("0")) clean = "593" + clean.substring(1);
    else if (!clean.startsWith("593") && clean.length === 9) clean = "593" + clean;

    const text = `Hola ${c.name}, te saludamos cordialmente de Mialys Skin Cosméticos. ¿En qué podemos ayudarte el día de hoy?`;
    sendWhatsAppMessage({ to: clean, text, name: c.name, source: "contactos" }).then((result) => {
      if (result.ok) {
        showToastMsg("Mensaje enviado al chat de la tienda");
        goTab("chat");
        return;
      }
      showToastMsg(result.error || "No se pudo abrir el chat");
    });
  }

  if (!isAuthenticated) {
    return (
      <div className="portal-layout">
        <main className="portal-main">
          <p className="portal-loading">Abriendo el panel…</p>
        </main>
      </div>
    );
  }

  return (
    <div className={`portal-layout${navMin ? " is-nav-min" : ""}${mobileNavOpen ? " is-mobile-nav" : ""}`}>
      {mobileNavOpen && (
        <button
          type="button"
          className="portal-nav-scrim"
          aria-label="Cerrar menú"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside className="portal-sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-logo-mark">MS</div>
          <div className="sidebar-brand-text">
            <h2>Mialys Skin</h2>
          </div>
          <button
            type="button"
            className="sidebar-icon-btn sidebar-toggle"
            title={navMin ? "Expandir menú" : "Minimizar menú"}
            aria-label={navMin ? "Expandir menú" : "Minimizar menú"}
            aria-expanded={!navMin}
            onClick={toggleNavMin}
          >
            <ChevronDownIcon size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <button
            type="button"
            className={activeTab === "dashboard" ? "nav-item is-active" : "nav-item"}
            title="Panel General"
            onClick={() => goTab("dashboard")}
          >
            <span className="nav-icon"><DashboardIcon size={18} /></span>
            <span className="nav-label">Panel General</span>
          </button>

          <button
            type="button"
            className={activeTab === "orders" ? "nav-item is-active" : "nav-item"}
            title="Pedidos y Logística"
            onClick={() => goTab("orders")}
          >
            <span className="nav-icon"><PackageIcon size={18} /></span>
            <span className="nav-label">Pedidos y Logística</span>
            {metrics.awaitingPaymentCount + metrics.pendingCount > 0 && (
              <span className="nav-dot">{metrics.awaitingPaymentCount + metrics.pendingCount}</span>
            )}
          </button>

          <button
            type="button"
            className={activeTab === "bookings" ? "nav-item is-active" : "nav-item"}
            title="Reservas"
            onClick={() => goTab("bookings")}
          >
            <span className="nav-icon"><CalendarIcon size={18} /></span>
            <span className="nav-label">Reservas</span>
          </button>

          <button
            type="button"
            className={activeTab === "contacts" ? "nav-item is-active" : "nav-item"}
            title="Contactos"
            onClick={() => goTab("contacts")}
          >
            <span className="nav-icon"><UsersIcon size={18} /></span>
            <span className="nav-label">Contactos</span>
            {contactsList.length > 0 && <span className="nav-dot">{contactsList.length}</span>}
          </button>

          <button
            type="button"
            className={activeTab === "users" ? "nav-item is-active" : "nav-item"}
            title="Cuentas y roles"
            onClick={() => goTab("users")}
          >
            <span className="nav-icon"><UserIcon size={18} /></span>
            <span className="nav-label">Cuentas y roles</span>
          </button>

          <button
            type="button"
            className={activeTab === "chat" ? "nav-item is-active" : "nav-item"}
            title="Chat"
            onClick={() => goTab("chat")}
          >
            <span className="nav-icon"><WhatsAppIcon size={18} /></span>
            <span className="nav-label">Chat</span>
            {chatUnread > 0 && <span className="nav-dot is-chat">{chatUnread}</span>}
          </button>

          <button
            type="button"
            className={activeTab === "scripts" ? "nav-item is-active" : "nav-item"}
            title="Chats preprogramados"
            onClick={() => goTab("scripts")}
          >
            <span className="nav-icon"><ChatScriptsIcon size={18} /></span>
            <span className="nav-label">Chats preprogramados</span>
          </button>

          <button
            type="button"
            className={activeTab === "catalog" ? "nav-item is-active" : "nav-item"}
            title="Inventario y Catálogo"
            onClick={() => goTab("catalog")}
          >
            <span className="nav-icon"><SparklesIcon size={18} /></span>
            <span className="nav-label">Inventario & Catálogo</span>
          </button>

          <button
            type="button"
            className={activeTab === "coupons" ? "nav-item is-active" : "nav-item"}
            title="Cupones y Promos"
            onClick={() => goTab("coupons")}
          >
            <span className="nav-icon"><TicketIcon size={18} /></span>
            <span className="nav-label">Cupones y Promos</span>
          </button>

          <button
            type="button"
            className={activeTab === "settings" ? "nav-item is-active" : "nav-item"}
            title="Configuración Tienda"
            onClick={() => goTab("settings")}
          >
            <span className="nav-icon"><SettingsIcon size={18} /></span>
            <span className="nav-label">Configuración Tienda</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="sidebar-foot-btn" onClick={onBackToStore}>
            <StoreIcon size={20} />
            <span>Tienda</span>
          </button>
          <button type="button" className="sidebar-foot-btn" onClick={handleLogout}>
            <LogoutIcon size={20} />
            <span>Salir</span>
          </button>
        </div>
      </aside>

      {/* CONTENIDO PRINCIPAL */}
      <main className="portal-main">
        {/* TOP BAR */}
        <header className="portal-topbar">
          <button
            type="button"
            className="portal-hamburger"
            aria-label="Abrir menú"
            onClick={() => setMobileNavOpen(true)}
          >
              <MenuIcon size={20} />
          </button>
          <div className="topbar-breadcrumb">
            <span className="crumb-root">Mialys</span>
            <span className="crumb-sep">/</span>
            <span className="crumb-current">
              {activeTab === "dashboard" && "Panel General y Métricas"}
              {activeTab === "orders" && "Gestión de Pedidos y Envíos"}
              {activeTab === "bookings" && "Reservas de tratamientos"}
              {activeTab === "contacts" && "Directorio de Contactos"}
              {activeTab === "users" && "Cuentas, clientes y roles"}
              {activeTab === "chat" && "Chat"}
              {activeTab === "scripts" && "Chats preprogramados"}
              {activeTab === "catalog" && "Inventario, Catálogo y Portada Principal"}
              {activeTab === "coupons" && "Cupones y Descuentos"}
              {activeTab === "settings" && "Configuración de Tienda y Envíos"}
            </span>
          </div>
          {operator && (
            <div className="topbar-operator">
              <strong>{operator.name}</strong>
              <span>{staffRoleLabel(operator) || "administración"}</span>
            </div>
          )}
        </header>

        {/* PESTAÑA 1: DASHBOARD GENERAL */}
        {activeTab === "dashboard" && (
          <div className="portal-view">
            <div className="view-header">
              <div>
                <h2>Resumen Ejecutivo de Negocio</h2>
                <p>
                  Estadísticas de {metrics.monthLabel}: ganancias, visitas, compras, pendientes y productos más vendidos.
                </p>
              </div>
              <div className="view-header-btns">
                <button
                  type="button"
                  className="btn-export-icon"
                  onClick={handleOpenCreateProduct}
                  title="Nuevo producto"
                  aria-label="Nuevo producto"
                >
                  <PlusIcon size={18} />
                </button>
                <button
                  type="button"
                  className="btn-export-icon"
                  onClick={exportOrdersToCSV}
                  title="Exportar a Excel (CSV)"
                  aria-label="Exportar a Excel (CSV)"
                >
                  <DownloadIcon size={18} />
                </button>
              </div>
            </div>

            {(metrics.lowStockCount > 0 || metrics.outOfStockCount > 0) && !stockAlertHidden ? (
              <div className={`dash-stock-alert ${stockAlertOpen ? "is-open" : ""}`} role="status">
                <div className="dash-stock-alert-head">
                  <span className="dash-stock-alert-icon" aria-hidden="true">
                    <AlertTriangleIcon size={20} />
                  </span>
                  <div className="dash-stock-alert-copy">
                    <strong>Atención: inventario bajo</strong>
                    <p>
                      {metrics.outOfStockCount > 0 && (
                        <>
                          <b>{metrics.outOfStockCount}</b> agotado{metrics.outOfStockCount === 1 ? "" : "s"}
                        </>
                      )}
                      {metrics.outOfStockCount > 0 && metrics.lowStockCount > 0 && " · "}
                      {metrics.lowStockCount > 0 && (
                        <>
                          <b>{metrics.lowStockCount}</b> con 3 unidades o menos
                        </>
                      )}
                    </p>
                  </div>
                  <div className="dash-stock-alert-actions">
                    <button
                      type="button"
                      className="dash-stock-toggle"
                      aria-expanded={stockAlertOpen}
                      onClick={() => setStockAlertOpen((open) => !open)}
                    >
                      {stockAlertOpen ? "Ocultar detalle" : "Ver alerta"}
                      <ChevronDownIcon size={14} />
                    </button>
                    <button
                      type="button"
                      className="dash-stock-close"
                      onClick={() => {
                        setStockAlertOpen(false);
                        setStockAlertHidden(true);
                      }}
                      aria-label="Cerrar alerta"
                      title="Cerrar alerta"
                    >
                      <CloseIcon size={16} />
                    </button>
                  </div>
                </div>
                {stockAlertOpen && (
                  <div className="dash-stock-alert-body">
                    <p className="dash-stock-explain">
                      Estos productos están agotados o por debajo de 3 unidades. Revisa el inventario y repon lo que falte
                      para no perder ventas.
                    </p>
                    <ul className="dash-stock-alert-list">
                      {metrics.outOfStockItems.map((p) => (
                        <li key={`out-${p.id}`}>
                          <span className="dash-stock-name">{p.name}</span>
                          {p.variant ? <em>{p.variant}</em> : null}
                          <span className="dash-stock-badge is-out">Agotado</span>
                        </li>
                      ))}
                      {metrics.lowStockItems.map((p) => (
                        <li key={`low-${p.id}`}>
                          <span className="dash-stock-name">{p.name}</span>
                          {p.variant ? <em>{p.variant}</em> : null}
                          <span className="dash-stock-badge is-low">{p.stock} u.</span>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      className="dash-stock-alert-btn"
                      onClick={() => {
                        setStockStatusFilter(metrics.outOfStockCount > 0 ? "out_of_stock" : "low_stock");
                        goTab("catalog");
                      }}
                    >
                      Ir al inventario
                    </button>
                  </div>
                )}
              </div>
            ) : metrics.lowStockCount === 0 && metrics.outOfStockCount === 0 ? (
              <div className="dash-stock-ok" role="status">
                <strong>Inventario en orden.</strong>
                <span> Ningún producto está agotado ni por debajo de 3 unidades.</span>
              </div>
            ) : null}

            <div className="kpi-grid kpi-grid-exec">
              <div className="kpi-card kpi-sales">
                <div className="kpi-icon-wrap"><MoneyIcon size={22} /></div>
                <div className="kpi-data">
                  <span className="kpi-label">Ganancias del mes</span>
                  <strong className="kpi-value">{formatPrice(metrics.monthlyTotal)}</strong>
                  <span className="kpi-sub">{metrics.monthlyCount} pedidos cobrados</span>
                </div>
              </div>

              <div className="kpi-card kpi-visits">
                <div className="kpi-icon-wrap"><EyeIcon size={22} /></div>
                <div className="kpi-data">
                  <span className="kpi-label">Visitas a la página</span>
                  <strong className="kpi-value">{metrics.visitsMonth}</strong>
                  <span className="kpi-sub">{metrics.visitsToday} hoy · {metrics.visitsYear} este año</span>
                </div>
              </div>

              <div className="kpi-card kpi-purchases">
                <div className="kpi-icon-wrap"><BagIcon size={22} /></div>
                <div className="kpi-data">
                  <span className="kpi-label">Compras del mes</span>
                  <strong className="kpi-value">{metrics.monthlyPurchases}</strong>
                  <span className="kpi-sub">{metrics.monthlyUnits} unidades · {metrics.uniqueCustomers} clientes</span>
                </div>
              </div>

              <div className="kpi-card kpi-ticket">
                <div className="kpi-icon-wrap"><CreditCardIcon size={22} /></div>
                <div className="kpi-data">
                  <span className="kpi-label">Ticket promedio</span>
                  <strong className="kpi-value">{formatPrice(metrics.avgTicket)}</strong>
                  <span className="kpi-sub">
                    Conversión {metrics.conversion.toFixed(1)}% visitas → compras
                  </span>
                </div>
              </div>

              <button type="button" className="kpi-card kpi-accounts" onClick={() => goTab("users")}>
                <div className="kpi-icon-wrap"><UsersIcon size={22} /></div>
                <div className="kpi-data">
                  <span className="kpi-label">Cuentas registradas</span>
                  <strong className="kpi-value">{metrics.accountsCount}</strong>
                  <span className="kpi-sub">{metrics.staffCount} del equipo · {metrics.googleCount} con Google</span>
                </div>
              </button>

              <button
                type="button"
                className={`kpi-card kpi-stock ${metrics.lowStockCount + metrics.outOfStockCount > 0 ? "is-alert" : ""}`}
                onClick={() => {
                  setStockStatusFilter(metrics.outOfStockCount > 0 ? "out_of_stock" : metrics.lowStockCount > 0 ? "low_stock" : "todos");
                  goTab("catalog");
                }}
              >
                <div className="kpi-icon-wrap"><BagIcon size={22} /></div>
                <div className="kpi-data">
                  <span className="kpi-label">Stock bajo / agotado</span>
                  <strong className="kpi-value">{metrics.lowStockCount + metrics.outOfStockCount}</strong>
                  <span className="kpi-sub">
                    {metrics.outOfStockCount} agotados · {metrics.lowStockCount} con poco stock
                  </span>
                </div>
              </button>
            </div>

            <div className="exec-split">
              <div className="portal-section-card">
                <div className="section-card-head">
                  <h3>Pendientes y flujo de pedidos</h3>
                  <button type="button" className="btn-link" onClick={() => goTab("orders")}>
                    Abrir logística →
                  </button>
                </div>
                <div className="pipeline-list">
                  <button
                    type="button"
                    className="pipeline-row"
                    onClick={() => {
                      setOrderFilter("Pendiente de pago");
                      goTab("orders");
                    }}
                  >
                    <span className="pipeline-dot is-wait" />
                    <span className="pipeline-copy">
                      <strong>Pendiente de pago</strong>
                      <small>Tarjeta registrada, aún no se cobra ni despacha</small>
                    </span>
                    <span className="pipeline-stat">
                      <b>{metrics.awaitingPaymentCount}</b>
                      <em>{formatPrice(metrics.awaitingPaymentAmount)}</em>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="pipeline-row"
                    onClick={() => {
                      setOrderFilter("por-despachar");
                      goTab("orders");
                    }}
                  >
                    <span className="pipeline-dot is-prep" />
                    <span className="pipeline-copy">
                      <strong>Por despachar</strong>
                      <small>Pagados, en preparación o listos para guía</small>
                    </span>
                    <span className="pipeline-stat">
                      <b>{metrics.pendingCount}</b>
                      <em>{formatPrice(metrics.pendingAmount)}</em>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="pipeline-row"
                    onClick={() => {
                      setOrderFilter("Enviado");
                      goTab("orders");
                    }}
                  >
                    <span className="pipeline-dot is-sent" />
                    <span className="pipeline-copy">
                      <strong>En camino</strong>
                      <small>Con guía activa de courier</small>
                    </span>
                    <span className="pipeline-stat">
                      <b>{metrics.inTransitCount}</b>
                      <em>{formatPrice(metrics.inTransitAmount)}</em>
                    </span>
                  </button>
                  <div className="pipeline-row is-static">
                    <span className="pipeline-dot is-done" />
                    <span className="pipeline-copy">
                      <strong>Entregados este mes</strong>
                      <small>Pedidos cerrados en {metrics.monthLabel}</small>
                    </span>
                    <span className="pipeline-stat">
                      <b>{metrics.deliveredMonthCount}</b>
                      <em>{metrics.cancelledMonthCount} cancelados</em>
                    </span>
                  </div>
                </div>
              </div>

              <div className="portal-section-card">
                <div className="section-card-head">
                  <h3>Productos más vendidos</h3>
                  <button
                    type="button"
                    className="btn-link"
                    onClick={() => goTab("catalog")}
                  >
                    Ver catálogo →
                  </button>
                </div>
                {metrics.topProducts.length === 0 ? (
                  <p className="empty-exec">Aún no hay compras para ranking de productos.</p>
                ) : (
                  <ol className="bestseller-list">
                    {metrics.topProducts.map((item, index) => (
                      <li key={item.name}>
                        <span className="bestseller-rank">{index + 1}</span>
                        <div className="bestseller-meta">
                          <strong>{item.name}</strong>
                          <div className="bestseller-bar">
                            <span style={{ width: `${Math.max(8, (item.qty / metrics.maxTopQty) * 100)}%` }} />
                          </div>
                        </div>
                        <div className="bestseller-qty">
                          <b>{item.qty} u.</b>
                          <small>{formatPrice(item.revenue)}</small>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>

            <div className="portal-section-card">
              <div className="section-card-head activity-head">
                <div>
                  <h3>Actividad de la tienda</h3>
                  <p className="activity-period">{activityPeriodLabel()}</p>
                </div>
                <div className="activity-tools">
                  <div className="activity-tabs" role="tablist" aria-label="Periodo de la gráfica">
                    {[
                      ["day", "Día"],
                      ["month", "Mes"],
                      ["year", "Año"],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={activityView === id}
                        className={activityView === id ? "is-on" : undefined}
                        onClick={() => setActivityView(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="activity-nav">
                    <button type="button" onClick={() => shiftActivity(-1)} aria-label="Periodo anterior">
                      ‹
                    </button>
                    <button type="button" onClick={() => setActivityCursor(new Date())} disabled={isCurrentActivityPeriod()}>
                      Hoy
                    </button>
                    <button type="button" onClick={() => shiftActivity(1)} disabled={isCurrentActivityPeriod()} aria-label="Periodo siguiente">
                      ›
                    </button>
                  </div>
                  <span className="week-legend">
                    <i className="leg-visits" /> Visitas
                    <i className="leg-orders" /> Compras
                  </span>
                </div>
              </div>
              <p className="activity-summary">
                <b>{activitySeries.visitsTotal}</b> visitas · <b>{activitySeries.ordersTotal}</b> compras en este periodo
              </p>
              {activitySeries.visitsTotal === 0 && activitySeries.ordersTotal === 0 ? (
                <p className="empty-exec">Aún no hay visitas ni compras registradas en este periodo.</p>
              ) : (
                <div
                  className={`week-chart is-${activityView}`}
                  role="img"
                  aria-label={`Visitas y compras por ${activityView === "day" ? "hora" : activityView === "year" ? "mes" : "día"}`}
                >
                  {activitySeries.points.map((point) => {
                    const visitH = point.visits ? Math.max(8, (point.visits / activitySeries.max) * 100) : 0;
                    const orderH = point.orders ? Math.max(8, (point.orders / activitySeries.max) * 100) : 0;
                    return (
                      <div className="week-col" key={point.key}>
                        <div className="week-bars">
                          <span
                            className={`week-bar visits ${point.visits ? "" : "is-empty"}`}
                            style={{ height: `${visitH}%` }}
                            title={`${point.visits} visitas`}
                          />
                          <span
                            className={`week-bar orders ${point.orders ? "" : "is-empty"}`}
                            style={{ height: `${orderH}%` }}
                            title={`${point.orders} compras`}
                          />
                        </div>
                        <strong>{point.label}</strong>
                        <small>{point.sub}</small>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="shipping-control">
              <p>
                <strong>Envíos:</strong> {metrics.quitoCount} en Quito y {metrics.outsideCount} fuera de Quito.
                Fuera de Quito suma un recargo de {formatPrice(Number(storeSettings.outsideQuitoExtra ?? 2.5))} sobre el envío de Quito
                ({formatPrice(Number(storeSettings.standardShipping ?? 3.5))}). Desde {formatPrice(Number(storeSettings.freeShippingMin ?? 35))} el envío base es gratis y el recargo de fuera de Quito se mantiene.
              </p>
              <button type="button" className="warning-btn" onClick={() => goTab("settings")}>
                Ajustar costos de envío
              </button>
            </div>

            {/* TABLA DE ÚLTIMOS PEDIDOS */}
            <div className="portal-section-card">
              <div className="section-card-head">
                <h3>Últimos Pedidos Realizados</h3>
                <button type="button" className="btn-link" onClick={() => goTab("orders")}>
                  Ver todos los pedidos ({orders.length}) →
                </button>
              </div>

              <div className="portal-table-wrap">
                <table className="portal-table table-compact">
                  <thead>
                    <tr>
                      <th style={{ width: "80px" }}>Orden</th>
                      <th style={{ width: "85px" }}>Fecha</th>
                      <th>Cliente</th>
                      <th style={{ width: "70px", textAlign: "center" }}>Cant.</th>
                      <th style={{ width: "80px" }}>Total</th>
                      <th style={{ width: "160px" }}>Estado</th>
                      <th style={{ width: "85px", textAlign: "center" }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.slice(0, 5).map((o) => {
                      const cfg = ORDER_STATUS_MAP[o.status] || ORDER_STATUS_MAP["En preparación"];
                      const sla = orderSlaLevel(o);
                      return (
                        <tr key={o.id} className={sla === "danger" ? "is-sla-danger" : sla === "warn" ? "is-sla-warn" : undefined}>
                          <td>
                            <strong>#{formatOrderNumber(o.id)}</strong>
                            <span className="table-sub">{o.payment_method?.split("(")[0]}</span>
                          </td>
                          <td>{o.created_at ? new Date(o.created_at).toLocaleDateString("es-EC") : "Hoy"}</td>
                          <td>
                            <strong>{o.customer_name}</strong>
                            <span className="table-sub">{o.customer_phone}</span>
                            <span className="table-sub">{orderZoneLabel(o)}{Number(o.shipping) > 0 ? ` · envío ${formatPrice(o.shipping)}` : ""}</span>
                          </td>
                          <td style={{ textAlign: "center" }}>
                            <span className="clean-qty-text">{(o.items || []).length} prod.</span>
                          </td>
                          <td>
                            <strong className="text-price">{formatPrice(o.total)}</strong>
                          </td>
                          <td>
                            <span className={`status-badge ${cfg.badgeClass}`}>
                              {getStatusIcon(o.status)} {cfg.label}
                            </span>
                          </td>
                          <td style={{ textAlign: "center" }}>
                            <div className="actions-icons-clean">
                              <button
                                type="button"
                                className="btn-icon-wa"
                  title="Enviar mensaje al chat"
                  aria-label="Enviar mensaje al chat"
                                onClick={() => sendWhatsAppTracking(o)}
                              >
                                <WhatsAppIcon size={17} />
                              </button>
                              <button
                                type="button"
                                className="btn-icon-action"
                                title="Ver Detalle"
                                aria-label="Ver Detalle"
                                onClick={() => {
                                  setSelectedOrder(o);
                                  goTab("orders");
                                }}
                              >
                                <EyeIcon size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PESTAÑA 2: PEDIDOS Y LOGÍSTICA COMPLETA */}
        {activeTab === "orders" && (
          <div className="portal-view">
            <div className="view-header">
              <div>
                <h2>Gestión de Pedidos y Envíos</h2>
                <p>Pedidos numerados como factura. El estado se marca solo; avisamos si llevan 2 o 3 días sin avance.</p>
              </div>
              <div className="view-header-btns">
                <button
                  type="button"
                  className="btn-export-icon"
                  onClick={exportOrdersToCSV}
                  title="Exportar a Excel (CSV)"
                  aria-label="Exportar a Excel (CSV)"
                >
                  <DownloadIcon size={18} />
                </button>
              </div>
            </div>

            {/* BARRA DE FILTROS Y BÚSQUEDA */}
            <div className="filter-bar">
              <div className="search-input-wrap has-filter" ref={orderFilterWrapRef}>
                <span className="search-icon"><SearchIcon size={15} /></span>
                <input
                  type="text"
                  placeholder="Buscar por cliente, # pedido o teléfono..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                />
                {orderSearch && (
                  <button type="button" className="clear-btn" onClick={() => setOrderSearch("")} aria-label="Limpiar búsqueda">
                    <CloseIcon size={12} />
                  </button>
                )}
                <button
                  type="button"
                  className={orderFiltersOpen || orderFilter !== "todos" ? "search-filter-btn is-on" : "search-filter-btn"}
                  aria-label="Filtrar pedidos"
                  aria-expanded={orderFiltersOpen}
                  title={ORDER_FILTERS.find(([id]) => id === orderFilter)?.[1] || "Filtrar"}
                  onClick={() => setOrderFiltersOpen((open) => !open)}
                >
                  <FilterIcon size={16} />
                </button>
                {orderFiltersOpen && (
                  <div className="search-filter-menu" role="listbox" aria-label="Estado del pedido">
                    {ORDER_FILTERS.map(([st, label]) => (
                      <button
                        key={st}
                        type="button"
                        role="option"
                        aria-selected={orderFilter === st}
                        className={orderFilter === st ? "is-active" : undefined}
                        onClick={() => {
                          setOrderFilter(st);
                          setOrderFiltersOpen(false);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {(metrics.slaDangerCount > 0 || metrics.slaWarnCount > 0) && (
              <div className="sla-alerts">
                {metrics.slaDangerCount > 0 && (
                  <p className="sla-banner is-danger">
                    <AlertTriangleIcon size={16} /> {metrics.slaDangerCount} pedido(s) llevan más de 3 días sin revisión, avance o entrega.
                  </p>
                )}
                {metrics.slaWarnCount > 0 && (
                  <p className="sla-banner is-warn">
                    {metrics.slaWarnCount} pedido(s) llevan 2 días sin avance. Revisa hoy para no llegar a 3.
                  </p>
                )}
              </div>
            )}

            <div className="portal-section-card">
              <div className="portal-table-wrap">
                <table className="portal-table table-compact">
                  <thead>
                    <tr>
                      <th style={{ width: "90px" }}># Pedido</th>
                      <th style={{ width: "85px" }}>Fecha</th>
                      <th>Cliente & Contacto</th>
                      <th>Dirección</th>
                      <th style={{ width: "120px" }}>Tipo de pago</th>
                      <th style={{ width: "70px", textAlign: "center" }}>Cant.</th>
                      <th style={{ width: "85px" }}>Total</th>
                      <th style={{ width: "128px" }}>Estado</th>
                      <th style={{ width: "85px", textAlign: "center" }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="table-empty">
                          No se encontraron pedidos con los filtros seleccionados.
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((o) => {
                        const sla = orderSlaLevel(o);
                        const cfg = ORDER_STATUS_MAP[o.status] || ORDER_STATUS_MAP["En preparación"];
                        return (
                          <tr key={o.id} className={sla === "danger" ? "is-sla-danger" : sla === "warn" ? "is-sla-warn" : undefined}>
                            <td>
                              <strong>#{formatOrderNumber(o.id)}</strong>
                              {sla === "danger" && <span className="sla-tag is-danger">+3 días</span>}
                              {sla === "warn" && <span className="sla-tag is-warn">+2 días</span>}
                            </td>
                            <td>{o.created_at ? new Date(o.created_at).toLocaleDateString("es-EC") : "Reciente"}</td>
                            <td>
                              <strong>{o.customer_name}</strong>
                              <span className="table-sub table-phone">
                                <PhoneIcon size={12} />
                                {o.customer_phone}
                              </span>
                            </td>
                            <td>
                              <span className="address-snippet" title={o.customer_address}>
                                {o.customer_address || "Sin dirección"}
                              </span>
                              <span className={orderZone(o) === "quito" ? "zone-mark is-quito" : "zone-mark is-fuera"}>
                                {orderZoneLabel(o)}
                              </span>
                              {Number(o.shipping) > 0 ? (
                                <span className="table-sub">envío {formatPrice(o.shipping)}</span>
                              ) : null}
                            </td>
                            <td>
                              <span className="payment-type-cell">
                                <CreditCardIcon size={13} />
                                {paymentTypeLabel(o)}
                              </span>
                            </td>
                            <td style={{ textAlign: "center" }}>
                              <span className="clean-qty-text">{(o.items || []).length} prod.</span>
                            </td>
                            <td>
                              <strong className="text-price">{formatPrice(o.total)}</strong>
                            </td>
                            <td className="td-status">
                              <span className={`status-badge ${cfg.badgeClass}`}>{cfg.label}</span>
                              {canCompleteOrder(o) && (
                                <button
                                  type="button"
                                  className="btn-complete-order"
                                  onClick={() => handleUpdateOrderStatus(o.id, "Entregado")}
                                >
                                  Completar
                                </button>
                              )}
                            </td>
                            <td style={{ textAlign: "center" }}>
                              <div className="actions-icons-clean">
                                <button
                                  type="button"
                                  className="btn-icon-wa"
                  title="Enviar mensaje al chat"
                  aria-label="Enviar mensaje al chat"
                                  onClick={() => sendWhatsAppTracking(o)}
                                >
                                  <WhatsAppIcon size={17} />
                                </button>
                                <button
                                  type="button"
                                  className="btn-icon-action"
                                  title="Ver detalle completo"
                                  aria-label="Ver detalle"
                                  onClick={() => setSelectedOrder(o)}
                                >
                                  <EyeIcon size={16} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === "bookings" && <PortalBookings />}

        {/* PESTAÑA: DIRECTORIO DE CONTACTOS (SOLO CONTACTOS) */}
        {activeTab === "contacts" && (
          <div className="portal-view">
            <div className="view-header">
              <div>
                <h2>Directorio de Contactos</h2>
                <p>Clientes con cuenta, compradores de pedidos y contactos que agregas a mano, listos para WhatsApp o llamada.</p>
              </div>
              <div className="view-header-btns">
                <button
                  type="button"
                  className="btn-export-icon"
                  title="Nuevo contacto"
                  aria-label="Nuevo contacto"
                  onClick={() => {
                    setEditingContact(null);
                    setContactForm({ name: "", phone: "", email: "", city: "", address: "", notes: "" });
                    setShowContactModal(true);
                  }}
                >
                  <PlusIcon size={18} />
                </button>
                <button
                  type="button"
                  className="btn-export-icon"
                  onClick={exportContactsToCSV}
                  title="Exportar contactos a Excel (CSV)"
                  aria-label="Exportar contactos a Excel (CSV)"
                >
                  <DownloadIcon size={18} />
                </button>
              </div>
            </div>

            {/* BARRA DE BÚSQUEDA */}
            <div className="filter-bar">
              <div className="search-input-wrap">
                <span className="search-icon"><SearchIcon size={15} /></span>
                <input
                  type="text"
                  placeholder="Buscar por nombre, teléfono, correo o dirección..."
                  value={contactSearch}
                  onChange={(e) => setContactSearch(e.target.value)}
                />
                {contactSearch && (
                  <button type="button" className="clear-btn" onClick={() => setContactSearch("")} aria-label="Limpiar búsqueda">
                    <CloseIcon size={12} />
                  </button>
                )}
              </div>
              <div className="contact-source-filters">
                {[
                  ["todos", "Todos"],
                  ["registrado", "Con cuenta"],
                  ["pedido", "Con pedidos"],
                  ["manual", "Manuales"],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    className={contactSourceFilter === id ? "is-on" : undefined}
                    onClick={() => setContactSourceFilter(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="clean-qty-text">{filteredContacts.length} contacto(s) en lista</span>
            </div>

            {/* TABLA DE CONTACTOS LIMPIA (SIN CONTENEDORES PESADOS, SOLO ICONOS) */}
            <div className="portal-section-card">
              <div className="portal-table-wrap">
                <table className="portal-table table-compact">
                  <thead>
                    <tr>
                      <th style={{ width: "42px" }}></th>
                      <th>Nombre del Contacto</th>
                      <th style={{ width: "155px" }}>Teléfono / WhatsApp</th>
                      <th>Correo Electrónico</th>
                      <th>Dirección</th>
                      <th style={{ width: "120px", textAlign: "center" }}>Historial</th>
                      <th style={{ width: "85px", textAlign: "center" }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredContacts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="table-empty">
                          No se encontraron contactos registrados.
                        </td>
                      </tr>
                    ) : (
                      filteredContacts.map((c) => {
                        const initials = (c.name || "C")
                          .split(" ")
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase();

                        return (
                          <tr key={c.id}>
                            <td style={{ textAlign: "center" }}>
                              <div className={c.picture ? "contact-avatar-sm has-photo" : "contact-avatar-sm"}>
                                {c.picture ? (
                                  <img src={c.picture} alt="" referrerPolicy="no-referrer" />
                                ) : (
                                  initials
                                )}
                              </div>
                            </td>
                            <td>
                              <strong className="contact-name">{c.name}</strong>
                              <div className="contact-source-row">
                                {c.isRegistered && <span className="source-pill is-account">Cuenta</span>}
                                {c.ordersCount > 0 && <span className="source-pill is-order">Pedidos</span>}
                                {c.isCustom && <span className="source-pill is-manual">Manual</span>}
                                {c.role === "super_admin" && <span className="source-pill is-super">Super admin</span>}
                                {c.role === "admin" && <span className="source-pill is-admin">Admin</span>}
                              </div>
                              {c.notes && <div className="contact-notes">{c.notes}</div>}
                            </td>
                            <td>
                              <strong className="contact-phone-val">{c.phone}</strong>
                            </td>
                            <td className="text-muted-clean">{c.email}</td>
                            <td>
                              <span className="address-snippet" title={c.address}>
                                {c.address}
                              </span>
                            </td>
                            <td style={{ textAlign: "center" }}>
                              <button type="button" className="contact-history-stat is-link" onClick={() => openContactOrders(c)}>
                                <strong>{c.ordersCount} {c.ordersCount === 1 ? "pedido" : "pedidos"}</strong>
                                {c.totalSpent > 0 && <span>{formatPrice(c.totalSpent)}</span>}
                              </button>
                            </td>
                            <td style={{ textAlign: "center" }}>
                              <div className="actions-icons-clean">
                                <button
                                  type="button"
                                  className="btn-icon-wa"
                                  title="Abrir chat"
                                  aria-label="Abrir chat"
                                  onClick={() => openWhatsAppContact(c)}
                                >
                                  <WhatsAppIcon size={17} />
                                </button>
                                {c.phone && c.phone !== "Sin teléfono" && (
                                  <a
                                    href={`tel:${c.phone.replace(/\s+/g, "")}`}
                                    className="btn-icon-action"
                                    title="Llamar al contacto"
                                    aria-label="Llamar"
                                  >
                                    <PhoneIcon size={15} />
                                  </a>
                                )}
                                {operatorIsSuper && (
                                  <button
                                    type="button"
                                    className="btn-icon-action"
                                    title="Editar"
                                    aria-label="Editar"
                                    onClick={() => openEditContact(c)}
                                  >
                                    <PencilIcon size={14} />
                                  </button>
                                )}
                                {(c.isCustom || (operatorIsSuper && c.isRegistered && c.email !== operator?.email)) && (
                                  <button
                                    type="button"
                                    className="btn-icon-action"
                                    title="Eliminar"
                                    aria-label="Eliminar"
                                    onClick={() => {
                                      if (c.isRegistered) setAccountToDelete(accounts.find((u) => u.id === c.id) || c);
                                      else handleDeleteCustomContact(c);
                                    }}
                                  >
                                    <TrashIcon size={14} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === "users" && (
          <div className="portal-view">
            <div className="view-header">
              <div>
                <h2>Cuentas, clientes y roles</h2>
                <p>
                  Aquí ves quién se registró en la tienda. La super administradora puede subir o bajar el acceso al portal.
                </p>
              </div>
            </div>
            <div className="filter-bar">
              <div className="search-input-wrap">
                <span className="search-icon"><SearchIcon size={15} /></span>
                <input
                  type="text"
                  placeholder="Buscar por nombre, correo, teléfono o rol..."
                  value={accountSearch}
                  onChange={(e) => setAccountSearch(e.target.value)}
                />
              </div>
              <span className="clean-qty-text">{filteredAccounts.length} cuenta(s)</span>
            </div>
            <div className="portal-section-card">
              <div className="portal-table-wrap">
                <table className="portal-table table-compact">
                  <thead>
                    <tr>
                      <th>Nombre</th>
                      <th>Correo</th>
                      <th>Teléfono</th>
                      <th>Origen</th>
                      <th>Rol</th>
                      <th>Alta</th>
                      {operatorIsSuper && <th style={{ width: "90px", textAlign: "center" }}>Acciones</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAccounts.length === 0 ? (
                      <tr>
                        <td colSpan={operatorIsSuper ? 7 : 6} className="table-empty">
                          Aún no hay cuentas registradas, o no coinciden con la búsqueda.
                        </td>
                      </tr>
                    ) : (
                      filteredAccounts.map((user) => (
                        <tr key={user.id}>
                          <td>
                            <span className="account-name-cell">
                              <span className={user.picture ? "contact-avatar-sm has-photo" : "contact-avatar-sm"}>
                                {user.picture ? (
                                  <img src={user.picture} alt="" referrerPolicy="no-referrer" />
                                ) : (
                                  (user.name || "C").split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase()
                                )}
                              </span>
                              <strong>{user.name}</strong>
                            </span>
                          </td>
                          <td>{user.email || "—"}</td>
                          <td>{user.phone || "—"}</td>
                          <td>{user.googleId ? "Google" : "Teléfono / correo"}</td>
                          <td>
                            <span className={`source-pill ${user.role === "super_admin" ? "is-super" : user.role === "admin" ? "is-admin" : "is-account"}`}>
                              {staffRoleLabel(user)}
                            </span>
                          </td>
                          <td>{user.createdAt ? new Date(user.createdAt).toLocaleDateString("es-EC") : "—"}</td>
                          {operatorIsSuper && (
                            <td style={{ textAlign: "center" }}>
                              <div className="actions-icons-clean">
                                <button
                                  type="button"
                                  className="btn-icon-action"
                                  title="Editar cuenta"
                                  aria-label="Editar"
                                  disabled={accountBusyId === user.id}
                                  onClick={() => openEditAccount(user)}
                                >
                                  <PencilIcon size={14} />
                                </button>
                                <button
                                  type="button"
                                  className="btn-icon-action"
                                  title="Eliminar cuenta"
                                  aria-label="Eliminar"
                                  disabled={accountBusyId === user.id || user.email === operator?.email}
                                  onClick={() => setAccountToDelete(user)}
                                >
                                  <TrashIcon size={14} />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === "chat" && <WhatsAppInbox />}
        {activeTab === "scripts" && <ChatScriptsPage />}

        {/* PESTAÑA 3: GESTIÓN DE CATÁLOGO & INVENTARIO */}
        {activeTab === "catalog" && (
          <div className="portal-view">
            <div className="view-header">
              <div>
                <h2>Control de Inventario, Catálogo y Portada</h2>
                <p>Monitorea existencias (lo que hay y lo que se agotó), añade o elimina productos, y elige cuáles destacar en la Página Principal.</p>
              </div>
              <div className="view-header-btns">
                <button type="button" className="btn-action-primary" onClick={handleOpenCreateProduct}>
                  <PlusIcon size={14} /> Crear Nuevo Producto
                </button>
              </div>
            </div>

            <div className="filter-bar">
              <div className="search-input-wrap has-filter" ref={catalogFilterWrapRef}>
                <span className="search-icon"><SearchIcon size={15} /></span>
                <input
                  type="text"
                  placeholder="Buscar producto por nombre, marca o aroma..."
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                />
                {catalogSearch && (
                  <button type="button" className="clear-btn" onClick={() => setCatalogSearch("")} aria-label="Limpiar búsqueda">
                    <CloseIcon size={12} />
                  </button>
                )}
                <button
                  type="button"
                  className={catalogFiltersOpen || stockStatusFilter !== "todos" ? "search-filter-btn is-on" : "search-filter-btn"}
                  aria-label="Filtrar inventario"
                  aria-expanded={catalogFiltersOpen}
                  title="Filtrar inventario"
                  onClick={() => setCatalogFiltersOpen((open) => !open)}
                >
                  <FilterIcon size={16} />
                </button>
                {catalogFiltersOpen && (
                  <div className="search-filter-menu" role="listbox" aria-label="Estado del inventario">
                    {[
                      ["todos", `Todos (${metrics.totalProducts})`],
                      ["in_stock", `En stock (${metrics.inStockCount})`],
                      ["low_stock", `Poco stock (${metrics.lowStockCount})`],
                      ["out_of_stock", `Agotados (${metrics.outOfStockCount})`],
                      ["featured", `En portada (${metrics.featuredCount})`],
                      ["paused", `Pausados (${metrics.pausedCount})`],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        role="option"
                        aria-selected={stockStatusFilter === id}
                        className={stockStatusFilter === id ? "is-active" : undefined}
                        onClick={() => {
                          setStockStatusFilter(id);
                          setCatalogFiltersOpen(false);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="filter-dropdowns">
                <select value={brandFilter} onChange={(e) => setBrandFilter(e.target.value)}>
                  <option value="Todas">Todas las Marcas</option>
                  {BRAND_FILTERS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>

                <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                  <option value="Todas">Todas las Categorías</option>
                  <option value="Cremas">Cremas</option>
                  <option value="Perfumes">Perfumes</option>
                  <option value="Desodorantes">Desodorantes</option>
                  <option value="Maquillaje">Maquillaje</option>
                  <option value="Skincare">Skincare</option>
                  <option value="Capilar">Capilar</option>
                  <option value="Sets">Sets</option>
                </select>
              </div>
            </div>

            {/* TABLA DE PRODUCTOS LIMPIA (SOLO ICONOS, SIN CONTENEDORES PESADOS) */}
            <div className="portal-section-card">
              <div className="portal-table-wrap">
                <table className="portal-table table-compact">
                  <thead>
                    <tr>
                      <th style={{ width: "54px" }}>Foto</th>
                      <th>Producto</th>
                      <th>Categoría</th>
                      <th style={{ width: "95px" }}>Precio</th>
                      <th style={{ width: "125px" }}>Stock</th>
                      <th style={{ width: "70px", textAlign: "center" }} title="Mostrar en página principal">Portada</th>
                      <th style={{ width: "70px", textAlign: "center" }} title="Visible u oculto en tienda">Estado</th>
                      <th style={{ width: "95px", textAlign: "center" }}>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="table-empty">
                          No hay productos que coincidan con los filtros seleccionados.
                        </td>
                      </tr>
                    ) : (
                      filteredProducts.map((p) => {
                        const stock = p.stock ?? 10;
                        const isZero = stock === 0;
                        const isLow = stock > 0 && stock <= 3;
                        const isFeatured = Boolean(p.featured);

                        return (
                          <tr key={p.id} className={p.paused ? "row-paused" : ""}>
                            <td>
                              <img
                                src={p.image || p.photo || "/carrusel/nube.jpg"}
                                alt={p.name}
                                className="catalog-thumb-img"
                              />
                            </td>
                            <td>
                              <strong className="prod-name-clean">{p.name}</strong>
                              <div className="prod-sub-clean">
                                <span>{p.brand || "Sin marca"}</span>
                                {p.variant && <span> • {p.variant}</span>}
                                {p.badge && <span className="prod-badge-sub"> [{p.badge}]</span>}
                              </div>
                            </td>
                            <td className="text-muted-clean">{p.category || "Cremas"}</td>
                            <td>
                              <div className="price-clean-input">
                                <span>$</span>
                                <input
                                  type="number"
                                  step="0.5"
                                  min="1"
                                  className="clean-inline-input"
                                  defaultValue={p.price}
                                  onBlur={(e) => {
                                    const val = Number(e.target.value);
                                    if (val > 0 && val !== p.price) {
                                      handleQuickUpdateProduct(p.id, { price: val });
                                    }
                                  }}
                                />
                              </div>
                            </td>
                            <td>
                              {/* Stock limpio sin cajas dobles ni botones apilados */}
                              <div className="stock-clean-input">
                                <input
                                  type="number"
                                  min="0"
                                  className={`clean-inline-input ${
                                    isZero ? "input-zero" : isLow ? "input-low" : ""
                                  }`}
                                  defaultValue={stock}
                                  onBlur={(e) => {
                                    const val = Number(e.target.value);
                                    if (val >= 0 && val !== stock) {
                                      handleQuickUpdateProduct(p.id, { stock: val });
                                    }
                                  }}
                                />
                                <span className={`stock-text-status ${isZero ? "txt-zero" : isLow ? "txt-low" : "txt-ok"}`}>
                                  {isZero ? "Agotado" : "unid."}
                                </span>
                              </div>
                            </td>
                            <td style={{ textAlign: "center" }}>
                              {/* PÁGINA PRINCIPAL: SOLO ICONO ESTRELLA */}
                              <button
                                type="button"
                                className={`btn-icon-circle star ${isFeatured ? "is-featured" : ""}`}
                                onClick={() => handleToggleFeatured(p.id)}
                                title={isFeatured ? "En Portada (clic para quitar)" : "Destacar en Página Principal"}
                                aria-label="Destacar en portada"
                              >
                                <StarIcon size={18} filled={isFeatured} />
                              </button>
                            </td>
                            <td style={{ textAlign: "center" }}>
                              {/* TIENDA: SOLO ICONO (SIN PALABRAS) */}
                              <button
                                type="button"
                                className={`btn-icon-circle ${p.paused ? "is-paused" : "is-visible"}`}
                                onClick={() => handleToggleProductPause(p.id)}
                                title={p.paused ? "Oculto / Pausado (clic para activar)" : "Visible en tienda (clic para pausar)"}
                                aria-label="Estado en tienda"
                              >
                                {p.paused ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
                              </button>
                            </td>
                            <td style={{ textAlign: "center" }}>
                              {/* ACCIONES: SOLO ICONOS EDITAR Y ELIMINAR (SIN TEXTO) */}
                              <div className="actions-icons-clean">
                                <button
                                  type="button"
                                  className="btn-icon-action edit"
                                  title="Editar producto"
                                  aria-label="Editar producto"
                                  onClick={() => handleOpenEditProduct(p)}
                                >
                                  <PencilIcon size={16} />
                                </button>
                                <button
                                  type="button"
                                  className="btn-icon-action delete"
                                  title="Eliminar producto"
                                  aria-label="Eliminar producto"
                                  onClick={() => handleDeleteProduct(p.id, p.name)}
                                >
                                  <TrashIcon size={16} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PESTAÑA 4: CUPONES & PROMOCIONES */}
        {activeTab === "coupons" && (
          <div className="portal-view">
            <div className="view-header">
              <div>
                <h2>Cupones de Descuento y Promociones</h2>
                <p>Cupones del carrito y promociones que se ven en la portada (productos y tratamientos).</p>
              </div>
              <div className="view-header-btns">
                <button
                  type="button"
                  className="btn-export-icon"
                  onClick={openCreateCoupon}
                  title="Crear cupón"
                  aria-label="Crear cupón"
                >
                  <PlusIcon size={18} />
                </button>
              </div>
            </div>

            {couponFormOpen && (
            <div className="portal-section-card">
              <div className="section-card-head">
                <h3>
                  {editingCoupon ? <PencilIcon size={16} /> : <PlusIcon size={16} />}
                  {editingCoupon ? `Editar ${editingCoupon}` : "Crear cupón"}
                </h3>
              </div>
              <form noValidate onSubmit={handleAddCoupon} className="coupon-create-form">
                <div className="form-group">
                  <label>Tipo de beneficio</label>
                  <select value={newCouponType} onChange={(e) => setNewCouponType(e.target.value)}>
                    <option value="percent">Porcentaje de descuento (%)</option>
                    <option value="fixed">Monto fijo en dólares ($)</option>
                    <option value="free_shipping">Envío gratis</option>
                  </select>
                </div>

                {newCouponType !== "free_shipping" && (
                  <div className="form-group">
                    <label>Valor {newCouponType === "percent" ? "(%)" : "($ USD)"}</label>
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      value={newCouponVal}
                      onChange={(e) => setNewCouponVal(e.target.value)}
                    />
                  </div>
                )}

                <div className="form-group form-grow">
                  <label>Descripción para el cliente</label>
                  <input
                    type="text"
                    placeholder="Ej. 15% de descuento por temporada"
                    value={newCouponDesc}
                    onChange={(e) => setNewCouponDesc(e.target.value)}
                  />
                </div>

                <div className="coupon-form-actions">
                  <button type="submit" className="btn-action-primary">
                    {editingCoupon ? "Guardar cambios" : "Crear cupón"}
                  </button>
                  <button type="button" className="btn-action-outline" onClick={resetCouponForm}>
                    Cancelar
                  </button>
                </div>
              </form>
              {couponError ? <p className="coupon-form-error">{couponError}</p> : null}
            </div>
            )}

            <div className="coupons-grid">
              {coupons.length === 0 ? (
                <p className="coupon-empty">No hay cupones. Pulsa el + para crear uno y que funcione en el carrito.</p>
              ) : null}
              {coupons.map((c) => (
                <div key={c.code} className={`coupon-card ${c.active === false ? "is-disabled" : ""}`}>
                  <div className="coupon-card-header">
                    <span className="coupon-code-pill">{c.code}</span>
                    <div className="coupon-card-actions">
                      <button
                        type="button"
                        className="coupon-icon-btn"
                        title="Copiar código"
                        aria-label={`Copiar ${c.code}`}
                        onClick={() => handleCopyCoupon(c.code)}
                      >
                        <CopyIcon size={15} />
                      </button>
                      <button
                        type="button"
                        className="coupon-icon-btn"
                        title="Editar cupón"
                        aria-label={`Editar ${c.code}`}
                        onClick={() => handleEditCoupon(c)}
                      >
                        <PencilIcon size={15} />
                      </button>
                      <button
                        type="button"
                        className="coupon-delete-btn"
                        title="Eliminar cupón"
                        aria-label={`Eliminar ${c.code}`}
                        onClick={() => handleDeleteCoupon(c.code)}
                      >
                        <TrashIcon size={15} />
                      </button>
                    </div>
                  </div>
                  <div className="coupon-card-body">
                    <strong>
                      {c.type === "percent" && `${c.value}% de descuento`}
                      {c.type === "fixed" && `$${Number(c.value).toFixed(2)} de descuento`}
                      {c.type === "free_shipping" && "Envío 100% gratis"}
                    </strong>
                    <p>{c.description || "Cupón promocional Mialys Skin"}</p>
                    {copiedCode === c.code ? <p className="coupon-copied">Código copiado</p> : null}
                  </div>
                  <div className="coupon-card-footer">
                    <button
                      type="button"
                      className={c.active === false ? "coupon-toggle-off" : "coupon-toggle-on"}
                      onClick={() => handleToggleCoupon(c.code)}
                    >
                      {c.active === false ? (
                        <><CloseIcon size={13} /> Desactivado</>
                      ) : (
                        <><CheckIcon size={13} /> Activo en tienda</>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <PortalPromos />
          </div>
        )}

        {activeTab === "settings" && (
          <div className="portal-view settings-page">
            <div className="view-header">
              <div>
                <h2>Configuración</h2>
                <p>Datos de la tienda, envíos y cobro con tarjeta.</p>
              </div>
              {operatorIsSuper && (
                <button type="button" className="btn-link" onClick={() => goTab("users")}>
                  Cuentas y roles →
                </button>
              )}
            </div>

            <form onSubmit={handleSaveSettings} className="settings-form">
              <h3 className="settings-heading">Tienda</h3>
              <div className="settings-grid-2">
                <label>
                  WhatsApp
                  <input
                    type="text"
                    value={storeSettings.whatsapp}
                    onChange={(e) => setStoreSettings({ ...storeSettings, whatsapp: e.target.value })}
                    placeholder="0998444418"
                    required
                  />
                </label>
                <label>
                  Nombre comercial
                  <input
                    type="text"
                    value={storeSettings.storeName}
                    onChange={(e) => setStoreSettings({ ...storeSettings, storeName: e.target.value })}
                  />
                </label>
                <label>
                  RUC (opcional)
                  <input
                    type="text"
                    value={storeSettings.ruc || ""}
                    onChange={(e) => setStoreSettings({ ...storeSettings, ruc: e.target.value })}
                    placeholder="Para factura electrónica"
                  />
                </label>
                <label>
                  Correo legal (opcional)
                  <input
                    type="email"
                    value={storeSettings.legalEmail || ""}
                    onChange={(e) => setStoreSettings({ ...storeSettings, legalEmail: e.target.value })}
                  />
                </label>
                <label className="settings-span-2">
                  Ciudad base
                  <input
                    type="text"
                    value={storeSettings.city}
                    onChange={(e) => setStoreSettings({ ...storeSettings, city: e.target.value })}
                  />
                </label>
              </div>

              <h3 className="settings-heading">Envíos (USD)</h3>
              <div className="settings-grid-3">
                <label>
                  Envío gratis desde
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={storeSettings.freeShippingMin}
                    onChange={(e) =>
                      setStoreSettings({ ...storeSettings, freeShippingMin: Number(e.target.value) })
                    }
                    required
                  />
                </label>
                <label>
                  Envío en Quito
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={storeSettings.standardShipping}
                    onChange={(e) =>
                      setStoreSettings({ ...storeSettings, standardShipping: Number(e.target.value) })
                    }
                    required
                  />
                </label>
                <label>
                  Recargo fuera de Quito
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={storeSettings.outsideQuitoExtra ?? 2.5}
                    onChange={(e) =>
                      setStoreSettings({ ...storeSettings, outsideQuitoExtra: Number(e.target.value) })
                    }
                    required
                  />
                </label>
              </div>
              <button type="submit" className="btn-action-primary">
                Guardar
              </button>
            </form>

            <form onSubmit={handleSavePayphone} className="settings-form">
              <h3 className="settings-heading">PayPhone</h3>
              <p className="settings-note">
                {payphoneStatus.configured
                  ? "Conectado. El cliente paga con Visa, Mastercard o Diners en el formulario seguro."
                  : "Pega Token y Store ID de Payphone Developer (app WEB)."}
              </p>
              <div className="settings-grid-2">
                <label>
                  Token
                  <input
                    type="password"
                    autoComplete="off"
                    placeholder={payphoneStatus.hasToken ? "Token guardado" : "Token"}
                    value={payphoneForm.token}
                    onChange={(e) => setPayphoneForm({ ...payphoneForm, token: e.target.value })}
                    required
                  />
                </label>
                <label>
                  Store ID
                  <input
                    type="text"
                    autoComplete="off"
                    placeholder={payphoneStatus.hasStoreId ? "Store ID guardado" : "Store ID"}
                    value={payphoneForm.storeId}
                    onChange={(e) => setPayphoneForm({ ...payphoneForm, storeId: e.target.value })}
                    required
                  />
                </label>
              </div>
              <button type="submit" className="btn-action-primary">
                {payphoneStatus.configured ? "Actualizar PayPhone" : "Conectar PayPhone"}
              </button>
            </form>
          </div>
        )}
      </main>

      {/* DRAWER / MODAL LATERAL DE DETALLE DE PEDIDO */}
      {selectedOrder && (
        <div className="drawer-backdrop" onClick={() => setSelectedOrder(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div>
                <span className="drawer-tag">Detalle de la orden</span>
                <h3>Pedido #{formatOrderNumber(selectedOrder.id)}</h3>
                <div className="drawer-header-status">
                  <span className={`status-badge ${
                    (ORDER_STATUS_MAP[selectedOrder.status] || ORDER_STATUS_MAP["En preparación"]).badgeClass
                  }`}>
                    {(ORDER_STATUS_MAP[selectedOrder.status] || ORDER_STATUS_MAP["En preparación"]).label}
                  </span>
                  {canCompleteOrder(selectedOrder) && (
                    <button
                      type="button"
                      className="btn-complete-order"
                      onClick={() => handleUpdateOrderStatus(selectedOrder.id, "Entregado")}
                    >
                      Completar
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="drawer-close-btn"
                onClick={() => setSelectedOrder(null)}
                aria-label="Cerrar detalle"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <div className="drawer-body">

              {/* DATOS DEL CLIENTE */}
              <div className="drawer-box">
                <h4 className="drawer-box-title"><UserIcon size={16} /> Datos del Cliente</h4>
                <div className="data-grid-2">
                  <div>
                    <span className="data-lbl">Nombre:</span>
                    <strong>{selectedOrder.customer_name}</strong>
                  </div>
                  <div>
                    <span className="data-lbl">Teléfono:</span>
                    <strong>{selectedOrder.customer_phone}</strong>
                  </div>
                  <div>
                    <span className="data-lbl">Email:</span>
                    <span>{selectedOrder.customer_email || "No registrado"}</span>
                  </div>
                  <div>
                    <span className="data-lbl">Tipo de pago:</span>
                    <span>{paymentTypeLabel(selectedOrder)}</span>
                  </div>
                </div>
                <div className="data-address">
                  <span className="data-lbl">Dirección de Entrega:</span>
                  <strong>{selectedOrder.customer_address || "Sin dirección registrada"}</strong>
                </div>
                <div className="data-address">
                  <span className="data-lbl">Zona de envío:</span>
                  <span className={orderZone(selectedOrder) === "quito" ? "zone-mark is-quito" : "zone-mark is-fuera"}>
                    {orderZoneLabel(selectedOrder)}
                  </span>
                  {orderZone(selectedOrder) === "fuera" ? " · incluye recargo" : ""}
                  {Number(selectedOrder.shipping) > 0 ? ` · ${formatPrice(selectedOrder.shipping)}` : ""}
                </div>
                {selectedOrder.receipt_url && (
                  <div className="data-address" style={{ marginTop: "0.75rem" }}>
                    <span className="data-lbl">Comprobante Deuna subido por el cliente:</span>
                    <div style={{ marginTop: "0.35rem" }}>
                      <a href={selectedOrder.receipt_url} target="_blank" rel="noopener noreferrer">
                        <img
                          src={selectedOrder.receipt_url}
                          alt={`Comprobante del pedido #${formatOrderNumber(selectedOrder.id)}`}
                          style={{ maxWidth: "100%", maxHeight: "220px", borderRadius: "8px", border: "1px solid rgba(0,0,0,0.12)" }}
                        />
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {/* PRODUCTOS COMPRADOS */}
              <div className="drawer-box">
                <h4 className="drawer-box-title"><PackageIcon size={16} /> Productos de la Orden</h4>
                <div className="drawer-items-list">
                  {(selectedOrder.items || []).map((it, idx) => (
                    <div key={idx} className="drawer-item-row">
                      <div className="drawer-item-info">
                        <strong>{it.name}</strong>
                        <span className="table-sub">
                          Cantidad: x{it.qty} • {formatPrice(it.price)} c/u
                        </span>
                      </div>
                      <div className="drawer-item-total">
                        {formatPrice((it.price || 0) * (it.qty || 1))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="drawer-order-total">
                  <span>{selectedOrder.status === "Pendiente de pago" ? "Total por cobrar:" : "Total del pedido:"}</span>
                  <strong>{formatPrice(selectedOrder.total)}</strong>
                </div>
              </div>

              {orderSlaLevel(selectedOrder) !== "ok" && (
                <div className={`sla-banner ${orderSlaLevel(selectedOrder) === "danger" ? "is-danger" : "is-warn"}`}>
                  Este pedido lleva {orderSlaLevel(selectedOrder) === "danger" ? "más de 3 días" : "2 días"} sin avance.
                </div>
              )}
            </div>

            <div className="drawer-footer">
              <button
                type="button"
                className="btn-action-primary w-full"
                onClick={() => sendWhatsAppTracking(selectedOrder)}
              >
                <WhatsAppIcon size={16} /> Avisar al cliente por chat
              </button>
            </div>
          </div>
        </div>
      )}

      {accountToDelete ? (
        <div className="drawer-backdrop portal-confirm-backdrop" onClick={() => setAccountToDelete(null)}>
          <div className="confirm-dialog-box" role="alertdialog" onClick={(e) => e.stopPropagation()}>
            <div className="modal-dialog-head">
              <h3>Eliminar cuenta</h3>
              <button type="button" className="drawer-close-btn" onClick={() => setAccountToDelete(null)} aria-label="Cerrar">
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="modal-dialog-body">
              <p>
                ¿Eliminar la cuenta de <strong>{accountToDelete.name}</strong>? Perderá el acceso a la tienda.
              </p>
            </div>
            <div className="modal-dialog-foot">
              <button type="button" className="btn-action-outline" onClick={() => setAccountToDelete(null)}>
                Cancelar
              </button>
              <button type="button" className="btn-confirm-danger" onClick={handleDeleteAccountConfirm}>
                Eliminar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {editingAccount ? (
        <div className="drawer-backdrop" onClick={() => setEditingAccount(null)}>
          <div className="modal-dialog-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-dialog-head">
              <h3><PencilIcon size={18} /> Corregir cuenta</h3>
              <button type="button" className="drawer-close-btn" onClick={() => setEditingAccount(null)} aria-label="Cerrar">
                <CloseIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveAccountForm} className="modal-dialog-body">
              <div className="form-group">
                <label>Nombre</label>
                <input
                  required
                  value={accountForm.name}
                  onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })}
                />
              </div>
              <div className="form-row-2">
                <div className="form-group">
                  <label>Correo</label>
                  <input
                    type="email"
                    value={accountForm.email}
                    onChange={(e) => setAccountForm({ ...accountForm, email: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Teléfono</label>
                  <input
                    value={accountForm.phone}
                    onChange={(e) => setAccountForm({ ...accountForm, phone: e.target.value })}
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Acceso</label>
                <select
                  className="role-select"
                  value={accountForm.role}
                  onChange={(e) => setAccountForm({ ...accountForm, role: e.target.value })}
                >
                  <option value="customer">Cliente</option>
                  <option value="admin">Administradora</option>
                  <option value="super_admin">Super administradora</option>
                </select>
              </div>
              <div className="modal-dialog-foot">
                <button type="button" className="btn-action-outline" onClick={() => setEditingAccount(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-action-primary" disabled={accountBusyId === editingAccount.id}>
                  Guardar cambios
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {productToDelete ? (
        <div className="drawer-backdrop portal-confirm-backdrop" onClick={() => setProductToDelete(null)}>
          <div
            className="confirm-dialog-box"
            role="alertdialog"
            aria-labelledby="product-delete-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-dialog-head">
              <h3 id="product-delete-title">Eliminar producto</h3>
              <button type="button" className="drawer-close-btn" onClick={() => setProductToDelete(null)} aria-label="Cerrar">
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="modal-dialog-body">
              <p>
                ¿Eliminar <strong>{productToDelete.name}</strong> del catálogo? Esta acción no se puede deshacer.
              </p>
            </div>
            <div className="modal-dialog-foot">
              <button type="button" className="btn-action-outline" onClick={() => setProductToDelete(null)}>
                Cancelar
              </button>
              <button type="button" className="btn-confirm-danger" onClick={confirmDeleteProduct}>
                Eliminar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {couponToDelete ? (
        <div className="drawer-backdrop portal-confirm-backdrop" onClick={() => setCouponToDelete("")}>
          <div
            className="confirm-dialog-box"
            role="alertdialog"
            aria-labelledby="coupon-delete-title"
            aria-describedby="coupon-delete-desc"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-dialog-head">
              <h3 id="coupon-delete-title">Eliminar cupón</h3>
              <button
                type="button"
                className="drawer-close-btn"
                onClick={() => setCouponToDelete("")}
                aria-label="Cerrar"
              >
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="modal-dialog-body">
              <p id="coupon-delete-desc">
                ¿Eliminar el cupón <strong>{couponToDelete}</strong>? Dejará de funcionar en la tienda.
              </p>
            </div>
            <div className="modal-dialog-foot">
              <button type="button" className="btn-action-outline" onClick={() => setCouponToDelete("")}>
                Cancelar
              </button>
              <button type="button" className="btn-confirm-danger" onClick={confirmDeleteCoupon}>
                Eliminar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* MODAL CREAR / EDITAR PRODUCTO */}
      {showProductModal && (
        <div className="drawer-backdrop" onClick={() => setShowProductModal(false)}>
          <div className="modal-dialog-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-dialog-head">
              <h3>
                {editingProduct ? (
                  <><PencilIcon size={18} /> Editar Producto</>
                ) : (
                  <><PlusIcon size={18} /> Crear Nuevo Producto</>
                )}
              </h3>
              <button
                type="button"
                className="drawer-close-btn"
                onClick={() => setShowProductModal(false)}
                aria-label="Cerrar modal"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveProductForm} className="modal-dialog-body">
              <div className="form-group">
                <label>Nombre del Producto *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Crema corporal Tododia Mora Roja"
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Marca</label>
                  <select
                    value={productForm.brand}
                    onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })}
                  >
                    {BRAND_FILTERS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Categoría</label>
                  <select
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                  >
                    <option value="Cremas">Cremas</option>
                    <option value="Perfumes">Perfumes</option>
                    <option value="Desodorantes">Desodorantes</option>
                    <option value="Maquillaje">Maquillaje</option>
                    <option value="Skincare">Skincare</option>
                    <option value="Capilar">Capilar</option>
                    <option value="Sets">Sets</option>
                  </select>
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Precio de Venta ($ USD) *</label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    required
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Inventario Inicial (Stock) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={productForm.stock}
                    onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
                  />
                  <small className="field-hint">0 = Agotado para los clientes</small>
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Aroma / Variante (Opcional)</label>
                  <input
                    type="text"
                    placeholder="Ej. Fresa y Vainilla"
                    value={productForm.variant}
                    onChange={(e) => setProductForm({ ...productForm, variant: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label>Tipo de Piel</label>
                  <select
                    value={productForm.skin}
                    onChange={(e) => setProductForm({ ...productForm, skin: e.target.value })}
                  >
                    <option value="Todo tipo de piel">Todo tipo de piel</option>
                    <option value="Piel Seca">Piel Seca</option>
                    <option value="Piel Grasa">Piel Grasa</option>
                    <option value="Piel Mixta">Piel Mixta</option>
                    <option value="Piel Sensible">Piel Sensible</option>
                  </select>
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Etiqueta / Insignia Visual</label>
                  <select
                    value={productForm.badge}
                    onChange={(e) => setProductForm({ ...productForm, badge: e.target.value })}
                  >
                    <option value="Más vendido">Más vendido</option>
                    <option value="Nuevo aroma">Nuevo aroma</option>
                    <option value="Pocas unidades">Pocas unidades</option>
                    <option value="Descuento por tiempo limitado">Descuento por tiempo limitado</option>
                    <option value="Exclusivo">Exclusivo</option>
                  </select>
                </div>

                {/* CONTROL DESTACAR EN PÁGINA PRINCIPAL */}
                <div className="form-group flex-center-group">
                  <label className="checkbox-featured-lbl">
                    <input
                      type="checkbox"
                      checked={productForm.featured}
                      onChange={(e) => setProductForm({ ...productForm, featured: e.target.checked })}
                    />
                    <span><StarIcon size={14} filled={true} /> Mostrar en la Página Principal (Productos Destacados)</span>
                  </label>
                  <small className="field-hint">Aparecerá en la sección "Productos Destacados" del inicio.</small>
                </div>
              </div>

              <div className="form-group">
                <label>Descripción del Producto</label>
                <textarea
                  rows={2}
                  placeholder="Beneficios, ingredientes y modo de uso..."
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                ></textarea>
              </div>

              {/* SELECTOR RÁPIDO DE FOTO */}
              <div className="form-group">
                <label>Foto del Producto</label>
                <input
                  type="text"
                  placeholder="/carrusel/nube.jpg o URL externa"
                  value={productForm.image}
                  onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
                />
                <div className="photo-presets-row">
                  <span className="photo-presets-title">O elige una foto existente:</span>
                  <div className="presets-chips">
                    {IMAGE_PRESETS.map((p) => (
                      <button
                        type="button"
                        key={p.url}
                        className={`preset-btn ${productForm.image === p.url ? "is-selected" : ""}`}
                        onClick={() => setProductForm({ ...productForm, image: p.url })}
                      >
                        <img src={p.url} alt={p.label} />
                        <span>{p.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="modal-dialog-foot">
                <button type="button" className="btn-action-outline" onClick={() => setShowProductModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-action-primary">
                  {editingProduct ? "Guardar Cambios" : "Crear y Publicar en Tienda"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CREAR NUEVO CONTACTO */}
      {showContactModal && (
        <div className="drawer-backdrop" onClick={() => setShowContactModal(false)}>
          <div className="modal-dialog-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-dialog-head">
              <h3>
                {editingContact ? <><PencilIcon size={18} /> Corregir contacto</> : <><PlusIcon size={18} /> Nuevo Contacto</>}
              </h3>
              <button
                type="button"
                className="drawer-close-btn"
                onClick={() => {
                  setShowContactModal(false);
                  setEditingContact(null);
                }}
                aria-label="Cerrar modal"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveContactForm} className="modal-dialog-body">
              <div className="form-group">
                <label>Nombre Completo del Contacto *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Valeria Mendoza"
                  value={contactForm.name}
                  onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Teléfono / WhatsApp *</label>
                  <input
                    type="tel"
                    required={!editingContact?.isRegistered}
                    placeholder="Ej. 0987654321"
                    value={contactForm.phone}
                    onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Correo Electrónico (Opcional)</label>
                  <input
                    type="email"
                    placeholder="valeria@ejemplo.com"
                    value={contactForm.email}
                    onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>Ciudad / Provincia</label>
                  <input
                    type="text"
                    placeholder="Ej. Guayaquil, Samborondón, Quito..."
                    value={contactForm.city}
                    onChange={(e) => setContactForm({ ...contactForm, city: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Dirección de Entrega</label>
                  <input
                    type="text"
                    placeholder="Calle, número, urbanización..."
                    value={contactForm.address}
                    onChange={(e) => setContactForm({ ...contactForm, address: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Notas de Cliente (Opcional)</label>
                <textarea
                  rows={2}
                  placeholder="Preferencias de productos, horarios de atención..."
                  value={contactForm.notes}
                  onChange={(e) => setContactForm({ ...contactForm, notes: e.target.value })}
                ></textarea>
              </div>

              <div className="modal-dialog-foot">
                <button type="button" className="btn-action-outline" onClick={() => setShowContactModal(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-action-primary">
                  Guardar Contacto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TOAST FLOTANTE */}
      {toast && (
        <div className="portal-toast" role="alert">
          {toast}
        </div>
      )}
    </div>
  );
}
