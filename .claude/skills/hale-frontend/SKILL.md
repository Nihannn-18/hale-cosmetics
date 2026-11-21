---
name: hale-frontend
description: Use when building or changing any Next.js page, component, form, animation or 3D scene for the Hale Cosmetics website or owner dashboard. Use together with the frontend-design skill.
---

# Hale frontend (Next.js App Router, TypeScript, Tailwind)

Use the frontend-design skill for aesthetic decisions and this skill for project rules. The visual source of truth is the Claude Design output in `design/claude-design/` (see the Frontend designs section of CLAUDE.md) and the design brief in `docs/04-design-and-brand.md`.

## Stack and structure
- Next.js App Router, TypeScript, Tailwind CSS, `src/` directory, import alias `@/*`. React Compiler is ON. Cache Components is OFF.
- shadcn/ui components, React Hook Form + Zod for forms, TanStack Query for API data, Framer Motion for interface motion, React Three Fiber for 3D.
- Design tokens (colour, type, spacing, motion) live in the Tailwind config and CSS variables; never hard-code hex values in components.
- Public site and owner dashboard are separate route groups; the dashboard requires the OWNER role.

## Rules
- The frontend never contains business rules or price calculations; it displays what the API returns (R7). Totals shown to customers come from the API.
- Format money with `Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR' })`; format dates and times in Asia/Colombo.
- Never read or store the auth token in JavaScript; the API sets an httpOnly cookie. Call the API with credentials included.
- Show the rules in the UI: a requested booking is pending until confirmed; treatment requests are locked until a suitable consultation; the report is titled "Raw material purchase expenditure" with no profit figure; invoice document and payment status shown separately.
- Status words exactly as in the lifecycles in CLAUDE.md.

## Motion and 3D
- Ease `cubic-bezier(0.22, 1, 0.36, 1)`; micro 150 to 200 ms, component 300 to 450 ms, section reveals 600 to 900 ms. No bounce, no decorative spin.
- Respect `prefers-reduced-motion`: replace movement with fades and show the still fallback for 3D.
- Load R3F scenes with `next/dynamic` and `ssr: false`, lazily, with a still-image fallback; cap pixel ratio at 2; keep splash assets under 3 MB. No 3D in the dashboard.

## Quality
- Accessible: WCAG AA contrast, visible focus, 44 px touch targets, labels on every input, real text (never text baked into images), alt text on every image.
- Responsive from 360 px; dashboard usable on a tablet.
- Lint and build must pass (`npm run lint`, `npm run build`). Add Vitest tests for logic and Playwright flows for the main journeys.
