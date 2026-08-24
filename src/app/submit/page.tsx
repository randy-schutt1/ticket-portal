import Shell from "@/components/Shell";
import { requireUser } from "@/lib/session";
import { getSetting } from "@/domain/settings";
import SubmitForm from "./SubmitForm";

export const dynamic = "force-dynamic";

export default async function SubmitPage() {
  const user = await requireUser();
  return (
    <Shell user={user}>
      <header className="page-head">
        <div>
          <p className="eyebrow">Submit a request</p>
          <h1>How do I ask for something?</h1>
          <p>
            One question first, then only the fields that apply to your answer. You will
            never scroll past a section that isn&apos;t for you.
          </p>
        </div>
      </header>
      <SubmitForm
        user={{
          display_name: user.display_name,
          email: user.email,
          team: user.team,
          has_tracker_account: user.has_tracker_account,
        }}
        options={{
          request_types: getSetting<string[]>("REQUEST_TYPES"),
          applications: getSetting<string[]>("APPLICATIONS"),
          components: getSetting<string[]>("COMPONENTS"),
          teams: getSetting<string[]>("TEAMS"),
          programs: getSetting<string[]>("PROGRAMS"),
          business_case_types: getSetting<string[]>("BUSINESS_CASE_TYPES"),
        }}
      />
    </Shell>
  );
}
