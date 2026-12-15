import { useRef, useState, type ChangeEvent } from 'react';
import { motion } from 'motion/react';
import { Camera, Check, Crown, Flame, Shield, Sparkles, Swords, Trash2, Trophy, X } from 'lucide-react';
import { getLevelProgress } from '../../engine/progression';
import { sanitizeCodename, shouldShowPlayableHints } from '../../engine/unoRules';
import {
  SUIT_PALETTES,
  type CardBackStyle,
  type PlayerProfile,
  type SuitColor
} from '../../types/uno';
import { UnoCard } from './UnoCard';

export const PRESET_AVATARS = [
  { id: 'preset:crown', label: 'CROWN', bg: 'linear-gradient(135deg, #D99B26, #78350F)', color: '#FEF3C7' },
  { id: 'preset:sword', label: 'DUELIST', bg: 'linear-gradient(135deg, #E11D48, #4C0519)', color: '#FFE4E6' },
  { id: 'preset:flame', label: 'EMBER', bg: 'linear-gradient(135deg, #F97316, #7C2D12)', color: '#FFEDD5' },
  { id: 'preset:shield', label: 'ROYAL', bg: 'linear-gradient(135deg, #10B981, #064E3B)', color: '#D1FAE5' },
  { id: 'preset:spark', label: 'ORACLE', bg: 'linear-gradient(135deg, #2563EB, #1E3A8A)', color: '#DBEAFE' },
  { id: 'preset:trophy', label: 'VIP', bg: 'linear-gradient(135deg, #8B5CF6, #3B0764)', color: '#EDE9FE' }
] as const;

const CARD_BACKS: Array<{ id: CardBackStyle; label: string }> = [
  { id: 'gold', label: 'GOLD ROYALE' },
  { id: 'carbon', label: 'OBSIDIAN' },
  { id: 'crimson', label: 'CRIMSON' },
  { id: 'cobalt', label: 'COBALT' }
];

export function AgentAvatar({
  avatarUrl,
  codename,
  colorHex,
  size = 36
}: {
  avatarUrl?: string;
  codename: string;
  colorHex: string;
  size?: number;
}) {
  const initial = codename.replace(/^BOT-/, '').slice(0, 1).toUpperCase() || 'A';

  if (avatarUrl && avatarUrl.startsWith('data:image/')) {
    return (
      <img
        src={avatarUrl}
        alt={codename}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          objectFit: 'cover',
          display: 'block',
          border: `1.5px solid ${colorHex}`
        }}
      />
    );
  }

  const preset = PRESET_AVATARS.find((p) => p.id === avatarUrl);
  if (preset) {
    const iconSize = Math.max(13, Math.round(size * 0.48));
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          background: preset.bg,
          color: preset.color,
          display: 'grid',
          placeItems: 'center',
          border: `1.5px solid ${colorHex}`,
          flexShrink: 0
        }}
      >
        {preset.id === 'preset:crown' && <Crown size={iconSize} />}
        {preset.id === 'preset:sword' && <Swords size={iconSize} />}
        {preset.id === 'preset:flame' && <Flame size={iconSize} />}
        {preset.id === 'preset:shield' && <Shield size={iconSize} />}
        {preset.id === 'preset:spark' && <Sparkles size={iconSize} />}
        {preset.id === 'preset:trophy' && <Trophy size={iconSize} />}
      </div>
    );
  }

  return (
    <div
      className="font-crest"
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: 'rgba(6, 9, 13, 0.92)',
        border: `1.5px solid ${colorHex}`,
        color: colorHex,
        display: 'grid',
        placeItems: 'center',
        fontSize: Math.max(12, Math.round(size * 0.42)),
        fontWeight: 800,
        flexShrink: 0
      }}
    >
      {initial}
    </div>
  );
}

interface ProfileModalProps {
  profile: PlayerProfile;
  onSave: (patch: Partial<PlayerProfile>) => void;
  onClose: () => void;
}

export function ProfileModal({ profile, onSave, onClose }: ProfileModalProps) {
  const [nameDraft, setNameDraft] = useState(profile.codename);
  const [suitColor, setSuitColor] = useState<SuitColor>(profile.suitColor);
  const [cardBack, setCardBack] = useState<CardBackStyle>(profile.cardBack);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(profile.avatarUrl);
  const [hintsDisabled, setHintsDisabled] = useState<boolean>(Boolean(profile.hintsDisabled));
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const levelInfo = getLevelProgress(profile.xp);
  const hintsActive = shouldShowPlayableHints(levelInfo.level, hintsDisabled);
  const winRate =
    profile.matchesPlayed > 0 ? Math.round((profile.wins / profile.matchesPlayed) * 100) : 0;

  const handlePhotoSelect = (e: ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid PNG, JPG, or WebP image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const compressed = canvas.toDataURL('image/jpeg', 0.78);
        setAvatarUrl(compressed);
      };
      img.onerror = () => setUploadError('Could not read that image file.');
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = () => {
    const cleanName = sanitizeCodename(nameDraft, profile.codename);
    setNameDraft(cleanName);
    onSave({
      codename: cleanName,
      suitColor,
      cardBack,
      avatarUrl,
      hintsDisabled
    });
    setSavedNotice(true);
    window.setTimeout(() => {
      setSavedNotice(false);
      onClose();
    }, 500);
  };

  const activePalette = SUIT_PALETTES[suitColor] ?? SUIT_PALETTES.gold;

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (e.key === 'Backspace' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
        }
        e.stopPropagation();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 75,
        background: 'rgba(4, 6, 9, 0.86)',
        display: 'grid',
        placeItems: 'center',
        padding: 16
      }}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="brass-frame"
        style={{
          width: '100%',
          maxWidth: 560,
          maxHeight: '92vh',
          overflowY: 'auto',
          borderRadius: 20,
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 18
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div className="font-crest" style={{ fontSize: 20, fontWeight: 800, color: '#F6CE6E' }}>
              AGENT PROFILE & IDENTITY
            </div>
            <div className="font-mono" style={{ fontSize: 10, color: '#34D399', letterSpacing: '0.16em' }}>
              LVL {levelInfo.level} • {levelInfo.rankTitle} • {profile.xp} XP
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="velvet-glass"
            aria-label="Close Profile"
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              color: '#9CA3AF',
              cursor: 'pointer'
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Avatar Upload + Preset Crests */}
        <div
          className="velvet-glass"
          style={{
            padding: 16,
            borderRadius: 14,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 16
          }}
        >
          <div style={{ position: 'relative' }}>
            <AgentAvatar
              avatarUrl={avatarUrl}
              codename={nameDraft || profile.codename}
              colorHex={activePalette.hex}
              size={72}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Upload Profile Photo"
              className="btn-gold"
              style={{
                position: 'absolute',
                bottom: -4,
                right: -4,
                width: 28,
                height: 28,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer'
              }}
            >
              <Camera size={14} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoSelect}
              style={{ display: 'none' }}
            />
          </div>

          <div style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="btn-emerald font-mono"
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  fontSize: 10.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                <Camera size={13} />
                UPLOAD PHOTO
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl(undefined)}
                  className="font-mono"
                  style={{
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: '1px solid rgba(255,255,255,0.12)',
                    background: 'transparent',
                    color: '#FDA4AF',
                    fontSize: 10.5,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5
                  }}
                >
                  <Trash2 size={12} />
                  RESET
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', alignItems: 'center' }}>
              {PRESET_AVATARS.map((preset) => {
                const selected = avatarUrl === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.label}
                    onClick={() => setAvatarUrl(preset.id)}
                    style={{
                      padding: 2,
                      borderRadius: '50%',
                      border: selected ? '2px solid #F6CE6E' : '1px solid transparent',
                      background: 'transparent',
                      cursor: 'pointer'
                    }}
                  >
                    <AgentAvatar
                      avatarUrl={preset.id}
                      codename={preset.label}
                      colorHex={activePalette.hex}
                      size={30}
                    />
                  </button>
                );
              })}
            </div>
            {uploadError && (
              <div className="font-mono" style={{ fontSize: 10.5, color: '#FDA4AF' }}>
                {uploadError}
              </div>
            )}
          </div>
        </div>

        {/* Safe Codename Editor */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label
            htmlFor="profile-codename-input"
            className="font-mono"
            style={{ fontSize: 10.5, color: '#9CA3AF', letterSpacing: '0.14em' }}
          >
            AGENT CODENAME (2–14 CHARACTERS)
          </label>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input
              id="profile-codename-input"
              type="text"
              autoComplete="off"
              value={nameDraft}
              maxLength={14}
              onChange={(e) => setNameDraft(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') handleSave();
              }}
              placeholder="ENTER CODENAME"
              className="font-display"
              style={{
                width: '100%',
                padding: '11px 38px 11px 14px',
                borderRadius: 12,
                background: 'rgba(6, 9, 13, 0.85)',
                border: '1px solid rgba(229, 185, 92, 0.35)',
                color: '#FAF8F2',
                fontSize: 16,
                fontWeight: 700,
                letterSpacing: '0.08em',
                outline: 'none'
              }}
            />
            {nameDraft.length > 0 && (
              <button
                type="button"
                onClick={() => setNameDraft('')}
                title="Clear Codename"
                style={{
                  position: 'absolute',
                  right: 10,
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  border: 'none',
                  background: 'rgba(255,255,255,0.1)',
                  color: '#CBD5E1',
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        {/* Seat Color & Card Back */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="font-mono" style={{ fontSize: 10.5, color: '#9CA3AF', letterSpacing: '0.14em' }}>
              SEAT CREST COLOR & DECK SLEEVE
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              {Object.values(SUIT_PALETTES).map((pal) => {
                const active = suitColor === pal.id;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    title={pal.label}
                    onClick={() => setSuitColor(pal.id)}
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: '50%',
                      background: pal.hex,
                      border: active ? '2px solid #FAF8F2' : '1px solid rgba(0,0,0,0.6)',
                      cursor: 'pointer'
                    }}
                  />
                );
              })}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
            {CARD_BACKS.map((cb) => {
              const active = cardBack === cb.id;
              return (
                <button
                  key={cb.id}
                  type="button"
                  onClick={() => setCardBack(cb.id)}
                  className="font-mono"
                  style={{
                    padding: '8px 4px',
                    borderRadius: 10,
                    border: active ? '1.5px solid #E5B95C' : '1px solid rgba(255,255,255,0.08)',
                    background: active ? 'rgba(229,185,92,0.14)' : 'rgba(6,9,13,0.65)',
                    color: active ? '#FDE68A' : '#9CA3AF',
                    fontSize: 9.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6
                  }}
                >
                  <UnoCard faceDown cardBack={cb.id} size="xs" />
                  <span>{cb.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Hints Mode & Career Stats */}
        <div
          className="velvet-glass"
          style={{
            padding: '12px 14px',
            borderRadius: 12,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10
          }}
        >
          <div>
            <div className="font-display" style={{ fontSize: 13, fontWeight: 700, color: '#F6CE6E' }}>
              PLAYABLE CARD HINTS
            </div>
            <div className="font-mono" style={{ fontSize: 10, color: '#9CA3AF', marginTop: 2 }}>
              {levelInfo.level > 2
                ? 'PRO MODE (LVL 3+): Hints are permanently disabled for true skill play.'
                : 'BEGINNER MODE (LVL 1–2): Auto-disables once you reach Level 3.'}
            </div>
          </div>
          {levelInfo.level <= 2 ? (
            <button
              type="button"
              onClick={() => setHintsDisabled((v) => !v)}
              className="font-mono"
              style={{
                padding: '6px 12px',
                borderRadius: 999,
                border: hintsActive ? '1px solid #34D399' : '1px solid rgba(255,255,255,0.16)',
                background: hintsActive ? 'rgba(16,185,129,0.16)' : 'rgba(6,9,13,0.7)',
                color: hintsActive ? '#6EE7B7' : '#9CA3AF',
                fontSize: 10.5,
                fontWeight: 700,
                cursor: 'pointer',
                flexShrink: 0
              }}
            >
              {hintsActive ? 'HINTS ON' : 'HINTS OFF'}
            </button>
          ) : (
            <span
              className="font-mono"
              style={{
                padding: '5px 10px',
                borderRadius: 999,
                background: 'rgba(229, 185, 92, 0.14)',
                border: '1px solid rgba(229, 185, 92, 0.4)',
                color: '#FDE68A',
                fontSize: 10,
                fontWeight: 700,
                flexShrink: 0
              }}
            >
              PRO LOCKED
            </span>
          )}
        </div>

        {/* Career Telemetry */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {[
            ['MATCHES', profile.matchesPlayed],
            ['WINS', profile.wins],
            ['WIN RATE', `${winRate}%`],
            ['UNO CALLS', profile.unoCalls]
          ].map(([label, val]) => (
            <div
              key={label}
              style={{
                padding: '10px 8px',
                borderRadius: 10,
                background: 'rgba(6, 9, 13, 0.78)',
                border: '1px solid rgba(255,255,255,0.08)',
                textAlign: 'center'
              }}
            >
              <div className="font-mono" style={{ fontSize: 9.5, color: '#9CA3AF' }}>
                {label}
              </div>
              <div className="font-display" style={{ fontSize: 17, fontWeight: 700, color: '#F6CE6E', marginTop: 2 }}>
                {val}
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button
            type="button"
            onClick={onClose}
            className="font-mono"
            style={{
              padding: '10px 16px',
              borderRadius: 10,
              border: '1px solid rgba(255,255,255,0.14)',
              background: 'transparent',
              color: '#9CA3AF',
              fontSize: 12,
              cursor: 'pointer'
            }}
          >
            CANCEL
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="btn-gold font-display"
            style={{
              padding: '10px 22px',
              borderRadius: 10,
              fontSize: 14,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}
          >
            <Check size={16} />
            {savedNotice ? 'SAVED!' : 'SAVE PROFILE'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
