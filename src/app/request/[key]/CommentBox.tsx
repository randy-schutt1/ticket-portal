"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function CommentBox({ ticketKey }: { ticketKey: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/tickets/${ticketKey}/comment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? `Couldn't post that (${res.status}).`);
      return;
    }
    setBody("");
    router.refresh();
  }

  return (
    <form onSubmit={submit}>
      <label className="field" style={{ marginBottom: 10 }}>
        <span className="label-text">Add to the conversation</span>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Anything that would save someone asking you a question."
          style={{ minHeight: 84 }}
        />
      </label>
      {error && <p className="field-error">{error}</p>}
      <button className="btn btn-primary" disabled={busy || !body.trim()}>
        {busy ? "Posting…" : "Post"}
      </button>
    </form>
  );
}
