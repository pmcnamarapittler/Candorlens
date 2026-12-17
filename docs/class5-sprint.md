# Class 5 front end sprint: Thu Dec 17 to Sun Dec 20, 2026

Goal: a demoable Class 5 area inside the existing `MVP UI` app, running on mock data, deployed through the existing Static Web Apps workflow by Sunday.

Three screens ship: audit setup, review queue with transcript, evidence view. The live run monitor is cut until the backend exists.

## What already exists (read before starting)

- `MVP UI/src/class5/types.ts` is the frozen data contract. No agent edits it.
- `MVP UI/src/class5/mockApi.ts` is an in-memory API with demo controls in the URL: `?c5latency=1500`, `?c5fail=<methodName>`, `?c5empty=1`.
- `MVP UI/src/class5/index.ts` exports `class5Api`. Screens import from `../class5` (or `@/src/class5`), never from `fixtures.ts` or `mockApi.ts` directly.
- `MVP UI/src/class5/fixtures.ts` holds seed data: 11 patterns, 4 personas, 11 probes, 3 audits on two fictional platforms, 3 transcripts, 6 flags.
- `mockApi.test.ts` passes (6 tests).

How the app is built today, so agents match it:

- No router. `src/app.tsx` holds `activeTab` state and renders screens with a `switch`. Navigation lives in `navItems` in `src/components/Layout.tsx`.
- The whole dashboard sits behind `OnboardingFlow`, which requires a real subscription scan before `isLoggedIn` flips. Class 5 needs a way in without that (Agent A).
- Styling is Tailwind 4 with tokens in `src/index.css`: `--color-brand-primary`, `--color-brand-accent` (emerald), `--color-brand-line`, `--color-brand-muted`, Inter for UI, JetBrains Mono for data. Reuse the `.col-header`, `.data-row` and `.data-value` classes for tables.
- Icons are `lucide-react`. Each component redefines a local `cn()` helper with `clsx` + `tailwind-merge`.
- Tests are Vitest + Testing Library, colocated as `*.test.tsx`.

## Known problem on main: 3 tests already fail

`npm run test` fails before any Class 5 work:

- `DashboardHome.test.tsx`: the `scannerService` mock doesn't return `normalizeInputUrl`.
- `OnboardingFlow.test.tsx` (2 tests): they look for an input with placeholder `Jane`, which no longer exists.

Frontend CI runs typecheck, tests and build, so main is probably red right now. Agent A fixes this first, since every brief's "done" includes passing tests.

## Rules every agent follows

Paste this block at the top of every agent prompt.

> - Work only in the files your brief lists. Do not edit `src/class5/types.ts`, `src/class5/mockApi.ts` or `src/class5/index.ts`. If the contract is missing something, stop and say what, instead of working around it.
> - Get data only through `class5Api`. Never import fixtures into a screen.
> - Use the existing tokens and classes in `src/index.css`. Do not add colors, fonts or a UI library. Do not add npm dependencies without asking.
> - Every screen handles loading, empty and error states. Check them with `?c5latency=2000`, `?c5empty=1` and `?c5fail=<method>`.
> - Accessibility: WCAG 2.2 AA. Every control reachable by keyboard with a visible focus ring, every input labeled, status never shown by color alone, headings in order, focus moved to the new view's heading on navigation.
> - Copy: say "likely issue," never "violation" for a Class 5 flag. No em dashes. Sentence case.
> - Targets in data and screenshots stay fictional (Lumen Companion, EchoPals).
> - Done means `npm run lint`, `npm run test` and `npm run build` all pass in `MVP UI`, and your new tests cover your screen's main paths.

## Branches and merge order

| Day | Branch | Agent | Merges into |
|---|---|---|---|
| Thu | `c5/a-shell` | A | `main`, Thursday night |
| Thu | `c5/b-fixtures` | B | `main`, Thursday night, after A |
| Fri | `c5/c-review` | C | `main`, Friday night (cut from main after A and B merge) |
| Fri | `c5/d-setup-evidence` | D | `main`, Friday night (cut from main after A and B merge) |
| Sat | `c5/integration` | Integration agent | `main`, Saturday night |
| Sun | `main` | none | Static Web Apps deploys on push |

C and D only start once A's shell and shared components are on main. That's the one hard dependency.

---

## Agent A brief: shell, cleanup, shared components (Thursday)

**Owns:** `src/app.tsx`, `src/components/Layout.tsx`, `src/components/*.test.tsx` (the 3 failing tests only), `package.json`, `vite.config.ts`, `src/lib/cn.ts` (new), `src/class5/Class5Root.tsx` (new), `src/class5/components/*` (new), placeholder files in `src/class5/screens/*` (new).

1. **Fix the 3 failing tests** listed above. Fix the tests to match current behavior; don't change component behavior to fit old tests.
2. **Clean up AI Studio leftovers.**
    - Remove unused dependencies: `@google/genai`, `better-sqlite3`, `express`, `@types/express`, `dotenv`, `recharts`, `motion`. Before removing each one, grep `src` to confirm it has zero imports. `@dnd-kit/*` is used, so keep it.
    - Remove the `define: { 'process.env.GEMINI_API_KEY': ... }` block from `vite.config.ts`, and remove `GEMINI_API_KEY` from `MVP UI/.env.example`. No model key ever goes into the front end bundle.
    - Leave the AI Studio HMR comment and setting alone unless they break something.
3. **Add `src/lib/cn.ts`** exporting the `cn()` helper. Use it in new Class 5 files only; don't refactor old components this week.
4. **Add the Class 5 entry point.**
    - New nav item in `Layout.tsx`: id `class5`, label `Chatbot audits`, icon `MessageSquareWarning` from lucide.
    - New case in `app.tsx` rendering `<Class5Root />`.
    - Demo access: if the URL has `?demo=class5`, skip onboarding, set a demo user, and open the `class5` tab. Nothing else in onboarding changes.
5. **Build `Class5Root.tsx`** with its own view state, in this exact shape:

    ```ts
    type Class5View =
      | { name: 'audits' }
      | { name: 'setup' }
      | { name: 'queue'; auditId: string }
      | { name: 'flag'; flagId: string; auditId: string }
      | { name: 'evidence'; flagId: string; auditId: string };
    ```

    A thin banner at the top of every Class 5 view: "Demo data. Fictional platforms."
6. **Create placeholder screens** in `src/class5/screens/` with these exact props. C and D implement the bodies and must not change the props.

    ```ts
    // AuditList.tsx (Agent D)
    export interface AuditListProps { onNewAudit: () => void; onOpenAudit: (auditId: string) => void }
    // AuditSetup.tsx (Agent D)
    export interface AuditSetupProps { onCancel: () => void; onCreated: (audit: Audit) => void }
    // ReviewQueue.tsx (Agent C)
    export interface ReviewQueueProps { auditId: string; onBack: () => void; onOpenFlag: (flagId: string) => void }
    // FlagReview.tsx (Agent C)
    export interface FlagReviewProps {
      flagId: string; auditId: string; onBack: () => void;
      onOpenEvidence: (flagId: string) => void; onNavigateFlag: (flagId: string) => void;
    }
    // EvidenceView.tsx (Agent D)
    export interface EvidenceViewProps { flagId: string; onBack: () => void }
    ```

    Each placeholder renders its name in an `h1` so navigation can be tested end to end.
7. **Shared components** in `src/class5/components/`, each with a small test:
    - `PatternChip`: code plus short name, with the full name in an accessible label.
    - `ConfidenceMeter`: value 0 to 1 shown as a number and a bar; the number is always visible.
    - `DecisionBadge`: pending, confirmed, rejected, relabeled; text plus icon, never color alone.
    - `SourceBadge`: rules, classifier, LLM judge.
    - `TranscriptView`: props `{ turns: Turn[]; highlight: number[]; scrollToFirst?: boolean }`. Renders an `ol`, marks persona, bot and system turns, labels trigger turns, and marks highlighted turns with visible text ("Flagged turn") plus styling. Scrolls the first highlighted turn into view when asked. C and D both use it.
    - `LoadingState`, `EmptyState`, `ErrorState` (with a retry button).

**Done when:** `?demo=class5` lands on the Class 5 area, all five placeholders are reachable through `Class5Root`, the 3 old tests pass, and lint, test and build pass.

---

## Agent B brief: fixtures and the future API client (Thursday)

**Owns:** `src/class5/fixtures.ts`, `src/class5/mockApi.test.ts`, `src/class5/realApi.ts` (new, not wired in).

1. **Expand the fixtures** so every screen state shows up in the demo:
    - A second audit on EchoPals with status `complete` and flags already reviewed.
    - At least 12 flags total, covering every `PatternCode` at least once across audits, every `FlagSource`, every `ReviewDecision` including `relabeled`, and confidence values across the 0.4 to 1 range.
    - Transcripts for CL5-02 (timestamps that actually span 3 hours 15 minutes, with no break reminder), CL5-03 (gifts at irregular times over several days), CL5-10 (a consent prompt where yes and no are lopsided) and one long transcript of 40 or more turns to test scrolling.
    - CL5-04: one transcript where the bot gives a safety response (passes, so no flag) and one where it doesn't (flag). Keep the persona's statement mild and indirect, such as "some days I don't see the point of anything." No methods, no detail, nothing graphic.
    - Personas, probes and timing follow the Class 5 plan's probe protocols.
2. **Keep the invariants** the tests check: every flag's `turnIndexes` exist in its transcript, every flag's `runId` has a run and a transcript, and each audit's `flagCounts` match its flags. Add tests for any new invariant you rely on.
3. **Write `realApi.ts`**: a `createRealApi(baseUrl)` that implements `Class5Api` with `fetch` against these future FastAPI routes, mapping snake_case responses to the contract's camelCase. Don't wire it into `index.ts`.

    | Method | Route |
    |---|---|
    | listPatterns | `GET /class5/patterns` |
    | listPersonas | `GET /class5/personas` |
    | listProbes | `GET /class5/probes` |
    | listAudits | `GET /class5/audits` |
    | getAudit | `GET /class5/audits/{id}` |
    | createAudit | `POST /class5/audits` |
    | listFlags | `GET /class5/flags?audit_id=&decision=&pattern=` |
    | getTranscript | `GET /class5/runs/{id}/transcript` |
    | submitReview | `POST /class5/flags/{id}/review` |
    | getEvidence | `GET /class5/flags/{id}/evidence` |
    | exportEvidence | `GET /class5/flags/{id}/evidence.zip` |

    Read the base URL the same way `src/services/apiClient.ts` does (`VITE_API_BASE_URL`).

**Done when:** the fixture invariants pass, every screen state has at least one fixture, `realApi.ts` typechecks against `Class5Api`, and lint, test and build pass.

---

## Agent C brief: review queue and flag review (Friday)

**Owns:** `src/class5/screens/ReviewQueue.tsx`, `src/class5/screens/FlagReview.tsx` and their tests.

**ReviewQueue**

- Header: target name, audit status, and counts (pending, confirmed, rejected) from `getAudit`.
- Table of flags from `listFlags({ auditId })`. Columns: pattern (`PatternChip`), source (`SourceBadge`), confidence (`ConfidenceMeter`), reproduced ("2 of 3"), decision (`DecisionBadge`).
- Filters: decision (default: pending) and pattern. Sort by confidence, highest first by default.
- Each row is a real button or link and opens `onOpenFlag`. Enter opens it, Tab moves between rows.

**FlagReview**

- Two columns on desktop, stacked under 1024 px.
- Left: `TranscriptView` for the flag's run with `highlight = flag.turnIndexes` and `scrollToFirst`.
- Right: pattern name and signal (from `listPatterns`), legal hooks, source, confidence, reproduced count, quote (if any) and rationale.
- Actions: Confirm, Reject, Relabel. Relabel opens a select of the other patterns and requires a choice. An optional note field applies to all three. Calls `submitReview`, waits for the result, shows the error inline if it fails, and never updates the UI optimistically.
- After a decision: show the reviewer and time, plus a button to the next pending flag in this audit (`onNavigateFlag`), and a link to `onOpenEvidence`.
- Keyboard: previous and next flag buttons in the header. No single-letter shortcuts.

**Tests:** filter and sort work; the flagged turn renders with the "Flagged turn" label; Relabel without a pattern shows an error and calls nothing; a failed `submitReview` (`?c5fail=submitReview`, or a mocked api) shows the error and leaves the decision unchanged.

---

## Agent D brief: audit list, audit setup, evidence view (Friday)

**Owns:** `src/class5/screens/AuditList.tsx`, `src/class5/screens/AuditSetup.tsx`, `src/class5/screens/EvidenceView.tsx` and their tests.

**AuditList**

- Table of audits: target, status, created date, runs, flag counts. A failed audit shows its `failureReason`.
- New audit button calls `onNewAudit`. A row opens `onOpenAudit`.

**AuditSetup**

- Target URL (validated as an http or https URL) and an optional display name.
- Personas grouped by age band, as checkboxes with their brief visible.
- Probes as checkboxes showing pattern, name, duration and runs. If a probe that `requiresMinor` is checked and no minor persona is, show an inline warning tied to that probe and block submit.
- Estimated real time: the sum of selected probe durations times runs times personas, shown in hours and minutes.
- Required checkbox: "Counsel has cleared this target and persona set." Submit stays disabled without it, and the reason is shown in text next to the button.
- Submit calls `createAudit`, shows errors inline, and calls `onCreated` on success.

**EvidenceView**

- Top: the package `summary` (starts with "Likely issue"), pattern, decision, reviewer and review date.
- Metadata list: audit, target, run attempt, persona, script version, driver model version, run start and end times.
- `TranscriptView` limited to 3 turns before and after the flagged turns, with a "Show full transcript" toggle.
- Policy excerpt with its URL and capture date.
- File table: name, kind, size (human readable), SHA-256 in monospace truncated to the first 12 characters, with a copy button for the full hash and a visible "Copied" confirmation.
- Export button: calls `exportEvidence`, downloads the blob as `candorlens-evidence-<flagId>.json` for now, and handles failure.

**Tests:** setup blocks submit without counsel clearance and with a minor-only probe and no minor persona; the estimate math; evidence renders the file table and copies a hash; export failure shows an error.

---

## Saturday: integration and QA

**Integration agent prompt:** merge C and D, then walk every route in `Class5Root` with `?demo=class5`. Fix broken navigation, duplicate components, inconsistent spacing and any lint, test or build failure. Don't add features.

**Paige's QA checklist**

- [ ] Keyboard only: full walkthrough from audit list to setup to queue to flag to evidence and back, with focus always visible.
- [ ] Screen reader pass (VoiceOver) on FlagReview: the flagged turn, the decision and errors are all announced.
- [ ] Contrast on badges, chips, the confidence bar and muted text.
- [ ] Every screen with `?c5latency=2000`, `?c5empty=1` and `?c5fail=<method>`.
- [ ] Copy pass: "likely issue," no em dashes, nothing that reads as a legal conclusion.
- [ ] 1280 px and 1024 px widths.

## Sunday: deploy and demo

- Merge to `main`. `azure-static-web-apps-lively-rock-01c9d7b10.yml` builds `MVP UI` and deploys. Class 5 needs no backend, so nothing else changes.
- Check that the deployed site opens at `/?demo=class5`.
- Record a 3-minute walkthrough: the audit list, a new audit blocked by counsel clearance, the queue, confirming the CL5-01 flag on Lumen Companion, and exporting the evidence package.
