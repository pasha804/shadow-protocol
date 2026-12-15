import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Check,
  Copy,
  Crown,
  Dices,
  Layers,
  LogOut,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Zap
} from 'lucide-react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { unoSound } from '../../audio/unoSound';
import {
  RPS_CARDS,
  RPS_CARD_MAP,
  RPS_ELEMENT_META,
  RPS_RARITY_META,
  type RpsCard,
  type RpsElement,
  type RpsRarity
} from '../../data/rpsCards';
import {
  buildBalancedDeck,
  chooseSmartRpsBotCard,
  createRpsMatch,
  submitRpsRoundCard,
  type RpsClashResult,
  type RpsMatchState
} from '../../engine/rpsEngine';
import { supabase } from '../../network/supabaseClient';
import { SUIT_PALETTES, type PlayerProfile } from '../../types/uno';
import { AgentAvatar } from './ProfileModal';

interface RpsArenaProps {
  profile: PlayerProfile;
  onSwitchToUno: () => void;
  onRpsMatchComplete: (won: boolean, xpGained: number) => void;
}

const BOT_RIVALS = ['UCHIHA-AI', 'AKATSUKI-BOT', 'HOKAGE-AI', 'SENJU-BOT'];

function RpsVisualCard({
  card,
  selected = false,
  disabled = false,
  compact = false,
  onClick
}: {
  card: RpsCard;
  selected?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onClick?: () => void;
}) {
  const rMeta = RPS_RARITY_META[card.rarity];
  const eMeta = RPS_ELEMENT_META[card.element];
  const width = compact ? 132 : 164;
  const height = compact ? 190 : 236;

  return (
    <motion.button
      type="button"
      disabled={disabled || !onClick}
      onClick={onClick}
      whileHover={!disabled && onClick ? { y: -12, scale: 1.05, zIndex: 25 } : undefined}
      whileTap={!disabled && onClick ? { scale: 0.96 } : undefined}
      style={{
        width,
        height,
        borderRadius: 12,
        padding: 0,
        position: 'relative',
        overflow: 'hidden',
        border: selected ? `2.5px solid #F6CE6E` : `1.5px solid ${rMeta.hex}99`,
        boxShadow: selected
          ? `0 0 24px #F6CE6E99, 0 14px 28px rgba(0,0,0,0.75)`
          : `0 10px 22px rgba(0,0,0,0.65), 0 0 12px ${rMeta.glow}`,
        cursor: !disabled && onClick ? 'pointer' : 'default',
        background: '#0A0E14',
        flexShrink: 0,
        opacity: disabled ? 0.5 : 1,
        willChange: 'transform'
      }}
    >
      <img
        src={card.image}
        alt={card.name}
        loading="lazy"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block'
        }}
      />
      <div
        className="font-mono"
        style={{
          position: 'absolute',
          top: 5,
          left: 5,
          padding: '2px 6px',
          borderRadius: 999,
          background: 'rgba(6, 9, 13, 0.85)',
          border: `1px solid ${eMeta.hex}`,
          color: '#FAF8F2',
          fontSize: 9,
          fontWeight: 700
        }}
      >
        {eMeta.icon} {eMeta.label}
      </div>
      {selected && (
        <div
          style={{
            position: 'absolute',
            top: 5,
            right: 5,
            width: 22,
            height: 22,
            borderRadius: '50%',
            background: '#F6CE6E',
            color: '#090D12',
            display: 'grid',
            placeItems: 'center',
            boxShadow: '0 2px 8px rgba(0,0,0,0.7)'
          }}
        >
          <Check size={13} strokeWidth={3} />
        </div>
      )}
    </motion.button>
  );
}

export function RpsArena({ profile, onSwitchToUno, onRpsMatchComplete }: RpsArenaProps) {
  const [subTab, setSubTab] = useState<'arena' | 'vault'>('arena');
  const [deckIds, setDeckIds] = useState<string[]>(() => buildBalancedDeck().map((c) => c.id));
  const [match, setMatch] = useState<RpsMatchState | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [activeClash, setActiveClash] = useState<RpsClashResult | null>(null);
  const [clashing, setClashing] = useState(false);
  const [shaking, setShaking] = useState(false);

  // Vault filters
  const [rarityFilter, setRarityFilter] = useState<RpsRarity | 'all'>('all');
  const [elementFilter, setElementFilter] = useState<RpsElement | 'all'>('all');

  // 1v1 Online Room state (Supabase Realtime)
  const [onlineCode, setOnlineCode] = useState<string | null>(null);
  const [joinInput, setJoinInput] = useState('');
  const [onlineOpponent, setOnlineOpponent] = useState<{ id: string; name: string; deckIds: string[] } | null>(null);
  const [isRoomHost, setIsRoomHost] = useState(false);
  const [myLockedCardId, setMyLockedCardId] = useState<string | null>(null);
  const [rivalLockedCardId, setRivalLockedCardId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const rewardClaimedRef = useRef<string | null>(null);

  const deckCards = useMemo(
    () => deckIds.map((id) => RPS_CARD_MAP[id]).filter(Boolean),
    [deckIds]
  );

  const filteredVault = useMemo(() => {
    return RPS_CARDS.filter((c) => {
      if (rarityFilter !== 'all' && c.rarity !== rarityFilter) return false;
      if (elementFilter !== 'all' && c.element !== elementFilter) return false;
      return true;
    });
  }, [rarityFilter, elementFilter]);

  const disconnectOnline = () => {
    if (channelRef.current && supabase) {
      void channelRef.current.untrack();
      void supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
    setOnlineCode(null);
    setOnlineOpponent(null);
    setIsRoomHost(false);
    setMyLockedCardId(null);
    setRivalLockedCardId(null);
  };

  useEffect(() => () => disconnectOnline(), []);

  const connectRpsRoom = (code: string, hostFlag: boolean) => {
    if (!supabase) return;
    disconnectOnline();
    const clean = code.trim().toUpperCase();
    setOnlineCode(clean);
    setIsRoomHost(hostFlag);

    const ch = supabase.channel(`rps_clash_room:${clean}`, {
      config: { presence: { key: profile.id }, broadcast: { self: false } }
    });

    ch.on('presence', { event: 'sync' }, () => {
      const state = ch.presenceState();
      const peers: Array<{ id: string; name: string; deckIds: string[] }> = [];
      for (const list of Object.values(state)) {
        const first = (list as unknown as Array<{ id: string; name: string; deckIds: string[] }>)[0];
        if (first && first.id !== profile.id) peers.push(first);
      }
      setOnlineOpponent(peers[0] ?? null);
    })
      .on('broadcast', { event: 'rps_start' }, ({ payload }) => {
        if (!payload) return;
        const p = payload as { matchId: string; hostName: string; hostDeckIds: string[]; guestDeckIds: string[] };
        const myDeck = p.guestDeckIds.map((id) => RPS_CARD_MAP[id]).filter(Boolean);
        const oppDeck = p.hostDeckIds.map((id) => RPS_CARD_MAP[id]).filter(Boolean);
        rewardClaimedRef.current = null;
        setActiveClash(null);
        setMyLockedCardId(null);
        setRivalLockedCardId(null);
        setMatch(createRpsMatch(p.matchId, profile.codename, p.hostName, myDeck, oppDeck));
      })
      .on('broadcast', { event: 'rps_lock' }, ({ payload }) => {
        if (payload?.cardId) setRivalLockedCardId(payload.cardId as string);
      });

    ch.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await ch.track({ id: profile.id, name: profile.codename, deckIds });
      }
    });

    channelRef.current = ch;
  };

  const createOnlineRoom = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'R';
    for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
    connectRpsRoom(code, true);
  };

  const startOnlineMatch = () => {
    if (!onlineOpponent || !channelRef.current) return;
    const matchId = `rps_online_${Date.now()}`;
    const oppDeck = onlineOpponent.deckIds.map((id) => RPS_CARD_MAP[id]).filter(Boolean);
    channelRef.current.send({
      type: 'broadcast',
      event: 'rps_start',
      payload: {
        matchId,
        hostName: profile.codename,
        hostDeckIds: deckIds,
        guestDeckIds: onlineOpponent.deckIds
      }
    });
    rewardClaimedRef.current = null;
    setActiveClash(null);
    setMyLockedCardId(null);
    setRivalLockedCardId(null);
    setMatch(createRpsMatch(matchId, profile.codename, onlineOpponent.name, deckCards, oppDeck));
  };

  const startSoloMatch = () => {
    unoSound.unlock();
    unoSound.playWildChord();
    const botDeck = buildBalancedDeck();
    const botName = BOT_RIVALS[Math.floor(Math.random() * BOT_RIVALS.length)];
    rewardClaimedRef.current = null;
    setActiveClash(null);
    setSelectedCardId(null);
    setMyLockedCardId(null);
    setRivalLockedCardId(null);
    setMatch(createRpsMatch(`rps_solo_${Date.now()}`, profile.codename, botName, deckCards, botDeck));
  };

  // Resolve Online 1v1 clash once BOTH players lock their cards
  useEffect(() => {
    if (!onlineCode || !match || match.phase !== 'active') return;
    if (!myLockedCardId || !rivalLockedCardId) return;
    runClashAnimation(myLockedCardId, rivalLockedCardId);
    setMyLockedCardId(null);
    setRivalLockedCardId(null);
  }, [myLockedCardId, rivalLockedCardId]);

  const runClashAnimation = (p1Id: string, p2Id: string) => {
    if (!match) return;
    setClashing(true);
    unoSound.playDuelClang();
    const next = submitRpsRoundCard(match, p1Id, p2Id);
    const latest = next.history[next.history.length - 1];
    setActiveClash(latest);
    setSelectedCardId(null);
    setShaking(true);
    window.setTimeout(() => setShaking(false), 450);

    window.setTimeout(() => {
      setMatch(next);
      setClashing(false);
      if (next.phase === 'ended' && rewardClaimedRef.current !== next.matchId) {
        rewardClaimedRef.current = next.matchId;
        const won = next.winner === 'p1';
        if (won) unoSound.playVictoryFanfare();
        onRpsMatchComplete(won, won ? 115 : 45);
      }
    }, 1500);
  };

  const handleLockAndStrike = () => {
    if (!match || match.phase !== 'active' || !selectedCardId || clashing) return;
    unoSound.unlock();
    if (onlineCode && channelRef.current) {
      setMyLockedCardId(selectedCardId);
      channelRef.current.send({
        type: 'broadcast',
        event: 'rps_lock',
        payload: { cardId: selectedCardId }
      });
      return;
    }
    const botCard = chooseSmartRpsBotCard(match.p2Hand, match.p1Hand);
    runClashAnimation(selectedCardId, botCard.id);
  };

  const toggleVaultCard = (cardId: string) => {
    setDeckIds((prev) => {
      if (prev.includes(cardId)) {
        if (prev.length <= 1) return prev;
        return prev.filter((id) => id !== cardId);
      }
      if (prev.length >= 5) return [...prev.slice(1), cardId];
      return [...prev, cardId];
    });
  };

  const suitHex = SUIT_PALETTES[profile.suitColor]?.hex ?? '#E5B95C';

  // ==================== ACTIVE BATTLE ARENA VIEW ====================
  if (match) {
    const displayClash = activeClash ?? match.history[match.history.length - 1] ?? null;
    return (
      <div
        className={shaking ? 'animate-table-shake' : undefined}
        style={{
          width: '100%',
          height: '100%',
          overflowY: 'auto',
          background:
            'radial-gradient(ellipse at 50% 35%, rgba(225, 29, 72, 0.16) 0%, rgba(6, 9, 13, 0.96) 62%, #040609 100%)',
          display: 'flex',
          flexDirection: 'column',
          padding: '16px 22px 24px',
          gap: 16
        }}
      >
        {/* Top Battle HUD */}
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div className="brass-frame" style={{ padding: '8px 16px', borderRadius: 999, display: 'flex', alignItems: 'center', gap: 10 }}>
            <Swords size={16} color="#F6CE6E" />
            <span className="font-crest" style={{ fontSize: 13.5, fontWeight: 800, color: '#FAF8F2', letterSpacing: '0.08em' }}>
              SHINOBI RPS CLASH
            </span>
            <span className="font-mono" style={{ fontSize: 10.5, color: '#34D399' }}>
              • ROUND {match.round}/5
            </span>
          </div>

          {/* Best-of-5 Score Orbs */}
          <div className="brass-frame" style={{ padding: '8px 20px', borderRadius: 999, display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AgentAvatar avatarUrl={profile.avatarUrl} codename={match.p1Name} colorHex={suitHex} size={26} />
              <span className="font-display" style={{ fontWeight: 700, fontSize: 13, color: '#FDE68A' }}>{match.p1Name}</span>
              <div style={{ display: 'flex', gap: 4 }}>
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: '50%',
                      background: i < match.p1Score ? '#F6CE6E' : 'rgba(255,255,255,0.12)',
                      boxShadow: i < match.p1Score ? '0 0 10px #F6CE6E' : 'none'
                    }}
                  />
                ))}
              </div>
            </div>

            <span className="font-crest" style={{ fontSize: 14, fontWeight: 800, color: '#FB7185' }}>VS</span>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ display: 'flex', gap: 4 }}>
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: '50%',
                      background: i < match.p2Score ? '#E11D48' : 'rgba(255,255,255,0.12)',
                      boxShadow: i < match.p2Score ? '0 0 10px #E11D48' : 'none'
                    }}
                  />
                ))}
              </div>
              <span className="font-display" style={{ fontWeight: 700, fontSize: 13, color: '#FDA4AF' }}>{match.p2Name}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMatch(null)}
            className="velvet-glass font-mono"
            style={{
              padding: '8px 14px',
              borderRadius: 999,
              color: '#CBD5E1',
              fontSize: 11,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}
          >
            <LogOut size={14} /> EXIT ARENA
          </button>
        </header>

        {/* Opponent Face-Down Remaining Hand */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
          {match.p2Hand.map((c) => (
            <div
              key={c.id}
              style={{
                width: 58,
                height: 84,
                borderRadius: 8,
                background: 'linear-gradient(155deg, #27131B 0%, #090C11 100%)',
                border: '1.5px solid rgba(244, 63, 94, 0.5)',
                display: 'grid',
                placeItems: 'center',
                boxShadow: '0 6px 14px rgba(0,0,0,0.6)'
              }}
            >
              <Swords size={18} color="#FB7185" />
            </div>
          ))}
        </div>

        {/* Center Clash Stage */}
        <div
          className="brass-frame"
          style={{
            maxWidth: 920,
            width: '100%',
            margin: '0 auto',
            borderRadius: 20,
            padding: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
            minHeight: 280,
            justifyContent: 'center'
          }}
        >
          <div className="font-mono" style={{ fontSize: 10.5, color: '#9CA3AF', letterSpacing: '0.14em' }}>
            ✊ ROCK BEATS ✌️ SCISSORS • ✌️ SCISSORS BEATS ✋ PAPER • ✋ PAPER BEATS ✊ ROCK (+45% ELEMENT BONUS)
          </div>

          <AnimatePresence mode="wait">
            {displayClash ? (
              <motion.div
                key={`${displayClash.round}_${displayClash.p1Card.id}`}
                initial={{ scale: 0.88, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}
              >
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 28, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                    <RpsVisualCard card={displayClash.p1Card} selected={displayClash.winner === 'p1'} compact />
                    <span
                      className="font-mono"
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: displayClash.winner === 'p1' ? '#34D399' : '#FDA4AF'
                      }}
                    >
                      PWR {displayClash.p1EffectivePower.toLocaleString()} {displayClash.advantage === 'p1' ? '(1.45×)' : ''}
                    </span>
                  </div>

                  <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                    <Swords size={34} color="#F6CE6E" />
                    <div
                      className="font-crest"
                      style={{
                        fontSize: 18,
                        fontWeight: 800,
                        color:
                          displayClash.winner === 'p1'
                            ? '#34D399'
                            : displayClash.winner === 'p2'
                            ? '#FB7185'
                            : '#FDE68A'
                      }}
                    >
                      {displayClash.winner === 'p1'
                        ? 'YOU WIN ROUND!'
                        : displayClash.winner === 'p2'
                        ? `${match.p2Name} WINS!`
                        : 'DRAW!'}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                    <RpsVisualCard card={displayClash.p2Card} selected={displayClash.winner === 'p2'} compact />
                    <span
                      className="font-mono"
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: displayClash.winner === 'p2' ? '#34D399' : '#FDA4AF'
                      }}
                    >
                      PWR {displayClash.p2EffectivePower.toLocaleString()} {displayClash.advantage === 'p2' ? '(1.45×)' : ''}
                    </span>
                  </div>
                </div>

                <div
                  className="font-mono"
                  style={{
                    fontSize: 11.5,
                    color: '#FDE68A',
                    textAlign: 'center',
                    padding: '6px 14px',
                    borderRadius: 999,
                    background: 'rgba(6, 9, 13, 0.8)',
                    border: '1px solid rgba(229, 185, 92, 0.25)'
                  }}
                >
                  {displayClash.summary}
                </div>
              </motion.div>
            ) : (
              <div style={{ textAlign: 'center', padding: '26px 12px' }}>
                <Sparkles size={34} color="#F6CE6E" style={{ marginBottom: 8 }} />
                <div className="font-crest" style={{ fontSize: 22, fontWeight: 800, color: '#FAF8F2' }}>
                  SELECT YOUR SHINOBI CARD BELOW
                </div>
                <div className="font-mono" style={{ fontSize: 11.5, color: '#9CA3AF', marginTop: 4 }}>
                  Pick 1 card and press LOCK & STRIKE to trigger Round {match.round}!
                </div>
              </div>
            )}
          </AnimatePresence>

          {match.phase === 'ended' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, marginTop: 8 }}>
              <div className="font-crest" style={{ fontSize: 28, fontWeight: 800, color: match.winner === 'p1' ? '#F6CE6E' : '#FB7185' }}>
                {match.winner === 'p1'
                  ? '🏆 VICTORY! +115 XP EARNED'
                  : match.winner === 'p2'
                  ? `${match.p2Name} WON THE MATCH (+45 XP)`
                  : 'DRAW MATCH! (+45 XP)'}
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  onClick={onlineCode ? startOnlineMatch : startSoloMatch}
                  className="btn-gold font-display"
                  style={{ padding: '11px 22px', borderRadius: 10, fontSize: 15, fontWeight: 700, cursor: 'pointer' }}
                >
                  REMATCH NOW
                </button>
                <button
                  type="button"
                  onClick={() => setMatch(null)}
                  className="velvet-glass font-display"
                  style={{ padding: '11px 22px', borderRadius: 10, fontSize: 15, fontWeight: 700, color: '#FAF8F2', cursor: 'pointer' }}
                >
                  BACK TO DECK LOBBY
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Player Interactive 5-Card Hand + Lock Button */}
        {match.phase === 'active' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
              {match.p1Hand.map((card) => (
                <RpsVisualCard
                  key={card.id}
                  card={card}
                  selected={selectedCardId === card.id || myLockedCardId === card.id}
                  disabled={clashing || Boolean(myLockedCardId)}
                  compact
                  onClick={() => setSelectedCardId(card.id)}
                />
              ))}
            </div>

            <button
              type="button"
              disabled={!selectedCardId || clashing || Boolean(myLockedCardId)}
              onClick={handleLockAndStrike}
              className={selectedCardId && !myLockedCardId ? 'btn-gold font-crest' : 'velvet-glass font-crest'}
              style={{
                padding: '13px 34px',
                borderRadius: 999,
                fontSize: 16,
                fontWeight: 800,
                letterSpacing: '0.1em',
                color: selectedCardId && !myLockedCardId ? '#090D12' : '#9CA3AF',
                cursor: selectedCardId && !myLockedCardId ? 'pointer' : 'default',
                opacity: selectedCardId && !myLockedCardId ? 1 : 0.55
              }}
            >
              {myLockedCardId
                ? 'LOCKED! WAITING FOR OPPONENT...'
                : clashing
                ? 'CLASHING...'
                : '⚔️ LOCK & STRIKE'}
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== RPS HUB & 59-CARD VAULT ====================
  return (
    <div
      className="lounge-backdrop"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto'
      }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 24px',
          borderBottom: '1px solid rgba(229, 185, 92, 0.16)',
          background: 'rgba(6, 9, 13, 0.94)',
          flexWrap: 'wrap',
          gap: 12
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: 'linear-gradient(135deg, #E11D48, #F59E0B)',
              display: 'grid',
              placeItems: 'center',
              color: '#090D12'
            }}
          >
            <Swords size={22} />
          </div>
          <div>
            <div className="font-crest" style={{ fontSize: 19, fontWeight: 800, color: '#F6CE6E', letterSpacing: '0.08em' }}>
              SHINOBI CLASH: RPS TCG
            </div>
            <div className="font-mono" style={{ fontSize: 10, color: '#34D399', letterSpacing: '0.16em' }}>
              59 COLLECTIBLE CARDS • SOLO & 1v1 ONLINE
            </div>
          </div>
        </div>

        {/* Game Switcher + Sub Tabs */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            onClick={onSwitchToUno}
            className="velvet-glass font-display"
            style={{
              padding: '8px 15px',
              borderRadius: 999,
              color: '#FDE68A',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            ← SWITCH TO UNO ROYALE
          </button>

          <button
            type="button"
            onClick={() => setSubTab('arena')}
            className={subTab === 'arena' ? 'btn-gold font-display' : 'velvet-glass font-display'}
            style={{
              padding: '8px 16px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 700,
              color: subTab === 'arena' ? '#090D12' : '#CBD5E1',
              cursor: 'pointer'
            }}
          >
            BATTLE ARENA
          </button>

          <button
            type="button"
            onClick={() => setSubTab('vault')}
            className={subTab === 'vault' ? 'btn-gold font-display' : 'velvet-glass font-display'}
            style={{
              padding: '8px 16px',
              borderRadius: 999,
              fontSize: 12,
              fontWeight: 700,
              color: subTab === 'vault' ? '#090D12' : '#CBD5E1',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}
          >
            <Layers size={14} /> 59-CARD VAULT ({deckIds.length}/5)
          </button>
        </div>
      </header>

      <main style={{ flex: 1, padding: '22px 28px', maxWidth: 1340, width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        {subTab === 'arena' ? (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 24, alignItems: 'center' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <h1 className="font-crest" style={{ margin: 0, fontSize: 'clamp(28px, 3.6vw, 42px)', color: '#FAF8F2', lineHeight: 1.08 }}>
                  ROCK. PAPER. <span style={{ color: '#F6CE6E' }}>SHINOBI.</span>
                </h1>
                <p style={{ margin: 0, color: '#CBD5E1', fontSize: 13.5, lineHeight: 1.55 }}>
                  Build a 5-card squad from all <strong>59 Mythic, Legendary, Rare, Uncommon & Common</strong> cards. Outplay your rival’s element for a massive <strong>1.45× Power Strike</strong>!
                </p>

                <button
                  type="button"
                  onClick={startSoloMatch}
                  className="btn-gold"
                  style={{
                    padding: '16px 22px',
                    borderRadius: 14,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <div>
                    <div className="font-display" style={{ fontSize: 21, fontWeight: 700 }}>
                      START SOLO CLASH (BO5)
                    </div>
                    <div className="font-mono" style={{ fontSize: 10.5, opacity: 0.85 }}>
                      INSTANT 5-ROUND BATTLE VS TACTICAL AI • EARN SHARED XP
                    </div>
                  </div>
                  <Zap size={24} />
                </button>

                {/* 1v1 Online Friends Room */}
                {onlineCode ? (
                  <div className="brass-frame" style={{ padding: 16, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div className="font-mono" style={{ fontSize: 10, color: '#34D399' }}>1v1 ONLINE RPS ROOM</div>
                        <div className="font-display" style={{ fontSize: 26, fontWeight: 700, color: '#F6CE6E', letterSpacing: '0.14em' }}>
                          {onlineCode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(onlineCode);
                          setCopied(true);
                          window.setTimeout(() => setCopied(false), 1600);
                        }}
                        className="font-mono"
                        style={{
                          padding: '7px 12px',
                          borderRadius: 999,
                          border: '1px solid rgba(52,211,153,0.45)',
                          background: 'rgba(16,185,129,0.16)',
                          color: '#6EE7B7',
                          fontSize: 10.5,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 5
                        }}
                      >
                        <Copy size={13} /> {copied ? 'COPIED!' : 'COPY CODE'}
                      </button>
                    </div>
                    <div className="font-mono" style={{ fontSize: 11, color: '#CBD5E1' }}>
                      {onlineOpponent
                        ? `OPPONENT CONNECTED: ${onlineOpponent.name} — READY TO CLASH!`
                        : 'Share this room code with a friend to start 1v1 Clash...'}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {isRoomHost && (
                        <button
                          type="button"
                          disabled={!onlineOpponent}
                          onClick={startOnlineMatch}
                          className="btn-emerald font-display"
                          style={{
                            flex: 1,
                            padding: '10px 14px',
                            borderRadius: 10,
                            fontSize: 14,
                            fontWeight: 700,
                            opacity: onlineOpponent ? 1 : 0.45,
                            cursor: onlineOpponent ? 'pointer' : 'not-allowed'
                          }}
                        >
                          LAUNCH 1v1 CLASH
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={disconnectOnline}
                        className="font-mono"
                        style={{
                          padding: '10px 14px',
                          borderRadius: 10,
                          border: '1px solid rgba(255,255,255,0.14)',
                          background: 'transparent',
                          color: '#9CA3AF',
                          fontSize: 11,
                          cursor: 'pointer'
                        }}
                      >
                        LEAVE
                      </button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 10 }}>
                    <button
                      type="button"
                      onClick={createOnlineRoom}
                      className="btn-emerald"
                      style={{
                        padding: '13px 16px',
                        borderRadius: 12,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      <div>
                        <div className="font-display" style={{ fontSize: 16, fontWeight: 700 }}>CREATE 1v1 ROOM</div>
                        <div className="font-mono" style={{ fontSize: 10, opacity: 0.85 }}>PLAY WITH FRIENDS</div>
                      </div>
                      <Users size={20} />
                    </button>

                    <div className="velvet-glass" style={{ padding: 6, borderRadius: 12, display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input
                        value={joinInput}
                        maxLength={8}
                        onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                        placeholder="CODE"
                        className="font-mono"
                        style={{
                          width: '100%',
                          minWidth: 0,
                          background: 'transparent',
                          border: 'none',
                          padding: '7px 8px',
                          color: '#FAF8F2',
                          fontSize: 13,
                          outline: 'none'
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => joinInput.trim() && connectRpsRoom(joinInput, false)}
                        className="font-display"
                        style={{
                          padding: '9px 12px',
                          borderRadius: 8,
                          border: '1px solid rgba(229,185,92,0.4)',
                          background: 'rgba(229,185,92,0.15)',
                          color: '#FDE68A',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        JOIN
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Active 5-Card Battle Deck Preview */}
              <div className="brass-frame" style={{ padding: 18, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <div className="font-crest" style={{ fontSize: 16, fontWeight: 800, color: '#F6CE6E', display: 'flex', alignItems: 'center', gap: 7 }}>
                      <Crown size={16} /> YOUR 5-CARD BATTLE SQUAD
                    </div>
                    <div className="font-mono" style={{ fontSize: 10, color: '#9CA3AF' }}>
                      TOTAL POWER: {deckCards.reduce((s, c) => s + c.power, 0).toLocaleString()}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 7 }}>
                    <button
                      type="button"
                      onClick={() => setDeckIds(buildBalancedDeck().map((c) => c.id))}
                      className="velvet-glass font-mono"
                      style={{
                        padding: '6px 11px',
                        borderRadius: 999,
                        color: '#6EE7B7',
                        fontSize: 10,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5
                      }}
                    >
                      <Dices size={13} /> AUTO-DRAFT
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubTab('vault')}
                      className="velvet-glass font-mono"
                      style={{
                        padding: '6px 11px',
                        borderRadius: 999,
                        color: '#FDE68A',
                        fontSize: 10,
                        cursor: 'pointer'
                      }}
                    >
                      CUSTOMIZE →
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                  {deckCards.map((card) => (
                    <RpsVisualCard key={card.id} card={card} compact onClick={() => setSubTab('vault')} />
                  ))}
                </div>
              </div>
            </div>
          </>
        ) : (
          /* 59-CARD VAULT & CUSTOM DECK BUILDER */
          <div className="brass-frame" style={{ padding: 20, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div className="font-crest" style={{ fontSize: 20, fontWeight: 800, color: '#F6CE6E', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Shield size={19} /> SHINOBI CARD VAULT (59 CARDS)
                </div>
                <div className="font-mono" style={{ fontSize: 10.5, color: '#6EE7B7' }}>
                  SELECT ANY 5 CARDS FOR YOUR BATTLE SQUAD ({deckIds.length}/5 EQUIPPED)
                </div>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(['all', 'mythic', 'legendary', 'rare', 'uncommon', 'common'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRarityFilter(r)}
                    className="font-mono"
                    style={{
                      padding: '5px 10px',
                      borderRadius: 999,
                      border: rarityFilter === r ? '1px solid #F6CE6E' : '1px solid rgba(255,255,255,0.1)',
                      background: rarityFilter === r ? 'rgba(229,185,92,0.2)' : 'rgba(6,9,13,0.7)',
                      color: rarityFilter === r ? '#FDE68A' : '#9CA3AF',
                      fontSize: 10,
                      cursor: 'pointer'
                    }}
                  >
                    {r.toUpperCase()}
                  </button>
                ))}
                {(['all', 'rock', 'paper', 'scissors'] as const).map((el) => (
                  <button
                    key={el}
                    type="button"
                    onClick={() => setElementFilter(el)}
                    className="font-mono"
                    style={{
                      padding: '5px 10px',
                      borderRadius: 999,
                      border: elementFilter === el ? '1px solid #34D399' : '1px solid rgba(255,255,255,0.1)',
                      background: elementFilter === el ? 'rgba(16,185,129,0.2)' : 'rgba(6,9,13,0.7)',
                      color: elementFilter === el ? '#6EE7B7' : '#9CA3AF',
                      fontSize: 10,
                      cursor: 'pointer'
                    }}
                  >
                    {el === 'all' ? 'ALL TYPES' : `${RPS_ELEMENT_META[el].icon} ${el.toUpperCase()}`}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSubTab('arena')}
                  className="btn-gold font-display"
                  style={{ padding: '5px 14px', borderRadius: 999, fontSize: 11.5, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}
                >
                  <Trophy size={13} /> READY TO BATTLE
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(146px, 1fr))', gap: 14, justifyItems: 'center' }}>
              {filteredVault.map((card) => (
                <RpsVisualCard
                  key={card.id}
                  card={card}
                  selected={deckIds.includes(card.id)}
                  compact
                  onClick={() => toggleVaultCard(card.id)}
                />
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
