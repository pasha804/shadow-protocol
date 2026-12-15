import type { RealtimeChannel } from '@supabase/supabase-js';
import type { SuitColor } from '../types/uno';
import { supabase } from './supabaseClient';

export interface WorldChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: SuitColor;
  senderLevel: number;
  senderAvatar?: string;
  text: string;
  timestamp: number;
}

export class WorldChatClient {
  private channel: RealtimeChannel | null = null;

  connect(
    localUser: { id: string; codename: string; level: number },
    callbacks: {
      onMessage: (msg: WorldChatMessage) => void;
      onOnlineCount: (count: number) => void;
    }
  ): void {
    if (!supabase) return;
    this.disconnect();

    const ch = supabase.channel('uno_world_lounge_v1', {
      config: {
        presence: { key: localUser.id },
        broadcast: { self: false }
      }
    });

    ch.on('presence', { event: 'sync' }, () => {
      const state = ch.presenceState();
      const count = Math.max(1, Object.keys(state).length);
      callbacks.onOnlineCount(count);
    }).on('broadcast', { event: 'world_msg' }, ({ payload }) => {
      if (payload) callbacks.onMessage(payload as WorldChatMessage);
    });

    ch.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await ch.track({
          id: localUser.id,
          codename: localUser.codename,
          level: localUser.level,
          onlineAt: Date.now()
        });
      }
    });

    this.channel = ch;
  }

  sendMessage(msg: WorldChatMessage): void {
    if (!this.channel) return;
    void this.channel.send({
      type: 'broadcast',
      event: 'world_msg',
      payload: msg
    });
  }

  disconnect(): void {
    if (this.channel && supabase) {
      void this.channel.untrack();
      void supabase.removeChannel(this.channel);
      this.channel = null;
    }
  }
}
