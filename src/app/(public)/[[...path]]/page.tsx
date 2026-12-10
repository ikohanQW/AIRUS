import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { database } from "@/server/db";
import { activeConsentVersion, siteSettings } from "@/server/settings";
import { directions, mediaSource, newsBySlug, pageByPath, projectBySlug, queryValue, safeSlug, tentBySlug } from "@/server/public-data";
import { blockSchema, dateFormatted, directionNames, publicOrigin, type Block } from "@/lib/site";
import { Crumbs, Gallery, Photo } from "@/components/visuals";
import { PageBlock, Paragraphs } from "@/components/page-blocks";
import { ContactDetails, Documents, Empty, NewsCatalog, ProjectsCatalog, TentCards, type Search } from "@/components/catalogs";
import { LeadForm } from "@/components/lead-form";
import { initialPages } from "@/config/content";
import { tentIllustration } from "@/config/tent-catalog";

type Props = { params: Promise<{ path?: string[] }>; searchParams: Promise<Search> };
const legalPaths = ["/privacy", "/personal-data"];
const absolute = (path: string) => new URL(path, publicOrigin()).href;

async function lookup(segments: string[]) {
  const path = "/" + segments.join("/");
  if (segments.length === 2 && safeSlug(segments[1])) {
    if (segments[0] === "projects") {
      const item = await projectBySlug(segments[1]);
      return item && { kind: "project" as const, item, path };
    }
    if (segments[0] === "news") {
      const item = await newsBySlug(segments[1]);
      return item && { kind: "news" as const, item, path };
    }
  }
  if (segments.length === 3 && segments[0] === "services" && segments[1] === "tents" && safeSlug(segments[2])) {
    if (!(await directions()).some(({key})=>key==="TENTS")) return null;
    const item = await tentBySlug(segments[2]);
    return item && { kind: "tent" as const, item, path };
  }
  const item = await pageByPath(path);
  if (legalPaths.includes(path) && item?.status !== "PUBLISHED") {
    return { kind: "legal" as const, path, title: initialPages.find((page) => page.path === path)!.title };
  }
  if (!item || item.status !== "PUBLISHED") return null;
  if (segments.length === 2 && segments[0] === "services") {
    const service = (await directions()).find(({ slug }) => slug === segments[1]);
    if (!service) return null;
    return { kind: "page" as const, item, service, path };
  }
  return { kind: "page" as const, item, path, service: undefined };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const match = await lookup((await params).path || []);
  if (!match) return { title: "Страница не найдена | Аирус", robots: { index: false, follow: false } };
  if (match.kind === "legal") return { title: match.title + " | Аирус", robots: { index: false, follow: true } };
  const { item, path } = match;
  const settings = await siteSettings();
  const pageTitle = match.kind === "page" && match.service ? match.service.heading : item.title;
  const title = item.seo?.title || (path === "/" ? pageTitle : pageTitle + " | " + settings.name);
  const description = item.seo?.description || ("summary" in item ? item.summary : "") || item.description.slice(0, 235) || settings.seoDescription;
  const cover = "cover" in item ? mediaSource(item.cover)?.src : match.kind === "page" ? match.service?.image : "";
  const image = item.seo?.image || cover || settings.ogImage;
  return {
    title, description, alternates: { canonical: absolute(path) }, icons: { icon:settings.favicon || "/images/mark.svg" },
    openGraph: { title, description, url: absolute(path), siteName: settings.name, locale: "ru_RU",
      type: match.kind === "news" ? "article" : "website", images: image ? [absolute(image)] : [] },
    verification: { google: settings.googleVerification || undefined, yandex: settings.yandexVerification || undefined },
  };
}

function PageIntro({ crumbs, title, description, image, imageClassName, anchor }: {
  crumbs: { label:string; href:string }[]; title: string; description?: string; image?: string; imageClassName?: string; anchor?: { href: string; label: string };
}) {
  return <section className={"page-intro " + (image ? "page-intro-with-photo" : "")}>
    <div className="wrap">
      <Crumbs links={crumbs} />
      <div className="page-intro-grid">
        <div>
          <span className="section-rule" aria-hidden="true" />
          <h1>{title}</h1>
          {description && <Paragraphs text={description} />}
          {anchor && <Link className="button" href={anchor.href}>{anchor.label}</Link>}
        </div>
        {image && <Photo src={image} className={imageClassName} priority sizes="(max-width: 800px) 95vw, 46vw" />}
      </div>
    </div>
  </section>;
}

async function JsonLd({ entries }: { entries: Record<string, unknown>[] }) {
  const nonce = (await headers()).get("x-airus-nonce") || undefined;
  const graph = JSON.stringify({ "@context": "https://schema.org", "@graph": entries }).replace(/</g, "\\u003c");
  return <script nonce={nonce} suppressHydrationWarning type="application/ld+json" dangerouslySetInnerHTML={{ __html: graph }} />;
}

export default async function PublicPage({ params, searchParams }: Props) {
  const [{ path: segments = [] }, search] = await Promise.all([params, searchParams]);
  const match = await lookup(segments);
  if (!match) notFound();
  const { path } = match;
  const home = { label: "Главная", href: "/" };
  const settings = await siteSettings();
  const rootGraph = { "@type":"Organization", "@id":absolute("/#organization"), name:settings.name, url:absolute("/"),
    logo:absolute(settings.logo || "/images/mark.svg"), email:settings.email || undefined, telephone:settings.phone || undefined };

  if (match.kind === "legal") {
    return <><PageIntro crumbs={[home,{label:match.title,href:path}]} title={match.title} />
      <div className="wrap content-section"><Empty>Документ ожидает проверки и утверждения владельцем компании.</Empty></div></>;
  }

  if (match.kind === "page") {
    const { item, service } = match;
    const title = service?.heading || item.title;
    const blocks = item.blocks.flatMap(({ id, data }) => {
      const checked = blockSchema.safeParse(data);
      return checked.success ? [{ id, block:checked.data }] : [];
    });
    const formAvailable = blocks.some(({ block }) => block.type === "form");
    const tentCatalog = path === "/services/tents" ? await database().tent.findMany({
      where: { status: "PUBLISHED" },
      include: { cover: true, specifications: { orderBy: { order: "asc" } } },
      orderBy: [{ order: "asc" }, { title: "asc" }],
    }) : null;
    const crumbs = [home, ...(service ? [{ label:"Направления деятельности", href:"/services" }] : []), { label:service?.title || title, href:path }];
    const details = [
      ...(path === "/" ? [rootGraph, { "@type":"WebSite", name:settings.name, url:absolute("/"), publisher:{"@id":rootGraph["@id"]} }] : []),
      ...(service ? [{ "@type":"Service", name:service.title, description:service.description, url:absolute(path), provider:rootGraph }] : []),
      ...(path !== "/" ? [breadcrumbGraph(crumbs)] : []),
    ];
    let forms = 0;
    return <>
      {details.length > 0 && <JsonLd entries={details} />}
      {(path !== "/" || !blocks.some(({block}) => block.type === "hero")) && <PageIntro crumbs={path === "/" ? [home] : crumbs} title={title}
        description={service?.description || item.description} image={service?.image}
        anchor={tentCatalog?.length ? { href:"#catalog", label:"Смотреть каталог" } : service && formAvailable ? { href:"#contact", label:"Оставить заявку" } : undefined} />}
      {path === "/projects" && <ProjectsCatalog search={search} />}
      {path === "/news" && <NewsCatalog search={search} />}
      {path === "/documents" && <Documents />}
      {!!tentCatalog?.length && <section className="wrap content-section" id="catalog">
        <div className="section-head"><h2>Каталог тентовых конструкций</h2></div>
        <TentCards items={tentCatalog} />
      </section>}
      {(path === "/contacts" || path === "/about") && <ContactDetails settings={settings} />}
      {blocks.map(({ id,block }) => {
        const formId = block.type === "form" && forms++ > 0 ? "form-" + id : "contact";
        const visible: Block = path !== "/" && block.type === "hero" ? { type:"intro", title:block.title, text:block.text, button:block.buttons[0] } : block;
        return <PageBlock key={id} block={visible} context={{ source:path, direction:service?.key, selected:queryValue(search,"item"), formId,
          hasDirectionCards:blocks.some(({block})=>block.type==="directions"),showContact:formAvailable }} />;
      })}
    </>;
  }

  if (match.kind === "tent") {
    const { item } = match;
    const crumbs = [home, { label:"Направления деятельности", href:"/services" }, { label:"Аренда шатров и палаток", href:"/services/tents" }, { label:item.title, href:path }];
    const data = [
      ["Длина", item.length !== null ? item.length + " м" : ""], ["Ширина", item.width !== null ? item.width + " м" : ""],
      ["Высота", item.height !== null ? item.height + " м" : ""], ["Площадь", item.area !== null ? item.area + " м²" : ""],
      ["Вместимость", item.capacity], ["Материал",item.material],["Цвет",item.color],["Тип конструкции",item.structure],
      ["Комплектация",item.equipment],["Доставка",item.delivery],["Монтаж",item.installation],
      ...item.specifications.map(({name,value}) => [name,value]),
    ].filter(([,value]) => !!value);
    const [related, tentOptions] = await Promise.all([
      database().tent.findMany({ where:{ status:"PUBLISHED", id:{ not:item.id }, categoryId:item.categoryId || undefined }, include:{cover:true}, take:3, orderBy:{order:"asc"} }),
      database().tent.findMany({ where:{ status:"PUBLISHED" }, select:{ slug:true, title:true }, orderBy:[{order:"asc"},{title:"asc"}] }),
    ]);
    return <>
      <JsonLd entries={[breadcrumbGraph(crumbs)]} />
      <PageIntro crumbs={crumbs} title={item.title} description={item.category?.title} image={(mediaSource(item.cover) || tentIllustration(item.slug))?.src} imageClassName="tent-detail-photo" />
      <section className="wrap content-section">
        <div className="section-head"><h2>О конструкции</h2>
          <Link className="button" href="#contact">Оставить заявку</Link>
        </div>
        <p>{item.available ? "Доступность уточняется при заказе" : "Конструкция временно недоступна"}</p>
        <Paragraphs text={item.description} />
        {!!data.length && <div className="table-scroll"><table><caption>Технические характеристики</caption><tbody>
          {data.map(([label,value], index) => <tr key={index}><th scope="row">{label}</th><td>{value}</td></tr>)}
        </tbody></table></div>}
        <Gallery items={item.images.flatMap(({media}) => mediaSource(media) || [])} />
      </section>
      {!!related.length && <section className="wrap content-section"><div className="section-head"><h2>Другие конструкции</h2></div><TentCards items={related} /></section>}
      <LeadForm id="contact" title="Запросить аренду" variant="tents" version={await activeConsentVersion()} source={path} selection={tentOptions} selected={item.slug} />
    </>;
  }

  const { item } = match;
  const isArticle = match.kind === "news";
  const sectionName = isArticle ? "Новости" : "Проекты";
  const crumbs = [home,{label:sectionName,href:isArticle ? "/news" : "/projects"},{label:item.title,href:path}];
  const date = match.kind === "news" ? match.item.publishedAt : match.item.date;
  const image = mediaSource(item.cover);
  const telegramSource = isArticle
    ? item.description.match(/(?:^|\n\n)Оригинал публикации: (https:\/\/t\.me\/airusoren\/\d+)$/u)
    : null;
  const articleText = telegramSource ? item.description.slice(0, telegramSource.index).trim() : item.description;
  const extra = match.kind === "project" ? [
    ["Категория",directionNames[match.item.direction]],["Место",match.item.location],["Заказчик",match.item.customer],
  ].filter(([,value]) => value) : match.item.category ? [["Категория",match.item.category.title]] : [];
  return <>
    <JsonLd entries={[breadcrumbGraph(crumbs), ...(isArticle ? [{ "@type":"Article", headline:item.title, url:absolute(path), datePublished:date?.toISOString(), image:image && absolute(image.src), publisher:rootGraph }] : [])]} />
    <PageIntro crumbs={crumbs} title={item.title} description={item.summary} />
    <article className="wrap content-section article">
      {date && <p><time dateTime={date.toISOString()}>{dateFormatted(date)}</time></p>}
      {!!extra.length && <dl className="facts">{extra.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
      {image && <Photo {...image} priority sizes="(max-width: 900px) 95vw, 850px" />}
      <Paragraphs text={articleText} />
      {telegramSource && <p><a href={telegramSource[1]}>Читать оригинал в Telegram</a></p>}
      {match.kind === "project" && [["Задачи проекта",match.item.tasks],["Выполненные работы",match.item.work],["Результаты",match.item.results]].map(([label,value]) => value && <section key={label}><h2>{label}</h2><Paragraphs text={value} /></section>)}
      <Gallery items={item.images.flatMap(({media}) => mediaSource(media) || [])} />
    </article>
  </>;
}

function breadcrumbGraph(crumbs: {label:string;href:string}[]) {
  return { "@type":"BreadcrumbList", itemListElement:crumbs.map(({label,href}, index) => ({ "@type":"ListItem", position:index + 1, name:label, item:absolute(href) })) };
}
