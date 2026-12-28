import Link from "next/link";
import { SiteHeader } from "@/app/components/SiteHeader";
import { TokenLookup } from "@/app/components/TokenLookup";

export default function HomePage() {
  return (
    <div className="site-shell">
      <SiteHeader />
      <main>
        <section className="hero">
          <div>
            <p className="eyebrow">COMMUNITY RISOGRAPH STUDIO</p>
            <h1>把一张小报，<br />稳稳交到邻居手里。</h1>
            <p className="lede">
              折印 FOLDPRESS 是街区里的社区小印坊。我们在同一间店里收件、打样、上机、裁切与交付取件；
              这套跟单台让店主、印工和前台围绕同一张工单协作。
            </p>
            <div className="row" style={{ marginTop: 22 }}>
              <Link className="button" href="/staff/login">进入员工工作台</Link>
              <Link className="button ghost" href="/quote">先算一张报价</Link>
            </div>
          </div>
          <TokenLookup />
        </section>

        <section className="section">
          <div className="section-head">
            <div>
              <p className="eyebrow">ONE JOB, ONE CARD</p>
              <h2>一间小印坊的日常</h2>
            </div>
            <p>工单从收件到取件，每一步都留下可回看的记录。</p>
          </div>
          <div className="grid-3">
            <article className="card">
              <h3>收件与报价</h3>
              <p className="muted">按纸张、油墨与数量估算成本，加急单单独标注。库存随新工单同步扣减。</p>
            </article>
            <article className="card">
              <h3>排产看板</h3>
              <p className="muted">已收件、打样确认、印刷中、可取件、已取件，五列看板让全店看到同一份进度。</p>
            </article>
            <article className="card">
              <h3>取件联</h3>
              <p className="muted">每位顾客拿到一张带随机查件码的取件联，只能看到自己的公开进度。</p>
            </article>
          </div>
        </section>

        <p className="footer-note">
          本店名、员工、顾客、工单与库存数据均为虚构合成内容，仅用于缺陷修复与验收演练；不接入真实收付款或邮件服务。
        </p>
      </main>
    </div>
  );
}
