import Phaser from 'phaser';
import { SUIT_PALETTES, type SuitColor } from '../types/game';

function createCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void
) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  draw(ctx);
  tex.refresh();
}

export function generateFacilityTextures(scene: Phaser.Scene) {
  // 1. Brushed dark steel floor tile
  createCanvasTexture(scene, 'floor_tile', 64, 64, (ctx) => {
    ctx.fillStyle = '#121821';
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#1B2533';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.75, 0.75, 62.5, 62.5);
    ctx.strokeStyle = '#0D1219';
    ctx.beginPath();
    ctx.moveTo(32, 0);
    ctx.lineTo(32, 64);
    ctx.moveTo(0, 32);
    ctx.lineTo(64, 32);
    ctx.stroke();

    // Subtle corner rivets
    ctx.fillStyle = '#243244';
    for (const [rx, ry] of [
      [5, 5],
      [59, 5],
      [5, 59],
      [59, 59]
    ]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 2. Soft radial particle glow
  createCanvasTexture(scene, 'particle_glow', 32, 32, (ctx) => {
    const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);
  });

  // 3. Vent grate
  createCanvasTexture(scene, 'vent_grate', 48, 48, (ctx) => {
    ctx.fillStyle = '#0D131A';
    ctx.strokeStyle = '#3B4C63';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(4, 4, 40, 40, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#243244';
    for (let y = 11; y <= 35; y += 6) {
      ctx.fillRect(10, y, 28, 3);
    }
    ctx.fillStyle = '#E63946';
    ctx.beginPath();
    ctx.arc(38, 10, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // 4. Task console terminal
  createCanvasTexture(scene, 'task_terminal', 52, 52, (ctx) => {
    ctx.fillStyle = '#18222F';
    ctx.strokeStyle = '#2EC4B6';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(6, 8, 40, 36, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#091A20';
    ctx.fillRect(11, 13, 30, 18);
    ctx.fillStyle = '#2EC4B6';
    ctx.fillRect(14, 17, 16, 3);
    ctx.fillRect(14, 23, 24, 2);
    ctx.fillStyle = '#F5A623';
    ctx.fillRect(14, 35, 10, 4);
    ctx.fillRect(28, 35, 10, 4);
  });

  // 5. Emergency briefing console
  createCanvasTexture(scene, 'emergency_console', 56, 56, (ctx) => {
    ctx.fillStyle = '#1E2734';
    ctx.strokeStyle = '#F5A623';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(28, 28, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#E63946';
    ctx.beginPath();
    ctx.arc(28, 28, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FFE082';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(28, 28, 8, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 6. Top-down tactical spy operative sprites for all 8 colors
  for (const palette of Object.values(SUIT_PALETTES)) {
    const key = `agent_${palette.id}`;
    createCanvasTexture(scene, key, 64, 64, (ctx) => {
      ctx.save();
      ctx.translate(32, 32);

      // Subtle ground drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(-2, 3, 18, 18, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tactical backpack (left side = back when facing +X)
      ctx.fillStyle = palette.darkHex;
      ctx.strokeStyle = '#0B0F14';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-20, -10, 10, 20, 4);
      ctx.fill();
      ctx.stroke();

      // Shoulders / tactical coat
      ctx.fillStyle = palette.hex;
      ctx.beginPath();
      ctx.roundRect(-12, -16, 22, 32, 10);
      ctx.fill();
      ctx.stroke();

      // Tactical chest harness
      ctx.strokeStyle = '#0B0F14';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-4, -14);
      ctx.lineTo(6, 0);
      ctx.lineTo(-4, 14);
      ctx.stroke();

      // Head / helmet
      ctx.fillStyle = palette.hex;
      ctx.beginPath();
      ctx.arc(2, 0, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing tactical visor (facing +X)
      ctx.fillStyle = palette.visorHex;
      ctx.beginPath();
      ctx.roundRect(5, -7, 8, 14, 4);
      ctx.fill();

      // Handheld scanner / flashlight emitter
      ctx.fillStyle = '#1E2936';
      ctx.fillRect(12, 6, 10, 5);
      ctx.fillStyle = '#FFE082';
      ctx.fillRect(21, 6.5, 2.5, 4);

      ctx.restore();
    });

    const bodyKey = `body_${palette.id}`;
    createCanvasTexture(scene, bodyKey, 64, 64, (ctx) => {
      ctx.save();
      ctx.translate(32, 32);
      ctx.fillStyle = 'rgba(230, 57, 70, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = palette.darkHex;
      ctx.strokeStyle = '#E63946';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 2, 18, 11, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = palette.hex;
      ctx.beginPath();
      ctx.arc(-8, -2, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    });
  }
}

export function getAgentTextureKey(color: SuitColor): string {
  return `agent_${color}`;
}
