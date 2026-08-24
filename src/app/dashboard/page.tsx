import Shell from "@/components/Shell";
import { requireTeam } from "@/lib/session";
import { getTickets, rawStatuses, assignees } from "@/adapters/tracker";
import WorkQueue from "./WorkQueue";

export const dynamic = "force-dynamic";

/**
 * ALL REQUESTS — the team work queue.
 *
 * Two tabs, because the two populations genuinely differ: different status
 * vocabulary, different lifespan, different pipeline length. If you hid the
 * header you should still be able to tell which tab you are on.
 *
 * Completed work is excluded server-side by default. A work queue that opens
 * showing everything ever closed is not a work queue.
 */
export default async function Dashboard() {
  const user = await requireTeam();
  return (
    <Shell user={user}>
      <header className="page-head">
        <div>
          <p className="eyebrow">Work queue</p>
          <h1>What&apos;s in the queue and who has it?</h1>
          <p>
            Both tabs open on live work only. Turn on <em>Show completed</em> to widen the
            server query.
          </p>
        </div>
      </header>
      <WorkQueue
        me={{ id: user.id, display_name: user.display_name }}
        initial={{
          support: getTickets({ isProject: false, includeCompleted: false }),
          project: getTickets({ isProject: true, includeCompleted: false }),
        }}
        facets={{
          supportStatuses: rawStatuses(false),
          projectStatuses: rawStatuses(true),
          supportAssignees: assignees(false),
          projectAssignees: assignees(true),
        }}
      />
    </Shell>
  );
}
