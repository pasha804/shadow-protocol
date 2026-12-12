# SHADOW PROTOCOL — Covert 2D Deduction

A 2D top-down tactical spy/social-deduction HTML5 multiplayer game built with **React 19**, **Phaser 3**, **TypeScript**, **Vite**, **Anime.js**, **Motion**, and **Supabase** (`Postgres` + `Realtime`), hosted on **Cloudflare Pages** (100% Free Tier).

- **Live Game URL:** https://shadow-protocol-bc7.pages.dev
- **GitHub Repository:** https://github.com/pasha804/shadow-protocol

## Features
- **Game Modes:** Instant **Play Solo Ops** (smart AI bots with waypoint navigation & witness logic) and **Create Squad Room / Join Code** (online multiplayer via Supabase Realtime).
- **Roles:** `Operative`, `The Mole`, and `The Informant` (with Forensic Scan).
- **2D Facility Engine:** Raycasted directional flashlight vision cones blocking against walls, 6 interconnected rooms (`Site-09 Obsidian`), Air Duct Vents, Security CCTV Feeds, 5 mini-game decryption terminals, Sabotages (`Power Blackout`, `Comms Jam`, `Reactor Override`), Emergency Briefings & voting chat, plus synthesized Web Audio SFX.
- **Controls:**
  - `WASD` / Arrow Keys or Mobile Touch Joystick — Move
  - Mouse Pointer — Aim Flashlight Cone
  - `E` — Interact / Hack Terminal / Enter Vent
  - `Q` — Report Neutralized Agent
  - `SPACE` — Mole Takedown

## Tech Stack (100% Free Tier)
- **Frontend & 2D Engine:** React 19, Phaser 3.87, Vite 6, TypeScript 5.7, Anime.js, Motion
- **Backend & Realtime:** Supabase Free Tier (`profiles`, `rooms`, `match_results`, Realtime broadcast + presence)
- **Hosting & CI/CD:** Cloudflare Pages (`shadow-protocol`) + GitHub Actions

## Local Development
1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure:
   ```env
   VITE_SUPABASE_URL=https://idcxkegtirqpqywrhdtl.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
   ```
3. Start dev server:
   ```bash
   npm run dev
   ```
4. Run checks:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```

## Auto-Deploy Workflow (`git push` -> Live Site)
Every push to `main` automatically runs TypeScript checking, Vitest unit tests, and the production Vite build in `.github/workflows/ci.yml`:
1. GitHub repository variables (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) are already configured.
2. Cloudflare Pages (`shadow-protocol`) build configuration (`npm run build` -> `dist`) and environment variables are configured.
3. To enable one-step auto-deployment from `main` -> Cloudflare Pages (`https://shadow-protocol-bc7.pages.dev`):
   - Add `CLOUDFLARE_API_TOKEN` (with **Cloudflare Pages: Edit** permission) to **GitHub -> Settings -> Secrets and variables -> Actions -> Repository secrets**, OR connect the Cloudflare Pages GitHub App from the Cloudflare Dashboard.
4. **Database Schema:** Version-controlled under `supabase/migrations/20261212000000_init_shadow_protocol.sql`.
