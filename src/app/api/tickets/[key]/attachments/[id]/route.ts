import { apiUser } from "@/lib/session";
import { attachmentBlob } from "@/adapters/tracker";

/**
 * Streams one attachment. `?download=true` flips Content-Disposition from
 * inline to attachment — that single flag is what makes the detail page able
 * to preview an image inline and offer everything else as a download.
 *
 * The demo has no file store, so the bytes are synthesized here to match the
 * declared type. In a real deployment this proxies the tracker's attachment
 * endpoint; the response headers are the part worth keeping either way.
 */
export async function GET(
  request: Request,
  ctx: { params: Promise<{ key: string; id: string }> },
) {
  const g = await apiUser();
  if ("error" in g) return g.error;
  const { key, id } = await ctx.params;
  const a = attachmentBlob(key, id);
  if (!a) return Response.json({ error: "No such attachment" }, { status: 404 });

  const download = new URL(request.url).searchParams.get("download") === "true";
  const body = a.is_image ? placeholderImage(key, a.filename) : placeholderText(key, a);

  return new Response(body, {
    headers: {
      "Content-Type": a.mime_type,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${a.filename}"`,
      // Private: an attachment is one requester's data, not shared cache fodder.
      "Cache-Control": "private, max-age=3600",
    },
  });
}

function placeholderImage(key: string, filename: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="420" viewBox="0 0 720 420" role="img" aria-label="Placeholder attachment">
  <rect width="720" height="420" fill="#0f1720"/>
  <rect x="24" y="24" width="672" height="372" rx="10" fill="none" stroke="#31465c" stroke-width="2" stroke-dasharray="8 6"/>
  <text x="360" y="196" fill="#8fa6bd" font-family="ui-monospace, monospace" font-size="19" text-anchor="middle">${filename}</text>
  <text x="360" y="228" fill="#5b7189" font-family="ui-monospace, monospace" font-size="14" text-anchor="middle">attached to ${key}</text>
  <text x="360" y="262" fill="#4e657d" font-family="ui-monospace, monospace" font-size="12.5" text-anchor="middle">synthetic placeholder — this demo stores no real files</text>
</svg>`;
}

function placeholderText(key: string, a: { filename: string; size: number }) {
  return `${a.filename}\nattached to ${key}\n${a.size.toLocaleString()} bytes as recorded by the tracker\n\nThis is a synthetic placeholder. The demo stores no real files.\n`;
}
