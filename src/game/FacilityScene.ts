import Phaser from 'phaser';
import { FACILITY_MAP, findRoomAt } from '../engine/mapData';
import { moveWithCollision, PLAYER_RADIUS, PLAYER_SPEED } from '../engine/physics';
import { computeAmbientRing, computeVisionCone, hasLineOfSight } from '../engine/raycast';
import { INTERACT_RANGE, KILL_RANGE } from '../engine/stateMachine';
import { soundEngine } from '../audio/soundEngine';
import { SUIT_PALETTES, type MatchState, type PlayerState, type Vec2 } from '../types/game';
import { generateFacilityTextures } from './ProceduralTextures';

export interface NearbyPrompt {
  kind: 'task' | 'vent' | 'body' | 'emergency' | 'cctv' | 'sabotage_fix';
  id: string;
  label: string;
  pos: Vec2;
}

export interface SceneCallbacks {
  getLocalPlayerId: () => string;
  getLatestMatchState: () => MatchState;
  onLocalMove: (pos: Vec2, vel: Vec2, aimAngle: number) => void;
  onPromptsChanged: (prompts: NearbyPrompt[], killTargetId: string | null, roomId: string) => void;
  onInteractPrompt: (prompt: NearbyPrompt) => void;
  onTriggerKill: (targetId: string) => void;
  onTriggerReport: (bodyId: string) => void;
}

interface PlayerVisual {
  sprite: Phaser.GameObjects.Sprite;
  label: Phaser.GameObjects.Text;
  ring: Phaser.GameObjects.Arc;
  currentPos: Vec2;
  targetPos: Vec2;
  targetAngle: number;
}

export class FacilityScene extends Phaser.Scene {
  private callbacks!: SceneCallbacks;
  private playerVisuals = new Map<string, PlayerVisual>();
  private bodyVisuals = new Map<string, Phaser.GameObjects.Sprite>();
  private sabotageMarkers: Phaser.GameObjects.Arc[] = [];
  private cameraConesGfx!: Phaser.GameObjects.Graphics;
  private laserGfx!: Phaser.GameObjects.Graphics;
  private darknessRt!: Phaser.GameObjects.RenderTexture;
  private visionGfx!: Phaser.GameObjects.Graphics;
  private sparkEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;

  private keys!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    UP: Phaser.Input.Keyboard.Key;
    DOWN: Phaser.Input.Keyboard.Key;
    LEFT: Phaser.Input.Keyboard.Key;
    RIGHT: Phaser.Input.Keyboard.Key;
    E: Phaser.Input.Keyboard.Key;
    Q: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
  };

  private virtualJoystick: Vec2 = { x: 0, y: 0 };
  private accumulator = 0;
  private readonly fixedDt = 1 / 50;
  private footstepTimer = 0;
  private lastPromptSignature = '';
  private lastSabotageId = '';

  constructor() {
    super({ key: 'FacilityScene' });
  }

  public bindCallbacks(callbacks: SceneCallbacks) {
    this.callbacks = callbacks;
  }

  public setVirtualJoystick(vec: Vec2) {
    this.virtualJoystick = vec;
  }

  public triggerScreenShake(intensity = 0.007, duration = 140) {
    if (this.cameras?.main) {
      this.cameras.main.shake(duration, intensity);
    }
  }

  public burstParticles(pos: Vec2, tintHex: number) {
    if (!this.sparkEmitter) return;
    this.sparkEmitter.setParticleTint(tintHex);
    this.sparkEmitter.explode(18, pos.x, pos.y);
  }

  create() {
    generateFacilityTextures(this);

    const map = FACILITY_MAP;
    this.cameras.main.setBounds(0, 0, map.width, map.height);
    this.cameras.main.setBackgroundColor('#0B0F14');

    // 1. Tiled brushed steel floor
    this.add
      .tileSprite(map.width / 2, map.height / 2, map.width, map.height, 'floor_tile')
      .setDepth(0);

    // 2. Room borders, subtle floor tint & tactical room stencils
    const floorGfx = this.add.graphics().setDepth(1);
    for (const room of map.rooms) {
      const colorNum = Phaser.Display.Color.HexStringToColor(room.accentColor).color;
      floorGfx.fillStyle(colorNum, 0.045);
      floorGfx.fillRect(room.bounds.x, room.bounds.y, room.bounds.w, room.bounds.h);
      floorGfx.lineStyle(2, colorNum, 0.25);
      floorGfx.strokeRect(
        room.bounds.x + 8,
        room.bounds.y + 8,
        room.bounds.w - 16,
        room.bounds.h - 16
      );

      this.add
        .text(
          room.bounds.x + room.bounds.w / 2,
          room.bounds.y + 30,
          room.name.toUpperCase(),
          {
            fontFamily: '"Chakra Petch", sans-serif',
            fontSize: '15px',
            fontStyle: 'bold',
            color: room.accentColor
          }
        )
        .setOrigin(0.5)
        .setAlpha(0.5)
        .setDepth(2);
    }

    // 3. Props: Holographic Briefing Table, Server Racks LEDs, Bio-Lab Vats, Reactor Core
    const propGfx = this.add.graphics().setDepth(3);
    // Holographic briefing table glow
    propGfx.fillStyle(0x2ec4b6, 0.16);
    propGfx.fillRoundedRect(1025, 565, 150, 110, 12);
    propGfx.lineStyle(2, 0x2ec4b6, 0.8);
    propGfx.strokeRoundedRect(1038, 578, 124, 84, 8);

    // Bio-Lab containment vats (emerald glow)
    for (const [vx, vy] of [
      [100, 920],
      [100, 1400],
      [580, 1400]
    ]) {
      propGfx.fillStyle(0x10b981, 0.22);
      propGfx.fillCircle(vx, vy, 30);
      propGfx.lineStyle(2, 0x10b981, 0.9);
      propGfx.strokeCircle(vx, vy, 22);
    }

    // Power Core Reactor Ring
    propGfx.fillStyle(0xf97316, 0.2);
    propGfx.fillCircle(1100, 1283, 68);
    propGfx.lineStyle(3, 0xf5a623, 0.85);
    propGfx.strokeCircle(1100, 1283, 56);

    // 4. Walls & obstacles
    const wallGfx = this.add.graphics().setDepth(6);
    for (const w of map.walls) {
      wallGfx.fillStyle(0x161f2b, 1);
      wallGfx.fillRect(w.x, w.y, w.w, w.h);
      wallGfx.lineStyle(2, 0x2d3c50, 1);
      wallGfx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
      wallGfx.fillStyle(0x0b0f14, 0.55);
      wallGfx.fillRect(w.x + 5, w.y + 5, Math.max(0, w.w - 10), Math.max(0, w.h - 10));
    }

    // Server rack cyan LEDs
    for (const [rx, ry] of [
      [195, 185],
      [430, 185]
    ]) {
      for (let row = 0; row < 6; row++) {
        propGfx.fillStyle(row % 2 === 0 ? 0x2ec4b6 : 0xf5a623, 0.95);
        propGfx.fillRect(rx + 12, ry + row * 24, 40, 4).setDepth(7);
      }
    }

    // 5. Interactive Stations (Tasks, Vents, Emergency Console, CCTV Terminal)
    for (const task of map.tasks) {
      this.add.sprite(task.pos.x, task.pos.y, 'task_terminal').setDepth(4);
      this.add
        .text(task.pos.x, task.pos.y + 34, task.title.toUpperCase(), {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: '10px',
          color: '#2EC4B6'
        })
        .setOrigin(0.5)
        .setAlpha(0.75)
        .setDepth(4);
    }

    for (const vent of map.vents) {
      this.add.sprite(vent.pos.x, vent.pos.y, 'vent_grate').setDepth(4);
    }

    this.add.sprite(map.emergencyConsole.x, map.emergencyConsole.y, 'emergency_console').setDepth(5);
    this.add
      .text(map.emergencyConsole.x, map.emergencyConsole.y - 35, 'EMERGENCY BRIEFING', {
        fontFamily: '"Chakra Petch", sans-serif',
        fontSize: '11px',
        color: '#F5A623'
      })
      .setOrigin(0.5)
      .setDepth(5);

    this.add.sprite(map.cctvTerminal.x, map.cctvTerminal.y, 'task_terminal').setTint(0x3b82f6).setDepth(5);
    this.add
      .text(map.cctvTerminal.x, map.cctvTerminal.y + 34, 'CCTV MONITOR', {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: '10px',
        color: '#60A5FA'
      })
      .setOrigin(0.5)
      .setDepth(5);

    // 6. Dynamic CCTV cones + Red Laser Tripwires
    this.cameraConesGfx = this.add.graphics().setDepth(4);
    this.laserGfx = this.add.graphics().setDepth(5);

    // 7. Particle emitter
    this.sparkEmitter = this.add.particles(0, 0, 'particle_glow', {
      speed: { min: 40, max: 180 },
      scale: { start: 0.6, end: 0 },
      alpha: { start: 0.9, end: 0 },
      lifespan: 420,
      emitting: false
    }).setDepth(18);

    // 8. Viewport-sized Dynamic 2D Raycast Darkness Mask (fast on desktop & mobile)
    this.visionGfx = this.make.graphics({ x: 0, y: 0 }, false);
    this.darknessRt = this.add
      .renderTexture(0, 0, this.scale.width, this.scale.height)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(20);

    this.scale.on('resize', (gameSize: Phaser.Structs.Size) => {
      if (this.darknessRt) {
        this.darknessRt.resize(Math.max(1, gameSize.width), Math.max(1, gameSize.height));
      }
    });

    // 9. Keyboard input
    if (this.input.keyboard) {
      this.keys = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
        UP: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
        DOWN: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
        LEFT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
        RIGHT: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
        E: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E),
        Q: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Q),
        SPACE: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE)
      };
    }

    this.input.on('pointerdown', () => soundEngine.unlock());
  }

  update(time: number, deltaMs: number) {
    if (!this.callbacks) return;
    const state = this.callbacks.getLatestMatchState();
    const localId = this.callbacks.getLocalPlayerId();
    const localPlayer = state.players[localId];
    if (!localPlayer) return;

    const dt = Math.min(0.05, deltaMs / 1000);

    // 1. Fixed-timestep local movement when match is active
    if (state.phase === 'active' && localPlayer.alive && !localPlayer.inVent) {
      this.accumulator += dt;
      while (this.accumulator >= this.fixedDt) {
        this.stepLocalPhysics(localPlayer, this.fixedDt);
        this.accumulator -= this.fixedDt;
      }
      this.handleHotkeys(state, localPlayer);
    }

    // 2. Sync & interpolate all player sprites + dead bodies
    this.syncEntities(state, localPlayer, dt);

    // 3. Animated CCTV camera sweeps & laser tripwires
    this.renderCctvAndLasers(time);

    // 4. Dynamic Raycast Flashlight Fog-of-War
    this.renderRaycastDarkness(state, localPlayer);

    // 5. Smooth camera follow
    const cam = this.cameras.main;
    const localVis = this.playerVisuals.get(localId);
    if (localVis) {
      cam.centerOn(
        Phaser.Math.Linear(cam.scrollX + cam.width / 2, localVis.currentPos.x, 0.18),
        Phaser.Math.Linear(cam.scrollY + cam.height / 2, localVis.currentPos.y, 0.18)
      );
    }

    // 6. Compute nearby prompts & kill target for HUD
    this.evaluatePrompts(state, localPlayer);
  }

  private stepLocalPhysics(localPlayer: PlayerState, dt: number) {
    let ix = this.virtualJoystick.x;
    let iy = this.virtualJoystick.y;

    if (this.keys) {
      if (this.keys.A.isDown || this.keys.LEFT.isDown) ix -= 1;
      if (this.keys.D.isDown || this.keys.RIGHT.isDown) ix += 1;
      if (this.keys.W.isDown || this.keys.UP.isDown) iy -= 1;
      if (this.keys.S.isDown || this.keys.DOWN.isDown) iy += 1;
    }

    const len = Math.hypot(ix, iy);
    if (len > 1) {
      ix /= len;
      iy /= len;
    }

    const vel = { x: ix * PLAYER_SPEED, y: iy * PLAYER_SPEED };
    const nextPos = moveWithCollision(
      localPlayer.pos,
      vel,
      dt,
      PLAYER_RADIUS,
      FACILITY_MAP.walls,
      { width: FACILITY_MAP.width, height: FACILITY_MAP.height }
    );

    // Aim toward mouse cursor on desktop, or movement vector on touch
    let aimAngle = localPlayer.aimAngle;
    const pointer = this.input.activePointer;
    if (pointer && (pointer.x !== 0 || pointer.y !== 0) && Math.hypot(this.virtualJoystick.x, this.virtualJoystick.y) < 0.15) {
      const worldPt = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      aimAngle = Math.atan2(worldPt.y - nextPos.y, worldPt.x - nextPos.x);
    } else if (len > 0.15) {
      aimAngle = Math.atan2(iy, ix);
    }

    if (len > 0.1) {
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        soundEngine.playFootstep();
        this.footstepTimer = 0.28;
      }
    }

    this.callbacks.onLocalMove(nextPos, vel, aimAngle);
  }

  private handleHotkeys(state: MatchState, localPlayer: PlayerState) {
    if (!this.keys) return;
    if (Phaser.Input.Keyboard.JustDown(this.keys.E)) {
      const { prompts } = this.computeNearby(state, localPlayer);
      if (prompts[0]) {
        this.callbacks.onInteractPrompt(prompts[0]);
      }
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.Q)) {
      const nearBody = state.bodies.find(
        (b) => !b.reported && Math.hypot(b.pos.x - localPlayer.pos.x, b.pos.y - localPlayer.pos.y) <= INTERACT_RANGE + 25
      );
      if (nearBody) this.callbacks.onTriggerReport(nearBody.id);
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys.SPACE) && localPlayer.role === 'mole') {
      const { killTargetId } = this.computeNearby(state, localPlayer);
      if (killTargetId) this.callbacks.onTriggerKill(killTargetId);
    }
  }

  private syncEntities(state: MatchState, localPlayer: PlayerState, dt: number) {
    // Players
    for (const player of Object.values(state.players)) {
      let vis = this.playerVisuals.get(player.id);
      if (!vis) {
        const sprite = this.add.sprite(player.pos.x, player.pos.y, `agent_${player.color}`).setDepth(12);
        const label = this.add
          .text(player.pos.x, player.pos.y - 30, player.codename, {
            fontFamily: '"Chakra Petch", sans-serif',
            fontSize: '12px',
            fontStyle: 'bold',
            color: player.role === 'mole' && localPlayer.role === 'mole' ? '#E63946' : '#F1F5F9',
            backgroundColor: '#0B0F14CC',
            padding: { x: 5, y: 2 }
          })
          .setOrigin(0.5)
          .setDepth(25);
        const ring = this.add
          .circle(player.pos.x, player.pos.y, 24)
          .setStrokeStyle(2, Phaser.Display.Color.HexStringToColor(SUIT_PALETTES[player.color].hex).color, 0.5)
          .setDepth(11);
        vis = {
          sprite,
          label,
          ring,
          currentPos: { ...player.pos },
          targetPos: { ...player.pos },
          targetAngle: player.aimAngle
        };
        this.playerVisuals.set(player.id, vis);
      }

      vis.targetPos = player.pos;
      vis.targetAngle = player.aimAngle;

      const lerpAlpha = player.id === localPlayer.id ? 0.85 : Math.min(1, dt * 12);
      vis.currentPos.x = Phaser.Math.Linear(vis.currentPos.x, vis.targetPos.x, lerpAlpha);
      vis.currentPos.y = Phaser.Math.Linear(vis.currentPos.y, vis.targetPos.y, lerpAlpha);

      vis.sprite.setPosition(vis.currentPos.x, vis.currentPos.y);
      vis.sprite.setRotation(vis.targetAngle);
      vis.label.setPosition(vis.currentPos.x, vis.currentPos.y - 32);
      vis.ring.setPosition(vis.currentPos.x, vis.currentPos.y);

      const isSelf = player.id === localPlayer.id;
      const inSight =
        isSelf ||
        !localPlayer.alive ||
        hasLineOfSight(localPlayer.pos, vis.currentPos, FACILITY_MAP.walls, 520);

      const visible = !player.inVent && (player.alive || !localPlayer.alive) && inSight;
      vis.sprite.setVisible(visible);
      vis.sprite.setAlpha(player.alive ? 1 : 0.35);
      vis.label.setVisible(visible);
      vis.ring.setVisible(isSelf && player.alive);
    }

    // Dead bodies
    const activeBodyIds = new Set(state.bodies.map((b) => b.id));
    for (const [id, sprite] of this.bodyVisuals.entries()) {
      if (!activeBodyIds.has(id)) {
        sprite.destroy();
        this.bodyVisuals.delete(id);
      }
    }
    for (const body of state.bodies) {
      let bSprite = this.bodyVisuals.get(body.id);
      if (!bSprite) {
        bSprite = this.add.sprite(body.pos.x, body.pos.y, `body_${body.victimColor}`).setDepth(10);
        this.bodyVisuals.set(body.id, bSprite);
      }
      const inSight =
        !localPlayer.alive ||
        hasLineOfSight(localPlayer.pos, body.pos, FACILITY_MAP.walls, 480);
      bSprite.setVisible(inSight);
    }

    // Sabotage repair markers
    const sabId = state.sabotage ? `${state.sabotage.type}_${state.sabotage.repairNodes.map((n) => n.fixed).join(',')}` : '';
    if (sabId !== this.lastSabotageId) {
      this.lastSabotageId = sabId;
      this.sabotageMarkers.forEach((m) => m.destroy());
      this.sabotageMarkers = [];
      if (state.sabotage) {
        for (const node of state.sabotage.repairNodes) {
          if (!node.fixed) {
            const marker = this.add.circle(node.pos.x, node.pos.y, 26, 0xe63946, 0.25).setStrokeStyle(3, 0xe63946, 0.95).setDepth(24);
            this.sabotageMarkers.push(marker);
          }
        }
      }
    }
  }

  private renderCctvAndLasers(time: number) {
    this.cameraConesGfx.clear();
    const sweep = Math.sin(time * 0.0011) * 0.32;
    for (const cam of FACILITY_MAP.cameras) {
      const poly = computeVisionCone(
        cam.pos,
        cam.angleRad + sweep,
        cam.fovRad,
        cam.range,
        FACILITY_MAP.walls,
        24
      );
      this.cameraConesGfx.fillStyle(0xe63946, 0.09);
      this.cameraConesGfx.beginPath();
      this.cameraConesGfx.moveTo(poly[0].x, poly[0].y);
      for (let i = 1; i < poly.length; i++) {
        this.cameraConesGfx.lineTo(poly[i].x, poly[i].y);
      }
      this.cameraConesGfx.closePath();
      this.cameraConesGfx.fillPath();

      this.cameraConesGfx.fillStyle(0x9fb3c8, 1);
      this.cameraConesGfx.fillCircle(cam.pos.x, cam.pos.y, 7);
      this.cameraConesGfx.fillStyle(0xe63946, 1);
      this.cameraConesGfx.fillCircle(cam.pos.x, cam.pos.y, 3);
    }

    // Pulsing security laser accent near Security Control door
    this.laserGfx.clear();
    const pulse = 0.45 + 0.35 * Math.sin(time * 0.006);
    this.laserGfx.lineStyle(2, 0xe63946, pulse);
    this.laserGfx.lineBetween(1522, 262, 1522, 418);
  }

  private renderRaycastDarkness(state: MatchState, localPlayer: PlayerState) {
    const isBlackout = state.sabotage?.type === 'blackout';
    const isMole = localPlayer.role === 'mole';
    const coneRange = !localPlayer.alive ? 900 : isBlackout && !isMole ? 210 : isMole ? 520 : 440;
    const ambientRadius = !localPlayer.alive ? 260 : isBlackout && !isMole ? 72 : 125;
    const cam = this.cameras.main;
    const sx = cam.scrollX;
    const sy = cam.scrollY;

    this.darknessRt.clear();
    this.darknessRt.fill(0x05080d, !localPlayer.alive ? 0.35 : isBlackout && !isMole ? 0.92 : 0.78);

    this.visionGfx.clear();
    this.visionGfx.fillStyle(0xffffff, 1);

    const cone = computeVisionCone(
      localPlayer.pos,
      localPlayer.aimAngle,
      Math.PI * 0.52,
      coneRange,
      FACILITY_MAP.walls,
      58
    );
    this.visionGfx.beginPath();
    this.visionGfx.moveTo(cone[0].x - sx, cone[0].y - sy);
    for (let i = 1; i < cone.length; i++) {
      this.visionGfx.lineTo(cone[i].x - sx, cone[i].y - sy);
    }
    this.visionGfx.closePath();
    this.visionGfx.fillPath();

    const ring = computeAmbientRing(localPlayer.pos, ambientRadius, FACILITY_MAP.walls, 32);
    this.visionGfx.beginPath();
    this.visionGfx.moveTo(ring[0].x - sx, ring[0].y - sy);
    for (let i = 1; i < ring.length; i++) {
      this.visionGfx.lineTo(ring[i].x - sx, ring[i].y - sy);
    }
    this.visionGfx.closePath();
    this.visionGfx.fillPath();

    this.darknessRt.erase(this.visionGfx);
  }

  private computeNearby(state: MatchState, localPlayer: PlayerState): {
    prompts: NearbyPrompt[];
    killTargetId: string | null;
  } {
    const prompts: NearbyPrompt[] = [];
    if (!localPlayer.alive) return { prompts, killTargetId: null };

    // Repair active sabotage
    if (state.sabotage) {
      for (const node of state.sabotage.repairNodes) {
        if (!node.fixed && Math.hypot(node.pos.x - localPlayer.pos.x, node.pos.y - localPlayer.pos.y) <= INTERACT_RANGE + 15) {
          prompts.push({
            kind: 'sabotage_fix',
            id: node.id,
            label: `REPAIR: ${node.label}`,
            pos: node.pos
          });
        }
      }
    }

    // Assigned tasks (for Operatives/Informant)
    if (localPlayer.role !== 'mole') {
      for (const tid of localPlayer.assignedTaskIds) {
        if (localPlayer.completedTaskIds.includes(tid)) continue;
        const station = FACILITY_MAP.tasks.find((t) => t.id === tid);
        if (station && Math.hypot(station.pos.x - localPlayer.pos.x, station.pos.y - localPlayer.pos.y) <= INTERACT_RANGE) {
          prompts.push({
            kind: 'task',
            id: station.id,
            label: `HACK: ${station.title}`,
            pos: station.pos
          });
        }
      }
    }

    // Vents (for Mole)
    if (localPlayer.role === 'mole') {
      for (const vent of FACILITY_MAP.vents) {
        if (Math.hypot(vent.pos.x - localPlayer.pos.x, vent.pos.y - localPlayer.pos.y) <= INTERACT_RANGE) {
          prompts.push({
            kind: 'vent',
            id: vent.id,
            label: localPlayer.inVent ? 'EXIT VENT' : 'ENTER AIR DUCT',
            pos: vent.pos
          });
        }
      }
    }

    // Unreported body
    for (const body of state.bodies) {
      if (!body.reported && Math.hypot(body.pos.x - localPlayer.pos.x, body.pos.y - localPlayer.pos.y) <= INTERACT_RANGE + 20) {
        prompts.push({
          kind: 'body',
          id: body.id,
          label: `REPORT ${body.victimCodename}`,
          pos: body.pos
        });
      }
    }

    // Emergency Briefing console
    if (
      !state.sabotage &&
      localPlayer.emergencyCallsLeft > 0 &&
      Math.hypot(FACILITY_MAP.emergencyConsole.x - localPlayer.pos.x, FACILITY_MAP.emergencyConsole.y - localPlayer.pos.y) <= INTERACT_RANGE + 15
    ) {
      prompts.push({
        kind: 'emergency',
        id: 'emergency_console',
        label: 'CALL BRIEFING',
        pos: FACILITY_MAP.emergencyConsole
      });
    }

    // CCTV Terminal
    if (Math.hypot(FACILITY_MAP.cctvTerminal.x - localPlayer.pos.x, FACILITY_MAP.cctvTerminal.y - localPlayer.pos.y) <= INTERACT_RANGE) {
      prompts.push({
        kind: 'cctv',
        id: 'cctv_terminal',
        label: 'VIEW CCTV FEEDS',
        pos: FACILITY_MAP.cctvTerminal
      });
    }

    // Kill target (for Mole)
    let killTargetId: string | null = null;
    if (localPlayer.role === 'mole' && !localPlayer.inVent && localPlayer.killCooldownRemaining <= 0) {
      let bestDist = KILL_RANGE;
      for (const target of Object.values(state.players)) {
        if (!target.alive || target.inVent || target.role === 'mole') continue;
        const d = Math.hypot(target.pos.x - localPlayer.pos.x, target.pos.y - localPlayer.pos.y);
        if (d <= bestDist && hasLineOfSight(localPlayer.pos, target.pos, FACILITY_MAP.walls, KILL_RANGE + 10)) {
          bestDist = d;
          killTargetId = target.id;
        }
      }
    }

    return { prompts, killTargetId };
  }

  private evaluatePrompts(state: MatchState, localPlayer: PlayerState) {
    const { prompts, killTargetId } = this.computeNearby(state, localPlayer);
    const roomId = findRoomAt(localPlayer.pos, FACILITY_MAP);
    const sig = `${prompts.map((p) => p.id + p.label).join('|')}#${killTargetId ?? ''}#${roomId}`;
    if (sig !== this.lastPromptSignature) {
      this.lastPromptSignature = sig;
      this.callbacks.onPromptsChanged(prompts, killTargetId, roomId);
    }
  }
}
