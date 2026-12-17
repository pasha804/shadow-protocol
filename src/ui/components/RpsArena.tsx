import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Coins,
  Copy,
  Crown,
  Dices,
  Flame,
  Gift,
  Layers,
  LogOut,
  PackageOpen,
  Sparkles,
  Swords,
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
  calculateMatchCoins,
  chooseSmartRpsBotCard,
  createRpsMatch,
  openShinobiPack,
  SHINOBI_PACK_COST,
  submitRpsRoundCard,
  type RpsClashResult,
  type RpsMatchState
} from '../../engine/rpsEngine';
import { supabase } from '../../network/supabaseClient';
import { SUIT_PALETTES, type PlayerProfile } from '../../types/uno';
import { useViewport } from '../hooks/useViewport';
import { AgentAvatar } from './ProfileModal';

interface RpsArenaProps {
  profile: PlayerProfile;
  initialSubTab?: 'arena' | 'vault' | 'packs';
  onSwitchToUno: () => void;
  onRpsMatchComplete: (won: boolean, xpGained: number, coinsGained: number) => void;
  onOpenPackCommit: (pulledIds: string[], cost: number) => void;
  onClaimBonusCoins: (amount: number) => void;
}

const BOT_RIVALS = ['UCHIHA-AI', 'AKATSUKI-BOT', 'HOKAGE-AI', 'SENJU-BOT'];

function RpsVisualCard({
  card,
  selected = false,
  disabled = false,
  size = 'md',
  eager = false,
  defeated = false,
  onClick
}: {
  card: RpsCard;
  selected?: boolean;
  disabled?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  eager?: boolean;
  defeated?: boolean;
  onClick?: () => void;
}) {
  const rMeta = RPS_RARITY_META[card.rarity];
  const eMeta = RPS_ELEMENT_META[card.element];
  const width = size === 'xs' ? 88 : size === 'sm' ? 104 : size === 'md' ? 132 : 158;
  const height = size === 'xs' ? 126 : size === 'sm' ? 150 : size === 'md' ? 190 : 228;

  return (
    <motion.button
      type="button"
      disabled={disabled || !onClick}
      onClick={onClick}
      whileHover={!disabled && onClick ? { y: -10, scale: 1.04, zIndex: 25 } : undefined}
      whileTap={!disabled && onClick ? { scale: 0.96 } : undefined}
      style={{
        width,
        height,
        borderRadius: 12,
        padding: 0,
        position: 'relative',
        overflow: 'hidden',
        border: selected
          ? '2.5px solid #F6CE6E'
          : defeated
          ? '2px solid rgba(225, 29, 72, 0.7)'
          : `1.5px solid ${rMeta.hex}99`,
        boxShadow: selected
          ? '0 0 24px #F6CE6E99, 0 12px 24px rgba(0,0,0,0.75)'
          : `0 10px 20px rgba(0,0,0,0.65), 0 0 10px ${rMeta.glow}`,
        cursor: !disabled && onClick ? 'pointer' : 'default',
        background: 'linear-gradient(155deg, #171D26 0%, #090C11 100%)',
        flexShrink: 0,
        opacity: defeated ? 0.52 : disabled ? 0.55 : 1,
        filter: defeated ? 'grayscale(0.4)' : 'none',
        willChange: 'transform'
      }}
    >
      <img
        src={card.image}
        alt={card.name}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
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
          background: 'rgba(6, 9, 13, 0.88)',
          border: `1px solid ${eMeta.hex}`,
          color: '#FAF8F2',
          fontSize: size === 'xs' ? 7 : size === 'sm' ? 8 : 9,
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
            width: 20,
            height: 20,
            borderRadius: '50%',
            background: '#F6CE6E',
            color: '#090D12',
            display: 'grid',
            placeItems: 'center',
            boxShadow: '0 2px 8px rgba(0,0,0,0.7)'
          }}
        >
          <Check size={12} strokeWidth={3} />
        </div>
      )}
    </motion.button>
  );
}

export function RpsArena({
  profile,
  initialSubTab = 'arena',
  onSwitchToUno,
  onRpsMatchComplete,
  onOpenPackCommit,
  onClaimBonusCoins
}: RpsArenaProps) {
  const { isMobile, width: viewportWidth } = useViewport();
  const isNarrow = viewportWidth < 410;
  const [subTab, setSubTab] = useState<'arena' | 'packs' | 'vault'>(initialSubTab);
  const [deckIds, setDeckIds] = useState<string[]>(() => buildBalancedDeck().map((c) => c.id));
  const [match, setMatch] = useState<RpsMatchState | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [activeClash, setActiveClash] = useState<RpsClashResult | null>(null);
  const [clashPhase, setClashPhase] = useState<'idle' | 'suspense' | 'impact'>('idle');
  const [shaking, setShaking] = useState(false);

  // Booster Pack Opener State
  const [packCards, setPackCards] = useState<RpsCard[] | null>(null);
  const [revealedPackSlots, setRevealedPackSlots] = useState<boolean[]>([false, false, false]);
  const [packStatusMsg, setPackStatusMsg] = useState<string | null>(null);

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

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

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
        setClashPhase('idle');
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
    setClashPhase('idle');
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
    setClashPhase('idle');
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
    const next = submitRpsRoundCard(match, p1Id, p2Id);
    const latest = next.history[next.history.length - 1];
    setSelectedCardId(null);
    setActiveClash(latest);

    // Phase 1: Face-Down 3D Spin Suspense (0ms -> 620ms)
    setClashPhase('suspense');
    unoSound.playCardSnap();

    // Phase 2: Impact Flip & Critical Damage Burst (620ms -> 2050ms)
    window.setTimeout(() => {
      setClashPhase('impact');
      unoSound.playDuelClang();
      setShaking(true);
      window.setTimeout(() => setShaking(false), 460);
    }, 620);

    // Phase 3: Commit Round State
    window.setTimeout(() => {
      setMatch(next);
      setClashPhase('idle');
      if (next.phase === 'ended' && rewardClaimedRef.current !== next.matchId) {
        rewardClaimedRef.current = next.matchId;
        const won = next.winner === 'p1';
        const coinsGained = calculateMatchCoins('rps', won);
        if (won) unoSound.playVictoryFanfare();
        onRpsMatchComplete(won, won ? 115 : 45, coinsGained);
      }
    }, 2050);
  };

  const handleLockAndStrike = () => {
    if (!match || match.phase !== 'active' || !selectedCardId || clashPhase !== 'idle') return;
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

  const handleOpenBoosterPack = () => {
    unoSound.unlock();
    if (profile.coins < SHINOBI_PACK_COST) {
      setPackStatusMsg(`Need ${SHINOBI_PACK_COST} 🪙 — tap Free Daily Bonus or win a match!`);
      return;
    }
    setPackStatusMsg(null);
    unoSound.playWildChord();
    const pulled = openShinobiPack();
    setPackCards(pulled);
    setRevealedPackSlots([false, false, false]);
    onOpenPackCommit(pulled.map((c) => c.id), SHINOBI_PACK_COST);
  };

  const revealPackSlot = (idx: number) => {
    unoSound.unlock();
    setRevealedPackSlots((prev) => {
      if (prev[idx]) return prev;
      const card = packCards?.[idx];
      if (card && (card.rarity === 'mythic' || card.rarity === 'legendary')) {
        unoSound.playVictoryFanfare();
      } else {
        unoSound.playCardSnap();
      }
      const next = [...prev];
      next[idx] = true;
      return next;
    });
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
    const isClashing = clashPhase !== 'idle';

    return (
      <div
        className={shaking ? 'animate-table-shake shinobi-backdrop' : 'shinobi-backdrop'}
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}
      >
        {/* Compact Top Battle HUD */}
        <header
          style={{
            padding: isMobile ? '8px 10px' : '12px 22px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            flexShrink: 0,
            borderBottom: '1px solid rgba(244, 63, 94, 0.2)',
            background: 'rgba(6, 9, 13, 0.85)'
          }}
        >
          <div className="brass-frame" style={{ padding: isMobile ? '5px 10px' : '7px 16px', borderRadius: 999, display: 'flex', alignItems: 'center', gap: isMobile ? 8 : 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {!isMobile && <AgentAvatar avatarUrl={profile.avatarUrl} codename={match.p1Name} colorHex={suitHex} size={24} />}
              <span className="font-display" style={{ fontWeight: 700, fontSize: isMobile ? 11 : 13, color: '#FDE68A' }}>
                {isMobile ? 'YOU' : match.p1Name}
              </span>
              <div style={{ display: 'flex', gap: 3 }}>
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    style={{
                      width: isMobile ? 9 : 11,
                      height: isMobile ? 9 : 11,
                      borderRadius: '50%',
                      background: i < match.p1Score ? '#F6CE6E' : 'rgba(255,255,255,0.14)',
                      boxShadow: i < match.p1Score ? '0 0 8px #F6CE6E' : 'none'
                    }}
                  />
                ))}
              </div>
            </div>

            <span className="font-crest" style={{ fontSize: isMobile ? 11 : 14, fontWeight: 800, color: '#FB7185' }}>VS</span>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ display: 'flex', gap: 3 }}>
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    style={{
                      width: isMobile ? 9 : 11,
                      height: isMobile ? 9 : 11,
                      borderRadius: '50%',
                      background: i < match.p2Score ? '#E11D48' : 'rgba(255,255,255,0.14)',
                      boxShadow: i < match.p2Score ? '0 0 8px #E11D48' : 'none'
                    }}
                  />
                ))}
              </div>
              <span className="font-display" style={{ fontWeight: 700, fontSize: isMobile ? 11 : 13, color: '#FDA4AF' }}>
                {match.p2Name.replace(/-AI|-BOT/, '')}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="font-mono" style={{ fontSize: 10, color: '#34D399', fontWeight: 700 }}>
              R{match.round}/5
            </span>
            <button
              type="button"
              onClick={() => setMatch(null)}
              className="velvet-glass font-mono"
              style={{
                padding: isMobile ? '6px 10px' : '7px 14px',
                borderRadius: 999,
                color: '#CBD5E1',
                fontSize: 10.5,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 5
              }}
            >
              <LogOut size={13} /> {isMobile ? 'EXIT' : 'EXIT ARENA'}
            </button>
          </div>
        </header>

        {/* Scrollable Middle Clash Stage */}
        <div
          className="no-scrollbar"
          style={{
            flex: 1,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: isMobile ? '10px 10px' : '16px 22px',
            gap: isMobile ? 10 : 14
          }}
        >
          {/* Opponent Remaining Mini Cards */}
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6 }}>
            {match.p2Hand.map((c) => (
              <div
                key={c.id}
                style={{
                  width: isMobile ? 34 : 50,
                  height: isMobile ? 48 : 72,
                  borderRadius: 7,
                  background: 'linear-gradient(155deg, #27131B 0%, #090C11 100%)',
                  border: '1.5px solid rgba(244, 63, 94, 0.52)',
                  display: 'grid',
                  placeItems: 'center',
                  boxShadow: '0 4px 10px rgba(0,0,0,0.6)'
                }}
              >
                <Swords size={isMobile ? 12 : 16} color="#FB7185" />
              </div>
            ))}
          </div>

          {/* 3-Phase Center Clash Stage */}
          <div
            className="brass-frame"
            style={{
              maxWidth: 820,
              width: '100%',
              borderRadius: 18,
              padding: isMobile ? '14px 10px' : '20px 24px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              minHeight: isMobile ? 225 : 275,
              position: 'relative',
              overflow: 'hidden'
            }}
          >
            {/* Elemental Impact Flash */}
            {clashPhase === 'impact' && displayClash && (
              <div
                className="animate-clash-beam"
                style={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    displayClash.winner === 'p1'
                      ? 'radial-gradient(circle, rgba(246, 206, 110, 0.42) 0%, transparent 70%)'
                      : 'radial-gradient(circle, rgba(225, 29, 72, 0.42) 0%, transparent 70%)',
                  pointerEvents: 'none'
                }}
              />
            )}

            <div className="font-mono" style={{ fontSize: isMobile ? 9 : 10.5, color: '#9CA3AF', letterSpacing: '0.1em', textAlign: 'center' }}>
              ✊ ROCK &gt; ✌️ SCISSORS &gt; ✋ PAPER &gt; ✊ ROCK • 1.45× ELEMENT STRIKE
            </div>

            <AnimatePresence mode="wait">
              {clashPhase === 'suspense' ? (
                <motion.div
                  key="suspense_flip"
                  initial={{ scale: 0.78, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ opacity: 0 }}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: isMobile ? 16 : 36, padding: '16px 0' }}
                >
                  {[0, 1].map((side) => (
                    <motion.div
                      key={side}
                      animate={{ rotateY: [0, 180, 360], scale: [0.95, 1.06, 0.95] }}
                      transition={{ duration: 0.6, repeat: Infinity, ease: 'easeInOut' }}
                      style={{
                        width: isMobile ? 104 : 132,
                        height: isMobile ? 150 : 190,
                        borderRadius: 12,
                        background: side === 0
                          ? 'linear-gradient(145deg, #271E0E 0%, #0A0E14 100%)'
                          : 'linear-gradient(145deg, #2B0F1A 0%, #0A0E14 100%)',
                        border: side === 0 ? '2px solid #F6CE6E' : '2px solid #FB7185',
                        display: 'grid',
                        placeItems: 'center',
                        boxShadow: side === 0 ? '0 0 28px rgba(246, 206, 110, 0.5)' : '0 0 28px rgba(244, 63, 94, 0.5)'
                      }}
                    >
                      <Flame size={34} color={side === 0 ? '#F6CE6E' : '#FB7185'} />
                    </motion.div>
                  ))}
                </motion.div>
              ) : displayClash ? (
                <motion.div
                  key={`${displayClash.round}_${displayClash.p1Card.id}`}
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ opacity: 0 }}
                  style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: isNarrow ? 6 : isMobile ? 10 : 28 }}>
                    <motion.div
                      initial={{ rotateY: 90, opacity: 0 }}
                      animate={{ rotateY: 0, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}
                    >
                      <RpsVisualCard
                        card={displayClash.p1Card}
                        selected={displayClash.winner === 'p1'}
                        defeated={displayClash.winner === 'p2'}
                        size={isNarrow ? 'xs' : isMobile ? 'sm' : 'md'}
                        eager
                      />
                      <span
                        className="font-mono"
                        style={{
                          fontSize: isMobile ? 9.5 : 11,
                          fontWeight: 800,
                          color: displayClash.winner === 'p1' ? '#34D399' : '#FDA4AF'
                        }}
                      >
                        {displayClash.p1EffectivePower.toLocaleString()} {displayClash.advantage === 'p1' ? '⚡1.45×' : ''}
                      </span>
                    </motion.div>

                    <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, minWidth: isNarrow ? 66 : isMobile ? 74 : 130 }}>
                      <motion.div
                        initial={{ scale: 1.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="font-display"
                        style={{
                          padding: '3px 8px',
                          borderRadius: 999,
                          background: displayClash.winner === 'p1' ? 'rgba(16, 185, 129, 0.25)' : 'rgba(225, 29, 72, 0.28)',
                          border: `1px solid ${displayClash.winner === 'p1' ? '#34D399' : '#FB7185'}`,
                          color: displayClash.winner === 'p1' ? '#6EE7B7' : '#FDA4AF',
                          fontSize: isMobile ? 10 : 12,
                          fontWeight: 800
                        }}
                      >
                        -{displayClash.damageDealt} DMG
                      </motion.div>
                      <Swords size={isMobile ? 22 : 30} color="#F6CE6E" />
                      <div
                        className="font-crest"
                        style={{
                          fontSize: isMobile ? 12 : 17,
                          fontWeight: 800,
                          color:
                            displayClash.winner === 'p1'
                              ? '#34D399'
                              : displayClash.winner === 'p2'
                              ? '#FB7185'
                              : '#FDE68A'
                        }}
                      >
                        {displayClash.winner === 'p1' ? 'YOU WIN!' : displayClash.winner === 'p2' ? 'RIVAL WINS!' : 'DRAW!'}
                      </div>
                    </div>

                    <motion.div
                      initial={{ rotateY: -90, opacity: 0 }}
                      animate={{ rotateY: 0, opacity: 1 }}
                      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                      style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}
                    >
                      <RpsVisualCard
                        card={displayClash.p2Card}
                        selected={displayClash.winner === 'p2'}
                        defeated={displayClash.winner === 'p1'}
                        size={isNarrow ? 'xs' : isMobile ? 'sm' : 'md'}
                        eager
                      />
                      <span
                        className="font-mono"
                        style={{
                          fontSize: isMobile ? 9.5 : 11,
                          fontWeight: 800,
                          color: displayClash.winner === 'p2' ? '#34D399' : '#FDA4AF'
                        }}
                      >
                        {displayClash.p2EffectivePower.toLocaleString()} {displayClash.advantage === 'p2' ? '⚡1.45×' : ''}
                      </span>
                    </motion.div>
                  </div>

                  <div
                    className="font-mono"
                    style={{
                      fontSize: isMobile ? 9.5 : 11,
                      color: '#FDE68A',
                      textAlign: 'center',
                      padding: '5px 12px',
                      borderRadius: 999,
                      background: 'rgba(6, 9, 13, 0.84)',
                      border: '1px solid rgba(229, 185, 92, 0.25)',
                      maxWidth: '96%'
                    }}
                  >
                    {displayClash.summary}
                  </div>
                </motion.div>
              ) : (
                <div style={{ textAlign: 'center', padding: '18px 10px' }}>
                  <Sparkles size={30} color="#F6CE6E" style={{ marginBottom: 6 }} />
                  <div className="font-crest" style={{ fontSize: isMobile ? 16 : 21, fontWeight: 800, color: '#FAF8F2' }}>
                    PICK YOUR SHINOBI BELOW
                  </div>
                  <div className="font-mono" style={{ fontSize: 10.5, color: '#9CA3AF', marginTop: 4 }}>
                    Tap a card and press LOCK & STRIKE for Round {match.round}!
                  </div>
                </div>
              )}
            </AnimatePresence>

            {match.phase === 'ended' && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, marginTop: 6 }}>
                <div className="font-crest" style={{ fontSize: isMobile ? 18 : 26, fontWeight: 800, color: match.winner === 'p1' ? '#F6CE6E' : '#FB7185', textAlign: 'center' }}>
                  {match.winner === 'p1'
                    ? '🏆 VICTORY! +115 XP • +85 🪙'
                    : match.winner === 'p2'
                    ? `${match.p2Name} WON (+45 XP • +35 🪙)`
                    : 'DRAW MATCH! (+45 XP • +35 🪙)'}
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <button
                    type="button"
                    onClick={onlineCode ? startOnlineMatch : startSoloMatch}
                    className="btn-gold font-display"
                    style={{ padding: '10px 20px', borderRadius: 10, fontSize: 14, fontWeight: 800, cursor: 'pointer' }}
                  >
                    REMATCH
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatch(null)}
                    className="velvet-glass font-display"
                    style={{ padding: '10px 20px', borderRadius: 10, fontSize: 14, fontWeight: 700, color: '#FAF8F2', cursor: 'pointer' }}
                  >
                    DECK HUB
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Bottom Hand + Thumb Lock CTA */}
        {match.phase === 'active' && (
          <div
            style={{
              flexShrink: 0,
              padding: isMobile ? '6px 0 max(10px, env(safe-area-inset-bottom))' : '10px 18px 18px',
              background: 'linear-gradient(180deg, transparent 0%, rgba(5, 7, 10, 0.94) 30%)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 8
            }}
          >
            <div
              className="no-scrollbar"
              style={{
                display: 'flex',
                justifyContent: isMobile && match.p1Hand.length > 3 ? 'flex-start' : 'center',
                gap: isMobile ? 8 : 12,
                overflowX: 'auto',
                width: '100%',
                padding: '10px 14px 4px'
              }}
            >
              {match.p1Hand.map((card) => (
                <RpsVisualCard
                  key={card.id}
                  card={card}
                  selected={selectedCardId === card.id || myLockedCardId === card.id}
                  disabled={isClashing || Boolean(myLockedCardId)}
                  size={isMobile ? 'sm' : 'md'}
                  eager
                  onClick={() => setSelectedCardId(card.id)}
                />
              ))}
            </div>

            <button
              type="button"
              disabled={!selectedCardId || isClashing || Boolean(myLockedCardId)}
              onClick={handleLockAndStrike}
              className={selectedCardId && !myLockedCardId ? 'btn-gold font-crest' : 'velvet-glass font-crest'}
              style={{
                padding: isMobile ? '11px 28px' : '13px 34px',
                borderRadius: 999,
                fontSize: isMobile ? 14 : 16,
                fontWeight: 800,
                letterSpacing: '0.1em',
                color: selectedCardId && !myLockedCardId ? '#090D12' : '#9CA3AF',
                cursor: selectedCardId && !myLockedCardId ? 'pointer' : 'default',
                opacity: selectedCardId && !myLockedCardId ? 1 : 0.55
              }}
            >
              {myLockedCardId
                ? 'LOCKED • WAITING FOR RIVAL...'
                : clashPhase === 'suspense'
                ? 'UNLEASHING JUTSU...'
                : clashPhase === 'impact'
                ? 'CLASH IMPACT!'
                : '⚔️ LOCK & STRIKE'}
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== RPS HUB, BOOSTER PACKS & 59-CARD VAULT ====================
  return (
    <div
      className="shinobi-backdrop"
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      {/* Slim Game Header */}
      <header
        style={{
          height: isMobile ? 54 : 60,
          padding: isMobile ? '0 12px' : '0 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          borderBottom: '1px solid rgba(244, 63, 94, 0.22)',
          background: 'rgba(6, 9, 13, 0.94)',
          flexShrink: 0
        }}
      >
        <button
          type="button"
          onClick={onSwitchToUno}
          className="velvet-glass font-display"
          style={{
            padding: isMobile ? '6px 10px' : '7px 14px',
            borderRadius: 999,
            color: '#FDE68A',
            fontSize: isMobile ? 11 : 12,
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 5
          }}
        >
          <ArrowLeft size={14} /> {isMobile ? 'UNO HUB' : 'BACK TO UNO HUB'}
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <Swords size={16} color="#FB7185" />
          <span className="font-crest" style={{ fontSize: isMobile ? 14 : 18, fontWeight: 800, color: '#F6CE6E', letterSpacing: '0.08em' }}>
            SHINOBI CLASH
          </span>
        </div>

        <div
          className="brass-frame font-mono"
          style={{
            height: 32,
            padding: '0 10px',
            borderRadius: 999,
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            color: '#FDE68A',
            fontSize: 11.5,
            fontWeight: 800
          }}
        >
          <Coins size={13} color="#F59E0B" />
          {profile.coins}
        </div>
      </header>

      {/* Main Content Area */}
      <main
        className="no-scrollbar"
        style={{
          flex: 1,
          overflowY: 'auto',
          overflowX: 'hidden',
          padding: isMobile ? '14px 12px 86px' : '22px 28px 94px',
          maxWidth: 1220,
          width: '100%',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 16
        }}
      >
        {/* ==================== SUB-TAB 1: BATTLE LAUNCHER ==================== */}
        {subTab === 'arena' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : 'minmax(0, 1.05fr) minmax(0, 1.15fr)', gap: 18, alignItems: 'start', width: '100%' }}>
              {/* Left Action Deck */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
                <button
                  type="button"
                  onClick={startSoloMatch}
                  className="btn-gold"
                  style={{
                    padding: isMobile ? '15px 18px' : '18px 22px',
                    borderRadius: 16,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <div>
                    <div className="font-display" style={{ fontSize: isMobile ? 20 : 23, fontWeight: 800, letterSpacing: '0.06em' }}>
                      PLAY SOLO CLASH (BO5)
                    </div>
                    <div className="font-mono" style={{ fontSize: 10, opacity: 0.85, marginTop: 2 }}>
                      5-ROUND ELEMENTAL BATTLE • +85 🪙 & +115 XP
                    </div>
                  </div>
                  <Zap size={24} />
                </button>

                {/* 1v1 Online Friends Room */}
                {onlineCode ? (
                  <div className="brass-frame" style={{ padding: 14, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div className="font-mono" style={{ fontSize: 9.5, color: '#34D399' }}>1v1 ONLINE RPS ROOM</div>
                        <div className="font-display" style={{ fontSize: 24, fontWeight: 800, color: '#F6CE6E', letterSpacing: '0.14em' }}>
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
                          padding: '6px 11px',
                          borderRadius: 999,
                          border: '1px solid rgba(52,211,153,0.45)',
                          background: 'rgba(16,185,129,0.16)',
                          color: '#6EE7B7',
                          fontSize: 10.5,
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 5
                        }}
                      >
                        <Copy size={12} /> {copied ? 'COPIED!' : 'COPY CODE'}
                      </button>
                    </div>
                    <div className="font-mono" style={{ fontSize: 11, color: onlineOpponent ? '#6EE7B7' : '#9CA3AF' }}>
                      {onlineOpponent ? `RIVAL JOINED: ${onlineOpponent.name}` : 'Waiting for friend to enter code...'}
                    </div>
                    {isRoomHost && onlineOpponent && (
                      <button
                        type="button"
                        onClick={startOnlineMatch}
                        className="btn-emerald font-display"
                        style={{ padding: '11px', borderRadius: 10, fontSize: 15, fontWeight: 800, cursor: 'pointer' }}
                      >
                        START 1v1 ONLINE CLASH
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={disconnectOnline}
                      className="font-mono"
                      style={{ background: 'transparent', border: 'none', color: '#9CA3AF', fontSize: 10.5, cursor: 'pointer' }}
                    >
                      LEAVE 1v1 ROOM
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 1fr)', gap: 10 }}>
                    <button
                      type="button"
                      onClick={createOnlineRoom}
                      className="btn-emerald"
                      style={{
                        padding: '13px 15px',
                        borderRadius: 14,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      <div>
                        <div className="font-display" style={{ fontSize: 15, fontWeight: 800 }}>CREATE 1v1 ROOM</div>
                        <div className="font-mono" style={{ fontSize: 9.5, opacity: 0.85 }}>REALTIME FRIENDS</div>
                      </div>
                      <Users size={18} />
                    </button>

                    <div className="velvet-glass" style={{ borderRadius: 14, padding: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input
                        value={joinInput}
                        onChange={(e) => setJoinInput(e.target.value.toUpperCase().slice(0, 6))}
                        placeholder="ROOM CODE"
                        className="font-mono"
                        style={{
                          flex: 1,
                          minWidth: 0,
                          background: 'transparent',
                          border: 'none',
                          color: '#FAF8F2',
                          fontSize: 12.5,
                          fontWeight: 700,
                          letterSpacing: '0.12em',
                          paddingLeft: 8,
                          outline: 'none'
                        }}
                      />
                      <button
                        type="button"
                        disabled={joinInput.length < 4}
                        onClick={() => connectRpsRoom(joinInput, false)}
                        className="font-display"
                        style={{
                          padding: '8px 13px',
                          borderRadius: 10,
                          border: '1px solid rgba(229,185,92,0.55)',
                          background: joinInput.length >= 4 ? '#E5B95C' : 'rgba(229,185,92,0.14)',
                          color: joinInput.length >= 4 ? '#090D12' : '#E5B95C',
                          fontWeight: 800,
                          fontSize: 12,
                          cursor: joinInput.length >= 4 ? 'pointer' : 'default'
                        }}
                      >
                        JOIN
                      </button>
                    </div>
                  </div>
                )}

                {/* Quick Pack Shortcut Banner */}
                <button
                  type="button"
                  onClick={() => setSubTab('packs')}
                  className="brass-frame"
                  style={{
                    padding: '12px 14px',
                    borderRadius: 14,
                    borderColor: 'rgba(246, 206, 110, 0.4)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <div>
                    <div className="font-display" style={{ fontSize: 14, fontWeight: 800, color: '#F6CE6E' }}>
                      SHINOBI BOOSTER PACKS
                    </div>
                    <div className="font-mono" style={{ fontSize: 9.5, color: '#CBD5E1' }}>
                      PULL MYTHIC & LEGENDARY CARDS ({SHINOBI_PACK_COST} 🪙)
                    </div>
                  </div>
                  <PackageOpen size={20} color="#F6CE6E" />
                </button>
              </div>

              {/* Active 5-Card Battle Squad Showcase (Eager loaded!) */}
              <div className="brass-frame" style={{ padding: isMobile ? 14 : 18, borderRadius: 18, minWidth: 0, width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <div className="font-crest" style={{ fontSize: 16, fontWeight: 800, color: '#F6CE6E', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Crown size={15} /> YOUR 5-CARD SQUAD
                    </div>
                    <div className="font-mono" style={{ fontSize: 10, color: '#34D399' }}>
                      POWER: {deckCards.reduce((sum, c) => sum + c.power, 0).toLocaleString()}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => setDeckIds(buildBalancedDeck().map((c) => c.id))}
                      className="velvet-glass font-mono"
                      style={{ padding: '6px 10px', borderRadius: 999, color: '#FDE68A', fontSize: 10, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
                    >
                      <Dices size={12} /> AUTO-DRAFT
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubTab('vault')}
                      className="velvet-glass font-mono"
                      style={{ padding: '6px 10px', borderRadius: 999, color: '#6EE7B7', fontSize: 10, cursor: 'pointer' }}
                    >
                      EDIT DECK
                    </button>
                  </div>
                </div>

                <div
                  className="no-scrollbar"
                  style={{
                    display: 'flex',
                    gap: 10,
                    overflowX: 'auto',
                    WebkitOverflowScrolling: 'touch',
                    touchAction: 'pan-x',
                    width: '100%',
                    padding: '4px 2px 6px'
                  }}
                >
                  {deckCards.map((c) => (
                    <RpsVisualCard key={c.id} card={c} size={isNarrow ? 'xs' : isMobile ? 'sm' : 'md'} eager />
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {/* ==================== SUB-TAB 2: INTERACTIVE BOOSTER PACK OPENER ==================== */}
        {subTab === 'packs' && (
          <div className="brass-frame" style={{ padding: isMobile ? 16 : 24, borderRadius: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
            <div style={{ textAlign: 'center' }}>
              <div className="font-mono" style={{ fontSize: 10, color: '#34D399', letterSpacing: '0.18em' }}>
                GUARANTEED RARE / LEGENDARY / MYTHIC SLOT 3
              </div>
              <div className="font-crest" style={{ fontSize: isMobile ? 22 : 28, fontWeight: 800, color: '#F6CE6E', marginTop: 4 }}>
                SHINOBI BOOSTER PACKS
              </div>
              <div className="font-mono" style={{ fontSize: 11, color: '#CBD5E1', marginTop: 4 }}>
                BALANCE: {profile.coins} 🪙 • OPENED: {profile.packsOpened} • UNLOCKED: {profile.collectedRpsIds.length}/59
              </div>
            </div>

            {packStatusMsg && (
              <div className="font-mono" style={{ fontSize: 11, color: '#FDA4AF', padding: '6px 12px', borderRadius: 8, background: 'rgba(190,18,60,0.22)' }}>
                {packStatusMsg}
              </div>
            )}

            {packCards ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'center', gap: isMobile ? 10 : 18, flexWrap: 'wrap' }}>
                  {packCards.map((card, idx) => {
                    const revealed = revealedPackSlots[idx];
                    const rMeta = RPS_RARITY_META[card.rarity];
                    const inDeck = deckIds.includes(card.id);
                    return (
                      <div key={card.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                        {revealed ? (
                          <motion.div
                            initial={{ rotateY: 180, scale: 0.8 }}
                            animate={{ rotateY: 0, scale: 1 }}
                            transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                          >
                            <RpsVisualCard card={card} size={isNarrow ? 'xs' : isMobile ? 'sm' : 'lg'} eager selected={inDeck} />
                          </motion.div>
                        ) : (
                          <motion.button
                            type="button"
                            whileHover={{ y: -8, scale: 1.04 }}
                            whileTap={{ scale: 0.94 }}
                            onClick={() => revealPackSlot(idx)}
                            className="animate-pack-glow"
                            style={{
                              width: isNarrow ? 88 : isMobile ? 104 : 158,
                              height: isNarrow ? 126 : isMobile ? 150 : 228,
                              borderRadius: 12,
                              border: `2px solid ${idx === 2 ? '#F6CE6E' : '#FB7185'}`,
                              background:
                                idx === 2
                                  ? 'linear-gradient(155deg, #432C08 0%, #140D05 60%, #2C1B07 100%)'
                                  : 'linear-gradient(155deg, #2A121D 0%, #090C11 100%)',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 8,
                              cursor: 'pointer',
                              color: '#FDE68A'
                            }}
                          >
                            <Sparkles size={26} color={idx === 2 ? '#F6CE6E' : '#FB7185'} />
                            <span className="font-crest" style={{ fontSize: isMobile ? 11 : 14, fontWeight: 800 }}>
                              {idx === 2 ? 'FOIL RARE+' : `CARD #${idx + 1}`}
                            </span>
                            <span className="font-mono" style={{ fontSize: 9, color: '#CBD5E1' }}>TAP TO FLIP</span>
                          </motion.button>
                        )}

                        {revealed && (
                          <>
                            <span className="font-mono" style={{ fontSize: 9.5, color: rMeta.hex, fontWeight: 800 }}>
                              {rMeta.label}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleVaultCard(card.id)}
                              className="velvet-glass font-mono"
                              style={{
                                padding: '4px 10px',
                                borderRadius: 999,
                                fontSize: 9.5,
                                color: inDeck ? '#34D399' : '#FDE68A',
                                cursor: 'pointer'
                              }}
                            >
                              {inDeck ? '✓ IN SQUAD' : '+ EQUIP'}
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                  {!revealedPackSlots.every(Boolean) && (
                    <button
                      type="button"
                      onClick={() => {
                        unoSound.playVictoryFanfare();
                        setRevealedPackSlots([true, true, true]);
                      }}
                      className="btn-emerald font-display"
                      style={{ padding: '10px 20px', borderRadius: 12, fontSize: 14, fontWeight: 800, cursor: 'pointer' }}
                    >
                      REVEAL ALL 3
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleOpenBoosterPack}
                    className="btn-gold font-display"
                    style={{ padding: '10px 22px', borderRadius: 12, fontSize: 14, fontWeight: 800, cursor: 'pointer' }}
                  >
                    OPEN ANOTHER ({SHINOBI_PACK_COST} 🪙)
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, padding: '10px 0' }}>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.05, y: -6 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={handleOpenBoosterPack}
                  className="animate-pack-glow"
                  style={{
                    width: isMobile ? 185 : 220,
                    height: isMobile ? 255 : 300,
                    borderRadius: 18,
                    border: '2.5px solid #F6CE6E',
                    background: 'linear-gradient(155deg, #3D1A1F 0%, #120B12 48%, #2E1F08 100%)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 10,
                    cursor: 'pointer',
                    padding: 16
                  }}
                >
                  <PackageOpen size={46} color="#F6CE6E" />
                  <div className="font-crest" style={{ fontSize: 19, fontWeight: 800, color: '#FDE68A', textAlign: 'center' }}>
                    SHINOBI FOIL PACK
                  </div>
                  <div className="font-mono" style={{ fontSize: 10, color: '#6EE7B7' }}>
                    3 CARDS • 1 GUARANTEED RARE+
                  </div>
                  <div
                    className="btn-gold font-display"
                    style={{ marginTop: 8, padding: '8px 18px', borderRadius: 999, fontSize: 14, fontWeight: 800 }}
                  >
                    TEAR OPEN ({SHINOBI_PACK_COST} 🪙)
                  </div>
                </motion.button>

                {profile.coins < SHINOBI_PACK_COST && (
                  <button
                    type="button"
                    onClick={() => {
                      unoSound.playUnoShout();
                      onClaimBonusCoins(100);
                      setPackStatusMsg('Claimed +100 Free Coins! Tap the pack to open!');
                    }}
                    className="btn-emerald font-display"
                    style={{
                      padding: '10px 20px',
                      borderRadius: 12,
                      fontSize: 14,
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7
                    }}
                  >
                    <Gift size={16} /> CLAIM +100 FREE STARTER COINS
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* ==================== SUB-TAB 3: 59-CARD VAULT ==================== */}
        {subTab === 'vault' && (
          <div className="brass-frame" style={{ padding: isMobile ? 14 : 20, borderRadius: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <div>
                <div className="font-crest" style={{ fontSize: isMobile ? 17 : 21, fontWeight: 800, color: '#F6CE6E' }}>
                  59-CARD SHINOBI VAULT ({deckIds.length}/5 SELECTED)
                </div>
                <div className="font-mono" style={{ fontSize: 10, color: '#9CA3AF' }}>
                  TAP ANY CARD TO SWAP INTO YOUR 5-CARD BATTLE SQUAD
                </div>
              </div>

              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {(['all', 'mythic', 'legendary', 'rare', 'uncommon', 'common'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRarityFilter(r)}
                    className="font-mono"
                    style={{
                      padding: '4px 9px',
                      borderRadius: 999,
                      border: rarityFilter === r ? '1px solid #F6CE6E' : '1px solid rgba(255,255,255,0.12)',
                      background: rarityFilter === r ? 'rgba(229,185,92,0.22)' : 'rgba(6,9,13,0.7)',
                      color: rarityFilter === r ? '#FDE68A' : '#9CA3AF',
                      fontSize: 9.5,
                      fontWeight: 700,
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
                      padding: '4px 9px',
                      borderRadius: 999,
                      border: elementFilter === el ? '1px solid #34D399' : '1px solid rgba(255,255,255,0.12)',
                      background: elementFilter === el ? 'rgba(16,185,129,0.22)' : 'rgba(6,9,13,0.7)',
                      color: elementFilter === el ? '#6EE7B7' : '#9CA3AF',
                      fontSize: 9.5,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {el === 'all' ? 'ALL ELEM' : `${RPS_ELEMENT_META[el].icon} ${el.toUpperCase()}`}
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isMobile ? 'repeat(3, minmax(0, 1fr))' : 'repeat(auto-fill, minmax(150px, 1fr))',
                gap: isMobile ? 8 : 14,
                justifyItems: 'center'
              }}
            >
              {filteredVault.map((card) => (
                <div key={card.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 0 }}>
                  <RpsVisualCard
                    card={card}
                    selected={deckIds.includes(card.id)}
                    size={isNarrow ? 'xs' : isMobile ? 'sm' : 'md'}
                    onClick={() => toggleVaultCard(card.id)}
                  />
                  <div className="font-mono" style={{ fontSize: 9, color: RPS_RARITY_META[card.rarity].hex, textAlign: 'center', maxWidth: isNarrow ? 86 : isMobile ? 100 : 140, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {card.name}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Native Shinobi Navigation Dock */}
      <nav
        aria-label="Shinobi Navigation"
        style={{
          position: 'fixed',
          bottom: isMobile ? 0 : 14,
          left: isMobile ? 0 : '50%',
          right: isMobile ? 0 : undefined,
          transform: isMobile ? undefined : 'translateX(-50%)',
          zIndex: 35,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 6,
          padding: isMobile ? '6px 10px max(8px, env(safe-area-inset-bottom))' : '6px 10px',
          borderRadius: isMobile ? '18px 18px 0 0' : 999,
          width: isMobile ? '100%' : 'min(420px, 90vw)',
          background: 'linear-gradient(180deg, rgba(16, 12, 20, 0.96) 0%, rgba(6, 9, 13, 0.99) 100%)',
          borderTop: '1px solid rgba(244, 63, 94, 0.35)',
          border: isMobile ? undefined : '1px solid rgba(244, 63, 94, 0.35)',
          boxShadow: '0 -10px 30px rgba(0, 0, 0, 0.72)'
        }}
      >
        {(
          [
            ['arena', 'BATTLE', Swords],
            ['packs', 'PACKS', PackageOpen],
            ['vault', `VAULT (${deckIds.length}/5)`, Layers]
          ] as const
        ).map(([id, label, Icon]) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              style={{
                position: 'relative',
                padding: '7px 8px',
                borderRadius: isMobile ? 12 : 999,
                border: 'none',
                background: 'transparent',
                color: active ? '#090D12' : '#CBD5E1',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 3,
                zIndex: 1
              }}
            >
              {active && (
                <motion.span
                  layoutId="rpsBottomDock"
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: isMobile ? 12 : 999,
                    background: 'linear-gradient(180deg, #FFE082 0%, #D99B26 100%)',
                    zIndex: -1
                  }}
                />
              )}
              <Icon size={16} />
              <span className="font-mono" style={{ fontSize: 9.5, fontWeight: 800 }}>
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
