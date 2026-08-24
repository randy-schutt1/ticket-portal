/**
 * The lead feature, rendered.
 *
 * `step` and `steps` both arrive from the server, resolved through the status
 * layer, so this component never sees a raw tracker status and never needs the
 * maps. Four steps for a support request, seven for a project — one boolean
 * upstream, two very different pages.
 *
 * On Hold is drawn as a treatment on the CURRENT station (diamond, amber,
 * dashed segment behind it), not as an extra station. See globals.css.
 */
export default function PipelineBar({
  steps,
  step,
  onHold,
  label,
  description,
}: {
  steps: string[];
  step: number;
  onHold: boolean;
  label: string;
  description: string;
}) {
  const last = Math.max(steps.length - 1, 1);
  const pct = (step / last) * 100;

  return (
    <div>
      <div className={`pipeline${onHold ? " is-hold" : ""}`}>
        <div className="pipeline-track">
          <div className="pipeline-line" aria-hidden />
          <div className="pipeline-line-done" style={{ width: `${pct}%` }} aria-hidden />
          <ol
            className="pipeline-stations"
            aria-label={`Progress: step ${step + 1} of ${steps.length}`}
          >
            {steps.map((s, i) => (
              <li
                key={s}
                className={`pipeline-station ${i < step ? "done" : i === step ? "current" : ""}`}
                aria-current={i === step ? "step" : undefined}
              >
                <span className="pipeline-dot" aria-hidden />
                <span className="pipeline-label">{s}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <div className={`pipeline-say${onHold ? " is-hold" : ""}`}>
        <strong>{label}</strong>
        <span className="muted">{description}</span>
      </div>
    </div>
  );
}
