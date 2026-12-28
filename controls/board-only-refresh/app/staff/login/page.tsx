import Link from "next/link";
import { loginAction } from "@/app/actions";
import { SiteHeader } from "@/app/components/SiteHeader";
import { ROLE_LABELS } from "@/lib/format";
import { listEmployees } from "@/lib/repo";
import { getCurrentStaff } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "员工入口" };

export default async function StaffLoginPage() {
  const staff = await getCurrentStaff();
  const employees = listEmployees();
  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="panel" style={{ maxWidth: 680, margin: "44px auto" }}>
        <p className="eyebrow">STAFF ENTRANCE</p>
        <h1>员工入口</h1>
        <p className="muted">这是演练用的角色入口：选择一位店内员工即可进入工作台，没有密码与真实账号体系。</p>
        {staff ? (
          <p className="notice">当前已登录：{staff.name}（{ROLE_LABELS[staff.role]}）。<Link href="/staff/board">进入看板</Link></p>
        ) : null}
        <form action={loginAction} className="stack" style={{ marginTop: 18 }}>
          {employees.map((employee) => (
            <button
              key={employee.id}
              className="button secondary"
              type="submit"
              name="employeeId"
              value={employee.id}
              data-testid={`login-${employee.id}`}
              style={{ justifyContent: "space-between" }}
            >
              <span>{employee.name}</span>
              <span>{ROLE_LABELS[employee.role]}</span>
            </button>
          ))}
        </form>
      </main>
    </div>
  );
}
