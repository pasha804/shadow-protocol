import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { TaskStation } from '../../types/game';
import { soundEngine } from '../../audio/soundEngine';

interface TaskModalProps {
  station: TaskStation;
  onComplete: (taskId: string) => void;
  onClose: () => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({ station, onComplete, onClose }) => {
  const [solved, setSolved] = useState(false);

  const finishTask = () => {
    if (solved) return;
    setSolved(true);
    soundEngine.playTaskSuccess();
    setTimeout(() => onComplete(station.id), 450);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 55,
        background: 'rgba(6, 9, 13, 0.82)',
        display: 'grid',
        placeItems: 'center',
        padding: 16
      }}
    >
      <div
        className="tactical-panel"
        style={{
          width: '100%',
          maxWidth: 460,
          borderRadius: 12,
          padding: 20,
          borderColor: solved ? '#10B981' : '#2EC4B6'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <div className="font-mono" style={{ fontSize: 10, color: '#2EC4B6', letterSpacing: '0.14em' }}>
              PROTOCOL TERMINAL
            </div>
            <div className="font-display" style={{ fontSize: 20, fontWeight: 700 }}>
              {station.title.toUpperCase()}
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#94A3B8', cursor: 'pointer' }}
          >
            <X size={20} />
          </button>
        </div>

        {solved ? (
          <div className="font-display" style={{ padding: '36px 0', textAlign: 'center', color: '#10B981', fontSize: 24, fontWeight: 700 }}>
            ACCESS GRANTED // PROTOCOL SYNCED
          </div>
        ) : (
          <>
            {station.type === 'cipher_wave' && <CipherWaveMiniGame onSuccess={finishTask} />}
            {station.type === 'server_decrypt' && <ServerDecryptMiniGame onSuccess={finishTask} />}
            {station.type === 'keycard_swipe' && <KeycardSwipeMiniGame onSuccess={finishTask} />}
            {station.type === 'cryo_purge' && <CryoPurgeMiniGame onSuccess={finishTask} />}
            {station.type === 'laser_grid' && <LaserGridMiniGame onSuccess={finishTask} />}
          </>
        )}
      </div>
    </div>
  );
};

const CipherWaveMiniGame: React.FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const [targetFreq] = useState(() => Math.floor(35 + Math.random() * 45));
  const [freq, setFreq] = useState(15);

  const delta = Math.abs(freq - targetFreq);
  const aligned = delta <= 3;

  return (
    <div>
      <p className="font-mono" style={{ fontSize: 12, color: '#94A3B8', marginTop: 0 }}>
        Match oscillator frequency to target carrier ({targetFreq} MHz).
      </p>
      <div style={{ background: '#0B0F14', padding: 14, borderRadius: 8, border: '1px solid var(--border-steel)', marginBottom: 14 }}>
        <div className="font-mono" style={{ fontSize: 13, color: aligned ? '#10B981' : '#F5A623', marginBottom: 8 }}>
          CURRENT: {freq} MHz {aligned ? '— LOCKED!' : `(Δ ${delta})`}
        </div>
        <input
          type="range"
          min={10}
          max={90}
          value={freq}
          onChange={(e) => setFreq(Number(e.target.value))}
          style={{ width: '100%', accentColor: aligned ? '#10B981' : '#2EC4B6' }}
        />
      </div>
      <button
        disabled={!aligned}
        onClick={onSuccess}
        className="btn-teal font-display"
        style={{ width: '100%', padding: 12, borderRadius: 8, fontWeight: 700, cursor: aligned ? 'pointer' : 'not-allowed', opacity: aligned ? 1 : 0.45 }}
      >
        LOCK FREQUENCY
      </button>
    </div>
  );
};

const ServerDecryptMiniGame: React.FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const [sequence] = useState<number[]>(() =>
    Array.from({ length: 4 }, () => Math.floor(Math.random() * 4))
  );
  const [showingIdx, setShowingIdx] = useState<number | null>(0);
  const [inputIdx, setInputIdx] = useState(0);
  const [status, setStatus] = useState('MEMORIZE SIGNAL SEQUENCE...');

  useEffect(() => {
    let step = 0;
    const timer = setInterval(() => {
      if (step < sequence.length) {
        setShowingIdx(sequence[step]);
        step++;
      } else {
        setShowingIdx(null);
        setStatus('REPEAT SEQUENCE NOW');
        clearInterval(timer);
      }
    }, 550);
    return () => clearInterval(timer);
  }, [sequence]);

  const handlePad = (pad: number) => {
    if (showingIdx !== null) return;
    soundEngine.playUiClick();
    if (pad === sequence[inputIdx]) {
      const next = inputIdx + 1;
      setInputIdx(next);
      if (next >= sequence.length) {
        onSuccess();
      }
    } else {
      soundEngine.playTaskFail();
      setInputIdx(0);
      setStatus('SEQUENCE ERROR — RETRY!');
    }
  };

  return (
    <div>
      <div className="font-mono" style={{ fontSize: 12, color: '#F5A623', marginBottom: 12 }}>{status}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        {[0, 1, 2, 3].map((pad) => (
          <button
            key={pad}
            onClick={() => handlePad(pad)}
            className="font-mono"
            style={{
              height: 64,
              borderRadius: 8,
              border: '1px solid #2EC4B6',
              background: showingIdx === pad ? '#2EC4B6' : '#0B0F14',
              color: showingIdx === pad ? '#0B0F14' : '#2EC4B6',
              fontSize: 16,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            NODE 0{pad + 1}
          </button>
        ))}
      </div>
    </div>
  );
};

const KeycardSwipeMiniGame: React.FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const [pos, setPos] = useState(0);
  const [msg, setMsg] = useState('Slide card into the 65%-85% green reader zone.');

  const verify = (val: number) => {
    if (val >= 65 && val <= 85) {
      onSuccess();
    } else {
      soundEngine.playTaskFail();
      setMsg(val < 65 ? 'TOO SHORT — ALIGN TO GREEN ZONE' : 'OVERSHOT — ALIGN TO GREEN ZONE');
    }
  };

  return (
    <div>
      <div className="font-mono" style={{ fontSize: 12, color: '#94A3B8', marginBottom: 10 }}>{msg}</div>
      <div style={{ position: 'relative', height: 22, borderRadius: 6, background: '#0B0F14', border: '1px solid var(--border-steel)', marginBottom: 10 }}>
        <div style={{ position: 'absolute', left: '65%', width: '20%', top: 0, bottom: 0, background: 'rgba(16,185,129,0.35)', borderLeft: '2px solid #10B981', borderRight: '2px solid #10B981' }} />
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        style={{ width: '100%', accentColor: '#F5A623', marginBottom: 12 }}
      />
      <button onClick={() => verify(pos)} className="btn-gold font-display" style={{ width: '100%', padding: 11, borderRadius: 8, fontWeight: 700, cursor: 'pointer' }}>
        SCAN KEYCARD ({pos}%)
      </button>
    </div>
  );
};

const CryoPurgeMiniGame: React.FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const [pressure, setPressure] = useState(0);
  const [holding, setHolding] = useState(false);

  useEffect(() => {
    if (!holding) return;
    const t = setInterval(() => {
      setPressure((p) => {
        const next = Math.min(100, p + 4);
        if (next >= 100) onSuccess();
        return next;
      });
    }, 55);
    return () => clearInterval(t);
  }, [holding, onSuccess]);

  return (
    <div>
      <div className="font-mono" style={{ fontSize: 12, color: '#94A3B8', marginBottom: 10 }}>
        Hold valve button to purge coolant to 100%.
      </div>
      <div style={{ height: 18, borderRadius: 8, background: '#0B0F14', overflow: 'hidden', border: '1px solid var(--border-steel)', marginBottom: 14 }}>
        <div style={{ width: `${pressure}%`, height: '100%', background: 'linear-gradient(90deg, #2EC4B6, #F5A623)' }} />
      </div>
      <button
        onPointerDown={() => setHolding(true)}
        onPointerUp={() => setHolding(false)}
        onPointerLeave={() => setHolding(false)}
        className="btn-teal font-display"
        style={{ width: '100%', padding: 14, borderRadius: 8, fontWeight: 700, cursor: 'pointer' }}
      >
        HOLD TO PURGE ({pressure}%)
      </button>
    </div>
  );
};

const LaserGridMiniGame: React.FC<{ onSuccess: () => void }> = ({ onSuccess }) => {
  const [nodes, setNodes] = useState([false, false, false, false]);

  const toggle = (idx: number) => {
    soundEngine.playUiClick();
    const next = nodes.map((v, i) => (i === idx ? !v : v));
    setNodes(next);
    if (next.every(Boolean)) onSuccess();
  };

  return (
    <div>
      <div className="font-mono" style={{ fontSize: 12, color: '#94A3B8', marginBottom: 12 }}>
        Disable all 4 laser emitter relays to bypass the security grid.
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
        {nodes.map((off, idx) => (
          <button
            key={idx}
            onClick={() => toggle(idx)}
            className="font-mono"
            style={{
              height: 68,
              borderRadius: 8,
              border: `1px solid ${off ? '#10B981' : '#E63946'}`,
              background: off ? 'rgba(16,185,129,0.16)' : 'rgba(230,57,70,0.16)',
              color: off ? '#10B981' : '#FDA4AF',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            {off ? 'OFF' : 'ARMED'}
          </button>
        ))}
      </div>
    </div>
  );
};
