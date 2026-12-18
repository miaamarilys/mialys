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
import { deleteCouponRemote, generateCouponCode, hydrateCoupons, loadCoupons, saveCoupons } from "../services/couponService.js";
import PortalBookings from "./PortalBookings.jsx";
import { getPaymentStatus, savePayphoneCredentials } from "../services/paymentService.js";
import {
  DashboardIcon,
  PackageIcon,
  SparklesIcon,
  TicketIcon,
  SettingsIcon,
  StoreIcon,
  LogoutIcon,
  WhatsAppIcon,
  ChatScriptsIcon,
  UserIcon,
  UsersIcon,
  ChevronDownIcon,
  MenuIcon,
  CalendarIcon,
} from "./Icons.jsx";
import {
  deleteAccount,
  getPortalOperator,
  isPortalSession,
  isSuperAdmin,
  listAccounts,
  saveAccount,
  staffRoleLabel,
} from "../services/customerAuth.js";
import { MONTH_SHORT, orderZone } from "./portal/portalUtils.jsx";
import PortalDashboardTab from "./portal/PortalDashboardTab.jsx";
import PortalOrdersTab from "./portal/PortalOrdersTab.jsx";
import PortalContactsTab from "./portal/PortalContactsTab.jsx";
import PortalAccountsTab from "./portal/PortalAccountsTab.jsx";
import PortalProductsTab from "./portal/PortalProductsTab.jsx";
import PortalCouponsTab from "./portal/PortalCouponsTab.jsx";
import PortalSettingsTab from "./portal/PortalSettingsTab.jsx";
import PortalOrderDrawer from "./portal/PortalOrderDrawer.jsx";
import PortalModals from "./portal/PortalModals.jsx";

function readPortalAuthed() {
  return isPortalSession();
}

export default function PortalEmpresarial({ onBackToStore, onLogout }) {
  // Autenticación
  const [isAuthenticated] = useState(() => readPortalAuthed());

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

    let text;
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
      let sub;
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


        {activeTab === "dashboard" && (
          <PortalDashboardTab
            metrics={metrics}
            orders={orders}
            storeSettings={storeSettings}
            stockAlertOpen={stockAlertOpen}
            setStockAlertOpen={setStockAlertOpen}
            stockAlertHidden={stockAlertHidden}
            setStockAlertHidden={setStockAlertHidden}
            setStockStatusFilter={setStockStatusFilter}
            setOrderFilter={setOrderFilter}
            goTab={goTab}
            activityView={activityView}
            setActivityView={setActivityView}
            activitySeries={activitySeries}
            activityPeriodLabel={activityPeriodLabel}
            isCurrentActivityPeriod={isCurrentActivityPeriod}
            shiftActivity={shiftActivity}
            setActivityCursor={setActivityCursor}
            handleOpenCreateProduct={handleOpenCreateProduct}
            exportOrdersToCSV={exportOrdersToCSV}
            sendWhatsAppTracking={sendWhatsAppTracking}
            setSelectedOrder={setSelectedOrder}
          />
        )}

        {activeTab === "orders" && (
          <PortalOrdersTab
            filteredOrders={filteredOrders}
            metrics={metrics}
            orderSearch={orderSearch}
            setOrderSearch={setOrderSearch}
            orderFilter={orderFilter}
            setOrderFilter={setOrderFilter}
            orderFiltersOpen={orderFiltersOpen}
            setOrderFiltersOpen={setOrderFiltersOpen}
            orderFilterWrapRef={orderFilterWrapRef}
            exportOrdersToCSV={exportOrdersToCSV}
            handleUpdateOrderStatus={handleUpdateOrderStatus}
            sendWhatsAppTracking={sendWhatsAppTracking}
            setSelectedOrder={setSelectedOrder}
          />
        )}

        {activeTab === "bookings" && <PortalBookings />}

        {activeTab === "contacts" && (
          <PortalContactsTab
            filteredContacts={filteredContacts}
            contactSearch={contactSearch}
            setContactSearch={setContactSearch}
            contactSourceFilter={contactSourceFilter}
            setContactSourceFilter={setContactSourceFilter}
            operator={operator}
            operatorIsSuper={operatorIsSuper}
            accounts={accounts}
            setEditingContact={setEditingContact}
            setContactForm={setContactForm}
            setShowContactModal={setShowContactModal}
            exportContactsToCSV={exportContactsToCSV}
            openContactOrders={openContactOrders}
            openWhatsAppContact={openWhatsAppContact}
            openEditContact={openEditContact}
            setAccountToDelete={setAccountToDelete}
            handleDeleteCustomContact={handleDeleteCustomContact}
          />
        )}

        {activeTab === "users" && (
          <PortalAccountsTab
            filteredAccounts={filteredAccounts}
            accountSearch={accountSearch}
            setAccountSearch={setAccountSearch}
            operator={operator}
            operatorIsSuper={operatorIsSuper}
            accountBusyId={accountBusyId}
            openEditAccount={openEditAccount}
            setAccountToDelete={setAccountToDelete}
          />
        )}

        {activeTab === "chat" && <WhatsAppInbox />}
        {activeTab === "scripts" && <ChatScriptsPage />}

        {activeTab === "catalog" && (
          <PortalProductsTab
            filteredProducts={filteredProducts}
            metrics={metrics}
            catalogSearch={catalogSearch}
            setCatalogSearch={setCatalogSearch}
            stockStatusFilter={stockStatusFilter}
            setStockStatusFilter={setStockStatusFilter}
            catalogFiltersOpen={catalogFiltersOpen}
            setCatalogFiltersOpen={setCatalogFiltersOpen}
            catalogFilterWrapRef={catalogFilterWrapRef}
            brandFilter={brandFilter}
            setBrandFilter={setBrandFilter}
            categoryFilter={categoryFilter}
            setCategoryFilter={setCategoryFilter}
            handleOpenCreateProduct={handleOpenCreateProduct}
            handleQuickUpdateProduct={handleQuickUpdateProduct}
            handleToggleFeatured={handleToggleFeatured}
            handleToggleProductPause={handleToggleProductPause}
            handleOpenEditProduct={handleOpenEditProduct}
            handleDeleteProduct={handleDeleteProduct}
          />
        )}

        {activeTab === "coupons" && (
          <PortalCouponsTab
            coupons={coupons}
            couponFormOpen={couponFormOpen}
            editingCoupon={editingCoupon}
            newCouponType={newCouponType}
            setNewCouponType={setNewCouponType}
            newCouponVal={newCouponVal}
            setNewCouponVal={setNewCouponVal}
            newCouponDesc={newCouponDesc}
            setNewCouponDesc={setNewCouponDesc}
            couponError={couponError}
            copiedCode={copiedCode}
            openCreateCoupon={openCreateCoupon}
            handleAddCoupon={handleAddCoupon}
            resetCouponForm={resetCouponForm}
            handleCopyCoupon={handleCopyCoupon}
            handleEditCoupon={handleEditCoupon}
            handleDeleteCoupon={handleDeleteCoupon}
            handleToggleCoupon={handleToggleCoupon}
          />
        )}

        {activeTab === "settings" && (
          <PortalSettingsTab
            operatorIsSuper={operatorIsSuper}
            goTab={goTab}
            storeSettings={storeSettings}
            setStoreSettings={setStoreSettings}
            handleSaveSettings={handleSaveSettings}
            payphoneStatus={payphoneStatus}
            payphoneForm={payphoneForm}
            setPayphoneForm={setPayphoneForm}
            handleSavePayphone={handleSavePayphone}
          />
        )}
      </main>

      <PortalOrderDrawer
        selectedOrder={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        handleUpdateOrderStatus={handleUpdateOrderStatus}
        sendWhatsAppTracking={sendWhatsAppTracking}
      />

      <PortalModals
        accountToDelete={accountToDelete}
        setAccountToDelete={setAccountToDelete}
        handleDeleteAccountConfirm={handleDeleteAccountConfirm}
        editingAccount={editingAccount}
        setEditingAccount={setEditingAccount}
        accountForm={accountForm}
        setAccountForm={setAccountForm}
        accountBusyId={accountBusyId}
        handleSaveAccountForm={handleSaveAccountForm}
        productToDelete={productToDelete}
        setProductToDelete={setProductToDelete}
        confirmDeleteProduct={confirmDeleteProduct}
        couponToDelete={couponToDelete}
        setCouponToDelete={setCouponToDelete}
        confirmDeleteCoupon={confirmDeleteCoupon}
        showProductModal={showProductModal}
        setShowProductModal={setShowProductModal}
        editingProduct={editingProduct}
        productForm={productForm}
        setProductForm={setProductForm}
        handleSaveProductForm={handleSaveProductForm}
        showContactModal={showContactModal}
        setShowContactModal={setShowContactModal}
        editingContact={editingContact}
        setEditingContact={setEditingContact}
        contactForm={contactForm}
        setContactForm={setContactForm}
        handleSaveContactForm={handleSaveContactForm}
      />

      {toast && (
        <div className="portal-toast" role="alert">
          {toast}
        </div>
      )}
    </div>
  );
}
