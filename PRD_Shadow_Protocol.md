# PRD: SHADOW PROTOCOL — Covert 2D Tactical Deduction Game

> [!NOTE]
> **Status:** Draft v1.0 (Ready for Review)  
> **Target Stack:** HTML5 / TypeScript + Phaser 3 (WebGL 2D) + React + Anime.js / Motion + Supabase (Auth, Postgres, Realtime)  
> **Hosting Strategy:** 100% Free Tier — **Zero Render Usage** (to keep *Pasha Tools* safe within Render's 750h/month pool)

---

## 1. Executive Summary & Vision

**SHADOW PROTOCOL** ek high-end, stylish 2D top-down **Tactical Spy & Social Deduction** HTML5 game hai (inspired by *Among Us*, *Monaco: What's Yours Is Mine*, aur *Spyfall*). Players ek secret underground intelligence facility (*Site-09 Obsidian*) mein missions complete karte hain jabke unke darmiyan ek chhupa hua **Mole (Impostor)** unhein sabotage aur eliminate karne ki koshish karta hai.

### Key Differentiators (Jo Isay Aam Clones Se Alag Banata Hai)
1. **Dynamic 2D Raycast Flashlight & Shadow Fog-of-War:** Players sirf wahi dekh sakte hain jo unke vision cone mein aata hai; deewaron ke peeche sharp tactical shadows banti hain.
2. **Dual-Mode Architecture (Zero Empty-Lobby Problem):**
   * **Solo Ops (Instant Play vs Smart AI Bots):** 1 second mein game shuru — AI bots patrol karte hain, mini-games solve karte hain, suspicious movement note karte hain, aur emergency meetings mein vote aur bluff karte hain.
   * **Squad Room (Online Friends Multiplayer):** 6-character Room Code (`X7K9M2`) + 1-click Invite Link ke zariye 4–8 dost ek sath live khel sakte hain.
3. **AAA-Indie Polish:** WebGL shaders, particle trails, camera shake, tactical mini-heist tasks, aur **Anime.js + Motion** powered HUD & role-reveal cinematics.

---

## 2. 100% Free-Tier Hosting & Multiplayer Architecture

### Why NOT Render?
Render free tier workspace ko total **750 free instance hours/month** deta hai jo **saari services ke beech share hote hain**. Kyunki aapki **Pasha Tools** website pehle se Render par deployed hai, wahan frontend/backend rakhne se 750 hours jaldi khatam ho kar teeno services mahine ke beech mein suspend ho sakti hain (plus 15-min idle sleep aur ~60s cold start).

### Recommended Free-Tier Stack

| Layer | Provider | Free Tier Limits | Role in Shadow Protocol |
| :--- | :--- | :--- | :--- |
| **Frontend Static Hosting** | **Cloudflare Pages** (or **Netlify**) | Unlimited sites, fast global CDN, no sleep | Serves Vite + Phaser 3 + React bundle (`< 15 MB`) |
| **Database & Auth** | **Supabase (Free)** | 500 MB Postgres, 50,000 MAU Auth | Guest/Google login, player codenames, skins, win/loss stats |
| **Multiplayer Realtime** | **Supabase Realtime (Presence + Broadcast)** | **200 concurrent connections**, **2M messages/month**, **100 msgs/sec**, 256 KB max payload | Lobby sync, room state, 5Hz throttled movement + interpolation, voting, sabotage, quick-chat |
| **Future Pro Scaling (Optional)** | **Cloudflare Workers + Durable Objects** | Workers Free plan (~3M req/mo) | Swappable `INetworkAdapter` interface for dedicated authoritative rooms later |

### Staying Safely Inside Supabase Free-Tier Limits
* **No 60Hz Position Spam:** Remote player movement `5 Hz` (har 200ms) pe sirf `{ x, y, vx, vy, aimAngle }` broadcast hoga, aur client smooth **linear/cubic interpolation** karega.
* **Delta-Only Events:** Tasks, kills, vents, saboteurs, aur votes sirf tab broadcast honge jab event occur ho.
* **Host-Client Authority Pattern:** Room creator ka browser deterministic **Match Host** act karega (kill distance validate karna, vote tally karna, win condition check karna), aur agar host leave kare to deterministic lowest-ID player ko **Auto Host Migration** transfer ho jayegi.

---

## 3. Concept Visuals & Brand Identity

| Brand Logo & Crest | Homepage & Squad Lobby | In-Game 2D Gameplay & HUD |
| :---: | :---: | :---: |
| ![Shadow Protocol Logo](C:/Users/USER/.gemini/antigravity/brain/8cc9d959-da64-4348-bb96-30abffa928ba/shadow_protocol_logo_1797066531469.jpg) | ![Shadow Protocol Homepage](C:/Users/USER/.gemini/antigravity/brain/8cc9d959-da64-4348-bb96-30abffa928ba/shadow_protocol_homepage_1797066545618.jpg) | ![Shadow Protocol Gameplay](C:/Users/USER/.gemini/antigravity/brain/8cc9d959-da64-4348-bb96-30abffa928ba/shadow_protocol_gameplay_1797066532375.jpg) |

### Visual Design Tokens (`:root` Specification)
* **Canvas & Surface:** Deep Obsidian (`#0B0F14`), Brushed Steel (`#171F2A`), Elevated Panel (`#1E2936`)
* **Primary Accent (Operative / Action):** Tactical Amber Gold (`#F5A623`)
* **Verified / Safe / Data:** Phosphor Emerald (`#2EC4B6`)
* **Threat / Mole / Sabotage:** Crimson Alert (`#E63946`)
* **Typography:** `Chakra Petch` / `Rajdhani` (Headers & HUD), `Inter` (Body), `JetBrains Mono` (Room Codes & Hacking Terminals)

---

## 4. Core Gameplay Mechanics & Roles

### Game Loop (30-Second Micro-Loop)
`Move & Scan (Flashlight Cone) → Complete Tactical Mini-Task / Hunt Target → Observe Alibis & CCTV → Emergency Briefing → Debate & Vote → Reveal & Repeat`

### Roles (4–8 Players)
1. **Operatives (Crew / Agents):**
   * **Goal:** Facility ke **5 Tactical Tasks** complete karo ya **Mole** ko vote out karo.
   * **Abilities:** Interact with terminals, Check Security Hub CCTV feeds, Report Fallen Agents, Call Emergency Briefing (1 per player per match).
2. **The Mole (Impostor / Double Agent):**
   * **Goal:** Sabotage aur stealth takedowns se Operatives ki tadaad Mole ke barabar kar do (ya critical sabotage timer zero kar do).
   * **Abilities:**
     * **Silent Takedown:** Short cooldown melee takedown (only inside kill range).
     * **Air Ducts (Vents):** Map ke interconnected hidden vents ke zariye rooms teleport karna.
     * **Tactical Sabotage:** *Power Blackout* (vision cone shrink karta hai), *Comms Jam* (minimap & task arrows hide), *Reactor Override* (45s countdown — fix na hua to Mole wins).
3. **The Informant (Optional 6+ Player Special Role):**
   * **Goal:** Operatives ke sath win karta hai.
   * **Ability:** Har round mein ek dafa **Forensic Scan** use karke aakhri 10 seconds mein kisi room se guzarne wale suit colors ki footprint trace dekh sakta hai.

### Tactical Mini-Tasks (Fast, Tactile, Fun — 5 to 12 Seconds Each)
1. **Cipher Frequency Match:** Two oscillating waveforms ko drag karke align karna (Anime.js animated dial).
2. **Laser Grid Bypass:** Rotating mirror nodes click karke laser beam ko receiver tak pahunchana.
3. **Keycard Calibration:** Speed-matched keycard swipe (too fast = error, too slow = error).
4. **Server Decryption:** Short 4-symbol Simon-says pattern memory sequence.
5. **Cryo Coolant Purge:** Pressure gauge ko green zone mein hold karke valve lock karna.

---

## 5. Facility Map Layout: *Site-09 Obsidian*

6 interconnected high-contrast zones + connecting corridors + air duct network:
1. **Briefing Hub (Center Spawn):** Emergency Meeting console + 360° glass overview.
2. **Server Vault (North-West):** Glowing racks, Decryption task, Vent A.
3. **Security Control (North-East):** Live CCTV monitor terminal (cycles 4 corridor cameras!).
4. **Bio-Lab (South-West):** Specimen containment, Laser Alignment task, Vent B.
5. **Power Core (South-Center):** Blackout repair panel, Cryo Purge task.
6. **Helipad Hangar (South-East):** Extraction gate, Keycard task, Vent C.

---

## 6. Smart AI Bot Brain (For Solo Ops & Partial Lobbies)

Har AI bot ek modular **Finite State Machine (FSM) + Memory Map** pe chalega:
* **Operative Bot States:** `PATROL_TO_TASK → PERFORM_TASK (3-6s) → SCAN_SURROUNDINGS → REPORT_IF_BODY_IN_CONE → ATTEND_MEETING`.
* **Memory Log:** Har bot track karega ke usne aakhri 15 seconds mein kis color ke agent ko kis room mein dekha. Meeting mein bot logical evidence card post karega (e.g., *"Saw Crimson leaving Server Vault before report"*).
* **Mole Bot States:** `FAKE_TASK → SEEK_ISOLATED_TARGET → CHECK_WITNESSES_IN_CONE → TAKEDOWN_AND_VENT → BLUFF_IN_MEETING`.

---

## 7. UI/UX & Animation Architecture (`Anime.js` + `Motion`)

* **Phaser 3 (WebGL Canvas):**
  * 60–144 FPS fixed-timestep physics (`50Hz` logic step, interpolated rendering).
  * 2D Raycast visibility polygon mesh for real-time flashlight & wall shadows.
  * Particle emitters (sparks on sabotage, footsteps dust, holographic scan rings).
  * Micro camera shake (50–150ms) on takedown or sabotage alarm.
* **React + `Anime.js` / `Motion` HUD Overlay:**
  * **Splash / Role Reveal:** Fullscreen kinetic card-flip & glitch-reveal (*"OPERATIVE"* in Emerald vs *"THE MOLE"* in Crimson).
  * **Emergency Briefing Modal:** Staggered character dossier cards flying in, live vote counters, animated ejection/exile sequence.
  * **Quick-Chat & Accusation Wheel:** Instant clickable cards (*"I was in Bio-Lab"*, *"Gold is faking tasks"*, *"Skip Vote"*) + optional custom text chat (toggleable for streamers/mobile).
  * **Controls:** Desktop (`WASD` / Arrows + `E` Interact + `Space` Action + `Q` Report + `M` Map) AND Mobile (Responsive dual virtual thumbstick + contextual circular buttons).

---

## 8. Audio Direction (Zero-Dependency Procedural + CC0 SFX)

* **Web Audio API Synthesizer + Compressed WebM/Opus SFX:**
  * Footstep subtle metallic clicks, terminal keystrokes, alarm klaxon, blackout power-down hum, role-reveal bass drop.
  * Auto-mute on `document.visibilitychange` (tab switch) + instant master volume slider in top HUD.

---

## 9. Phased Execution Roadmap

| Phase | Milestone | Key Deliverables & Verification |
| :--- | :--- | :--- |
| **Phase 1: Core Engine & Graybox (TDD)** | Vite + TS + Phaser 3 + Vitest | Fixed-timestep movement, tilemap wall collision, raycast vision cone math (100% unit-tested). |
| **Phase 2: Game Loop & Tasks** | State Machine + Mini-Games | Lobby → Role Assignment → 5 Tasks → Sabotage → Meeting/Voting → Win Conditions (TDD verified). |
| **Phase 3: Smart AI Bots** | Solo Ops Playable Build | Navmesh/waypoint pathfinding, Operative & Mole bot brains, memory-based voting. |
| **Phase 4: Supabase Multiplayer** | Squad Rooms & Auth | Guest/Google Auth, 6-char Room Codes, Invite URL (`?room=`), 5Hz Presence/Broadcast sync, Host Migration. |
| **Phase 5: Lavish Visuals & Anime.js UI** | AAA Indie Polish | Custom vector/sprite assets, WebGL bloom/shadows, Anime.js role reveal & voting animations, SFX + mobile virtual controls. |
| **Phase 6: Free-Tier Deploy & QA** | Production Launch | Build `< 15 MB`, deploy to **Cloudflare Pages / Netlify**, multi-tab + mobile browser E2E test. |

---

## 10. Success Criteria & Definition of Done

- [ ] **Zero Render Footprint:** Pasha Tools completely untouched; 100% hosted on Cloudflare Pages/Netlify + Supabase Free Tier.
- [ ] **Instant Solo Play:** Page load se `< 5 seconds` mein playable Solo Ops match vs Smart AI Bots.
- [ ] **Smooth Friend Multiplayer:** 2–8 players can join via 6-char Room Code or Invite Link with `< 150ms` perceived movement latency (5Hz + interpolation).
- [ ] **High-End Visuals & 60+ FPS:** Dynamic 2D raycast lighting + Anime.js HUD animations running smoothly on both Desktop & Mobile browsers.
- [ ] **Automated Test Suite:** Core game state machine, raycasting, voting resolution, and win conditions covered by passing Vitest suites.
