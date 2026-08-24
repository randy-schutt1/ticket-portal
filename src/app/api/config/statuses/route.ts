import { rawStatuses } from "@/adapters/tracker";

/** Raw tracker statuses, for the team queue's filters. Deliberately absent
 *  from anything a requester sees — that is the whole point of the layer. */
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams.get("project");
  const isProject = p === null ? undefined : p === "true";
  return Response.json({ statuses: rawStatuses(isProject) });
}
