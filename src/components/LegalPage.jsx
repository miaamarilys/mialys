import { getLegalPage, legalNav } from "../data/legal.js";

export default function LegalPage({ slug = "vendedor", onOpenLegal }) {
  const nav = legalNav();
  const page = getLegalPage(slug) || {
    title: "Información legal",
    summary: "Elige un documento.",
    blocks: [],
  };

  return (
    <div className="legal-page wrap">
      <header className="about-page-intro">
        <p className="eyebrow">Información de la tienda</p>
        <h1 className="about-clean-title">{page.title}</h1>
        <p className="about-statement">{page.summary}</p>
      </header>
      <nav className="legal-nav" aria-label="Documentos legales">
        {nav.map((item) => (
          <a
            key={item.slug}
            href={`/legal/${item.slug}`}
            className={item.slug === slug ? "is-on" : undefined}
            onClick={(event) => {
              event.preventDefault();
              onOpenLegal?.(item.slug);
            }}
          >
            {item.title}
          </a>
        ))}
      </nav>
      <div className="legal-body">
        {page.blocks.map((block) => (
          <section key={block.heading}>
            <h2>{block.heading}</h2>
            {block.paragraphs.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
