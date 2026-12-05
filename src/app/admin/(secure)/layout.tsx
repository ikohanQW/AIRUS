import Link from "next/link";
import { Archive, Blocks, Building2, ClipboardList, FileText, FolderOpen, Gauge, Images, Newspaper, PanelsTopLeft, Settings, TentTree, Users, Wheat } from "lucide-react";
import { has, requireUser } from "@/server/auth";
import { logout } from "@/server/auth-actions";
import type { PermissionKey } from "@/server/access";

const links = [
  {label:"Обзор", href:"/admin", icon:Gauge},
  {label:"Заявки", href:"/admin/leads", icon:ClipboardList, permission:"crm"},
  {label:"Страницы", href:"/admin/manage/pages", icon:PanelsTopLeft, permission:"content"},
  {label:"Направления", href:"/admin/manage/services", icon:Blocks, permission:"content"},
  {label:"Шатры", href:"/admin/manage/tents", icon:TentTree, permission:"content"},
  {label:"Зерно", href:"/admin/manage/grain", icon:Wheat, permission:"content"},
  {label:"Проекты", href:"/admin/manage/projects", icon:FolderOpen, permission:"content"},
  {label:"Новости", href:"/admin/manage/news", icon:Newspaper, permission:"content"},
  {label:"Партнёры", href:"/admin/manage/partners", icon:Building2, permission:"content"},
  {label:"Документы", href:"/admin/manage/documents", icon:FileText, permission:"content"},
  {label:"Медиатека", href:"/admin/media", icon:Images, permission:"media"},
  {label:"Сотрудники и роли", href:"/admin/users", icon:Users, permission:"users"},
  {label:"Настройки", href:"/admin/settings", icon:Settings, permission:"settings"},
  {label:"Журнал действий", href:"/admin/audit", icon:Archive, permission:"audit"},
] satisfies { label:string; href:string; icon:typeof Gauge; permission?:PermissionKey }[];

export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return <div className="admin-layout">
    <aside className="admin-sidebar">
      <Link href="/admin" className="admin-brand">AIRUS <span>Управление сайтом</span></Link>
      <nav aria-label="Административное меню">
        {links.filter((item) => !item.permission || has(user,item.permission)).map(({label,href,icon:Icon}) => <Link key={href} href={href}><Icon size={17} aria-hidden="true" />{label}</Link>)}
      </nav>
      <Link className="admin-public" href="/">Открыть сайт</Link>
    </aside>
    <div className="admin-workspace">
      <div className="admin-top"><div><strong>{user.name}</strong><span>{user.role.label}</span></div>
        <div><Link href="/admin/account">Мой пароль</Link><form action={logout}><button type="submit">Выйти</button></form></div>
      </div>
      <main className="admin-main" id="admin-main">{children}</main>
    </div>
  </div>;
}
