import React from 'react';
import { EyeOff, Flame, RadioTower, X } from 'lucide-react';
import type { SabotageType } from '../../types/game';

interface SabotageModalProps {
  onSelect: (type: SabotageType) => void;
  onClose: () => void;
}

export const SabotageModal: React.FC<SabotageModalProps> = ({ onSelect, onClose }) => {
  const options: Array<{ type: SabotageType; title: string; desc: string; icon: React.ReactNode }> = [
    {
      type: 'blackout',
      title: 'POWER BLACKOUT',
      desc: 'Slashes Operative flashlight range across Site-09 until Power Core is restored.',
      icon: <EyeOff size={22} color="#F5A623" />
    },
    {
      type: 'comms_jam',
      title: 'COMMS JAM',
      desc: 'Disables Operative minimap & mission tracker until Security Relay is reset.',
      icon: <RadioTower size={22} color="#2EC4B6" />
    },
    {
      type: 'reactor',
      title: 'REACTOR OVERRIDE',
      desc: '45-second meltdown countdown. Both Power Core valves must be fixed or Mole wins!',
      icon: <Flame size={22} color="#E63946" />
    }
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 56,
        background: 'rgba(6, 9, 13, 0.8)',
        display: 'grid',
        placeItems: 'center',
        padding: 16
      }}
    >
      <div className="tactical-panel" style={{ width: '100%', maxWidth: 440, borderRadius: 12, padding: 20, borderColor: '#E63946' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div className="font-display" style={{ fontSize: 20, fontWeight: 700, color: '#E63946' }}>
            TACTICAL SABOTAGE
          </div>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#94A3B8', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {options.map((opt) => (
            <button
              key={opt.type}
              onClick={() => onSelect(opt.type)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: 12,
                borderRadius: 8,
                border: '1px solid var(--border-steel)',
                background: '#0B0F14',
                textAlign: 'left',
                cursor: 'pointer'
              }}
            >
              {opt.icon}
              <div>
                <div className="font-display" style={{ fontSize: 15, fontWeight: 700, color: '#F1F5F9' }}>
                  {opt.title}
                </div>
                <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 2 }}>{opt.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
