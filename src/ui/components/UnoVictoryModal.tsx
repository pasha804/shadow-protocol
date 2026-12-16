import { motion } from 'motion/react';
import { Crown, Sparkles, Trophy } from 'lucide-react';
import { getLevelProgress } from '../../engine/progression';
import { SUIT_PALETTES, type UnoMatchState } from '../../types/uno';

interface UnoVictoryModalProps {
  matchState: UnoMatchState;
  localId: string;
  xpEarned: number;
  coinsEarned: number;
  totalXpAfter: number;
  leveledUp: boolean;
  isHost: boolean;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
}

export function UnoVictoryModal({
  matchState,
  localId,
  xpEarned,
  coinsEarned,
  totalXpAfter,
  leveledUp,
  isHost,
  onPlayAgain,
  onReturnLobby
}: UnoVictoryModalProps) {
  const winner = matchState.winnerId ? matchState.players[matchState.winnerId] : null;
  const didWin = matchState.winnerId === localId;
  const lvl = getLevelProgress(totalXpAfter);
  const finishOrder = matchState.finishOrder ?? [];
  const ranked = [
    ...finishOrder.map((id) => matchState.players[id]).filter(Boolean),
    ...Object.values(matchState.players)
      .filter((p) => !finishOrder.includes(p.id))
      .sort((a, b) => a.cardCount - b.cardCount)
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 65,
        background: 'rgba(6, 9, 13, 0.9)',
        display: 'grid',
        placeItems: 'center',
        padding: 16
      }}
    >
      <motion.div
        initial={{ scale: 0.82, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 24 }}
        className="brass-frame"
        style={{
          width: '100%',
          maxWidth: 620,
          borderRadius: 20,
          padding: 28,
          borderColor: didWin ? '#E5B95C' : 'rgba(229, 185, 92, 0.28)',
          textAlign: 'center'
        }}
      >
        <div
          className="font-mono"
          style={{
            fontSize: 11,
            letterSpacing: '0.24em',
            color: didWin ? '#34D399' : '#FB7185',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 6
          }}
        >
          <Crown size={15} />
          {didWin ? 'ROYALE VICTORY' : 'ROUND CONCLUDED'}
        </div>

        <div
          className="font-crest"
          style={{
            fontSize: 'clamp(28px, 5vw, 40px)',
            fontWeight: 800,
            color: '#F6CE6E',
            marginTop: 6
          }}
        >
          {winner ? `${winner.codename} WINS!` : 'MATCH COMPLETE'}
        </div>
        <p style={{ color: '#94A3B8', fontSize: 13, marginTop: 4, marginBottom: 18 }}>
          {matchState.winReason}
        </p>

        {/* Agent Level Progression Card */}
        <div
          style={{
            background: '#080C10',
            borderRadius: 12,
            border: leveledUp ? '1px solid #F59E0B' : '1px solid var(--border-steel)',
            padding: 14,
            marginBottom: 18,
            textAlign: 'left'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Trophy size={18} color="#F59E0B" />
              <span className="font-display" style={{ fontWeight: 700, fontSize: 15 }}>
                LVL {lvl.level} // {lvl.rankTitle}
              </span>
              {leveledUp && (
                <span
                  className="font-mono"
                  style={{
                    fontSize: 10,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: 'rgba(245, 158, 11, 0.2)',
                    color: '#FDE68A',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4
                  }}
                >
                  <Sparkles size={11} /> LEVEL UP!
                </span>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="font-mono" style={{ fontSize: 12, color: '#FDE68A', fontWeight: 700 }}>
                +{coinsEarned} 🪙
              </span>
              <span className="font-mono" style={{ fontSize: 12, color: '#34D399', fontWeight: 700 }}>
                +{xpEarned} XP
              </span>
            </div>
          </div>

          <div
            style={{
              height: 10,
              borderRadius: 999,
              background: '#172130',
              overflow: 'hidden',
              marginBottom: 6
            }}
          >
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${lvl.progressPct}%` }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
              style={{
                height: '100%',
                background: 'linear-gradient(90deg, #10B981, #F59E0B)'
              }}
            />
          </div>
          <div className="font-mono" style={{ fontSize: 10, color: '#94A3B8' }}>
            {lvl.currentXp} / {lvl.nextLevelXp} XP to Level {lvl.level + 1}
          </div>
        </div>

        {/* Standings */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
            gap: 10,
            marginBottom: 20
          }}
        >
          {ranked.map((p, idx) => (
            <div
              key={p.id}
              style={{
                padding: 10,
                borderRadius: 10,
                background: '#080C10',
                border: `1px solid ${idx === 0 ? '#F59E0B' : 'var(--border-steel)'}`
              }}
            >
              <div className="font-mono" style={{ fontSize: 10, color: idx === 0 ? '#F6CE6E' : idx === 1 ? '#E2E8F0' : idx === 2 ? '#F59E0B' : '#94A3B8', fontWeight: 700 }}>
                {idx === 0 ? '🥇 1ST' : idx === 1 ? '🥈 2ND' : idx === 2 ? '🥉 3RD' : `#${idx + 1}TH`} • LVL {p.level}
              </div>
              <div
                className="font-display"
                style={{
                  fontWeight: 700,
                  fontSize: 14,
                  color: SUIT_PALETTES[p.avatarColor]?.hex ?? '#F8FAFC',
                  marginTop: 2
                }}
              >
                {p.codename}
              </div>
              <div className="font-mono" style={{ fontSize: 11, color: '#CBD5E1', marginTop: 4 }}>
                {p.cardCount === 0 ? (idx === 0 ? 'CHAMPION' : `FINISHED #${idx + 1}`) : `${p.cardCount} CARDS LEFT`}
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          {(matchState.mode === 'solo' || isHost) && (
            <button
              type="button"
              onClick={onPlayAgain}
              className="btn-gold font-display"
              style={{ padding: '12px 24px', borderRadius: 10, fontSize: 16, fontWeight: 700, cursor: 'pointer' }}
            >
              REMATCH NOW
            </button>
          )}
          <button
            type="button"
            onClick={onReturnLobby}
            className="velvet-glass font-display"
            style={{
              padding: '12px 24px',
              borderRadius: 10,
              color: '#FAF8F2',
              fontSize: 16,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            RETURN TO LOBBY
          </button>
        </div>
      </motion.div>
    </div>
  );
}
