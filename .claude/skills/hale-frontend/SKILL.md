---
name: hale-frontend
description: Use when building or changing any Next.js page, component, form, animation or 3D scene for the Hale Cosmetics website or owner dashboard. Use together with the frontend-design skill.
---

# Hale frontend (Next.js App Router, TypeScript, Tailwind)

Use the frontend-design skill for aesthetic decisions and this skill for project rules. The visual source of truth is the v2 Claude Design output in `design/claude-design-v2/` (start with `Handover-v2-Notes.dc.html`; see the Frontend designs section of CLAUDE.md) and `docs/04-design-and-brand.md`. The first round in `design/claude-design/` is superseded. The build order is `docs/redesign/build-plan.md`.

## Stack and structure
- Next.js App Router, TypeScript, Tailwind CSS v4, `src/` directory, import alias `@/*`. React Compiler is ON. Cache Components is OFF.
- React Hook Form + Zod for forms, React Three Fiber for the splash only. shadcn/ui, TanStack Query and Framer Motion were planned and are not installed; the redesign adds no runtime dependency.
- Design tokens (colour, shape, button heights, glass, motion, photograph tone) are the Handover's "Final tokens", declared once in `globals.css`; never hard-code hex values in components. The first round's tokens (ivory, sand, espresso, champagne), fonts (Cormorant, Jost, Parisienne) and components are gone, and `lib/no-first-round.test.ts` fails if any comes back.
- Type is sentence case everywhere: Manrope, and IBM Plex Mono only for reference numbers. No serif, no script.
- The v2 controls are in `frontend/src/components/ui/` (`PillButton`, `RoundArrowButton`, `TextLink`, `FilterPill`, `EyebrowChip`, `StatusChip`, `TextField` and the other fields, `QuantityStepper`, `Switch`, `Dialog`, `ActionDialog`, `ConfirmDialog`, `Notice`, `Table`, `Pager`, `EmptyState`, `ErrorState`, `Skeleton`, `Tick`, `Photo`, `ProductFrame`, `ProductPlate`); a screen imports them and nothing else of the kind (the first round's `button-styles.ts`, `text-field.tsx`, `form-controls.tsx`, status badges, `action-dialog.tsx`, `confirm-dialog.tsx`, `cart-toast.tsx` and `load-error.tsx` are deleted). The dashboard's forms use the `boxed` look of `TextField`, `TextAreaField` and `SelectField`, and `SwitchRow`. A `Table` needs an `@container/page` ancestor to stack below 900 px. Every status chip comes from `lib/status-chip.ts`.
- Layouts reflow on container queries against a named page container (Tailwind `@container` variants), as the boards do. String tests cannot evaluate them, so check a layout in a browser at 1440, 1024, 768 and 390 px.
- Public site and owner dashboard are separate route groups; the dashboard requires the OWNER role.

## Rules
- The frontend never contains business rules or price calculations; it displays what the API returns (R7). Totals shown to customers come from the API.
- Format money with `Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR' })`; format dates and times in Asia/Colombo.
- Never read or store the auth token in JavaScript; the API sets an httpOnly cookie. Call the API with credentials included.
- Show the rules in the UI: a requested booking is pending until confirmed (its status word is Requested everywhere); treatment requests are locked until a suitable consultation; the report is titled "Raw material purchase expenditure" with no profit figure; invoice document and payment status shown separately.
- Status words exactly as in the lifecycles in CLAUDE.md; every status chip comes from one mapping.
- "A consultation comes first" at most twice on any one page. Dialog copy never promises automatic messages.

## Motion and 3D
- Ease `cubic-bezier(0.22, 1, 0.36, 1)` (the symmetrical `cubic-bezier(0.65, 0, 0.35, 1)` only for things that slide in and out); tap 120 ms, state 160 to 200 ms, components 320 to 450 ms, section reveals 800 ms. No bounce, no spring, no decorative spin; the loading shimmer is the only loop.
- CSS first (transitions, scroll-driven animation with an `@supports` fallback, View Transitions); JavaScript only for the count-up, the pointer lean and the splash. No animation library.
- Respect `prefers-reduced-motion`: every movement becomes a 200 ms fade or nothing, and nothing stays hidden waiting to be revealed.
- The hero is a photograph with no 3D. Only the splash has a 3D scene: load it with `next/dynamic` and `ssr: false`, lazily, with a still fallback; cap pixel ratio at 2; keep splash assets under 3 MB. No 3D in the dashboard.
- Glass: use the Handover's five recipes only where `docs/04` section 2 allows; each has an opaque fallback for `prefers-reduced-transparency`, no `backdrop-filter` and forced colours; at most three glass layers on screen, blur at most 28 px.

## Quality
- Accessible: WCAG AA contrast (text on glass or a photograph at least 4.5 to 1 against the worst pixel; non-text parts 3 to 1), visible focus (the one ring in `docs/04` section 2), 44 px touch targets, labels on every input, real text (never text baked into images), alt text on every image.
- Responsive from 360 px; dashboard usable on a tablet.
- Lint and build must pass (`npm run lint`, `npm run build`). Add Vitest tests for logic and Playwright flows for the main journeys.
