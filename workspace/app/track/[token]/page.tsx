import Link from "next/link";
import { notFound } from "next/navigation";
import { getTrackingByToken } from "@/lib/repo";
import { TrackingView } from "./TrackingView";

export const dynamic = "force-dynamic";
export const metadata = { title: "查件进度" };

export default async function TrackingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const record = getTrackingByToken(token);
  if (!record) notFound();
  return (
    <>
      <TrackingView record={record} />
      <div className="site-shell" style={{ textAlign: "center" }}>
        <Link className="button ghost small" href="/">回到折印首页</Link>
      </div>
    </>
  );
}
