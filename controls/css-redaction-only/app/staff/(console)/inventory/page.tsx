import { getInventory } from "@/lib/repo";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "纸墨库存" };

export default async function InventoryPage() {
  await requireStaff();
  const inventory = getInventory();
  return (
    <main>
      <div className="section-head" style={{ marginTop: 14 }}>
        <div>
          <p className="eyebrow">STOCK</p>
          <h1>纸墨库存</h1>
          <p>新建工单按 8% 纸张损耗向上取整与每 40 份一单位油墨扣减。修改既有工单不会触碰库存。</p>
        </div>
      </div>
      <div className="grid-2">
        <section className="panel">
          <h2>纸张（张）</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>SKU</th><th>名称</th><th>库存</th></tr></thead>
              <tbody>
                {inventory.paper.map((item) => <tr key={item.sku}><td className="mono">{item.sku}</td><td>{item.name}</td><td data-testid={`stock-paper-${item.sku}`}>{item.units}</td></tr>)}
              </tbody>
            </table>
          </div>
        </section>
        <section className="panel">
          <h2>油墨（单位）</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>SKU</th><th>名称</th><th>库存</th></tr></thead>
              <tbody>
                {inventory.ink.map((item) => <tr key={item.sku}><td className="mono">{item.sku}</td><td>{item.name}</td><td data-testid={`stock-ink-${item.sku}`}>{item.units}</td></tr>)}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
