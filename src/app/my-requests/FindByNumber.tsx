"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Look up a request by its reference number.
 *
 * The submit flow hands the person a number and tells them to keep it, so the
 * number has to be worth keeping — meaning there must be somewhere to type it.
 * Without this, "keep your reference" is advice with no destination.
 *
 * Accepts what people actually paste: lower case, missing prefix, stray spaces.
 * Rejecting "req 30498" for formatting would be pedantry.
 */
export default function FindByNumber({ known }: { known: string[] }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function normalise(raw: string): string | null {
    const cleaned = raw.trim().toUpperCase().replace(/\s+/g, "").replace(/^#/, "");
    if (!cleaned) return null;
    // bare digits: infer the prefix from what actually exists
    if (/^\d+$/.test(cleaned)) {
      return known.find((k) => k.endsWith(`-${cleaned}`)) ?? `REQ-${cleaned}`;
    }
    const m = cleaned.match(/^(REQ|PRJ)-?(\d+)$/);
    return m ? `${m[1]}-${m[2]}` : cleaned;
  }

  function go(e: React.FormEvent) {
    e.preventDefault();
    const key = normalise(value);
    if (!key) {
      setError("Type a reference number, like REQ-30498.");
      return;
    }
    setError(null);
    router.push(`/request/${key}`);
  }

  return (
    <form onSubmit={go} className="card" style={{ marginBottom: 22 }}>
      <div className="card-head">
        <h2>Have a reference number?</h2>
        <span className="muted small">Go straight to it</span>
      </div>
      <div className="card-body">
        <div className="row" style={{ alignItems: "flex-start" }}>
          <label className="field" style={{ flex: "1 1 260px", marginBottom: 0 }}>
            <span className="label-text">Reference number</span>
            <input
              type="search"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="REQ-30498"
              aria-invalid={!!error}
              autoComplete="off"
            />
            {error && <span className="field-error">{error}</span>}
          </label>
          <button className="btn btn-primary" style={{ marginTop: 22 }}>Find it</button>
        </div>
        {known.length > 0 && (
          <p className="muted small" style={{ margin: "12px 0 0" }}>
            Yours start at <span className="mono">{known[0]}</span>. Case and the prefix are
            optional — <span className="mono">30498</span> works too.
          </p>
        )}
      </div>
    </form>
  );
}
