import Link from "next/link";
import { BarChart3, CalendarDays, TentTree, Wheat } from "lucide-react";
import type { Direction } from "@/generated/prisma/enums";
import type { Block } from "@/lib/site";
import { directions, mediaSource, newsList, partners, projectList } from "@/server/public-data";
import { database } from "@/server/db";
import { activeConsentVersion } from "@/server/settings";
import { LeadForm } from "./lead-form";
import { ProjectCards, StoryCards } from "./catalogs";
import { Gallery, Hero, Photo, Principles } from "./visuals";

const icons = { EVENTS: CalendarDays, TENTS: TentTree, RESEARCH: BarChart3, GRAIN: Wheat };

export async function DirectionCards({ title }: { title?: string }) {
  const items = await directions();
  const Heading = title ? "h3" : "h2";
  return <section className="direction-section" id="directions">
    <div className="wrap">
      {title && <div className="section-head"><div><span className="section-rule" aria-hidden="true" /><h2>{title}</h2></div></div>}
      <div className="direction-grid">
        {items.map((item) => {
          const Icon = icons[item.key];
          return <article className="direction-card" key={item.key}>
            <Photo src={item.image} sizes="(max-width: 540px) 94vw, 46vw" />
            <div className="direction-copy">
              <span className="direction-icon"><Icon size={22} strokeWidth={1.7} aria-hidden="true" /></span>
              <Heading><Link href={"/services/" + item.slug}>{item.title}</Link></Heading>
              <p>{item.description}</p>
              <Link className="text-link" href={"/services/" + item.slug} aria-label={"Подробнее: " + item.title}>Подробнее</Link>
            </div>
          </article>;
        })}
      </div>
    </div>
  </section>;
}

export async function PartnerCards({ title }: { title?: string }) {
  const items = await partners();
  if (!items.length) return null;
  return <section className="wrap content-section">
    <div className="section-head"><h2>{title || "Партнёры"}</h2></div>
    <div className="story-grid">{items.map((item) => {
      const logo = mediaSource(item.logo);
      return <article className="partner" key={item.id}>
        {logo && <Photo {...logo} />}
        <h3>{item.url ? <Link href={item.url}>{item.title}</Link> : item.title}</h3>
        {item.description && <p>{item.description}</p>}
      </article>;
    })}</div>
  </section>;
}

export function Paragraphs({ text }: { text: string }) {
  return <>{text.split(/\n\s*\n/).filter(Boolean).map((part, index) => <p key={index} className="formatted">{part}</p>)}</>;
}

type Context = { source: string; direction?: Direction; selected?: string; formId?: string; draft?: boolean; hasDirectionCards?:boolean; showContact?:boolean };

export async function PageBlock({ block, context }: { block: Block; context: Context }) {
  const { source, direction, selected, formId, draft } = context;
  switch (block.type) {
    case "hero": return <Hero {...block} showScroll={context.hasDirectionCards} buttons={block.buttons.map((button)=>({
      ...button,href:button.href==="#directions" && !context.hasDirectionCards ? "/services" : button.href==="#contact" && !context.showContact ? "/contacts#contact" : button.href,
    }))} />;
    case "directions": return <DirectionCards title={block.title} />;
    case "intro": return <section className="company-band"><div className="wrap company-grid">
      <div><span className="section-rule" aria-hidden="true"/><h2>{block.title}</h2></div>
      <div><Paragraphs text={block.text} />{block.button && <Link className="button secondary" href={block.button.href}>{block.button.label}</Link>}</div>
    </div></section>;
    case "principles": return <Principles {...block} />;
    case "projects": {
      const items = await projectList(direction, block.limit || 3, block.ids);
      if (!items.length) return null;
      return <section className="wrap content-section"><div className="section-head"><h2>{block.title || "Реализованные проекты"}</h2><Link className="text-link" href={direction ? "/projects?direction=" + direction : "/projects"}>Все проекты</Link></div><ProjectCards items={items} /></section>;
    }
    case "news": {
      const items = await newsList(3, block.ids);
      if (!items.length) return null;
      return <section className="wrap content-section"><div className="section-head"><h2>{block.title || "Новости компании"}</h2><Link className="text-link" href="/news">Все новости</Link></div>
        <StoryCards base="/news" stories={items.map((item) => ({...item, label: item.category?.title, date: item.publishedAt }))} />
      </section>;
    }
    case "partners": return <PartnerCards title={block.title} />;
    case "form": {
      const db = database();
      const selection = block.variant === "tents" ? await db.tent.findMany({ where: { status:"PUBLISHED" }, select: { slug:true, title:true }, orderBy: { title:"asc" } })
        : block.variant === "grain" ? await db.grainProduct.findMany({ where: { status:"PUBLISHED", active:true }, select: { slug:true, title:true }, orderBy: { title:"asc" } })
        : [];
      return <LeadForm key={block.variant + ":" + (selected || "")} id={formId || "contact"} title={block.title} variant={block.variant} version={draft ? "" : await activeConsentVersion()} source={source} selected={selected} selection={selection} />;
    }
    case "heading": return <section className="wrap text-section"><h2>{block.title}</h2></section>;
    case "text": return <section className="wrap text-section">{block.title && <h2>{block.title}</h2>}<Paragraphs text={block.text} /></section>;
    case "image": return <section className="wrap text-section">{block.title && <h2>{block.title}</h2>}<Photo src={block.image} alt={block.alt} /></section>;
    case "gallery": return <section className="wrap content-section">{block.title && <h2>{block.title}</h2>}<Gallery items={block.items.map(({image,alt})=>({src:image,alt}))} /></section>;
    case "list": {
      const List = block.ordered ? "ol" : "ul";
      return <section className="wrap text-section">{block.title && <h2>{block.title}</h2>}<List className="copy-list">{block.items.map((item, index) => <li key={index}>{item}</li>)}</List></section>;
    }
    case "cards": return <section className="wrap content-section">{block.title && <div className="section-head"><h2>{block.title}</h2></div>}<div className="story-grid">{block.items.map((item,index) => <article className="story-card" key={index}>
      {item.image && <Photo src={item.image} />}
      <div className="story-copy"><h3>{item.title}</h3><Paragraphs text={item.text} />{item.href && <Link className="text-link" href={item.href}>Подробнее</Link>}</div>
    </article>)}</div></section>;
    case "table": return <section className="wrap text-section">{block.title && <h2>{block.title}</h2>}<div className="table-scroll"><table><thead><tr>{block.headers.map((value,index) => <th key={index} scope="col">{value}</th>)}</tr></thead><tbody>
      {block.rows.map((row,index) => <tr key={index}>{block.headers.map((_,column) => <td key={column}>{row[column]}</td>)}</tr>)}
    </tbody></table></div></section>;
    case "button": return <div className="wrap text-section"><Link className="button" href={block.button.href}>{block.button.label}</Link></div>;
    case "faq": return <section className="wrap text-section">{block.title && <h2>{block.title}</h2>}{block.items.map((item,index) => <details className="faq" key={index}><summary>{item.question}</summary><Paragraphs text={item.answer} /></details>)}</section>;
  }
}
