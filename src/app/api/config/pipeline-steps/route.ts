import { getSetting } from "@/domain/settings";

export async function GET() {
  return Response.json({ steps: getSetting<string[]>("PIPELINE_STEPS") });
}
