import {
  LeafIcon,
  HeartIcon,
  WhatsAppIcon,
  ShieldIcon,
  TruckIcon,
  StoreIcon
} from "./Icons.jsx";
import { whatsappLink } from "../data/products.js";

const STORIES = [
  {
    eyebrow: "La idea",
    title: "Menos pasos, más textura.",
    text: "Mialys Skin nace de una idea sencilla: la piel no necesita diez pasos, necesita texturas que reconozca. Elegimos cremas, bálsamos y leches limpiadoras en presentaciones claras, con ingredientes botánicos y sin pruebas en animales.",
    note: "Cada ficha dice para qué piel fue pensado el producto, para que elijas sin adivinar.",
    image: "/productos/ekos-maracuja.jpg",
    alt: "Crema corporal Natura Ekos de maracuyá sobre tela clara",
    reverse: false,
  },
  {
    eyebrow: "Lo que llega a casa",
    title: "Original, sellado y listo para el viaje.",
    text: "No somos tienda de una sola marca. Traemos productos de varias líneas de belleza, sellados, junto con tratamientos para la piel, exfoliaciones y promociones de estética. El envío está pensado para que el pedido llegue entero a cualquier ciudad del Ecuador.",
    note: "Si tu piel cambia con el clima o el día, el catálogo está ordenado por textura y por uso, no por una rutina rígida.",
    image: "/productos/set-fresa-vainilla.jpg",
    alt: "Set de cuidado Tododia con aroma a fresa y vainilla",
    reverse: true,
  },
  {
    eyebrow: "El día a día",
    title: "Un ritual corto, no una lista infinita.",
    text: "Hidratante de cuerpo, manos, desodorante o un set para regalo: la propuesta es repetir lo que la piel ya tolera. Las fórmulas que ofrecemos están revisadas para el uso diario y se indican cuando son cruelty-free.",
    note: "Si dudas entre dos aromas, te orientamos por el formulario o directo por WhatsApp antes de que armes el pedido.",
    image: "/productos/deo-leche-algodon.jpg",
    alt: "Desodorante roll-on Tododia leche de algodón junto a su caja",
    reverse: false,
  },
  {
    eyebrow: "Cómo te atendemos",
    title: "Una persona responde, no un buzón.",
    text: "El pedido se confirma por mensaje: precio, envío y la forma de pago que sí está disponible. No pedimos el número de tu tarjeta en la página. Si pagas con tarjeta, el enlace llega por WhatsApp; si transfieres, usas el código de la tienda.",
    note: "Horario de atención: lunes a sábado, de 9:00 a. m. a 7:00 p. m.",
    image: "/productos/ekos-pitanga.jpg",
    alt: "Crema corporal Natura Ekos pitanga",
    reverse: true,
  },
];

export default function About({ onClose, onOpenPage, variant = "home" }) {
  if (variant === "page") return <AboutPage />;
  return (
    <div className="about-grid-clean">
      <div className="about-left-col">
        <p className="eyebrow">Sobre Nosotros</p>
        <h2 id="about-heading" className="about-clean-title">Cuidado lento, fórmulas honestas.</h2>

        <p className="about-statement">
          &ldquo;La piel no necesita diez pasos, necesita texturas botánicas que reconozca y nutran su barrera natural.&rdquo;
        </p>

        <div className="about-inline-hallmarks">
          <span>
            <ShieldIcon size={14} /> 100% Original
          </span>
          <span className="hallmark-sep">•</span>
          <span>
            <HeartIcon size={14} /> Cruelty-Free
          </span>
          <span className="hallmark-sep">•</span>
          <span>
            <TruckIcon size={14} /> Envíos a todo Ecuador
          </span>
        </div>
      </div>

      <div className="about-right-col">
        <p className="about-text-lead">
          Mialys Skin nace de una idea sencilla: la piel no necesita diez pasos, necesita
          texturas que reconozca. Formulamos cremas, bálsamos y leches limpiadoras en
          lotes pequeños, con ingredientes botánicos y sin pruebas en animales.
        </p>
        <p className="about-text-sub">
          Cada producto indica el tipo de piel para el que fue pensado. Si tu piel cambia
          con el clima o el día, el catálogo está ordenado para que elijas sin adivinar.
        </p>

        <ul className="about-editorial-points">
          <li>
            <StoreIcon size={17} className="editorial-ico" />
            <div>
              <strong>La marca:</strong>{" "}
              <span>Rituales de rostro con envíos seguros a todo el país.</span>
            </div>
          </li>
          <li>
            <LeafIcon size={17} className="editorial-ico" />
            <div>
              <strong>La fórmula:</strong>{" "}
              <span>Botánica, cruelty-free y revisada para el uso diario.</span>
            </div>
          </li>
          <li>
            <WhatsAppIcon size={17} className="editorial-ico is-wa" />
            <div>
              <strong>La atención:</strong>{" "}
              <span>Te orientamos por el formulario o directo por WhatsApp.</span>
            </div>
          </li>
        </ul>

        <div className="about-clean-actions">
          {onOpenPage && (
            <button type="button" className="about-home-link" onClick={onOpenPage}>
              Conocer la marca
            </button>
          )}
          {onClose && (
            <button type="button" className="btn-about-dismiss" onClick={onClose}>
              Cerrar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function AboutPage() {
  return (
    <div className="about-page-flow">
      <header className="about-page-intro wrap">
        <p className="eyebrow">Sobre nosotros</p>
        <h1 id="about-heading" className="about-clean-title">Cuidado lento, fórmulas honestas.</h1>
        <p className="about-statement">
          &ldquo;La piel no necesita diez pasos, necesita texturas botánicas que reconozca y nutran su barrera natural.&rdquo;
        </p>
        <div className="about-inline-hallmarks">
          <span><ShieldIcon size={14} /> 100% original</span>
          <span className="hallmark-sep">•</span>
          <span><HeartIcon size={14} /> Cruelty-free</span>
          <span className="hallmark-sep">•</span>
          <span><TruckIcon size={14} /> Envíos a todo Ecuador</span>
        </div>
      </header>

      {STORIES.map((story) => (
        <section key={story.title} className={story.reverse ? "about-band is-reverse" : "about-band"}>
          <div className="wrap about-band-grid">
            <figure className="about-band-photo">
              <img src={story.image} alt={story.alt} loading="lazy" decoding="async" />
            </figure>
            <div className="about-band-copy">
              <p className="eyebrow">{story.eyebrow}</p>
              <h2>{story.title}</h2>
              <p>{story.text}</p>
              <p className="about-band-note">{story.note}</p>
            </div>
          </div>
        </section>
      ))}

      <section className="about-page-close wrap">
        <h2>Si quieres armar el pedido con alguien.</h2>
        <p>Cuéntanos el aroma o el tipo de piel y te decimos qué hay en el catálogo antes de comprar.</p>
        <a
          className="btn btn-about-wa"
          href={whatsappLink("Hola Mialys Skin, leí sobre su marca y me gustaría asesoría.")}
          target="_blank"
          rel="noopener noreferrer"
        >
          <WhatsAppIcon size={16} />
          <span>Asesoría por WhatsApp</span>
        </a>
      </section>
    </div>
  );
}
