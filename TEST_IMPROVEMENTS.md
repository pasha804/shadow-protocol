# 🧪 Testing Guide - Pacing Improvements

## ⚡ Quick Test (5 Minutes)

### **What to Test:**
Run the game and play 1 solo round vs bots. Time how long it takes.

### **Test Checklist:**

#### **1. Round Duration** ⏱️
- [ ] Start Solo Ops match
- [ ] Note start time
- [ ] Play normally until win/loss
- [ ] **Target:** 5-8 minutes (down from 10-12)

#### **2. Mole Kill Frequency** 🔪
- [ ] Play as Operative
- [ ] Count bot Mole kills
- [ ] **Target:** See at least 1-2 bot kills per round

#### **3. Task Completion Time** 📋
- [ ] Count your assigned tasks (should be 3)
- [ ] Time how long to complete all 3
- [ ] **Target:** 2-3 minutes of task time

#### **4. Meeting Duration** 🗣️
- [ ] Trigger/wait for a meeting
- [ ] Watch timer countdown
- [ ] **Target:** 35 seconds (not 45)

#### **5. Sabotage Frequency** ⚠️
- [ ] Count sabotages during 1 round
- [ ] **Target:** 2-3 sabotages per round

---

## 🎮 Full Test Session (30 Minutes)

### **Test #1: Solo Mode Pacing**
1. Start Solo Ops (6 players)
2. Play as Operative
3. **Measure:**
   - Total round time
   - Tasks completed before meeting
   - Number of kills observed
   - Sabotage events
   - Final outcome

**Expected Results:**
- ✅ Round ends in 6-8 minutes
- ✅ At least 1 body found before all tasks done
- ✅ 2-3 sabotages trigger
- ✅ Game feels "busy" not "grindy"

### **Test #2: Mole Gameplay**
1. Keep restarting until you get Mole role
2. Play normally
3. **Measure:**
   - Kill cooldown feel (should be ~15s)
   - Sabotage availability
   - Win/loss outcome

**Expected Results:**
- ✅ First kill available within 6-8 seconds
- ✅ Can sabotage early (not waiting forever)
- ✅ Mole feels threatening (not weak)

### **Test #3: Bot Intelligence**
1. Play as Operative
2. Watch bot behavior closely
3. **Look for:**
   - Do bots report bodies quickly?
   - Do Mole bots actually kill?
   - Do bots vote in meetings?

**Expected Results:**
- ✅ Bots report bodies within 5 seconds of seeing
- ✅ Mole bots get at least 1 kill per round
- ✅ Bots vote (not all skip)

---

## 📊 Comparison Table

| Metric | Old Version | New Version | Your Result |
|--------|-------------|-------------|-------------|
| Tasks per player | 5 | 3 | ___ |
| Round duration | 10-12 min | 6-8 min | ___ min |
| Kill cooldown | 20s | 15s | Feels: ___ |
| Discussion time | 45s | 35s | ___ s |
| Mole kills per game | 1-2 | 3-4 | ___ |
| Sabotage frequency | 1-2 | 2-3 | ___ |

---

## ✅ Success Criteria

### **Game is IMPROVED if:**
- [x] Rounds feel faster (6-8 min not 10-12)
- [x] Less "task grinding" feeling
- [x] Moles get more kills (more action)
- [x] Meetings feel urgent (not drawn out)
- [x] Bots behave more realistically

### **Game NEEDS MORE WORK if:**
- [ ] Still feels too slow
- [ ] Mole still feels weak
- [ ] Bots are too dumb
- [ ] Rounds are TOO fast (<5 min)
- [ ] Game is imbalanced

---

## 🐛 Known Issues to Watch For

### **Potential Problems:**

1. **Mole Too Strong?**
   - If Mole wins >60% → Increase kill cooldown to 18s
   - If Mole gets 5+ kills per round → Reduce kill range

2. **Game Too Fast?**
   - If rounds end in <5 min → Increase tasks to 4
   - If no meetings happen → Increase kill cooldown

3. **Bot Moles Too Aggressive?**
   - If they kill with witnesses → Reduce risk chance from 15% to 5%
   - If they spam sabotage → Reduce sabotage chance

4. **Tasks Too Easy?**
   - If rounds end via tasks (not kills) → Increase task count
   - If nobody does tasks → Make mini-games shorter

---

## 🔧 Quick Fixes

### **If Mole Too Weak:**
```typescript
// In stateMachine.ts, line ~386
killCooldownSec: 12 // Reduce from 15
```

### **If Mole Too Strong:**
```typescript
// In stateMachine.ts, line ~386  
killCooldownSec: 18 // Increase from 15
```

### **If Rounds Too Short:**
```typescript
// In stateMachine.ts, line ~12
export const TASKS_PER_OPERATIVE = 4; // Increase from 3
```

### **If Rounds Too Long:**
```typescript
// In stateMachine.ts, line ~12
export const TASKS_PER_OPERATIVE = 2; // Decrease from 3
```

---

## 📝 Feedback Form

After testing, answer these:

### **1. Round Pacing (1-5):**
- 1 = Too slow (boring)
- 3 = Perfect
- 5 = Too fast (chaotic)
- **Your rating:** ___

### **2. Mole Balance (1-5):**
- 1 = Mole too weak
- 3 = Balanced
- 5 = Mole too strong
- **Your rating:** ___

### **3. Bot Intelligence (1-5):**
- 1 = Bots are stupid
- 3 = Bots are okay
- 5 = Bots are realistic
- **Your rating:** ___

### **4. Task Grinding (1-5):**
- 1 = Still too grindy
- 3 = Just right
- 5 = Not enough tasks
- **Your rating:** ___

### **5. Overall Fun (1-5):**
- 1 = Boring
- 3 = Good
- 5 = Addictive
- **Your rating:** ___

---

## 🎯 Next Steps Based on Results

### **If Overall Fun = 4-5:**
✅ Game is good! Move to:
- Add tutorial
- Polish UI/UX
- Marketing materials
- Steam page setup

### **If Overall Fun = 3:**
🟡 Game is okay. Consider:
- Try 1-2 more balance tweaks
- Add more juice (animations, sounds)
- Test with real players (not just bots)

### **If Overall Fun = 1-2:**
🔴 Core gameplay issues. Consider:
- Read GAME_IMPROVEMENTS.md for alternative concepts
- Convert to "Infected Outbreak"
- Redesign map (smaller, tighter)
- Watch others play (find pain points)

---

## 🚀 Launch Checklist (If Game is Good!)

Once you're happy with pacing:

### **Pre-Launch (1-2 weeks):**
- [ ] Create trailer (30-60s gameplay)
- [ ] Make GIFs for Twitter/Discord
- [ ] Write game description
- [ ] Set up itch.io page
- [ ] Join game dev Discord servers
- [ ] Post "coming soon" tweets

### **Launch Day:**
- [ ] Upload to itch.io
- [ ] Post on Reddit: r/WebGames, r/gamedev, r/IndieGaming
- [ ] Tweet with hashtags: #indiedev #gamedev #indiegame
- [ ] Post in Discord servers
- [ ] Ask friends to test & share

### **Post-Launch (Week 1):**
- [ ] Read all feedback
- [ ] Fix critical bugs
- [ ] Update with QOL improvements
- [ ] Create content (dev logs, tutorials)
- [ ] Engage with community

---

**Pehle test karo, phir batao results! 🎮**

Improvements already implemented hai, sirf play karna hai aur dekhna hai ke better feel ho raha hai ya nahi.

**After testing, choose next steps from QUICK_COMPARISON.md!**
