import { useState, type FormEvent } from 'react';
import {
  Headphones,
  HeadphoneOff,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  X
} from 'lucide-react';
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
  isMultiplayer: boolean;
  isSilenced: boolean;
  voiceJoined: boolean;
  micMuted: boolean;
  deafened: boolean;
  voiceStatusMsg: string | null;
  onJoinVoice: () => void;
  onLeaveVoice: () => void;
  onToggleMic: () => void;
  onToggleDeafen: () => void;
  onSendChat: (text: string) => void;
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
  isMultiplayer,
  isSilenced,
  voiceJoined,
  micMuted,
  deafened,
  voiceStatusMsg,
  onJoinVoice,
  onLeaveVoice,
  onToggleMic,
  onToggleDeafen,
  onSendChat
}: TableCommsBarProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [unread, setUnread] = useState(0);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || isSilenced) return;
    onSendChat(draft.trim());
    setDraft('');
  };

  return (
    <div style={{ position: 'fixed', bottom: 16, left: 16, zIndex: 42 }}>
      {open && (
        <div
          className="royale-panel"
          style={{
            width: 310,
            maxWidth: 'calc(100vw - 32px)',
            borderRadius: 12,
            padding: 12,
            marginBottom: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 8
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="font-mono" style={{ fontSize: 11, color: '#10B981', fontWeight: 700 }}>
              {isMultiplayer ? 'SQUAD LIVE COMMS' : 'TABLE CHAT & TAUNTS'}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              style={{ background: 'transparent', border: 'none', color: '#94A3B8', cursor: 'pointer' }}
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
            {messages.length === 0 ? (
              <div className="font-mono" style={{ fontSize: 11, color: '#64748B', paddingTop: 12 }}>
                Send a message or tap a quick reaction below!
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  style={{
                    padding: '6px 8px',
                    borderRadius: 6,
                    background: '#080C10',
                    borderLeft: `3px solid ${SUIT_PALETTES[m.senderColor]?.hex ?? '#F59E0B'}`
                  }}
                >
                  <div
                    className="font-mono"
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      color: SUIT_PALETTES[m.senderColor]?.hex ?? '#F59E0B'
                    }}
                  >
                    {m.senderName}
                  </div>
                  <div style={{ fontSize: 12, color: '#E2E8F0', marginTop: 1 }}>{m.text}</div>
                </div>
              ))
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
            {QUICK_TAUNTS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isSilenced}
                onClick={() => onSendChat(q)}
                className="font-mono"
                style={{
                  padding: '3px 7px',
                  borderRadius: 5,
                  border: '1px solid var(--border-steel)',
                  background: '#111827',
                  color: '#CBD5E1',
                  fontSize: 10,
                  cursor: isSilenced ? 'not-allowed' : 'pointer',
                  opacity: isSilenced ? 0.45 : 1
                }}
              >
                {q}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 6 }}>
            <input
              value={draft}
              maxLength={120}
              disabled={isSilenced}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={isSilenced ? 'Silenced for 1 round!' : 'Type chat...'}
              style={{
                flex: 1,
                background: '#080C10',
                border: '1px solid var(--border-steel)',
                borderRadius: 6,
                padding: '7px 10px',
                color: '#F1F5F9',
                fontSize: 12,
                outline: 'none'
              }}
            />
            <button
              type="submit"
              disabled={isSilenced}
              className="btn-emerald"
              style={{
                width: 34,
                borderRadius: 6,
                display: 'grid',
                placeItems: 'center',
                cursor: isSilenced ? 'not-allowed' : 'pointer'
              }}
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      )}

      {/* Always-accessible Voice + Chat Dock */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          type="button"
          onClick={() => {
            setOpen((v) => !v);
            setUnread(0);
          }}
          className="royale-panel font-mono"
          style={{
            height: 40,
            padding: '0 12px',
            borderRadius: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 7,
            color: open ? '#10B981' : '#E2E8F0',
            borderColor: open ? '#10B981' : 'var(--border-steel)',
            fontSize: 11,
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          <MessageSquare size={15} />
          CHAT ({messages.length})
          {unread > 0 && !open && (
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#E11D48' }} />
          )}
        </button>

        {isMultiplayer && (
          <>
            {!voiceJoined ? (
              <button
                type="button"
                onClick={onJoinVoice}
                className="btn-emerald font-mono"
                style={{
                  height: 40,
                  padding: '0 12px',
                  borderRadius: 10,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <PhoneCall size={14} />
                VOICE ON
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onToggleMic}
                  className="royale-panel"
                  title={micMuted ? 'Unmute Mic' : 'Mute Mic'}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                    borderColor: micMuted || isSilenced ? '#E11D48' : '#10B981',
                    color: micMuted || isSilenced ? '#FDA4AF' : '#34D399'
                  }}
                >
                  {micMuted || isSilenced ? <MicOff size={16} /> : <Mic size={16} />}
                </button>
                <button
                  type="button"
                  onClick={onToggleDeafen}
                  className="royale-panel"
                  title={deafened ? 'Undeafen Audio' : 'Mute Voice Output'}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer',
                    color: deafened ? '#F59E0B' : '#CBD5E1'
                  }}
                >
                  {deafened ? <HeadphoneOff size={16} /> : <Headphones size={16} />}
                </button>
                <button
                  type="button"
                  onClick={onLeaveVoice}
                  className="btn-crimson"
                  title="Leave Voice Chat"
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    display: 'grid',
                    placeItems: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <PhoneOff size={15} />
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
