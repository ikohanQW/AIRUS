import Link from "next/link";
import { ArrowDown, Check, ChevronRight } from "lucide-react";

const responsiveImages: Record<string,string> = {
  "/images/hero.webp":"/images/hero-compact.webp 700w, /images/hero.webp 1536w",
  ...Object.fromEntries(["events","tents","research","grain"].map((name)=>[
    "/images/" + name + ".webp", "/images/" + name + "-compact.webp 520w, /images/" + name + ".webp 760w",
  ])),
};

export function Photo({ src, alt = "", className, priority = false, sizes = "(max-width: 720px) 100vw, 40vw" }: { src: string; alt?: string; className?: string; priority?: boolean; sizes?: string }) {
  return <div className={"photo " + (className || "")}>
    {/* Photos are pre-encoded WebP assets or media optimized when uploaded. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {src && <img src={src} alt={alt} srcSet={responsiveImages[src]} sizes={responsiveImages[src] ? sizes : undefined}
      loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" />}
  </div>;
}

export function Crumbs({ links }: { links: { label: string; href: string }[] }) {
  return <nav className="crumbs" aria-label="Хлебные крошки"><ol>
    {links.map(({ label, href }, index) => <li key={href}>
      {index > 0 && <ChevronRight size={14} aria-hidden="true" />}
      {index === links.length - 1 ? <span aria-current="page">{label}</span> : <Link href={href}>{label}</Link>}
    </li>)}
  </ol></nav>;
}

export function Gallery({ items }: { items: { src: string; alt: string }[] }) {
  if (!items.length) return null;
  return <div className="gallery">{items.map(({ src, alt }, index) => <a href={src} key={src + index} aria-label={"Открыть фотографию " + (index + 1)}>
    <Photo src={src} alt={alt} />
  </a>)}</div>;
}

export function Hero({ title, text, image, buttons, showScroll }: { title: string; text: string; image: string; buttons: { href: string; label: string }[]; showScroll?:boolean }) {
  const parts = title.split(" — ");
  const homeTitle = parts.length === 2 && parts[0].length <= 12;
  return <section className="home-hero" aria-labelledby="home-title">
    <div className="wrap home-hero-grid">
      <div className="hero-copy">
        <h1 id="home-title">{homeTitle ? <><span>{parts[0]} —</span> {parts[1]}</> : title}</h1>
        <p>{text}</p>
        <div className="button-row">{buttons.map(({ href, label }, index) => (
          <Link className={"button " + (index ? "on-dark" : "light")} data-event={href.includes("contact") ? "contact" : undefined} key={href + label} href={href}>{label}</Link>
        ))}</div>
      </div>
      <div className="hero-visual"><Photo src={image} alt="" className="hero-photo" priority sizes="(max-width: 800px) 94vw, 56vw" /></div>
    </div>
    {showScroll && <Link href="#directions" aria-label="Перейти к направлениям деятельности" className="hero-scroll"><ArrowDown size={19} /></Link>}
  </section>;
}

export function Principles({ title, items }: { title?: string; items: string[] }) {
  if (!items.length) return null;
  return <section className="principle-section"><div className="wrap">
    <div className="section-head"><h2>{title || "Принципы работы"}</h2></div>
    <ul className="principles">{items.map((item, index) => <li key={item + index}><Check size={19} aria-hidden="true" /><span>{item}</span></li>)}</ul>
  </div></section>;
}
