import { useState, type FormEvent } from 'react';
import {
  Globe,
  Headphones,
  HeadphoneOff,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  Users,
  X
} from 'lucide-react';
import type { WorldChatMessage } from '../../network/worldChat';
import { SUIT_PALETTES, type SuitColor } from '../../types/uno';

export interface TableChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: SuitColor;
  text: string;
  timestamp: number;
}

interface TableCommsBarProps {
  messages: TableChatMessage[];
  worldMessages: WorldChatMessage[];
  onlineCount: number;
  isMultiplayer: boolean;
  isSilenced: boolean;
  voiceJoined: boolean;
  micMuted: boolean;
  deafened: boolean;
  voiceStatusMsg: string | null;
  inlineMode?: boolean;
  onJoinVoice: () => void;
  onLeaveVoice: () => void;
  onToggleMic: () => void;
  onToggleDeafen: () => void;
  onSendChat: (text: string) => void;
  onSendWorldChat: (text: string) => void;
}

const QUICK_TAUNTS = [
  'Say UNO! ⚡',
  'Nice +4! 💀',
  'Sorry!! 😂',
  'Swap?! 🤝',
  'Let’s go! 🔥'
];

export function TableCommsBar({
  messages,
  worldMessages,
  onlineCount,
  isMultiplayer,
  isSilenced,
  voiceJoined,
  micMuted,
  deafened,
  voiceStatusMsg,
  inlineMode = false,
  onJoinVoice,
  onLeaveVoice,
  onToggleMic,
  onToggleDeafen,
  onSendChat,
  onSendWorldChat
}: TableCommsBarProps) {
  const [open, setOpen] = useState(false);
  const [channelTab, setChannelTab] = useState<'table' | 'world'>('table');
  const [draft, setDraft] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (channelTab === 'table') {
      if (isSilenced) return;
      onSendChat(trimmed);
    } else {
      onSendWorldChat(trimmed);
    }
    setDraft('');
  };

  const activeList = channelTab === 'table' ? messages : worldMessages;
  const inputDisabled = channelTab === 'table' && isSilenced;

  return (
    <div
      style={
        inlineMode
          ? { position: 'relative', zIndex: 44 }
          : { position: 'fixed', bottom: 16, left: 16, zIndex: 42 }
      }
    >
      {open && (
        <div
          className="brass-frame"
          style={{
            position: inlineMode ? 'fixed' : 'static',
            bottom: inlineMode ? 196 : undefined,
            left: inlineMode ? 12 : undefined,
            right: inlineMode ? 12 : undefined,
            width: inlineMode ? 'auto' : 332,
            maxWidth: inlineMode ? 420 : 'calc(100vw - 32px)',
            borderRadius: 16,
            padding: 13,
            marginBottom: inlineMode ? 0 : 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 9,
            zIndex: 55
          }}
        >
          {/* Channel Switcher Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                onClick={() => setChannelTab('table')}
                className="font-mono"
                style={{
                  padding: '4px 9px',
                  borderRadius: 999,
                  border: channelTab === 'table' ? '1px solid #E5B95C' : '1px solid rgba(255,255,255,0.1)',
                  background: channelTab === 'table' ? 'rgba(229,185,92,0.18)' : 'rgba(6,9,13,0.65)',
                  color: channelTab === 'table' ? '#FDE68A' : '#9CA3AF',
                  fontSize: 10,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5
                }}
              >
                <Users size={11} />
                {isMultiplayer ? 'SQUAD' : 'TABLE'} ({messages.length})
              </button>
              <button
                type="button"
                onClick={() => setChannelTab('world')}
                className="font-mono"
                style={{
                  padding: '4px 9px',
                  borderRadius: 999,
                  border: channelTab === 'world' ? '1px solid #34D399' : '1px solid rgba(255,255,255,0.1)',
                  background: channelTab === 'world' ? 'rgba(16,185,129,0.18)' : 'rgba(6,9,13,0.65)',
                  color: channelTab === 'world' ? '#6EE7B7' : '#9CA3AF',
                  fontSize: 10,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5
                }}
              >
                <Globe size={11} />
                WORLD ({onlineCount})
              </button>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              style={{ background: 'transparent', border: 'none', color: '#9CA3AF', cursor: 'pointer' }}
            >
              <X size={16} />
            </button>
          </div>

          {voiceStatusMsg && (
            <div
              className="font-mono"
              style={{
                fontSize: 10,
                padding: '5px 8px',
                borderRadius: 6,
                background: 'rgba(245, 158, 11, 0.14)',
                color: '#FDE68A'
              }}
            >
              {voiceStatusMsg}
            </div>
          )}

          <div
            style={{
              height: 155,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              paddingRight: 4
            }}
          >
            {activeList.length === 0 ? (
              <div className="font-mono" style={{ fontSize: 11, color: '#64748B', paddingTop: 12 }}>
                {channelTab === 'world'
                  ? 'Global World Chat is live — say hi to everyone online!'
                  : 'Send a message or tap a quick reaction below!'}
              </div>
            ) : (
              activeList.map((m) => (
                <div
                  key={m.id}
                  style={{
                    padding: '7px 10px',
                    borderRadius: 9,
                    background: 'rgba(6, 9, 13, 0.78)',
                    border: '1px solid rgba(255,255,255,0.06)',
                    borderLeft: `3px solid ${SUIT_PALETTES[m.senderColor]?.hex ?? '#E5B95C'}`
                  }}
                >
                  <div
                    className="font-mono"
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      color: SUIT_PALETTES[m.senderColor]?.hex ?? '#F59E0B',
                      display: 'flex',
                      justifyContent: 'space-between'
                    }}
                  >
                    <span>{m.senderName}</span>
                    {'senderLevel' in m && typeof m.senderLevel === 'number' && (
                      <span style={{ color: '#6EE7B7', fontSize: 9 }}>LVL {m.senderLevel}</span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: '#E2E8F0', marginTop: 1 }}>{m.text}</div>
                </div>
              ))
            )}
          </div>

          {channelTab === 'table' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {QUICK_TAUNTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={isSilenced}
                  onClick={() => onSendChat(q)}
                  className="font-mono"
                  style={{
                    padding: '4px 9px',
                    borderRadius: 999,
                    border: '1px solid rgba(229, 185, 92, 0.24)',
                    background: 'rgba(6, 9, 13, 0.65)',
                    color: '#E5E7EB',
                    fontSize: 10,
                    cursor: isSilenced ? 'not-allowed' : 'pointer',
                    opacity: isSilenced ? 0.45 : 1
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 6 }}>
            <input
              value={draft}
              maxLength={120}
              disabled={inputDisabled}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                inputDisabled
                  ? 'Silenced for 1 round!'
                  : channelTab === 'world'
                  ? 'Message World Chat...'
                  : 'Type squad/table chat...'
              }
              style={{
                flex: 1,
                background: 'rgba(6, 9, 13, 0.85)',
                border: '1px solid rgba(229, 185, 92, 0.24)',
                borderRadius: 999,
                padding: '7px 12px',
                color: '#FAF8F2',
                fontSize: 12,
                outline: 'none'
              }}
            />
            <button
              type="submit"
              disabled={inputDisabled}
              className="btn-emerald"
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                cursor: inputDisabled ? 'not-allowed' : 'pointer'
              }}
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      )}

      {/* Always-accessible Voice + Chat Dock */}
      <div style={{ display: 'flex', alignItems: 'center', gap: inlineMode ? 6 : 8 }}>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="brass-frame font-mono"
          style={{
            height: inlineMode ? 34 : 40,
            padding: inlineMode ? '0 10px' : '0 14px',
            borderRadius: 999,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            color: open ? '#F6CE6E' : '#F5F2EB',
            borderColor: open ? '#E5B95C' : 'rgba(229, 185, 92, 0.28)',
            fontSize: inlineMode ? 10 : 11,
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          <MessageSquare size={inlineMode ? 13 : 15} />
          CHAT ({messages.length + worldMessages.length})
        </button>

        {isMultiplayer ? (
          <>
            {!voiceJoined ? (
              <button
                type="button"
                onClick={onJoinVoice}
                className="btn-emerald font-mono"
                style={{
                  height: inlineMode ? 34 : 40,
                  padding: inlineMode ? '0 10px' : '0 13px',
                  borderRadius: 999,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: inlineMode ? 10 : 11,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <PhoneCall size={inlineMode ? 13 : 14} />
                VOICE ON
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onToggleMic}
                  className="velvet-glass"
                  title={micMuted ? 'Unmute Mic' : 'Mute Mic'}
                  style={{
                    width: inlineMode ? 34 : 40,
                    height: inlineMode ? 34 : 40,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                    borderColor: micMuted || isSilenced ? '#E11D48' : '#10B981',
                    color: micMuted || isSilenced ? '#FDA4AF' : '#34D399'
                  }}
                >
                  {micMuted || isSilenced ? <MicOff size={15} /> : <Mic size={15} />}
                </button>
                <button
                  type="button"
                  onClick={onToggleDeafen}
                  className="velvet-glass"
                  title={deafened ? 'Undeafen Audio' : 'Mute Voice Output'}
                  style={{
                    width: inlineMode ? 34 : 40,
                    height: inlineMode ? 34 : 40,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                    color: deafened ? '#F6CE6E' : '#E5E7EB'
                  }}
                >
                  {deafened ? <HeadphoneOff size={15} /> : <Headphones size={15} />}
                </button>
                <button
                  type="button"
                  onClick={onLeaveVoice}
                  className="btn-crimson"
                  title="Leave Voice Chat"
                  style={{
                    width: inlineMode ? 34 : 40,
                    height: inlineMode ? 34 : 40,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <PhoneOff size={14} />
                </button>
              </>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              setOpen(true);
              setChannelTab('world');
            }}
            className="velvet-glass font-mono"
            title="Live P2P Voice Chat works with friends in Online Squad Rooms"
            style={{
              height: inlineMode ? 34 : 40,
              padding: inlineMode ? '0 10px' : '0 13px',
              borderRadius: 999,
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              borderColor: 'rgba(52, 211, 153, 0.35)',
              color: '#6EE7B7',
              fontSize: inlineMode ? 9.5 : 10.5,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Mic size={inlineMode ? 12 : 14} />
            {inlineMode ? 'VOICE' : 'VOICE (SQUAD)'}
          </button>
        )}
      </div>
    </div>
  );
}
