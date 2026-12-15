# 🧟 INFECTED OUTBREAK - Implementation Guide

## 🎮 Game Concept (Full Design Doc)

### **High Concept:**
*"You wake up in a research facility. Everything seems normal... until the screen shakes. YOU'RE INFECTED. Now you must spread the virus without being caught, while survivors race to complete the vaccine."*

---

## 📋 Core Rules

### **Players:** 4-8 (Works great with AI bots!)

### **Roles:**
1. **Patient Zero** (1 player - random, secret)
2. **Survivors** (Everyone else)

### **Win Conditions:**
- **Infected Win:** Convert ALL survivors OR prevent vaccine completion
- **Survivors Win:** Complete vaccine terminals OR survive 5 minutes

### **Infection Mechanic:**
1. Patient Zero can "cough" (SPACE) to infect nearby players (2-meter radius)
2. Infection takes **30 seconds to show symptoms**
3. During incubation: Victim doesn't know they're infected!
4. After transformation: Screen effects, become infectious

### **Gameplay Loop:**
```
START → Patient Zero chosen (doesn't know yet!)
↓
30 seconds → "INFECTION CONFIRMED" message appears
↓
Patient Zero spreads infection secretly
↓
More players transform (snowball effect!)
↓
Survivors notice symptoms → Panic!
↓
Final showdown: 2v3 or 3v2
↓
Vaccine completes OR all infected
```

---

## 🔧 Code Changes Required

### **1. Create New Game Types (10 mins)**

**File:** `src/types/game.ts`

```typescript
// ADD these types:

export type InfectionState = 'healthy' | 'incubating' | 'infected';

export interface PlayerStateOutbreak extends PlayerState {
  infectionState: InfectionState;
  infectedAt: number; // timestamp
  infectionCooldown: number; // seconds until can infect again
  symptomsVisible: boolean; // others can see you're sick
}

export interface MatchStateOutbreak extends Omit<MatchState, 'players'> {
  players: Record<string, PlayerStateOutbreak>;
  vaccineProgress: number; // 0-100
  vaccineTerminalsCompleted: Set<string>;
}
```

---

### **2. Modify Win Conditions (15 mins)**

**File:** `src/engine/stateMachine.ts`

```typescript
// REPLACE checkWinCondition function:

export function checkWinConditionOutbreak(state: MatchStateOutbreak): MatchStateOutbreak {
  if (state.phase === 'ended' || state.phase === 'lobby') return state;

  const alivePlayers = Object.values(state.players).filter((p) => p.alive);
  const infectedCount = alivePlayers.filter((p) => p.infectionState === 'infected').length;
  const healthyCount = alivePlayers.filter((p) => p.infectionState === 'healthy').length;

  // All infected = Outbreak wins
  if (healthyCount === 0) {
    return {
      ...state,
      phase: 'ended',
      winner: 'infected',
      winReason: 'Outbreak consumed the facility. No survivors remain.'
    };
  }

  // Vaccine completed = Survivors win
  if (state.vaccineProgress >= 100) {
    return {
      ...state,
      phase: 'ended',
      winner: 'survivors',
      winReason: 'Vaccine synthesized. Outbreak contained.'
    };
  }

  // Timer expired = Survivors win
  if (state.phaseTimer <= 0 && state.phase === 'active') {
    return {
      ...state,
      phase: 'ended',
      winner: 'survivors',
      winReason: 'Extraction successful. Survivors evacuated.'
    };
  }

  return state;
}
```

---

### **3. Infection Spread Logic (20 mins)**

**File:** `src/engine/stateMachine.ts`

```typescript
// ADD new function:

export function triggerInfection(
  state: MatchStateOutbreak,
  infecterId: string,
  map: FacilityMap
): { ok: boolean; infectedIds: string[]; state: MatchStateOutbreak } {
  const infector = state.players[infecterId];
  
  if (!infector || infector.infectionState !== 'infected') {
    return { ok: false, infectedIds: [], state };
  }

  if (infector.infectionCooldown > 0) {
    return { ok: false, infectedIds: [], state };
  }

  const INFECTION_RANGE = 120; // 2 meters
  const nearbyPlayers = Object.values(state.players).filter((p) => {
    if (!p.alive || p.id === infecterId) return false;
    if (p.infectionState !== 'healthy') return false;
    
    const dist = Math.hypot(p.pos.x - infector.pos.x, p.pos.y - infector.pos.y);
    return dist <= INFECTION_RANGE;
  });

  if (nearbyPlayers.length === 0) {
    return { ok: false, infectedIds: [], state };
  }

  const now = Date.now();
  const updatedPlayers: Record<string, PlayerStateOutbreak> = { ...state.players };
  const infectedIds: string[] = [];

  // Infect all nearby players
  for (const target of nearbyPlayers) {
    updatedPlayers[target.id] = {
      ...target,
      infectionState: 'incubating',
      infectedAt: now,
      symptomsVisible: false
    };
    infectedIds.push(target.id);
  }

  // Set infector cooldown
  updatedPlayers[infecterId] = {
    ...infector,
    infectionCooldown: 10 // 10 seconds until next infection
  };

  return {
    ok: true,
    infectedIds,
    state: {
      ...state,
      players: updatedPlayers
    }
  };
}
```

---

### **4. Incubation Timer System (15 mins)**

**File:** `src/engine/stateMachine.ts`

```typescript
// ADD to stepMatchTimers function:

export function stepInfectionTimers(
  state: MatchStateOutbreak,
  dt: number
): MatchStateOutbreak {
  if (state.phase !== 'active') return state;

  const now = Date.now();
  const INCUBATION_TIME = 30000; // 30 seconds
  const updatedPlayers: Record<string, PlayerStateOutbreak> = {};

  for (const [id, player] of Object.entries(state.players)) {
    let updated = player;

    // Update infection cooldown
    if (updated.infectionCooldown > 0) {
      updated = {
        ...updated,
        infectionCooldown: Math.max(0, updated.infectionCooldown - dt)
      };
    }

    // Check incubation completion
    if (updated.infectionState === 'incubating') {
      const timeSinceInfection = now - updated.infectedAt;
      if (timeSinceInfection >= INCUBATION_TIME) {
        updated = {
          ...updated,
          infectionState: 'infected',
          symptomsVisible: true
        };
        // Play transformation sound/effect here!
      }
    }

    updatedPlayers[id] = updated;
  }

  return {
    ...state,
    players: updatedPlayers
  };
}
```

---

### **5. Vaccine Terminal System (20 mins)**

**File:** `src/engine/stateMachine.ts`

```typescript
// MODIFY completeTask to track vaccine progress:

export function completeVaccineTerminal(
  state: MatchStateOutbreak,
  playerId: string,
  terminalId: string
): MatchStateOutbreak {
  const player = state.players[playerId];
  
  if (!player || player.infectionState !== 'healthy') {
    return state; // Only healthy players can work on vaccine!
  }

  if (state.vaccineTerminalsCompleted.has(terminalId)) {
    return state; // Already completed
  }

  const VACCINE_TERMINALS_TOTAL = 5;
  const progressPerTerminal = 100 / VACCINE_TERMINALS_TOTAL;

  const updatedState: MatchStateOutbreak = {
    ...state,
    vaccineTerminalsCompleted: new Set([...state.vaccineTerminalsCompleted, terminalId]),
    vaccineProgress: state.vaccineProgress + progressPerTerminal
  };

  return checkWinConditionOutbreak(updatedState);
}
```

---

### **6. Visual Effects System (25 mins)**

**File:** `src/game/FacilityScene.ts`

```typescript
// ADD infection visual effects:

private renderInfectionEffects(localPlayer: PlayerStateOutbreak) {
  // Screen effects for infected players
  if (localPlayer.infectionState === 'infected') {
    // Reddish tint
    this.cameras.main.setTint(0xFF8888);
    
    // Screen pulse
    const pulse = Math.sin(Date.now() * 0.003) * 0.1;
    this.cameras.main.setAlpha(0.9 + pulse);
  } else if (localPlayer.infectionState === 'incubating') {
    // Subtle warning (player doesn't know yet!)
    const flicker = Math.random() < 0.02 ? 0.95 : 1.0;
    this.cameras.main.setAlpha(flicker);
  } else {
    // Normal vision
    this.cameras.main.setTint(0xFFFFFF);
    this.cameras.main.setAlpha(1.0);
  }
}

// ADD symptom rendering for other players:
private updatePlayerVisuals(state: MatchStateOutbreak) {
  for (const player of Object.values(state.players)) {
    const vis = this.playerVisuals.get(player.id);
    if (!vis) continue;

    // Show green aura for healthy, red for obviously infected
    if (player.symptomsVisible && player.infectionState === 'infected') {
      vis.ring.setStrokeStyle(2, 0xFF0000, 0.8); // Red glow
      
      // Add particle effect (coughing)
      if (Math.random() < 0.05) {
        this.sparkEmitter.setParticleTint(0x00FF00);
        this.sparkEmitter.explode(5, vis.currentPos.x, vis.currentPos.y);
      }
    } else {
      vis.ring.setStrokeStyle(2, 0x2EC4B6, 0.5); // Normal
    }
  }
}
```

---

### **7. UI Changes (30 mins)**

**File:** `src/ui/components/GameHUD.tsx`

```typescript
// REPLACE TaskModal with VaccineModal
// ADD infection status indicator
// CHANGE "MOLE TAKEDOWN" button to "COUGH" (SPACE)

export const OutbreakHUD: React.FC<OutbreakHUDProps> = ({
  matchState,
  localPlayer,
  ...
}) => {
  return (
    <>
      {/* TOP-LEFT: Vaccine Progress */}
      <div className="tactical-panel" style={{ ... }}>
        <div className="font-display">VACCINE SYNTHESIS</div>
        <div style={{ height: 7, background: '#0B0F14', borderRadius: 4 }}>
          <div style={{
            width: `${matchState.vaccineProgress}%`,
            height: '100%',
            background: 'linear-gradient(90deg, #10B981, #2EC4B6)'
          }} />
        </div>
        <div className="font-mono" style={{ fontSize: 10 }}>
          {matchState.vaccineTerminalsCompleted.size}/5 TERMINALS COMPLETE
        </div>
      </div>

      {/* TOP-CENTER: Infection Status */}
      {localPlayer.infectionState === 'infected' && (
        <div className="tactical-panel" style={{
          position: 'absolute',
          top: 14,
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(230, 57, 70, 0.9)',
          borderColor: '#E63946'
        }}>
          <AlertTriangle size={18} />
          INFECTED // SPREAD THE OUTBREAK
        </div>
      )}

      {/* BOTTOM-RIGHT: Infection Action (if infected) */}
      {localPlayer.infectionState === 'infected' && (
        <button
          disabled={localPlayer.infectionCooldown > 0}
          onClick={onTriggerInfection}
          className="btn-crimson"
          style={{
            width: 68,
            height: 68,
            borderRadius: '50%',
            // ... styling
          }}
        >
          <Wind size={22} />
          <span className="font-mono">
            {localPlayer.infectionCooldown > 0 
              ? `${Math.ceil(localPlayer.infectionCooldown)}s`
              : 'COUGH'}
          </span>
        </button>
      )}
    </>
  );
};
```

---

### **8. Role Reveal Changes (10 mins)**

**File:** `src/ui/components/RoleRevealModal.tsx`

```typescript
// CHANGE to show infection reveal:

export const InfectionRevealModal: React.FC<Props> = ({ localPlayer }) => {
  const isPatientZero = localPlayer.infectionState === 'incubating' && 
                        localPlayer.infectedAt === 0; // Started infected

  return (
    <div className="infection-reveal">
      {isPatientZero ? (
        <>
          <div className="font-display" style={{ 
            fontSize: 48, 
            color: '#E63946',
            animation: 'pulse 1s infinite'
          }}>
            PATIENT ZERO
          </div>
          <div className="font-mono">
            YOU ARE INFECTED // SPREAD THE VIRUS
          </div>
        </>
      ) : (
        <>
          <div className="font-display" style={{ fontSize: 42, color: '#2EC4B6' }}>
            SURVIVOR
          </div>
          <div className="font-mono">
            SYNTHESIZE VACCINE // IDENTIFY INFECTED
          </div>
        </>
      )}
    </div>
  );
};
```

---

## 🎨 Additional Polish (Optional - 1-2 hours)

### **Sound Effects:**
- **Infection reveal:** Deep horror bass drop
- **Cough action:** Wet coughing sound + whoosh
- **Transformation:** Heartbeat + distortion
- **Vaccine progress:** Uplifting beep

### **Visual Effects:**
- **Incubation:** Occasional screen flicker (subtle!)
- **Transformation:** Screen shake + red flash
- **Infected vision:** Red vignette + chromatic aberration
- **Healthy players:** Green outline when near

### **Particle Effects:**
- **Cough cloud:** Green mist particles spread out
- **Transformation:** Red energy burst from body
- **Vaccine terminal:** Blue holographic scan lines

---

## 📊 Balance Tuning

### **Starting Values:**

```typescript
const BALANCE = {
  INFECTION_RANGE: 120, // pixels (about 2 meters)
  INCUBATION_TIME: 30, // seconds
  INFECTION_COOLDOWN: 10, // seconds
  VACCINE_TERMINALS: 5, // total to complete
  MATCH_DURATION: 300, // 5 minutes
  TERMINAL_HACK_TIME: 8, // seconds per terminal
};
```

### **If Infected Too Strong:**
- Increase incubation time to 45s
- Reduce infection range to 100px
- Increase infection cooldown to 15s

### **If Survivors Too Strong:**
- Decrease vaccine terminals to 4
- Increase terminal hack time to 12s
- Reduce match duration to 4 minutes

---

## 🧪 Testing Checklist

### **Core Mechanics:**
- [ ] Patient Zero selected randomly
- [ ] Incubation period works (30s delay)
- [ ] Infection spreads on "cough" action
- [ ] Vaccine terminals track progress
- [ ] Win conditions trigger correctly

### **Visual Feedback:**
- [ ] Infected players see red tint
- [ ] Symptomatic players show visual effects
- [ ] Vaccine progress bar updates
- [ ] Cough particle effect appears

### **Balance:**
- [ ] Infected win ~40-50% of games
- [ ] Rounds last 4-6 minutes
- [ ] Snowball effect feels exciting (not frustrating)
- [ ] At least 2-3 players get infected per game

---

## 🚀 Launch Strategy

### **Marketing Angles:**

1. **"Among Us meets Zombies"**
   - Instant recognition
   - Broad appeal

2. **"You don't know you're infected!"**
   - Unique mechanic
   - Great for clips/memes

3. **"Fast 5-minute rounds"**
   - Mobile-friendly
   - Lunch break game

### **Target Platforms:**
1. **itch.io** (soft launch)
2. **NewGrounds** (web game community)
3. **CrazyGames** (casual audience)
4. **Poki** (mobile web)

### **Content Ideas:**
- **TikTok:** "POV: You realize you're infected"
- **YouTube:** "10 pro tips to survive the outbreak"
- **Twitter:** Infected vs Survivor memes
- **Twitch:** Streamer plays with subs

---

## ⏱️ Implementation Timeline

### **Day 1 (4 hours):**
- [ ] Update type definitions
- [ ] Implement infection logic
- [ ] Modify win conditions
- [ ] Test basic infection spread

### **Day 2 (4 hours):**
- [ ] Add vaccine terminal system
- [ ] Implement visual effects
- [ ] Update HUD UI
- [ ] Test full gameplay loop

### **Day 3 (2-3 hours):**
- [ ] Polish animations
- [ ] Add sound effects
- [ ] Balance tuning
- [ ] Bug fixes

### **Day 4 (1-2 hours):**
- [ ] Create trailer
- [ ] Write description
- [ ] Launch on itch.io
- [ ] Market on social media

---

## 💡 Future Expansions

### **Additional Roles (DLC):**
1. **The Scientist** - Can test players for infection (1 use)
2. **The Immune** - Cannot be infected (but doesn't know!)
3. **The Carrier** - Infects faster but shows symptoms immediately

### **New Modes:**
1. **Speed Outbreak** - 3 minute rounds
2. **Patient Zero Unknown** - Nobody knows who started it
3. **Cure Race** - Both sides compete to complete vaccine/spread infection

### **Customization:**
- Infection skins (zombie, alien, robot virus)
- Facility themes (hospital, lab, space station)
- Custom win conditions

---

**Matlab ab tumhare haath mein hai! 🧟**

Pehle improved Shadow Protocol test karo, phir decide karo:
- Stick with it? ✅
- Try Infected Outbreak? 🧟 (6-8 hours using this guide)
- Try Facility Heist? 🎩 (12-16 hours)

**Batao aur main aage help karunga!** 🚀
