import Shell from "@/components/Shell";
import { requireAdmin } from "@/lib/session";
import { getSetting } from "@/domain/settings";
import { SETTINGS_SEED } from "@/domain/defaults";
import { all } from "@/adapters/directory";
import AdminTabs from "./AdminTabs";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await requireAdmin();
  const settings = Object.fromEntries(Object.keys(SETTINGS_SEED).map((k) => [k, getSetting(k)]));
  return (
    <Shell user={user}>
      <header className="page-head">
        <div>
          <p className="eyebrow">Administration</p>
          <h1>Change the labels without a deploy</h1>
          <p>
            Everything here is a row in the settings table. Code constants are seed values
            only — they are written once at first boot and never read again, so an edit
            below is visible everywhere immediately.
          </p>
        </div>
      </header>
      <AdminTabs users={all()} settings={settings} me={user.id} />
    </Shell>
  );
}
