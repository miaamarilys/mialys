export default function PortalSettingsTab({
  operatorIsSuper,
  goTab,
  storeSettings,
  setStoreSettings,
  handleSaveSettings,
  payphoneStatus,
  payphoneForm,
  setPayphoneForm,
  handleSavePayphone,
}) {
  return (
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
  );
}
