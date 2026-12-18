import {
  CheckIcon,
  CloseIcon,
  CopyIcon,
  PencilIcon,
  PlusIcon,
  TrashIcon,
} from "../Icons.jsx";
import PortalPromos from "../PortalPromos.jsx";

export default function PortalCouponsTab({
  coupons,
  couponFormOpen,
  editingCoupon,
  newCouponType,
  setNewCouponType,
  newCouponVal,
  setNewCouponVal,
  newCouponDesc,
  setNewCouponDesc,
  couponError,
  copiedCode,
  openCreateCoupon,
  handleAddCoupon,
  resetCouponForm,
  handleCopyCoupon,
  handleEditCoupon,
  handleDeleteCoupon,
  handleToggleCoupon,
}) {
  return (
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
  );
}
