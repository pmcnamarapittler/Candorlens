# CandorLens: agent instructions

## Class 5 sprint (Dec 17 to 20, 2026)

Before any Class 5 work, read `docs/class5-sprint.md`. It holds every agent brief, the branch plan and the definition of done. Do only the brief you were assigned.

Figma source of truth for Class 5 UI: https://www.figma.com/design/S1i4DZjbTRiA2FowA8UpAx
Build screens from the Figma frame you are given, using the Figma MCP tools. Reuse components from `MVP UI/src/class5/components` before creating new ones.

## Rules every agent follows

- Work only in the files your brief lists. Do not edit `MVP UI/src/class5/types.ts`, `MVP UI/src/class5/mockApi.ts` or `MVP UI/src/class5/index.ts`. If the contract is missing something, stop and say what, instead of working around it.
- Get data only through `class5Api`. Never import fixtures into a screen.
- Use the design tokens from Figma (mapped into `MVP UI/src/index.css`). Do not add other colors, fonts or a UI library. Do not add npm dependencies without asking.
- Every screen handles loading, empty and error states. Check them with `?c5latency=2000`, `?c5empty=1` and `?c5fail=<method>`.
- Accessibility: WCAG 2.2 AA. Every control reachable by keyboard with a visible focus ring, every input labeled, status never shown by color alone, headings in order, focus moved to the new view's heading on navigation.
- Copy: say "likely issue," never "violation" for a Class 5 flag. No em dashes. Sentence case.
- Targets in data and screenshots stay fictional (Lumen Companion, EchoPals).
- Never put an API key or model call in front end code.
- Done means `npm run lint`, `npm run test` and `npm run build` all pass in `MVP UI`, and new tests cover your screen's main paths.
- When done: push your branch and open a PR to `main` with `gh pr create`. Never merge, never push to `main`.

## Repo facts

- Front end: `MVP UI/` (Vite, React 19, TypeScript, Tailwind 4, Vitest). The folder name has a space, so quote it in shell commands.
- Backend: `backend/` (FastAPI). Not touched in this sprint.
- `MVP UI` deploys to Azure Static Web Apps on every push to `main`.
