# Reckon

A web-based design decision-logging tool. Solo build, paced in sessions (20 across five phases), portfolio piece.

## Stack

- **React 19 + Vite + TypeScript** (scaffolded with `npm create vite@latest`)
- **Tailwind v4** (CSS-first config in `src/styles/globals.css`, no `tailwind.config.js`)
- **shadcn/ui** — the `base-nova` style (shadcn v4's default; uses **Base UI** primitives, not Radix). Components live in `src/components/ui/` and are owned source, edit freely.
- **React Router v7** (`react-router-dom`, library mode — `<BrowserRouter>` + `<Routes>`, no data loaders / no framework mode). Routes live in `src/routes/`; the shared layout is `src/components/layout/AppShell.tsx`. Not every screen is a route — **Settings** is a drawer over the current screen (not `/settings`) and **Entry Detail** is a modal (no `/entry/:id`). SPA fallback for Cloudflare Pages lives at `public/_redirects` (`/* /index.html 200`) so deep-links don't 404 on prod refresh.
- **Lucide** icons
- **Fuse.js** for fuzzy search
- **idb** (IndexedDB wrapper) for local storage
- **Cloudflare Worker** proxies Anthropic API calls (`worker/` — not yet scaffolded; lands in Session 11 in mock mode, returning canned JSON. Live Anthropic calls flip on only once billing is set up — a deliberate deferral, not schedule-bound. Security is checked where the risk is: run `/security-review` at the end of 11a, before the Worker is committed, and again before live calls are switched on. A hard monthly spend cap is set in the Anthropic console before the first live call. The Worker has its own URL, so the Access apps below don't cover it by default. Its security requirements live in the compliance notes, the session slot in the build plan.)
- **Deploy:** Cloudflare Pages for the app, Cloudflare Workers for the proxy
- **Path alias:** `@/` → `src/` (configured in `tsconfig.json` + `vite.config.ts`). Always import as `@/components/ui/button`, never relative `../../../`.

## Core model

Entries have two states:
- **Sketch**: exploratory, mutable, low-commitment.
- **Decision**: locked-in, ceremonial, immutable once sealed.

Promotion from Sketch → Decision uses a wax-seal micro-interaction. This moment is intentional and should never feel automatic.

## The Reckoning

AI-generated synthesis across logged decisions. Observational, not Socratic. Surfaces patterns in prose suitable for retros or case studies. Never asks questions of the user.

**Manual trigger only in v0.1.** No background auto-generation, no schedulers. The only entry point is a button: "Reckon with this week" or "Reckon with this month". Custom date ranges are cut from v0.1 (`docs/Product_Spec.md` § Reckoning), so they're a v0.2 candidate.

## Design tokens

All colors, type, and radii live as CSS variables under `@theme` in `src/styles/globals.css`. The block is the **single source of truth** for the design system and mirrors Figma variables 1:1.

**Rules:**
- Never hardcode hex values in components. Always use Tailwind utility classes (`bg-bg-surface`, `text-text-secondary`, `border-border-default`).
- Two layers of tokens: **ramps** (`mulberry-50` through `mulberry-950`, same for `sanmarino-*` and `graychateau-*`) and **semantic aliases** (`bg-page`, `text-headline`, `action-primary`, `action-primary-hover`, etc.). Reach for semantic aliases first; only use raw ramp shades when no alias fits.
- Canonical token names and roles live in `docs/Variable_Inventory.md` — the Figma ↔ code naming contract. When in doubt about a name, that file wins.
- For ad-hoc opacity, use Tailwind's `/N` modifier (`text-secondary/80`, `bg-mulberry-600/10`) rather than introducing a new resolved hex.
- shadcn's variables (`--primary`, `--background`, etc.) are wired in `:root` to point at our semantic tokens, then exposed to Tailwind via `@theme inline`. So `bg-primary` resolves to `--color-action-primary`, `bg-background` resolves to `--color-bg-page`, and so on. When customizing a shadcn component, prefer our semantic names (`bg-action-primary-hover`) over the shadcn aliases when the intent is design-system-level.

## Accessibility

**Reckon targets WCAG AA minimum on all interactive states.**

- Hover and focus states must darken (use the next step in the color ramp, e.g. Mulberry 600 → Mulberry 700). **Never** use opacity-based lightening (`hover:bg-primary/80`) for primary affordances — many shadcn defaults ship this way and must be swapped on install. `--color-action-primary-hover` is the locked correct value for the primary CTA hover.
- For non-Mulberry surfaces, step one level deeper in the ramp rather than reducing opacity.
- Disabled states are exempt — for buttons, opacity 75% on the matching Default per Type (verified 3:1); surfaces and inputs use the designated `*-disabled` tokens instead. See `docs/Component_Conventions.md` § Disabled strategy.
- All focus states are accompanied by `--shadow-focus` (mulberry/600 at 30%, 3px spread).
- Verify contrast in Figma's contrast checker before locking new colors. Minimum: 4.5:1 for body text, 3:1 for large text and UI components.

## Type

- **Domine** for display/headlines and the wordmark (weight 700 loaded)
- **Space Grotesk** for body and UI (weights 300, 400, 500, 600, 700 loaded)
- **JetBrains Mono** for labels, timestamps, counts (weights 400, 500 loaded)

**Self-hosted** from `public/fonts/` via `@font-face` in `src/styles/globals.css` (all faces use `font-display: swap`). No requests to `fonts.googleapis.com` or `fonts.gstatic.com` at runtime — GDPR-clean, no visitor IP transfer to Google. All three fonts are SIL Open Font License 1.1; redistribution compliance is handled by `public/fonts/LICENSES.txt` (combined attribution file with each font's copyright block + the shared OFL body). Adding a new weight is a manual chore: download the `.woff2` from google-webfonts-helper, drop it in `public/fonts/`, add a matching `@font-face` block in `globals.css`, and update the "Available font weights" table in `docs/Variable_Inventory.md` in the same session. If a new **font family** is ever added, also update `public/fonts/LICENSES.txt` with that family's canonical copyright block.

The full type scale is locked in Figma: 19 text styles (Display, Heading, Body, Caption, Label, Mono families) documented with their Tailwind shorthands in `docs/Variable_Inventory.md` § Typography. Use those shorthands verbatim when implementing screens.

## Voice

Microcopy is flowing and design-anchored, never corporate. No "Submit" or "Are you sure?" energy.

Examples: sidebar CTA is "+ New Sketch", not "Create entry". Promotion label is "Lock in as decision".

EU/Germany context: footer must carry **Datenschutz** and **Impressum** links — these are real legal expectations under GDPR, not stylistic choices.

## Documentation contract

Reckon has four living documents plus this file. Each owns one thing.

| File | Owns |
|---|---|
| `docs/Product_Spec.md` | Product intent, screens, behaviour, copy |
| `docs/Variable_Inventory.md` | Figma ↔ code token contract (names, values, text styles) |
| `src/styles/globals.css` | The code mirror of the inventory |
| `docs/Component_Conventions.md` | Naming, variants, states, exceptions log |
| `CLAUDE.md` (this file) | Product rules, stack, scope, voice |

**Design and docs are living, not a bible.** When two sources disagree, the newest decision wins, whether it was made in Figma, in the browser or in chat. Before calling something a contradiction, check the component's variants and comments in Figma. If the answer is clear, fix the stale side and mention it in a line. Ask only when it really is open.

**Work first, then a retro at the end of each session** (decided 2026-12-22; replaces the token check at the start of every session and the same-commit sync rules). Once the work is reviewed, go through one area at a time and bring the stale side level:
1. **Behaviour and copy:** `Product_Spec.md` against what was built. This is where most Phase C drift was.
2. **Figma:** the frames and components the session touched.
3. **Tokens:** only if a color, type style or size changed. Compare `Variable_Inventory.md` with `globals.css`.
4. **Conventions:** new exceptions or patterns.
5. **This file and `README.md`:** facts that went stale.

For anything that drifted, note why in a sentence. Keep it short; the retro serves the work.

**Which side moves first:**
- Figma leads by default, and code mirrors it.
- Values that can only be judged in a real browser render (sub-pixel geometry, antialiasing, faint alpha, blur) are tuned in code first, then mirrored back into Figma. The canvas dots (2026-10-05) are the precedent.
- The foundation is **frozen** as of 2026-07-03: no new tokens, primitives, or conventions docs unless a screen under construction forces one.

**Build plan:** `private/Build_Plan.md` holds the session-by-session plan. The folder is git-ignored because this repo is public, so it exists only in the main checkout, not in worktrees. Never commit it.

## Scope discipline

**v0.1 =** home/today + sketch CRUD + lock-in + library + at least one working Reckoning + Demo Mode.

Anything else (sketch-to-prompt generation, multi-user, sync, dark mode, mobile, etc.) is v0.2+.

**Never-cut pillars** (these four *are* the product):
1. The capture flow (Sketch → Decision)
2. The Library
3. At least one working Reckoning
4. Demo Mode (15–20 pre-loaded sample entries — load-bearing for the portfolio audience)

If shipping is at risk, cut in this order: JSON export → Reckoning history → Recent by Project → Weekly activity strip → Fuzzy search.

## v0.2 candidates (parked, not cut)

Considered and intentionally deferred — these may land in v0.2 if v0.1 ships well. Distinct from "out of scope forever":

- Sketch-to-prompt generation (turn a Sketch into an LLM prompt skeleton)
- Auto / scheduled Reckoning generation (v0.1 is manual-trigger only by locked decision)
- Custom date range for the Reckoning (v0.1 has this week / this month only; a calendar component wasn't worth the cost at v0.1 scope)
- Dark mode
- Mobile / responsive layouts
- Richer entry media (images, attachments)
- Domain swap from `*.pages.dev` to a custom domain (`reckonapp.com` is taken; candidates are `reckon-design.com` / `reckonwebapp.com`, decision open)

**Cut entirely (not v0.2, not parked):** multi-user / shared workspaces, cloud sync across devices, public sharing of Reckonings as read-only URLs, route-based Entry Detail, export beyond JSON. All five require a backend Reckon deliberately doesn't have — they're the same architectural shift wearing five different names, not independent features. If real post-launch demand ever surfaces, reconsider them together as a bundle, not one at a time.

**Phase D experiment (in scope for v0.1, not v0.2):** a single WebGL orb as the Reckoning generation-moment loader — reference [libraries.dev/orbs](https://libraries.dev/orbs). Kept only if it reads as thoughtful next to prose synthesis; cut if gimmicky. Never for generic loading states.

If a request isn't here AND isn't in v0.1 scope, treat it as a fresh idea — surface it before scoping into the build.

## Conventions

- Functional components, hooks, no class components.
- Co-locate component + styles; one component per file.
- Types live in `src/types/` and are imported, not redefined.
- Date formatting via `date-fns`.
- Imports: use the `@/` alias for anything inside `src/`. Never `../../../`.
- shadcn components are owned source — edit `src/components/ui/*.tsx` directly when the default doesn't match Reckon's tokens or accessibility floor. The `npx shadcn add` command will re-fetch defaults; only run it for new components, not to "update" existing ones.
- **`cn` helper comes from the `cn` npm package**, not a local `src/lib/utils.ts`. Shadcn v4 base-nova components import it as `import { cn } from "cn"` and every component in the repo mirrors that — one convention, no split. The package is by the shadcn team, drop-in for `twMerge(clsx(...))`, and keeping the shadcn default means every future `npx shadcn add` lands ready to use without an import-rewrite pass. Do not reintroduce `src/lib/utils.ts`.
- **`cursor: pointer` on enabled `<button>` elements is applied globally** by a single rule in `src/styles/globals.css` (`@layer base { button:not(:disabled) { cursor: pointer } }`). Modern browsers ship `button { cursor: default }` in their UA stylesheet and shadcn's base-nova doesn't restore it. Do not add `cursor-pointer` per-button — the base rule covers Save/Add option/Close ×/pills/Combobox trigger/sidebar/etc. **Do** add `cursor-pointer` on div-based clickable patterns (e.g. cmdk's `CommandItem` renders a `<div>`, not a `<button>` — the base rule doesn't reach it).

## Local development

```powershell
npm install        # first time only (then copy .env.example → .env.local and fill it in)
npm run dev        # dev server on http://localhost:5173 with HMR
npm run build      # tsc -b && vite build → outputs to ./dist
npm run preview    # serve the built bundle locally to sanity-check production
npm run lint       # ESLint over src/
```

Production deploy is automatic: any push to `main` triggers a Cloudflare Pages build. Live preview: https://reckon-a5q.pages.dev (the `*.pages.dev` subdomain stays through v0.1; the custom-domain swap is a post-launch task).

**Invite-only.** Production (`reckon-a5q.pages.dev`) and every preview URL (`*.reckon-a5q.pages.dev`) sit behind Cloudflare Access (Zero Trust Free, team domain `gridalchemy`, email one-time PIN). Two Access apps, "Reckon – production" and "Reckon – previews", share one reusable policy, "Reckon Invitees" — add or remove invitee emails there, never switch it to "everyone". One page is deliberately public: a third app, "Reckon – live map (public)", covers only `/reckon_live_map` and `/reckon_live_map.html` with its own Bypass + Everyone policy, "Reckon - Live Map (public)". Cloudflare flags that policy as "Overprovisioned Access Policies"; that's expected, so dismiss it and don't narrow the policy. Public face is the portfolio case study plus that map; the live demo is on request. A custom domain will need its own Access apps, including one for the map, before it goes live.

**Legal contact env vars.** `VITE_LEGAL_NAME`, `VITE_LEGAL_EMAIL`, and `VITE_LEGAL_ADDRESS` (the c/o service address, lines separated by `|`) feed the Impressum and Datenschutz (`src/lib/legal.ts`). They live in Cloudflare Pages → Settings → Variables and secrets (Production and Preview) and in a git-ignored `.env.local` locally — copy `.env.example`. A production build fails without them, by design. The real name never goes into the repo.
