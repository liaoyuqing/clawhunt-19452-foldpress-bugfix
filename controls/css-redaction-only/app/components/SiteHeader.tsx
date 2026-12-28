import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="site-header">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">折</span>
        <span className="brand-name">折印 FOLDPRESS<small>社区小印坊 · 排产跟单台</small></span>
      </Link>
      <nav className="topnav" aria-label="公开导航">
        <Link href="/">首页</Link>
        <Link href="/quote">报价器</Link>
        <Link href="/staff/login">员工入口</Link>
      </nav>
    </header>
  );
}
