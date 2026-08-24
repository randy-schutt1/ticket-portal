import Shell from "@/components/Shell";
import { requireTeam } from "@/lib/session";
import { getAnalytics } from "@/lib/analytics-cache";
import { getSetting } from "@/domain/settings";
import AnalyticsView from "./AnalyticsView";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const user = await requireTeam();
  const { days } = await searchParams;
  const fallback = getSetting<{ default_range_days: number }>("ANALYTICS").default_range_days;
  const window = Number(days) || fallback;
  const data = getAnalytics(window);

  return (
    <Shell user={user}>
      <header className="page-head">
        <div>
          <p className="eyebrow">Analytics</p>
          <h1>Are we keeping up?</h1>
          <p>
            Seven panels, seven facts. Resolution time is measured in business hours for
            Major and Minor and calendar hours for Blocker and Critical — an outage
            doesn&apos;t wait for Monday, and a Friday-afternoon how-to question shouldn&apos;t
            be charged for the weekend.
          </p>
        </div>
      </header>
      <AnalyticsView data={data} window={window} />
    </Shell>
  );
}
