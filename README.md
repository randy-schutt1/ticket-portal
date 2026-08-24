# Frontdesk

**A tracker your users don't need training to use.**

An IT request portal that sits in front of a developer ticket tracker. People
file requests through a guided form and watch them move along a pipeline in
plain language; the IT team gets a work queue with claiming and bulk actions;
management gets a seven-panel analytics suite.

Live demo: sign in as any of four personas, one click each. Everything you see
is synthetic — 328 generated tickets, twelve invented people, one pinned
"today".

---

## The one idea worth stealing: the status translation layer

A developer tracker exposes its workflow states directly — *Funnel*, *Backlog*,
*Analyzing*, *Validating on Staging*, *Releasing*, *Deploying to Production*.
Those names are meaningful to the four people who configured the board and to
nobody else. A business user reading "Validating on Staging" learns nothing
about whether their request is going to happen.

**The tracker's vocabulary is an implementation detail that was leaking into a
user interface.** One table fixes it.

| Raw tracker status | Shown to the requester | The sentence they actually read |
|---|---|---|
| Open · To Do · Backlog | **Submitted** | We've received your request. |
| In Review · Code Review · UAT | **Being Reviewed** | Our team is looking into this. |
| In Progress · Implementing | **Work Has Started** | Someone is actively working on your request. |
| Production · Done · Closed · Resolved | **Completed** | Your request has been resolved. |
| Blocked · On Hold | **On Hold** | We need more information before we proceed. |

Fourteen in, five out. Three moves: **collapse** (a fifteenth tracker status
needs a table row, not a UI change), **reassure** (the sentence is written for
the person who is waiting — it is most of the product), and **sequence** (the
labels are ordered, so a status becomes a position on a progress bar rather
than a word in a badge).

### There are two of these maps

Long-running project work moves through a different board and needs a different
translation. Nine raw statuses, seven labels. The detail worth pointing at:

> `Backlog` means **Submitted** on the support map and **Requirements
> Gathering** on the project map. The same raw status translates differently
> depending on which board the ticket lives on.

That is the argument for two maps rather than one merged table, and it is why
the work queue has two tabs.

### On Hold is not a step

On Hold is a state a request is *in*, not a stage it has *reached*. Giving it a
box on the bar would imply it comes after "Work Has Started", which is false.
So it renders as a treatment on the current station — a diamond, an amber
dashed segment — and the position is derived from the last non-hold status in
the ticket's history. A ticket that reached *In Progress* and then got blocked
shows the hold at *Work Has Started*, not back at *Submitted*.

The project board has the mirror case: raw status `Deploying to Production`
translates to `Hold` and pins to step 4 (`Project Approved`). That is why the
project pipeline keeps an explicit label→index table separate from its step
array — so a label can point at a step it isn't named after.

### It's admin-editable, and that took getting the precedence right

The maps live in a settings store and are edited from the admin page, so
renaming "Being Reviewed" to "In Triage" is a form save rather than a deploy.

The original kept the same map in three places: module constants, database
rows, and backwards-compatible module aliases that some call sites imported
directly. Two of the three readers bypassed the database and would never see an
admin edit. The rule here, stated in a comment at the top of the module:

> **DB wins, defaults seed.** Constants are written to the store once at first
> boot and never read again. Every read goes through one accessor. Admin writes
> invalidate the cache in the same call, so an editor sees their own change
> immediately rather than waiting out the 30-second TTL.

---

## Run it

```bash
git clone <this repo> && cd ticket-portal
npm install
npm run generate    # writes src/data/tickets.json from a fixed seed
npm run dev
```

No database server, no environment variables, no API keys. Four commands.

```bash
npm run check       # typecheck + lint + unit tests + dataset assertions
```

---

## Demo personas, not authentication

Sign-in is a persona picker. One click becomes that person; an HTTPOnly cookie
holds the persona id in the clear.

That last detail is deliberate. This started as a server-side session table
keyed by a random cookie id — the textbook shape — and it broke the moment it
was deployed: serverless instances don't share memory, so signing in on one
instance and loading the next page on another bounced the user straight back to
the login screen. The fix isn't a session store, it's noticing what the value
is actually worth. The cookie carries a choice from a four-item menu on a
public demo. There is nothing private behind it and nothing to forge, because
any visitor can pick any persona in one click. A real deployment would sign the
cookie, or take the identity from a trusted SSO header as described below.

**This is deliberate.** Hand-rolling a login form for a public demo
demonstrates nothing and creates a security surface to own. The persona picker
is honest, it is instant for anyone evaluating the work, and it still exercises
every role-branching code path — which is the only thing real auth would have
bought here. Role checks are enforced server-side in every route and every
page; `proxy.ts` only checks that a cookie is present, because proxy code
cannot rely on shared server state and a role decision made there would be a
role decision made twice.

| Persona | Role | Tracker licence | What it shows |
|---|---|---|---|
| Kofi Mensah | Requester | yes | Submit, My Requests, the pipeline bar |
| Amara Sisulu | Requester | **no** | The reporter/submitter split |
| Priya Raghunathan | Team | yes | Work queue, claiming, analytics |
| Dana Whitfield | Admin | yes | Everything, plus live settings editing |

### How the real one authenticated

The original supports integrated Windows authentication: behind a reverse proxy
with Windows Auth enabled, the domain identity arrives in a request header, the
app trusts it and skips the login page. The caveat that has to travel with it:

> Only enable header-based SSO behind a proxy you trust to strip
> client-supplied copies of that header. Otherwise any browser can set it and
> impersonate anyone.

---

## Reporter is not submitter

The detail most worth carrying over from the original.

- **Reporter** — whoever the ticket is filed under *in the tracker*.
- **Submitter** — the person who actually filled in the portal form.

They diverge because not everyone has a tracker licence. When someone without
one submits, the ticket is filed under a service account, that account becomes
both reporter and assignee, the real person's name is prepended to the
description, **and the real submitter is recorded in the portal's own store**.
Skip that last step and the ticket is untraceable back to whoever filed it, and
"My Requests" shows them nothing.

Sign in as Amara Sisulu and submit something to watch it happen.

---

## Architecture

Next.js 16 App Router, TypeScript, no UI framework, no chart library.

```
src/
  domain/          every line of judgment, testable without HTTP
    status.ts        the translation layer          <- the lead feature
    settings.ts      the one accessor (DB wins, defaults seed)
    defaults.ts      seed values ONLY, never read after boot
    analytics.ts     the aggregation pipeline
    clustering.ts    repeat-incident grouping
    business-hours.ts
  adapters/        the three seams
    tracker.ts       ticket source   — REST API in prod, fixture here
    directory.ts     person lookup   — LDAP in prod, dict here
    store.ts         local bookkeeping (four tables)
  app/             pages + route handlers; routes parse, call one domain
                   function, and return
scripts/
  generate-data.ts   the generator — a deliverable, committed
  verify-data.ts     assertions on the generator's own output
```

**The three seams are the reason a fixture build was a day's work rather than a
rewrite.** One module per external dependency, a narrow function-level
interface, and nothing downstream knows which implementation it is talking to.
The `USE_FIXTURES` branch happens once, at module load, in one place. If any
route reached past a seam to hit the API directly the whole technique would
collapse.

### Business hours, not wall-clock

Resolution time for Major and Minor is measured in **business hours** (weekdays
08:00–17:00). A ticket filed Friday at 16:00 and closed Monday at 09:00 took
two business hours, not sixty-five. Blocker and Critical use calendar hours,
because an outage doesn't wait for Monday.

Getting this wrong makes every SLA number wrong in the same direction, and it
is the first thing an experienced reviewer checks.

| Priority | Budget | Basis |
|---|---|---|
| Blocker | 12h | calendar |
| Critical | 24h | calendar |
| Major | 16h | business |
| Minor | 80h | business |

All four are admin-editable, along with the 7-day / 14-day age thresholds and
the compliance target.

---

## The data is generated, and the generator is committed

Random data makes flat charts and tables where every row looks alike. A viewer
sees something that technically renders and feels nothing. So:

- **Seeded RNG** — the demo is identical every run and any bug reproduces.
- **"Today" is pinned** into the fixture. A demo that silently drifts stale is
  worse than one that is honestly a snapshot.
- **The signal is built in** — one team genuinely is overloaded, so the
  by-team panel ranks something real; twelve summary templates are reused
  across the population, so the repeat-incident clustering has real groups to
  find rather than 300 unique strings and nothing to say.
- **Edge cases are planted, not hoped for** — one unassigned, one 119-character
  summary, one ticket open 104 days, one resolved the same day, one with no due
  date, one submitted by a user with no tracker licence, one On Hold project.

Then `npm run verify` asserts on the output *before* any UI is wired:

```
ok  overdue share of open        35.5% (target 25–40%)
ok  SLA compliance               85.3% (target 78–90%)
ok  age buckets have a red tail  red 23/96 = 24%
ok  repeat groups found          22 groups, largest 22
ok  resolution correlates inversely with priority
    Blocker 7.8h · Critical 20.6h · Major 36.4h · Minor 263.3h
```

Two of those assertions caught real problems during the build. The
avg-resolution panel was mixing business hours for Major with calendar hours
for Critical, which made Major look *faster* than Critical — false, and exactly
the sanity check a reviewer runs first. And the age-bucket panel was painting
itself 48% red by including multi-month project work in a 7-day/14-day split.
Both are fixed; the assertions are what surfaced them.

### One deliberate departure from the guide

The guide specifies ~148 tickets. This dataset carries 328: the same 148-ticket
live queue, plus 180 closed support tickets spread back six months. At 148 with
22% closed there are only ~26 resolutions across the whole history, so the
"resolved" line on the volume chart sits near zero and the chart reads as a
team that has never closed anything — a worse and more obviously synthetic
story than the one intended. Every list endpoint excludes completed work by
default, so the queue a user sees is still 148.

---

## Charts: no library at all

The guide's advice was to vendor Chart.js, because a CDN block is what makes
every chart render blank on a locked-down network. Not having a chart library
is a better version of that fix — the charts are hand-written SVG, nothing
touches the network, and every mark obeys one spec instead of seven library
defaults stacked vertically.

Every palette was checked with a validator for lightness band, chroma floor,
colour-vision-deficiency separation and contrast, in **both** light and dark.
Two consequences worth naming:

- The avg-resolution panel is a **single series** with priorities on the axis.
  A four-hue categorical priority palette could not clear the normal-vision
  separation floor for the red/amber pair inside dark mode's narrow lightness
  band. One colour and an axis label is the correct answer, not a compromise.
- **Green/amber/red appear only on the age buckets**, so they keep meaning, and
  the red band carries a diagonal texture so the trio is never hue-alone.

---

## What was fixed from the original

| Problem in the original | What it caused | Fixed by |
|---|---|---|
| `main.py` at 1,346 lines | Routes, analytics, clustering, sprint arithmetic and attachment streaming in one file | Split into `app/` routes and `domain/` |
| Status labels had three readers | Two bypassed the database; admin edits silently did nothing | One accessor, defaults seed only |
| Analytics recomputed per request | Full parse, three volume groupings and token clustering on every page load | 5-minute cache, `built_at` shown on the page |
| Attachments base64 in JSON | ~33% payload inflation, whole file in memory twice | `multipart/form-data` |
| Display dates used for sorting | `"August 12, 2026"` sorts before `"January"` | `due_date_iso` carried alongside |
| Creation errors returned 502 | Internal messages leaked to the client; validation errors flattened into gateway errors | 400 with a per-field map |
| Attachment failures appended to the success string | Client couldn't tell "created" from "created but your file didn't attach" | Structured `attachment_errors` array |
| Chart.js from a CDN | Blank charts on a locked-down network | No chart library |
| No tests | — | The status layer's eleven |
| A committed API token, and an admin endpoint that wrote it | — | No credentials anywhere; nothing writes config to disk |

---

## What's next

- **Pagination.** Every list endpoint returns everything. Fine at 328 rows,
  indefensible at 30,000. Page at 50.
- **Real attachment storage.** The demo records file metadata and synthesizes
  placeholder bytes on read.
- **A real permission model.** Three roles hardcoded to personas is enough to
  exercise the branches and not enough for a real deployment.
- **Persistence.** The store is in-memory, so mutations — new requests,
  comments, claims, admin settings edits — live for the lifetime of the server
  process, and a serverless cold start re-seeds from the fixture. Everything
  still works; it just may not survive a few minutes of idleness on the hosted
  demo.
  The interface is shaped like the SQL one it replaces, so swapping in SQLite
  or Postgres means replacing `adapters/store.ts` and nothing else.

---

## De-identification

This is a rebuild of an internal tool, so nothing from the original employer
survives: no real hostnames, names, ticket keys, account numbers, system names,
tracker query strings, custom field ids, team routing tables or credentials.
Every application, component, team and person in this repo is invented, and
every email address is `@example.com`.

```bash
grep -rinE "\.com" . --exclude-dir=.git --exclude-dir=node_modules --exclude-dir=.next
# expected survivors: example.com only
```
