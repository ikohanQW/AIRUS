import Link from "next/link";
import Image from "next/image";
import { ChevronDown, Menu, Phone } from "lucide-react";
import type { SiteSettings } from "@/lib/site";
import { tel } from "@/lib/site";
import { NavigationBehavior } from "./navigation-behavior";

type DirectionLink = { slug: string; title: string };

export function Brand({ settings, light = false }: { settings: SiteSettings; light?: boolean }) {
  const src = (light ? settings.logoLight || settings.logo : settings.logo) || (light ? "/images/mark-light.svg" : "/images/mark.svg");
  return <Link href="/" className="brand">
    <Image unoptimized src={src} width={44} height={44} alt="" className="brand-mark" />
    <span>{settings.wordmark}{settings.wordmark.toLocaleLowerCase("ru") !== settings.name.toLocaleLowerCase("ru") && <small>{settings.name}</small>}</span>
    <span className="sr-only"> — главная</span>
  </Link>;
}

function Navigation({ settings, directions }: { settings: SiteSettings; directions: DirectionLink[] }) {
  return <ul className="navigation">
    {settings.navigation.map(({ href, label }) => <li key={href + label}>{href === "/services" ? (
      <details className="nav-dropdown">
        <summary>{label}<ChevronDown size={15} aria-hidden="true" /></summary>
        <ul><li><Link href="/services">Все направления</Link></li>
          {directions.map((direction) => <li key={direction.slug}><Link href={"/services/" + direction.slug}>{direction.title}</Link></li>)}
        </ul>
      </details>
    ) : <Link href={href}>{label}</Link>}</li>)}
  </ul>;
}

export function Header({ settings, directions }: { settings: SiteSettings; directions: DirectionLink[] }) {
  return <header className="site-header">
    <NavigationBehavior />
    <div className="wrap header-inner">
      <Brand settings={settings} />
      <nav className="desktop-nav" aria-label="Основное меню"><Navigation settings={settings} directions={directions} /></nav>
      <div className="header-controls">
        {settings.phone && <a className="header-phone" href={tel(settings.phone)}><Phone size={15} />{settings.phone}</a>}
        <Link className="button header-contact" href="/contacts#contact" data-event="contact">Связаться с нами</Link>
        <details className="mobile-nav">
          <summary aria-label="Меню"><Menu size={23} /></summary>
          <nav aria-label="Мобильное меню">
            <Navigation settings={settings} directions={directions} />
            {settings.phone && <a href={tel(settings.phone)}>{settings.phone}</a>}
            <Link className="button" href="/contacts#contact" data-event="contact">Связаться с нами</Link>
          </nav>
        </details>
      </div>
    </div>
  </header>;
}

export function Footer({ settings, directions }: { settings: SiteSettings; directions: DirectionLink[] }) {
  return <footer className="site-footer">
    <div className="wrap">
      <div className="footer-grid">
        <div><Brand settings={settings} light /><p className="footer-slogan">{settings.slogan}</p></div>
        <div><h2>Компания</h2><ul>{settings.footer.map(({ href, label }) => <li key={href + label}><Link href={href}>{label}</Link></li>)}</ul></div>
        <div><h2>Направления</h2><ul>{directions.map(({ slug, title }) => <li key={slug}><Link href={"/services/" + slug}>{title}</Link></li>)}</ul></div>
        {(settings.phone || settings.email || settings.address || settings.legalName || settings.inn || settings.ogrn || settings.kpp || settings.social.length > 0) && <div>
          <h2>Контакты</h2><ul>
            {settings.phone && <li><a href={tel(settings.phone)}>{settings.phone}</a></li>}
            {settings.email && <li><a href={"mailto:" + settings.email}>{settings.email}</a></li>}
            {settings.address && <li>{settings.address}</li>}
            {settings.legalName && <li>{settings.legalName}</li>}
            {settings.inn && <li>ИНН {settings.inn}</li>}{settings.kpp && <li>КПП {settings.kpp}</li>}{settings.ogrn && <li>ОГРН {settings.ogrn}</li>}
            {settings.social.map(({ href, label }) => <li key={href + label}><Link href={href}>{label}</Link></li>)}
          </ul>
        </div>}
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} {settings.name}</span>
        <Link href="/privacy">Политика конфиденциальности</Link>
        <Link href="/personal-data">Согласие на обработку персональных данных</Link>
        {(settings.gaId || settings.metrikaId) && <button type="button" id="analytics-settings">Настройки аналитики</button>}
      </div>
    </div>
  </footer>;
}
