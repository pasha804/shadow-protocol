import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  decay: number;
  color: string;
  ambient: boolean;
}

export interface TableParticlesHandle {
  burst: (normX: number, normY: number, colorHex: string, count?: number) => void;
}

export const TableParticles = forwardRef<TableParticlesHandle, { accentHex: string }>(
  ({ accentHex }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const particlesRef = useRef<Particle[]>([]);
    const accentRef = useRef(accentHex);
    accentRef.current = accentHex;

    useImperativeHandle(ref, () => ({
      burst(normX: number, normY: number, colorHex: string, count = 18) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const cx = normX * canvas.width;
        const cy = normY * canvas.height;
        const capped = Math.min(28, count);
        for (let i = 0; i < capped; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.8 + Math.random() * 5.2;
          particlesRef.current.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1.2,
            radius: 2 + Math.random() * 3.8,
            alpha: 0.95,
            decay: 0.024 + Math.random() * 0.02,
            color: i % 4 === 0 ? '#FDE68A' : colorHex,
            ambient: false
          });
        }
      }
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const resize = () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      };
      resize();
      window.addEventListener('resize', resize);

      // Lean ambient gold embers (12 particles for ultra-smooth 60+ FPS)
      particlesRef.current = Array.from({ length: 12 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: -0.22 - Math.random() * 0.35,
        radius: 1.2 + Math.random() * 1.9,
        alpha: 0.14 + Math.random() * 0.22,
        decay: 0,
        color: '#E5B95C',
        ambient: true
      }));

      let raf = 0;
      let lastFrame = 0;
      const tick = (now: number) => {
        raf = requestAnimationFrame(tick);
        if (document.hidden) return;
        const hasBurst = particlesRef.current.length > 12;
        const minInterval = hasBurst ? 16 : 33; // 60fps on burst, 30fps on idle dust
        if (now - lastFrame < minInterval) return;
        lastFrame = now;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const nextList: Particle[] = [];
        for (const p of particlesRef.current) {
          p.x += p.vx;
          p.y += p.vy;
          if (!p.ambient) {
            p.vy += 0.11;
            p.vx *= 0.98;
            p.alpha -= p.decay;
            if (p.alpha <= 0.03) continue;
          } else {
            if (p.y < -10) p.y = canvas.height + 10;
            if (p.x < -10) p.x = canvas.width + 10;
            if (p.x > canvas.width + 10) p.x = -10;
            if (Math.random() < 0.015) p.color = accentRef.current;
          }
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
          nextList.push(p);
        }
        ctx.globalAlpha = 1;
        particlesRef.current = nextList;
      };
      raf = requestAnimationFrame(tick);

      return () => {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', resize);
      };
    }, []);

    return (
      <canvas
        ref={canvasRef}
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 6,
          willChange: 'contents'
        }}
      />
    );
  }
);
