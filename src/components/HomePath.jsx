export default function HomePath() {
  return (
    <section className="home-path" aria-label="Qué puedes hacer aquí">
      <div className="wrap">
        <p className="eyebrow">Para qué es Mialys</p>
        <h2>No es solo una vitrina. Compras, ves promociones y reservas tratamientos.</h2>
        <div className="home-path-grid">
          <a className="home-path-card" href="/catalogo">
            <span>1</span>
            <strong>Comprar productos</strong>
            <p>Varias marcas de belleza: cremas, skincare, capilar y más.</p>
          </a>
          <a className="home-path-card" href="#promos">
            <span>2</span>
            <strong>Ver promociones</strong>
            <p>Ofertas de productos y de tratamientos, administradas desde el portal.</p>
          </a>
          <a className="home-path-card" href="#reservas">
            <span>3</span>
            <strong>Reservar un tratamiento</strong>
            <p>Piel, exfoliaciones y rituales. Te confirmamos fecha y hora.</p>
          </a>
        </div>
      </div>
    </section>
  );
}
