import Link from "next/link";

export default function NotFound() {
  return (
    <div className="site-shell">
      <main className="panel" style={{ marginTop: 80, maxWidth: 620 }}>
        <p className="eyebrow">404</p>
        <h1>没有找到这张取件联</h1>
        <p className="muted">查件码可能输入有误，也可能这张取件联已经失效。请核对后重试。</p>
        <Link className="button" href="/">回到首页</Link>
      </main>
    </div>
  );
}
