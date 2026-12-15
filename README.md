# UNO: SHADOW ROYALE — Multiplayer Online & Solo Animated Card Arena

A kinetic, fully animated Online Multiplayer & Solo UNO card game built with **React 19**, **TypeScript**, **Motion**, **Anime.js**, **WebRTC Voice Chat**, **Web Audio SFX**, and **Supabase Realtime**, hosted on **Cloudflare Pages** (100% Free Tier).

- **Live Game URL:** https://shadow-protocol-bc7.pages.dev
- **GitHub Repository:** https://github.com/pasha804/shadow-protocol
- **Previous Game Backup:** Branch `backup/shadow-protocol`, Tag `v1.0-shadow-protocol`

## Features
- **Modes:** Instant **Play Solo Arena** (vs 1–3 smart AI bots) and **Create Online Room / Join Code** (multiplayer with friends + `?room=` invite links + Public Live Rooms + AI bot seat fill).
- **Decks:**
  - **Classic UNO (108 cards):** `0–9`, `Skip`, `Reverse` (Skip in 2-player), `+2`, `Wild`, `Wild +4`.
  - **Royale Chaos Deck:** Adds `Wild +6`, `Wild +3`, `Swap Hands`, `Silence 🔇`, `Duel Swords ⚔️`, and `Wild Reverse`.
- **Hard-Cooked Animations & Comms:**
  - Sequential flying `+2/+3/+4/+6` penalty card bombardments, tabletop micro-shake, 60fps HTML5 particle canvas, rotating suit direction ring, Duel clash overlay, and Swap Hand arcs.
  - **Live Voice Chat (WebRTC P2P Mesh)** with mic/deafen toggles & speaking halo + **Live Text Chat Drawer & Quick Taunts**.
  - **Agent Level & XP Progression** (`Street Agent` -> `Card Shark` -> `Tactical Ace` -> `Syndicate VIP` -> `Shadow Royale`) synced to Supabase.

## Local Development & Verification
```bash
npm install
npm run typecheck
npm test
npm run build
```
