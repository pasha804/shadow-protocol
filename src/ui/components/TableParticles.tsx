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
      burst(normX: number, normY: number, colorHex: string, count = 24) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const cx = normX * canvas.width;
        const cy = normY * canvas.height;
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.6 + Math.random() * 5.8;
          particlesRef.current.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1.2,
            radius: 2 + Math.random() * 4.2,
            alpha: 0.95,
            decay: 0.016 + Math.random() * 0.02,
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

      // Seed ambient floating table embers
      particlesRef.current = Array.from({ length: 24 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: -0.25 - Math.random() * 0.4,
        radius: 1.2 + Math.random() * 2.2,
        alpha: 0.15 + Math.random() * 0.25,
        decay: 0,
        color: '#F59E0B',
        ambient: true
      }));

      let raf = 0;
      const tick = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const nextList: Particle[] = [];
        for (const p of particlesRef.current) {
          p.x += p.vx;
          p.y += p.vy;
          if (!p.ambient) {
            p.vy += 0.09;
            p.vx *= 0.985;
            p.alpha -= p.decay;
            if (p.alpha <= 0.02) continue;
          } else {
            if (p.y < -12) p.y = canvas.height + 12;
            if (p.x < -12) p.x = canvas.width + 12;
            if (p.x > canvas.width + 12) p.x = -12;
            p.color = Math.random() < 0.02 ? accentRef.current : p.color;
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
        raf = requestAnimationFrame(tick);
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
          zIndex: 6
        }}
      />
    );
  }
);
