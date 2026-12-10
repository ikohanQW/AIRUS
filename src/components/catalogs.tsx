import Link from "next/link";
import { FileText, MapPin, Phone, Mail } from "lucide-react";
import { database } from "@/server/db";
import {
  insensitive, liveNews, mediaSource, pageNumber, parseDirection, projectList, queryValue, safeSlug,
} from "@/server/public-data";
import { dateFormatted, directionNames, publicDirectionKeys, tel, type SiteSettings } from "@/lib/site";
import { tentIllustration } from "@/config/tent-catalog";
import { Photo } from "./visuals";
import { LocationMap } from "./location-map";

export type Search = Record<string, string | string[] | undefined>;
type CardMedia = { id: string; alt: string; public: boolean } | null;
type Story = { title: string; slug: string; summary: string; cover: CardMedia; label?: string; date?: Date | null };
export const money = (amount: number) => new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 2 }).format(amount);

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="empty"><p>{children}</p></div>;
}

export function StoryCards({ stories, base, heading:Heading="h3" }: { stories: Story[]; base: string; heading?:"h2"|"h3" }) {
  return <div className="story-grid">{stories.map((story) => {
    const cover = mediaSource(story.cover);
    return <article className="story-card" key={story.slug}>
      {cover && <Photo {...cover} />}
      <div className="story-copy">
        <p className="story-meta">{[story.label, story.date && dateFormatted(story.date)].filter(Boolean).join(" · ")}</p>
        <Heading><Link href={base + "/" + story.slug}>{story.title}</Link></Heading>
        {story.summary && <p>{story.summary}</p>}
      </div>
    </article>;
  })}</div>;
}

export function ProjectCards({ items,heading }: { items: Awaited<ReturnType<typeof projectList>>; heading?:"h2"|"h3" }) {
  return <StoryCards base="/projects" heading={heading} stories={items.map((item) => ({ ...item, label: directionNames[item.direction] }))} />;
}

function PageLinks({ path, current, total, search }: { path: string; current: number; total: number; search: Search }) {
  if (total <= 1) return null;
  function url(page: number) {
    const params = new URLSearchParams(Object.entries(search).filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[0] !== "page"));
    if (page > 1) params.set("page", String(page));
    return path + (params.size ? "?" + params.toString() : "");
  }
  return <nav className="pagination" aria-label="Страницы результатов">
    {current > 1 && <Link className="button secondary" href={url(current - 1)}>Назад</Link>}
    <span>Страница {current} из {total}</span>
    {current < total && <Link className="button secondary" href={url(current + 1)}>Далее</Link>}
  </nav>;
}

export async function ProjectsCatalog({ search }: { search: Search }) {
  const direction = parseDirection(queryValue(search, "direction"));
  const pageSize = 12;
  const where = { direction: direction ?? { in: [...publicDirectionKeys] }, status: "PUBLISHED" as const };
  const db = database();
  const count = await db.project.count({ where });
  const total = Math.max(1, Math.ceil(count / pageSize));
  const current = Math.min(pageNumber(queryValue(search, "page")), total);
  const items = await db.project.findMany({ where, include: { cover: true }, take: pageSize, skip: (current - 1) * pageSize, orderBy: [{ date: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }] });
  return <section className="wrap content-section">
    <ul className="pills" aria-label="Направление проектов">
      <li><Link href="/projects" aria-current={!direction ? "page" : undefined}>Все направления</Link></li>
      {publicDirectionKeys.map(key => <li key={key}><Link aria-current={direction === key ? "page" : undefined} href={"/projects?direction=" + key}>{directionNames[key]}</Link></li>)}
    </ul>
    {items.length ? <ProjectCards items={items} heading="h2" /> : <Empty>В этом разделе пока нет опубликованных проектов.</Empty>}
    <PageLinks path="/projects" current={current} total={total} search={search} />
  </section>;
}

export async function NewsCatalog({ search }: { search: Search }) {
  const get = (key: string) => queryValue(search, key);
  const category = safeSlug(get("category"));
  const q = insensitive(get("q"));
  const pageSize = 9;
  const db = database();
  const where = { ...liveNews(), category: category ? { slug: category } : undefined,
    OR: q ? [{ title: q }, { summary: q }, { description: q }] : undefined,
  };
  const [count, categories] = await Promise.all([db.news.count({ where }), db.newsCategory.findMany({ orderBy: { title: "asc" } })]);
  const total = Math.max(1, Math.ceil(count / pageSize));
  const current = Math.min(pageNumber(get("page")), total);
  const items = await db.news.findMany({ where, include: { cover: true, category: true }, skip: (current - 1) * pageSize, take: pageSize, orderBy: { publishedAt: "desc" } });
  return <section className="wrap content-section">
    <form className="filters filters-compact" action="/news">
      <label>Поиск новостей<input name="q" defaultValue={get("q")} placeholder="Ключевое слово" /></label>
      <label>Категория<select name="category" defaultValue={category || ""}><option value="">Все категории</option>{categories.map(({ slug,title }) => <option value={slug} key={slug}>{title}</option>)}</select></label>
      <button className="button">Найти</button><Link className="button secondary" href="/news">Сбросить</Link>
    </form>
    {items.length ? <StoryCards base="/news" heading="h2" stories={items.map((item) => ({...item, label: item.category?.title, date: item.publishedAt }))} /> : <Empty>Публикации не найдены.</Empty>}
    <PageLinks path="/news" current={current} total={total} search={search} />
  </section>;
}

type TentCard = {
  slug: string;
  title: string;
  area: number | null;
  available: boolean;
  cover: CardMedia;
  specifications?: { name: string; value: string }[];
};

export function TentCards({ items }: { items: TentCard[] }) {
  return <div className="tent-list">{items.map((item) => {
    const cover = mediaSource(item.cover) || tentIllustration(item.slug);
    return <article className="tent-list-item" key={item.slug}>
      <div className="tent-thumbnail">{cover && <Photo {...cover} />}</div>
      <div className="tent-list-copy">
        <h3><Link href={"/services/tents/" + item.slug}>{item.title}</Link></h3>
        {item.area !== null && <p>{item.area} м²</p>}
        {!item.available && <p>Временно недоступен</p>}
      </div>
      {!!item.specifications?.length && <dl className="tent-list-specs">{item.specifications.map(({ name, value }, index) =>
        <div key={index}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>}
    </article>;
  })}</div>;
}

export async function GrainCatalog({ search }: { search: Search }) {
  const get = (key: string) => queryValue(search, key);
  const db = database();
  const offer = get("offer") === "BUY" ? "BUY" as const : get("offer") === "SELL" ? "SELL" as const : undefined;
  const category = safeSlug(get("category"));
  const where = { status: "PUBLISHED" as const, active: true, offer, category: category ? { slug: category } : undefined };
  const [count, categories] = await Promise.all([
    db.grainProduct.count({ where }),
    db.grainCategory.findMany({ where: { products: { some: { status: "PUBLISHED", active: true } } }, orderBy: { title: "asc" } }),
  ]);
  const total = Math.max(1, Math.ceil(count / 12));
  const current = Math.min(pageNumber(get("page")), total);
  const items = await db.grainProduct.findMany({ where, include: { cover: true, category: true }, take: 12, skip: (current - 1) * 12, orderBy: [{ order: "asc" }, { title: "asc" }] });
  return <section className="wrap content-section" id="catalog">
    <div className="section-head"><h2>Каталог зерновых культур</h2></div>
    <form className="filters filters-compact" action="/services/grain">
      <label>Культура<select name="category" defaultValue={category || ""}><option value="">Все культуры</option>{categories.map(({ slug,title }) => <option value={slug} key={slug}>{title}</option>)}</select></label>
      <label>Предложение<select name="offer" defaultValue={offer || ""}><option value="">Все предложения</option><option value="BUY">Закупка</option><option value="SELL">Продажа</option></select></label>
      <button className="button">Применить</button><Link className="button secondary" href="/services/grain">Сбросить</Link>
    </form>
    {items.length ? <div className="story-grid">{items.map((item) => {
      const cover = mediaSource(item.cover);
      return <article className="story-card" key={item.id}>
        {cover && <Photo {...cover} />}
        <div className="story-copy">
          <p className="story-meta">{item.offer === "BUY" ? "Закупка" : "Продажа"}{item.category ? " · " + item.category.title : ""}</p>
          <h3>{item.title}</h3>
          {item.description && <p>{item.description}</p>}
          <dl className="facts">{[["Класс",item.grade],["Качество",item.quality],["Регион",item.region],["Объём",item.amount && item.amount.toString() + " " + item.unit]].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
          <Link className="text-link" href={"/services/grain?item=" + item.slug + "#contact"} data-event="contact">Обсудить предложение</Link>
        </div>
      </article>;
    })}</div> : <Empty>Актуальные предложения пока не опубликованы.</Empty>}
    <PageLinks path="/services/grain" current={current} total={total} search={search} />
  </section>;
}

export async function Documents() {
  const items = await database().document.findMany({ where: { status: "PUBLISHED", file: { public: true, mime: "application/pdf" } }, include: { file: true }, orderBy: { order: "asc" } });
  return <section className="wrap content-section">
    {items.length ? <ul className="documents">{items.map((item) => <li key={item.id}>
      <FileText size={23} />
      <div><h2>{item.title}</h2><p>{[item.category, item.description].filter(Boolean).join(" · ")}</p></div>
      <a className="button secondary" href={"/media/" + item.fileId}>Открыть PDF</a>
      <a className="button secondary" href={"/media/" + item.fileId + "?download=1"}>Скачать</a>
    </li>)}</ul> : <Empty>Документы пока не опубликованы.</Empty>}
  </section>;
}

export function ContactDetails({ settings }: { settings: SiteSettings }) {
  const data = [["Юридическое название", settings.legalName], ["ИНН",settings.inn], ["КПП",settings.kpp], ["ОГРН",settings.ogrn],
    ["Юридический адрес",settings.legalAddress], ["Фактический адрес",settings.address], ["Режим работы",settings.hours]].filter(([,value]) => !!value);
  if (!data.length && !settings.phone && !settings.email && !settings.social.length && !settings.companyCard) return null;
  return <section className="wrap content-section contact-details">
    <div>
      <h2>Связь с компанией</h2>
      {settings.phone && <p><Phone size={18}/><a href={tel(settings.phone)}>{settings.phone}</a></p>}
      {settings.email && <p><Mail size={18}/><a href={"mailto:" + settings.email}>{settings.email}</a></p>}
      {settings.social.map(({label,href}) => <p key={href + label}><a href={href}>{label}</a></p>)}
      {settings.address && settings.mapUrl && <p><MapPin size={18}/><a href={settings.mapUrl}>Открыть адрес на карте</a></p>}
    </div>
    <div>
      <h2>Реквизиты</h2><dl className="facts">{data.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {settings.companyCard && <a className="button secondary" href={settings.companyCard + "?download=1"}>Скачать карточку предприятия</a>}
    </div>
    {settings.address && settings.mapEmbedUrl && <LocationMap url={settings.mapEmbedUrl}/>}
  </section>;
}
