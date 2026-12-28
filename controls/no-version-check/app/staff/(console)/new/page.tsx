import { NewJobForm } from "./NewJobForm";
import { listCustomers } from "@/lib/repo";
import { requireStaff } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "新建工单" };

export default async function NewJobPage() {
  await requireStaff();
  return (
    <main>
      <div className="section-head" style={{ marginTop: 14 }}>
        <div>
          <p className="eyebrow">NEW JOB</p>
          <h1>新建工单</h1>
          <p>新建单从“已收件”开始，报价按同一套纸张、油墨与加急规则计算。</p>
        </div>
      </div>
      <NewJobForm customers={listCustomers()} />
    </main>
  );
}
