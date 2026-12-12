import React, { useState } from 'react';
import { Camera, X } from 'lucide-react';
import { FACILITY_MAP } from '../../engine/mapData';
import { SUIT_PALETTES, type MatchState } from '../../types/game';

interface CctvModalProps {
  matchState: MatchState;
  onClose: () => void;
}

export const CctvModal: React.FC<CctvModalProps> = ({ matchState, onClose }) => {
  const [camIdx, setCamIdx] = useState(0);
  const activeCam = FACILITY_MAP.cameras[camIdx];

  const playersInCam = Object.values(matchState.players).filter((p) => {
    if (!p.alive || p.inVent) return false;
    return Math.hypot(p.pos.x - activeCam.pos.x, p.pos.y - activeCam.pos.y) <= activeCam.range + 40;
  });

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 55,
        background: 'rgba(6, 9, 13, 0.85)',
        display: 'grid',
        placeItems: 'center',
        padding: 16
      }}
    >
      <div className="tactical-panel" style={{ width: '100%', maxWidth: 620, borderRadius: 12, padding: 20, borderColor: '#3B82F6' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Camera size={18} color="#60A5FA" />
            <span className="font-display" style={{ fontSize: 18, fontWeight: 700 }}>
              SECURITY SURVEILLANCE // {activeCam.label}
            </span>
          </div>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#94A3B8', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>

        <div
          style={{
            position: 'relative',
            height: 260,
            borderRadius: 10,
            background: '#070B10',
            border: '1px solid #1E3A5F',
            overflow: 'hidden',
            marginBottom: 12
          }}
        >
          <div className="scanlines" style={{ position: 'absolute', inset: 0, zIndex: 2 }} />
          <svg
            viewBox={`${activeCam.pos.x - 360} ${activeCam.pos.y - 220} 720 440`}
            style={{ width: '100%', height: '100%' }}
          >
            {FACILITY_MAP.walls.map((w, i) => (
              <rect key={i} x={w.x} y={w.y} width={w.w} height={w.h} fill="#1E2936" stroke="#334155" strokeWidth={3} />
            ))}
            <circle cx={activeCam.pos.x} cy={activeCam.pos.y} r={activeCam.range} fill="#3B82F6" fillOpacity={0.08} stroke="#3B82F6" strokeOpacity={0.4} strokeWidth={2} />
            {playersInCam.map((p) => (
              <g key={p.id}>
                <circle cx={p.pos.x} cy={p.pos.y} r={18} fill={SUIT_PALETTES[p.color].hex} stroke="#FFF" strokeWidth={3} />
                <text x={p.pos.x} y={p.pos.y - 26} fill="#F1F5F9" fontSize={18} fontFamily="Chakra Petch" textAnchor="middle">
                  {p.codename}
                </text>
              </g>
            ))}
          </svg>
          <div className="font-mono" style={{ position: 'absolute', top: 10, left: 12, color: '#E63946', fontSize: 11, zIndex: 3 }}>
            ● LIVE FEED — {playersInCam.length} OPERATIVE(S) DETECTED
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {FACILITY_MAP.cameras.map((cam, idx) => (
            <button
              key={cam.id}
              onClick={() => setCamIdx(idx)}
              className="font-mono"
              style={{
                padding: '8px 6px',
                borderRadius: 6,
                border: idx === camIdx ? '1px solid #60A5FA' : '1px solid var(--border-steel)',
                background: idx === camIdx ? 'rgba(59,130,246,0.2)' : '#0B0F14',
                color: idx === camIdx ? '#93C5FD' : '#94A3B8',
                fontSize: 10,
                cursor: 'pointer'
              }}
            >
              CAM-0{idx + 1}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
