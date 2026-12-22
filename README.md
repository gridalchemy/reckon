# Reckon

A web-based decision-logging tool for designers. Capture the *thinking* behind your work, not just the outcome.

🌐 **Live:** https://reckon-a5q.pages.dev (invite-only; demo on request)

## What it is

Designers' decision-making lives in their heads, Slack threads, and Figma comments. By the time it's needed for a case study, a retro, or a stakeholder defence, it's reconstructed from fragments. Notes apps are too flat. Figma plugins focus on artifacts. Notion templates demand a setup tax.

Reckon is a small, single-user, local-only web app that turns design decisions into a deliberate practice — fast to capture, slow to lock in, easy to look back on.

## The model

Entries have two states with a deliberate promotion moment:

- **Sketch** — exploration, captured fast (target: under 60 seconds).
- **Decision** — a Sketch that's been "locked in" with a ceremonial wax-seal micro-interaction.

Once you've logged a stretch of decisions, **The Reckoning** synthesizes them into observational prose — patterns across the week or month, suitable for retros or case studies. Manual trigger only; no AI peering over your shoulder.

## Stack

- React 19 + Vite + TypeScript
- Tailwind v4 (CSS-first)
- shadcn/ui (base-nova style, Base UI primitives)
- IndexedDB via `idb` for storage — no accounts, no sync, no cloud copies of your data
- Cloudflare Pages (app) + Cloudflare Workers (Anthropic API proxy for The Reckoning)

## Local development

```bash
npm install
cp .env.example .env.local   # then fill in the legal contact values
npm run dev      # http://localhost:5173
npm run build    # production build → dist/
```

Requires Node.js 22+ (`.nvmrc` pins the version).

## Status

Active solo build, paced in sessions rather than calendar weeks (20 sessions across five phases). Foundations are complete and frozen: design system in Figma and code (see `docs/Variable_Inventory.md` and `docs/Component_Conventions.md`), hardened npm supply chain, invite-only deploy, Impressum and Datenschutz.

**Phase C, the capture flow, is complete** (Session 10 of 20). Built so far: sidebar and routing, IndexedDB storage, the New Sketch form, the Library with rename and delete, Entry Detail, and the wax-seal promotion from Sketch to Decision, including breaking the seal. Next up is Phase D: the Cloudflare Worker, Settings, the Reckoning, Demo Mode and the Home screen. Search and filters for the Library follow in Phase E.

## Context

Reckon is a portfolio piece and a deliberate demonstration of human–AI design collaboration: the product, the process of building it with Claude, and the conventions baked into the codebase are all part of the deliverable.

## Rights

No open-source license is granted. The source is public for reading and portfolio review — © 2026 gridalchemy, all rights reserved. Reuse, redistribution, or derivative works require permission. A formal license decision is parked for the compliance pass.
