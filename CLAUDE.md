# Frontdesk — project rules

Public portfolio demo rebuilt from `Portfolio Rebuild Guides/02-ticket-portal/`
in the abdar-portfolio repo. Read those seven files before changing behaviour.

## Non-negotiables

1. **Nothing from the original employer.** No real hostnames, names, ticket
   keys, system names, custom field ids, team ids or credentials. `example.com`
   only. Run the grep in `README.md` before every push.
2. **DB wins, defaults seed.** `src/domain/defaults.ts` is written to the
   settings store once at boot and never read again. Every read goes through
   `getSetting()` in `src/domain/settings.ts`. Never import a default map into a
   page, route or component — that is the exact bug the original shipped.
3. **Nothing reaches past a seam.** `adapters/tracker.ts`,
   `adapters/directory.ts` and `adapters/store.ts` are the only modules that
   know where data comes from. A route that touches a raw ticket record breaks
   the fixture/live swap entirely.
4. **Overdue and pipeline_step are computed, never stored.**
5. **Terminal is decided by the label, not a hardcoded status list.** Adding a
   tracker status must not silently break the overdue flag.

## Adding things

- **A tracker status** → one row in `DEFAULT_STATUS_LABELS`. Nothing else.
- **A settings key** → add to `SETTINGS_SEED`, then an editor in `AdminTabs`.
- **A chart** → run the `dataviz` validator on any new palette first. Do not
  pick colours by eye.

## Before saying it's done

```bash
npm run check   # typecheck + lint + tests + dataset assertions
npm run build
```

Both must be clean. `npm run check` includes `verify`, which asserts on the
generated dataset — if you touch the generator, that is what catches a
degenerate result before it costs you an afternoon in the wrong layer.
