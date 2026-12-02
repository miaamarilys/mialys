import { useCallback, useEffect, useState } from "react";
import About from "./components/About.jsx";
import Benefits from "./components/Benefits.jsx";
import PortalEmpresarial from "./components/PortalEmpresarial.jsx";
import CardPaymentModal from "./components/CardPaymentModal.jsx";
import CartDrawer from "./components/CartDrawer.jsx";
import CategoryModal from "./components/CategoryModal.jsx";
import Catalog from "./components/Catalog.jsx";
import Contact from "./components/Contact.jsx";
import Featured from "./components/Featured.jsx";
import Footer from "./components/Footer.jsx";
import Header from "./components/Header.jsx";
import Hero from "./components/Hero.jsx";
import InfoModal from "./components/InfoModal.jsx";
import Services from "./components/Services.jsx";
import SocialFloat from "./components/SocialFloat.jsx";
import CustomerAuthModal from "./components/CustomerAuthModal.jsx";
import CustomerAuthPage from "./components/CustomerAuthPage.jsx";
import { getCustomer, subscribeCustomer } from "./services/customerAuth.js";
import { recordPageVisit } from "./services/visitService.js";
import { updateOrder } from "./services/orderService.js";
import { confirmCardPayment } from "./services/paymentService.js";

const CATALOG_CATEGORIES = ["Cremas", "Perfumes", "Desodorantes", "Maquillaje", "Capilar", "Skincare", "Sets"];

function categoryFromUrl() {
  const value = new URLSearchParams(window.location.search).get("categoria");
  return CATALOG_CATEGORIES.includes(value) ? value : "Todos";
}

function isAboutPath(pathname = window.location.pathname) {
  return pathname.replace(/\/+$/, "") === "/sobre-nosotros";
}

function customerAuthMode(pathname = window.location.pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/registro") return "register";
  if (path === "/login") return "login";
  return "";
}

export default function App() {
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cardPayOpen, setCardPayOpen] = useState(false);
  const [cartSummary, setCartSummary] = useState(null);
  const [businessOpen, setBusinessOpen] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("admin") === "true" || window.location.hash === "#empresarial";
  });
  const [notice, setNotice] = useState("");
  const [category] = useState(categoryFromUrl);
  const [standalone] = useState(() => categoryFromUrl() !== "Todos");
  const [modalCategory, setModalCategory] = useState(null);
  const [searchProductId, setSearchProductId] = useState(null);
  const [infoType, setInfoType] = useState(null);
  const [aboutPage, setAboutPage] = useState(() => isAboutPath());
  const [authMode, setAuthMode] = useState(() => customerAuthMode());
  const [customer, setCustomer] = useState(() => getCustomer());
  const [customerAuthOpen, setCustomerAuthOpen] = useState(false);
  const [openStoreChat, setOpenStoreChat] = useState(false);

  useEffect(() => subscribeCustomer(setCustomer), []);
  const count = cart.reduce((sum, item) => sum + item.qty, 0);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("admin") === "true" || window.location.hash === "#empresarial") return;
    recordPageVisit(window.location.pathname || "/");
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payId = params.get("id");
    const clientTx = params.get("clientTransactionId");
    const pago = params.get("pago");
    const orderId = params.get("order") || clientTx || sessionStorage.getItem("mialys_pending_pay");

    async function settleCardPayment() {
      if (payId && clientTx) {
        const result = await confirmCardPayment({ id: payId, clientTxId: clientTx });
        if (result.approved && result.orderId) {
          await updateOrder(result.orderId, {
            status: "Pagado",
            payment_method: result.paymentMethod || "Tarjeta PayPhone",
          });
          setCart([]);
          setNotice(`Pago con tarjeta aprobado. Pedido #${result.orderId}`);
        } else {
          setNotice(result.error || "El pago con tarjeta no se completó.");
        }
        sessionStorage.removeItem("mialys_pending_pay");
        window.history.replaceState(null, "", window.location.pathname);
        return;
      }

      if (pago === "ok" && orderId) {
        await updateOrder(orderId, { status: "Pagado", payment_method: "Tarjeta PayPhone" });
        setCart([]);
        setNotice(`Pago con tarjeta aprobado. Pedido #${orderId}`);
        sessionStorage.removeItem("mialys_pending_pay");
        window.history.replaceState(null, "", window.location.pathname);
        return;
      }

      if (pago === "fail" || pago === "cancel") {
        setNotice(
          pago === "cancel"
            ? "Cancelaste el pago con tarjeta. Tu carrito se mantiene."
            : "El cobro con tarjeta no fue aprobado."
        );
        window.history.replaceState(null, "", window.location.pathname);
      }
    }

    settleCardPayment();
  }, []);

  useEffect(() => {
    document.title = aboutPage
      ? "Sobre nosotros — Mialys Skin"
      : authMode === "register"
      ? "Registro — Mialys Skin"
      : authMode === "login"
      ? "Iniciar sesión — Mialys Skin"
      : "Mialys Skin — Cuidado de la piel";
  }, [aboutPage, authMode]);

  useEffect(() => {
    function syncFromUrl() {
      const params = new URLSearchParams(window.location.search);
      setBusinessOpen(params.get("admin") === "true" || window.location.hash === "#empresarial");
      setAboutPage(isAboutPath());
      setAuthMode(customerAuthMode());
    }
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const timeoutId = window.setTimeout(() => setNotice(""), 2500);
    return () => window.clearTimeout(timeoutId);
  }, [notice]);

  function addToCart(product) {
    if (product.stock === 0) {
      setNotice(`El producto ${product.name} se encuentra agotado`);
      return;
    }
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) {
        if (product.stock && existing.qty >= product.stock) {
          setNotice(`Máximo stock disponible alcanzado (${product.stock} unidades)`);
          return current;
        }
        return current.map((item) =>
          item.id === product.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...current, {
        id: product.id,
        name: product.name,
        variant: product.variant || "",
        price: product.price,
        qty: 1,
        stock: product.stock,
        image: product.image || "",
      }];
    });
    setNotice(`${product.name} se añadió al carrito`);
  }

  function updateQty(id, qty) {
    setCart((current) => {
      if (qty <= 0) return current.filter((item) => item.id !== id);
      return current.map((item) => {
        if (item.id !== id) return item;
        if (item.stock && qty > item.stock) {
          setNotice(`Solo hay ${item.stock} unidades disponibles de este producto`);
          return { ...item, qty: item.stock };
        }
        return { ...item, qty };
      });
    });
  }

  function handlePaymentSuccess(order) {
    setCart([]); // Desmarca todos los productos del catálogo
    setCartSummary(null);
    setNotice(
      order.status === "Pendiente de pago"
        ? `Pedido #${order.id} registrado. Paga con tarjeta a la cuenta de Mialys Skin`
        : `¡Pago exitoso! Pedido #${order.id} registrado para envío`
    );
  }

  function handleSelectProduct(product) {
    setSearchProductId(product.id);
    setModalCategory(product.category || "Todos");
  }

  function handleOpenCardPay(summary) {
    setCartSummary(summary || null);
    setCardPayOpen(true);
  }

  const closeCart = useCallback(() => setCartOpen(false), []);
  const closeModal = useCallback(() => {
    setModalCategory(null);
    setSearchProductId(null);
  }, []);
  const closeInfo = useCallback(() => setInfoType(null), []);

  const handleOpenBusiness = useCallback(() => {
    window.history.pushState(null, "", "?admin=true");
    setBusinessOpen(true);
  }, []);

  const handleCloseBusiness = useCallback(() => {
    window.history.pushState(null, "", window.location.pathname);
    setBusinessOpen(false);
  }, []);

  const openAboutPage = useCallback(() => {
    if (!isAboutPath()) window.history.pushState({ page: "nosotros" }, "", "/sobre-nosotros");
    setAboutPage(true);
    setInfoType(null);
    setModalCategory(null);
    setSearchProductId(null);
    window.scrollTo(0, 0);
  }, []);

  const openCustomerAuth = useCallback((mode = "login") => {
    if (getCustomer()) {
      setCustomerAuthOpen(true);
      return;
    }
    const path = mode === "register" ? "/registro" : "/login";
    window.history.pushState({ page: "auth" }, "", path);
    setAuthMode(mode);
    setAboutPage(false);
    window.scrollTo(0, 0);
  }, []);

  const closeCustomerAuthPage = useCallback((options = {}) => {
    window.history.pushState({ page: "home" }, "", "/");
    setAuthMode("");
    setOpenStoreChat(Boolean(options.openChat));
    window.scrollTo(0, 0);
  }, []);

  const closeAboutPage = useCallback((hash = "") => {
    const next = hash ? `/${hash.startsWith("#") ? hash : `#${hash}`}` : "/";
    window.history.pushState({ page: "home" }, "", next);
    setAboutPage(false);
    window.scrollTo(0, 0);
    if (hash) {
      window.requestAnimationFrame(() => {
        document.querySelector(hash.startsWith("#") ? hash : `#${hash}`)?.scrollIntoView();
      });
    }
  }, []);

  // SI ESTÁ ACTIVO EL PORTAL EMPRESARIAL, RENDERIZA LA PÁGINA COMPLETA
  if (businessOpen) {
    return <PortalEmpresarial onBackToStore={handleCloseBusiness} />;
  }

  return (
    <>
      {!authMode && (
        <Header
          count={count}
          onOpenModal={(cat) => {
            setSearchProductId(null);
            setModalCategory(cat);
          }}
          onSelectProduct={handleSelectProduct}
          onOpenInfo={setInfoType}
          onOpenAbout={openAboutPage}
          onGoHome={() => closeAboutPage()}
          onOpenCustomerAuth={() => openCustomerAuth("login")}
          customer={customer}
          onNavigate={closeModal}
          catalogOpen={Boolean(modalCategory)}
          aboutOpen={aboutPage}
          businessOpen={businessOpen}
          onOpenCart={() => setCartOpen(true)}
          linkBase={standalone ? "/" : ""}
        />
      )}
      {authMode ? (
        <CustomerAuthPage
          mode={authMode}
          onDone={() => closeCustomerAuthPage({ openChat: true })}
          onAdminLogin={handleOpenBusiness}
          onBack={() => closeCustomerAuthPage()}
          onSwitch={() => openCustomerAuth(authMode === "register" ? "login" : "register")}
        />
      ) : aboutPage ? (
        <main className="about-page">
          <About variant="page" />
        </main>
      ) : standalone ? (
        <main>
          <Catalog
            onAdd={addToCart}
            category={category}
            cart={cart}
            onUpdateQty={updateQty}
            initialProductId={searchProductId}
          />
        </main>
      ) : (
        <main>
          <Hero />
          <Featured
            onAdd={addToCart}
            onOpenCatalog={setModalCategory}
            onSelectProduct={handleSelectProduct}
          />
          <Benefits />
          <section className="about-home" aria-labelledby="about-heading">
            <div className="wrap">
              <About onOpenPage={openAboutPage} />
            </div>
          </section>
          <Services onOpenCatalog={setModalCategory} />
          <Contact />
        </main>
      )}
      {!authMode && (
      <Footer
        onOpenInfo={setInfoType}
        onOpenCatalog={setModalCategory}
        onOpenAbout={openAboutPage}
        onLeaveAbout={aboutPage ? (id) => closeAboutPage(id === "inicio" ? "#inicio" : `#${id}`) : undefined}
      />
      )}
      <CategoryModal
        category={modalCategory}
        onClose={closeModal}
        onAdd={addToCart}
        onOpenInfo={setInfoType}
        cart={cart}
        onUpdateQty={updateQty}
        initialProductId={searchProductId}
      />
      <InfoModal
        type={infoType}
        onClose={closeInfo}
        cart={cart}
        onPayWithCard={() => {
          closeInfo();
          setCardPayOpen(true);
        }}
      />
      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={closeCart}
        onQty={updateQty}
        onOpenCardPay={handleOpenCardPay}
        onOpenCatalog={(cat) => {
          setSearchProductId(null);
          setModalCategory(cat);
        }}
      />
      <CardPaymentModal
        open={cardPayOpen}
        items={cart}
        summary={cartSummary}
        onClose={() => setCardPayOpen(false)}
        onSuccess={handlePaymentSuccess}
      />
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {!authMode && (
        <SocialFloat
          customer={customer}
          forceChatOpen={openStoreChat}
          onNeedAuth={() => openCustomerAuth("register")}
        />
      )}
      <CustomerAuthModal
        open={customerAuthOpen}
        customer={customer}
        onClose={() => setCustomerAuthOpen(false)}
      />
    </>
  );
}
