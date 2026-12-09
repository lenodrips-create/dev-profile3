# Shanzhy

A Next.js (App Router) + TypeScript + Tailwind CSS v4 site with a shadcn project structure (`components.json`, `lib/utils.ts`, components in `components/ui`).

## Pages

- `/` — **Glass Cube** (`components/ui/glass-cube.tsx`). The cube, pedestal, camera flight and half-turns are the original component. The `cycle` prop moves through the ready palettes every 5 seconds, and each new palette flows across the cube as a soft-edged wave.
- `/works` — **Works Wheel** (`components/ui/works-wheel.tsx`) with `autoplay`. The ring opens into the drum and turns Jarvis, Nexus, Rooted and Kepler to the front one after another, then loops. Covers are screenshots of the projects, in `public/works`.

The full-screen **Menu** (`components/site-menu.tsx`) is mounted in `app/layout.tsx`, so it is on every page.

## Run

```bash
npm install
npm run dev
```

## Why `components/ui`

shadcn's CLI and the components it installs import from `@/components/ui` and `@/lib/utils` (see `components.json`). Keeping these components there lets `npx shadcn add …` drop new components alongside them with no import changes.

## Deploy (GitHub Pages)

`.github/workflows/pages.yml` builds a static export (`out/`) and deploys it on every push to `main`. One-time setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The site is served at `https://lenodrips-create.github.io/dev-profile3/`.
