# System Architecture — UNO: Shadow Royale & Shinobi Clash TCG

> **Live Production URL:** https://shadow-protocol-bc7.pages.dev  
> **Repository:** https://github.com/pasha804/shadow-protocol  
> **Architecture Style:** Host-Authoritative Browser SPA + Serverless Edge CDN + Supabase Realtime & PostgreSQL + Full-Mesh WebRTC P2P Voice (`$0/mo` Free-Tier Stack)

---

## 1. High-Level Production System Topology

```mermaid
flowchart TD
    subgraph Clients["Player Devices (Mobile 390px+ & Desktop 1366px+)"]
        UI["React 19 + Motion Game Shell\n(UnoLobby • UnoTable • RpsArena)"]
        UNO_ENG["Pure UNO Rules Engine\n(unoRules.ts + unoAi.ts)"]
        RPS_ENG["Shinobi RPS & Pack Engine\n(rpsEngine.ts + 59 Cards)"]
        AUDIO["Procedural Web Audio Synth\n(unoSound.ts — 0 KB MP3s)"]
        VOICE["WebRTC P2P Voice Mesh\n(voiceMesh.ts + VAD)"]
        LOCAL["LocalStorage Profile Cache\n(Coins, Avatar, Hints, Deck)"]
    end

    subgraph Edge["Static Global Edge & Asset CDNs"]
        CF["Cloudflare Pages Edge\n(shadow-protocol-bc7.pages.dev)\nHTML, JS Chunks, CSS, Lounge/Table WebP"]
        JSD["jsDelivr Global CDN\n(59 Optimized 360px WebP Shinobi Cards\n1.46 MB total • immutable commit hash)"]
    end

    subgraph Realtime["Supabase Free-Tier Backend"]
        PG["PostgreSQL Database\n(profiles • rooms • match_results)"]
        RT_ROOM["Realtime Broadcast & Presence\n(uno_squad_room:CODE\nrps_clash_room:CODE)"]
        RT_WORLD["Global World Lounge Channel\n(uno_world_lounge_v1)"]
    end

    subgraph NAT["ICE / NAT Traversal"]
        STUN["Google Public STUN Servers\n(stun.l.google.com:19302)"]
    end

    Clients <-->|"HTTPS / Brotli Assets"| CF
    UI -->|"Lazy/Eager Card Art"| JSD
    UI --> UNO_ENG
    UI --> RPS_ENG
    UI --> AUDIO
    UI <--> LOCAL
    UI <-->|"REST PostgREST"| PG
    UI <-->|"WebSocket Multiplex"| RT_ROOM
    UI <-->|"WebSocket Presence/Chat"| RT_WORLD
    VOICE <-->|"SDP Offer/Answer + ICE via Broadcast"| RT_ROOM
    VOICE <-->|"STUN Reflexive Candidates"| STUN
    VOICE <-.->|"Direct Encrypted SRTP Audio"| Clients
```

---

## 2. Host-Authoritative UNO State Machine & Multi-Winner Podium

Unlike naive client-side card games that end as soon as one player empties their hand, **UNO: Shadow Royale** implements a **deterministic pure reducer** (`applyUnoAction`) with **continuous multi-winner ranking** (`finishOrder: string[]`). In a 4-player match, when Player #1 finishes, the remaining 3 players keep battling for #2 and #3 until only 1 active player remains.

```mermaid
stateDiagram-v2
    [*] --> Lobby: App Boot / Load Profile
    Lobby --> ActiveMatch: startSoloMatch() or startSquadMatch()

    state ActiveMatch {
        [*] --> TurnReady
        TurnReady --> PendingPenalty: Draw +2 / +3 / +4 / +6 Played
        PendingPenalty --> PendingPenalty: Valid Stack Card (Higher/Equal Tier)
        PendingPenalty --> PenaltyBarrage: Victim Taps Deck or Times Out
        PenaltyBarrage --> TurnReady: Cards Dealt + Turn Advances

        TurnReady --> SpecialResolution: Sword Duel / Swap Hands / Silence / 7-0
        SpecialResolution --> TurnReady: Target Resolved + Event Emitted

        TurnReady --> DrawnPlayable: Player Draws Matching Card
        DrawnPlayable --> TurnReady: Play Drawn Card OR Pass Turn

        TurnReady --> UnoVulnerable: Hand Reaches 1 Card Without UNO Call
        UnoVulnerable --> TurnReady: Player Shouts UNO! OR Rival Catches (+2)

        TurnReady --> PlayerFinished: Active Hand Count == 0
        PlayerFinished --> TurnReady: >= 2 Active Seats Remain (Append to finishOrder)
        PlayerFinished --> MatchEnded: <= 1 Active Seat Remains
        TurnReady --> MatchEnded: Host Triggers finish_now (Skip to Podium)
    }

    MatchEnded --> VictoryModal: Compute XP + Royale Coins + Sync Leaderboard
    VictoryModal --> ActiveMatch: Rematch Now
    VictoryModal --> Lobby: Return to Hub
```

---

## 3. Multiplayer Per-Seat Redaction & Sync Sequence

To prevent inspecting rival cards over the network, the **Squad Host** owns the authoritative `UnoMatchState` in memory (`authStateRef`) and broadcasts individually **redacted copies** (`redactStateForPlayer`) where every opponent's cards are replaced with opaque hidden placeholders (`hidden_<id>_<idx>`).

```mermaid
sequenceDiagram
    autonumber
    participant Guest as Guest Browser (Seat 2)
    participant SB as Supabase Realtime Channel
    participant Host as Host Browser (Authoritative Engine)
    participant Peer3 as Guest Browser (Seat 3)

    Guest->>SB: broadcast("uno_action", { type: "play_card", cardId, chosenColor })
    SB->>Host: deliver action payload
    Host->>Host: next = applyUnoAction(authStateRef.current, action)
    Host->>Host: Validate turn ownership, legality, stacking, UNO & finishOrder
    Host->>Host: Render redacted local view for Host
    Host->>SB: broadcast("uno_state_sync", { targetId: Seat2, state: redact(next, Seat2) })
    Host->>SB: broadcast("uno_state_sync", { targetId: Seat3, state: redact(next, Seat3) })
    SB->>Guest: Deliver Seat2 state (only Seat2 hand visible)
    SB->>Peer3: Deliver Seat3 state (only Seat3 hand visible)
    Guest->>Guest: Trigger ActionBurstOverlay + TableParticles + WebAudio SFX
```

---

## 4. WebRTC P2P Group Voice Mesh & Chaos Silence Card

Group voice operates peer-to-peer with **zero media server cost**. Supabase Realtime acts strictly as the lightweight signaling bus for SDP Offers, SDP Answers, and ICE candidates. When hit by the **SILENCE** Chaos Card, `VoiceMeshManager.setForcedSilence(true)` hardware-disables the sender's `MediaStreamTrack.enabled` flag for 1 round!

```mermaid
sequenceDiagram
    autonumber
    participant A as Peer A (Mic Joined)
    participant SB as Supabase Broadcast (voice_signal)
    participant STUN as Google STUN Server
    participant B as Peer B (Mic Joined)

    A->>A: getUserMedia({ audio: { echoCancellation, noiseSuppression } })
    A->>STUN: Gather ICE Candidates
    A->>SB: voice_signal { kind: "offer", from: A, to: B, sdp }
    SB->>B: Forward SDP Offer
    B->>B: setRemoteDescription(offer) + createAnswer()
    B->>STUN: Gather ICE Candidates
    B->>SB: voice_signal { kind: "answer", from: B, to: A, sdp }
    SB->>A: Forward SDP Answer
    A<<-->>B: Direct Encrypted SRTP Audio Stream Established
    Note over A,B: AudioContext AnalyserNode polls RMS energy every 120ms -> green speaking rings
    Note over A: If A hit by SILENCE Card -> track.enabled = false for 1 round!
```

---

## 5. Shinobi Clash 3-Phase Battle & Cross-Game Booster Economy

Both games feed a single persistent **Royale Coins + Shared XP** progression loop:

```mermaid
flowchart LR
    UNO["UNO: Shadow Royale\n1st: +100 🪙\n2nd: +65 🪙\n3rd: +45 🪙\n4th: +30 🪙"] --> WALLET["Shared Agent Wallet\n(coins • xp • level\ncollectedRpsIds)"]
    RPS["Shinobi Clash BO5\nWin: +85 🪙 + 115 XP\nPlay: +35 🪙 + 45 XP"] --> WALLET
    WALLET -->|"Spend 100 🪙"| PACK["Shinobi Booster Pack\nopenShinobiPack()\nSlot 1-2: Weighted\nSlot 3: Guaranteed Rare+"]
    PACK -->|"3D Foil Flip Reveal"| VAULT["59-Card Shinobi Vault\nEquip into 5-Card Squad"]
    VAULT -->|"Lock & Strike"| CLASH["3-Phase 3D Clash\n1. Face-Down Spin (620ms)\n2. 3D Flip + 1.45x Crit Beam\n3. Score Orb & Damage Commit"]
    CLASH --> RPS
```

---

## 6. Dual-Viewport Responsive Layout Blueprint (`useViewport`)

To guarantee **zero overlap** on `390×844` mobile phones while preserving a cinematic wide casino table on `1366×820+` desktops, `src/ui/hooks/useViewport.ts` drives clean geometric switching at the `768px` breakpoint:

```mermaid
flowchart LR
    subgraph Mobile["Mobile Layout (< 768px • 100dvh Flex Column)"]
        M1["Row 1: Slim Top HUD (44px)\nHints • Turn/Timer • Audio • Exit"]
        M2["Row 2: Compact Horizontal Opponent Rail\n1–3 Opponents Side-by-Side (ZERO Deck Overlap)"]
        M3["Row 3: Unobstructed Center Felt Arena\nmd Draw Deck • Suit Compass • md Discard • Feed"]
        M4["Row 4: Thumb Action Strip\nInline CHAT • VOICE • CATCH! • UNO!"]
        M5["Row 5: 100% Full-Width Touch Hand\nHorizontal Scroll sm Cards + Safe Area Inset"]
        M1 --> M2 --> M3 --> M4 --> M5
    end

    subgraph Desktop["Desktop Layout (>= 768px • Wide Casino Felt)"]
        D1["Top Floating Brass HUD + Top Opponent Seat"]
        D2["Left Opponent | Center lg Deck + Discard + Orbit | Right Opponent"]
        D3["Bottom-Left CommsBar | Wide Centered Fanned md Hand | Bottom-Right UNO!/CATCH!"]
        D1 --> D2 --> D3
    end
```

---

## 7. Supabase PostgreSQL Data Model

```mermaid
erDiagram
    PROFILES {
        text id PK
        text codename
        text suit_color
        text gadget "Stores active CardBackStyle"
        int matches_played
        int wins
        int operative_wins "Stores total UNO calls"
        int mole_wins "Stores total penalties dealt"
        int tasks_completed "Stores total Shared XP"
        timestamptz updated_at
    }

    ROOMS {
        text code PK
        text host_id FK
        text host_codename
        text status "lobby | playing | finished"
        int max_players
        int player_count
        jsonb settings "HouseRules JSON payload"
        timestamptz created_at
        timestamptz updated_at
    }

    MATCH_RESULTS {
        uuid id PK
        text room_code
        text mode "solo | squad"
        text winner_faction
        text win_reason
        int duration_sec
        jsonb players "Final seat standings JSON"
        timestamptz created_at
    }

    PROFILES ||--o{ ROOMS : "hosts"
    ROOMS ||--o{ MATCH_RESULTS : "records"
```

---

## 8. Source Code Module Map

| Layer | File Path | Responsibility |
|---|---|---|
| **App Orchestrator** | `src/App.tsx` | Switches between UNO Hub, UNO Table, and Shinobi RPS Arena; manages authoritative host timers, bot scheduling (`2200ms`/`2750ms`/`1150ms`), XP & Coin rewards, and WebRTC/Supabase lifecycles. |
| **UNO Core Engine** | `src/engine/unoRules.ts` | Pure deterministic state reducer (`createUnoMatch`, `canPlayCard`, `applyUnoAction`, `redactStateForPlayer`, `shouldShowPlayableHints`). |
| **UNO Tactical AI** | `src/engine/unoAi.ts` | Weighted tactical card evaluation (`chooseBotAction`), penalty counter logic, target selection against lowest-card rivals, and optimal wild suit selection. |
| **Shinobi RPS Engine** | `src/engine/rpsEngine.ts` | Elemental advantage resolver (`1.45×` multiplier), smart bot selector, Best-of-5 match reducer, weighted 3-card Booster Pack generator (`openShinobiPack`), and `calculateMatchCoins`. |
| **59-Card Catalog** | `src/data/rpsCards.ts` | Authentic stats (Name, Rarity, Element, HP, Power, Attack Name, Attack Damage, CDN WebP URL) for all 59 Shinobi cards. |
| **Progression System** | `src/engine/progression.ts` | Agent Level curve (`getLevelProgress`) and match XP formula (`computeMatchXp`). |
| **Networking** | `src/network/supabaseClient.ts`, `supabaseAdapter.ts`, `worldChat.ts`, `voiceMesh.ts` | PostgreSQL persistence, Realtime Presence/Broadcast multiplexing, Global World Chat lounge, and WebRTC P2P voice mesh with RMS VAD. |
| **Procedural Audio** | `src/audio/unoSound.ts` | Zero-asset Web Audio API synthesizer for card snap, draw ticks, wild chords, reverse sweeps, sword duel clangs, silence locks, UNO shout, and victory fanfare. |
| **UI Components** | `src/ui/components/*` | `UnoLobby` (Game Hub Shell), `UnoTable` (Dual-Viewport UNO Table), `RpsArena` (3D Clash + Packs + Vault), `UnoCard`, `ActionBurstOverlay`, `TableParticles`, `TableCommsBar`, `ProfileModal`, `UnoVictoryModal`. |
| **Responsive Hook** | `src/ui/hooks/useViewport.ts` | Real-time viewport dimension tracker (`isMobile < 768px`, `isCompact`). |
| **Automated Tests** | `src/engine/__tests__/*` | 5 Vitest test suites (19 unit tests) covering UNO rules, multi-winner podiums, hints gating, AI, progression, Shinobi clashes, booster packs, and coin economy. |

---

## 9. Vite Bundle Chunking & Edge Delivery

Production builds (`vite.config.ts`) split vendor, animation, networking, and game-mode code into dedicated hashed chunks so initial lobby load stays fast on mobile networks:

- `vendor` — React 19 & ReactDOM runtime
- `motion` — `motion/react` GPU spring animation engine
- `supabase` — `@supabase/supabase-js` PostgREST & Realtime WebSocket client
- `engine` — UNO rules, AI, progression, and audio synth
- `rps` — 59-card Shinobi catalog, RPS engine, Booster Pack logic, and `RpsArena` UI
- `ui` — Hub shell, UNO Table, card renderer, particles, and overlays
