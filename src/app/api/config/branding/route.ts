import { getSetting } from "@/domain/settings";

export async function GET() {
  return Response.json(getSetting("BRANDING"));
}
