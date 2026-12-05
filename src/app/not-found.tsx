import Link from "next/link";

export default function NotFound() {
  return <section className="error-page">
    <div><p>АИРУС / 404</p><h1>Страница не найдена</h1><p>Проверьте адрес или вернитесь на главную страницу.</p><Link className="button light" href="/">На главную</Link></div>
  </section>;
}
