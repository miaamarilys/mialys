import { BRAND_FILTERS } from "../../data/products.js";
import {
  CloseIcon,
  EyeIcon,
  EyeOffIcon,
  FilterIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  StarIcon,
  TrashIcon,
} from "../Icons.jsx";

export default function PortalProductsTab({
  filteredProducts,
  metrics,
  catalogSearch,
  setCatalogSearch,
  stockStatusFilter,
  setStockStatusFilter,
  catalogFiltersOpen,
  setCatalogFiltersOpen,
  catalogFilterWrapRef,
  brandFilter,
  setBrandFilter,
  categoryFilter,
  setCategoryFilter,
  handleOpenCreateProduct,
  handleQuickUpdateProduct,
  handleToggleFeatured,
  handleToggleProductPause,
  handleOpenEditProduct,
  handleDeleteProduct,
}) {
  return (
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
  );
}
