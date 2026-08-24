"use client";
import { useState } from "react";

/**
 * The value calculator.
 *
 * It turns "describe the value" from an open question — which most people
 * answer with an adjective — into arithmetic they can check. Three modes, a
 * handful of inputs, and a button that writes the computed annual figure into
 * the business-case field with the workings attached, so a reviewer can see
 * where the number came from.
 */
type Mode = "time" | "cost" | "revenue";

const money = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export default function ValueCalculator({ onAdd }: { onAdd: (line: string) => void }) {
  const [mode, setMode] = useState<Mode>("time");
  const [hoursPerWeek, setHours] = useState(4);
  const [people, setPeople] = useState(3);
  const [rate, setRate] = useState(55);
  const [monthlyCost, setMonthlyCost] = useState(1200);
  const [dealsPerMonth, setDeals] = useState(6);
  const [dealValue, setDealValue] = useState(900);

  const annual =
    mode === "time"
      ? hoursPerWeek * people * rate * 52
      : mode === "cost"
        ? monthlyCost * 12
        : dealsPerMonth * dealValue * 12;

  const workings =
    mode === "time"
      ? `${hoursPerWeek} hrs/week × ${people} people × ${money(rate)}/hr × 52 weeks`
      : mode === "cost"
        ? `${money(monthlyCost)}/month × 12`
        : `${dealsPerMonth} × ${money(dealValue)} × 12 months`;

  return (
    <div className="card" style={{ background: "var(--surface-sunk)", marginBottom: 16 }}>
      <div className="card-head">
        <h3>Work out the value</h3>
        <span className="muted small">Optional — writes the result into the business case above</span>
      </div>
      <div className="card-body">
        <div className="row" style={{ marginBottom: 14 }}>
          {(["time", "cost", "revenue"] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              className={`btn btn-sm ${mode === m ? "btn-primary" : "btn-quiet"}`}
              onClick={() => setMode(m)}
            >
              {m === "time" ? "Time saved" : m === "cost" ? "Cost avoided" : "Revenue gained"}
            </button>
          ))}
        </div>

        <div className="grid-3">
          {mode === "time" && (
            <>
              <Num label="Hours per week" value={hoursPerWeek} onChange={setHours} />
              <Num label="People affected" value={people} onChange={setPeople} />
              <Num label="Loaded hourly rate" value={rate} onChange={setRate} prefix="$" />
            </>
          )}
          {mode === "cost" && <Num label="Monthly cost removed" value={monthlyCost} onChange={setMonthlyCost} prefix="$" />}
          {mode === "revenue" && (
            <>
              <Num label="Extra deals per month" value={dealsPerMonth} onChange={setDeals} />
              <Num label="Average deal value" value={dealValue} onChange={setDealValue} prefix="$" />
            </>
          )}
        </div>

        <div className="row" style={{ marginTop: 16, justifyContent: "space-between" }}>
          <span>
            <span className="eyebrow">Estimated annual impact</span>
            <div className="stat-value">{money(annual)}</div>
            <span className="muted small">{workings}</span>
          </span>
          <button
            type="button"
            className="btn"
            onClick={() => onAdd(`Estimated annual impact ${money(annual)} — ${workings}.`)}
          >
            Add to business case
          </button>
        </div>
      </div>
    </div>
  );
}

function Num({ label, value, onChange, prefix }: { label: string; value: number; onChange: (n: number) => void; prefix?: string }) {
  return (
    <label className="field" style={{ marginBottom: 0 }}>
      <span className="label-text">{prefix ? `${label} (${prefix})` : label}</span>
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
      />
    </label>
  );
}
