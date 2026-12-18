import { BRAND_FILTERS } from "../../data/products.js";
import { CloseIcon, PencilIcon, PlusIcon, StarIcon } from "../Icons.jsx";
import { IMAGE_PRESETS } from "./portalUtils.jsx";

export default function PortalModals({
  accountToDelete,
  setAccountToDelete,
  handleDeleteAccountConfirm,
  editingAccount,
  setEditingAccount,
  accountForm,
  setAccountForm,
  accountBusyId,
  handleSaveAccountForm,
  productToDelete,
  setProductToDelete,
  confirmDeleteProduct,
  couponToDelete,
  setCouponToDelete,
  confirmDeleteCoupon,
  showProductModal,
  setShowProductModal,
  editingProduct,
  productForm,
  setProductForm,
  handleSaveProductForm,
  showContactModal,
  setShowContactModal,
  editingContact,
  setEditingContact,
  contactForm,
  setContactForm,
  handleSaveContactForm,
}) {
  return (
    <>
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

                <div className="form-group flex-center-group">
                  <label className="checkbox-featured-lbl">
                    <input
                      type="checkbox"
                      checked={productForm.featured}
                      onChange={(e) => setProductForm({ ...productForm, featured: e.target.checked })}
                    />
                    <span><StarIcon size={14} filled={true} /> Mostrar en la Página Principal (Productos Destacados)</span>
                  </label>
                  <small className="field-hint">Aparecerá en la sección &quot;Productos Destacados&quot; del inicio.</small>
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
    </>
  );
}
