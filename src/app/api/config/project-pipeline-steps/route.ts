import { getSetting } from "@/domain/settings";

export async function GET() {
  return Response.json({
    steps: getSetting<string[]>("PROJECT_PIPELINE_STEPS"),
    label_steps: getSetting<Record<string, number>>("PROJECT_LABEL_STEPS"),
  });
}
