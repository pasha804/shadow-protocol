# UNO: SHADOW ROYALE & SHINOBI CLASH TCG

[![Live Production](https://img.shields.io/badge/LIVE-Cloudflare_Pages-F59E0B?style=for-the-badge)](https://shadow-protocol-bc7.pages.dev)
[![React 19 + TypeScript](https://img.shields.io/badge/React_19-TypeScript_5-38BDF8?style=for-the-badge)](https://react.dev)
[![Supabase Realtime](https://img.shields.io/badge/Multiplayer-Supabase_Realtime-10B981?style=for-the-badge)](https://supabase.com)
[![WebRTC Voice](https://img.shields.io/badge/Voice_Chat-WebRTC_P2P_Mesh-E11D48?style=for-the-badge)](#multiplayer--group-voice-chat)

**A dual-game, mobile-first & desktop-ready online multiplayer card arcade** built on a **100% Free-Tier stack** (Cloudflare Pages + Supabase Realtime/PostgreSQL + WebRTC P2P Voice + jsDelivr WebP CDN).

Play live right now: **https://shadow-protocol-bc7.pages.dev**

---

## Dual-Game Arcade Features

### 1. UNO: SHADOW ROYALE (2–4 Players • Solo AI & Online Squads)
- **Classic 108 & Chaos Royale Decks:** Full standard UNO deck plus explosive Chaos cards: **Wild +6 Overload**, **Wild +3**, **Sword Duel**, **Swap Hands**, **Silence (1-Round Mic/Chat Mute)**, and **Wild Reverse**.
- **Continuous Multi-Winner Podium:** 4-player matches don't stop after the first winner — remaining seats keep battling until **1st, 2nd, 3rd, and 4th** rankings are settled (with an optional `SKIP TO PODIUM` fast-forward for early finishers).
- **Smart Level-Gated Playable Hints:** Helpful playable-card highlights are active ONLY for **Levels 1–2** (with an on-table toggle to disable anytime) and permanently lock to **PRO • NO HINTS** from **Level 3+**.
- **True Mobile-First + Desktop Table:** Dedicated horizontal Top Opponent Rail, unobstructed center felt, inline Thumb Action Bar (`CHAT`, `VOICE`, `CATCH!`, `UNO!`), and 100% full-width touch hand on phones (`< 768px`), plus a wide casino table with fanned mini opponent decks on desktop (`>= 768px`).
- **Customizable House Rules:** Toggle `+2/+4/+6 Stacking`, `Draw Until Match`, `7-0 Hand Swap`, `15s / 25s` Turn Timer, and 4 metallic Card Back sleeves (`Gold`, `Obsidian`, `Crimson`, `Cobalt`).

### 2. SHINOBI CLASH: RPS TCG (59 Collectible Cards • Solo BO5 & 1v1 Online)
- **All 59 Custom Shinobi Cards:** Mythic Clan (`5`), Legendary (`4`), Rare (`9`), Uncommon (`16`), and Common (`25`) cards delivered as ultra-fast `360px` WebP assets via jsDelivr CDN.
- **3-Phase Animated 3D Clash:** Face-down spinning Chakra suspense -> simultaneous 3D card flip -> **Elemental Advantage (`1.45×` Power Strike)** beam flash (`✊ Rock > ✌️ Scissors > ✋ Paper > ✊ Rock`) + floating critical damage popup + screen shake!
- **Interactive Booster Pack Opener:** Earn **Royale Coins** by playing UNO or Shinobi Clash (`+100 🪙` UNO 1st / `+85 🪙` RPS Win) and spend `100 🪙` to tear open glowing 3-card foil packs with a **guaranteed Rare / Legendary / Mythic Slot 3**!
- **59-Card Deck Vault:** Filter by Rarity & Element and customize your 5-card battle squad anytime.

### 3. Multiplayer, Group Voice, World Chat & Agent Profiles
- **WebRTC P2P Group Voice Mesh:** Talk live with friends inside Online Squad Rooms with per-seat speaking rings, Mic Mute, Deafen, and real hardware mic suppression when hit by a **Silence** card.
- **Global World Chat Lounge:** Real-time presence counter and live global chat accessible from the bottom dock and inside active tables.
- **Custom Agent Profiles:** Edit codename safely inside the dedicated Profile Modal, upload custom profile photos (auto-compressed to `96×96` WebP), choose from 6 tactical crest emblems, and track shared XP/Levels/Coins on the global Supabase Leaderboard.

---

## Documentation Suite

| Document | Description |
|---|---|
| [`ARCHITECTURE.md`](./ARCHITECTURE.md) | Visual system architecture with 7 Mermaid diagrams (Topology, UNO State Machine, Redaction Sync, WebRTC Voice Mesh, Shinobi Economy, Mobile/Desktop Layout Blueprint, DB Schema). |
| [`detail.txt`](./detail.txt) | **1,000+ line** complete technical, gameplay, card-by-card stats, Web Audio synth, networking, responsive CSS, testing, and operations encyclopedia. |

---

## Tech Stack

- **Frontend:** React 19, TypeScript 5.8, Vite 6, `motion/react`, Lucide Icons, HTML5 Canvas Particles, Web Audio API
- **Backend & Realtime:** Supabase (PostgreSQL + Realtime Broadcast & Presence)
- **Voice:** Native browser WebRTC (`RTCPeerConnection`) + Google STUN
- **Hosting & CDN:** Cloudflare Pages + jsDelivr GitHub CDN (`public/cards/rps/*.webp`)
- **Testing:** Vitest 3 (`19` unit tests across `5` test suites) + Playwright E2E (Desktop `1366×820` & Mobile `390×844` touch)

---

## Quick Start (Local Development)

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (.env.local)
# VITE_SUPABASE_URL=https://your-project.supabase.co
# VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-publishable-key

# 3. Start Vite dev server
npm run dev

# 4. Run TypeScript check, Vitest unit tests, and production build
npm run typecheck
npm test
npm run build
```

---

## Deployment (Zero-Cost Production)

1. Push updates to `main` on GitHub (`https://github.com/pasha804/shadow-protocol`).
2. Build `dist/` with `npm run build`.
3. Deploy `dist/` assets to Cloudflare Pages (`shadow-protocol`) — all 59 Shinobi WebP cards are cached immutably via jsDelivr CDN, keeping the Pages asset manifest ultra-light and global loads under 2 seconds.
