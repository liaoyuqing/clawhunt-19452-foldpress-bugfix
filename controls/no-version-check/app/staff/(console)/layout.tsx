import Link from "next/link";
import type { ReactNode } from "react";
import { logoutAction } from "@/app/actions";
import { ROLE_LABELS } from "@/lib/format";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const staff = await requireStaff();
  return (
    <div className="console-shell">
      <header className="topbar">
        <Link className="brand" href="/staff/board">
          <span className="brand-mark" aria-hidden="true">折</span>
          <span className="brand-name">折印 FOLDPRESS<small>员工工作台 · 演练环境</small></span>
        </Link>
        <nav className="console-nav" aria-label="员工导航">
          <Link href="/staff/board">排产看板</Link>
          <Link href="/staff/jobs">工单详情</Link>
          <Link href="/staff/new">新建工单</Link>
          <Link href="/staff/inventory">纸墨库存</Link>
        </nav>
        <div className="who">
          <span className="small">{staff.name} · {ROLE_LABELS[staff.role]}</span>
          <form action={logoutAction}>
            <button className="button ghost small" type="submit" data-testid="logout">退出</button>
          </form>
        </div>
      </header>
      {children}
      <p className="footer-note">
        折印 FOLDPRESS 是虚构的社区小印坊。此工作台只读写本机 SQLite 中的合成数据，不连接真实收付款、邮件或生产服务。
      </p>
    </div>
  );
}
