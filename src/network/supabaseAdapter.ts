import type { RealtimeChannel } from '@supabase/supabase-js';
import type { MatchState } from '../types/game';
import type {
  INetworkAdapter,
  MovePacket,
  PlayerActionPacket,
  PresencePeer
} from './networkAdapter';
import { supabase } from './supabaseClient';

/**
 * Supabase Realtime (Presence + Broadcast) multiplayer adapter.
 * Throttles movement broadcasts to 5 Hz (200ms) to keep Realtime traffic
 * safely within Supabase Free Tier limits (100 msgs/sec, 2M msgs/month).
 */
export class SupabaseRealtimeAdapter implements INetworkAdapter {
  private channel: RealtimeChannel | null = null;
  private lastMoveSentAt = 0;
  private moveThrottleMs = 200;

  async connect(
    roomCode: string,
    localPeer: PresencePeer,
    callbacks: {
      onPeersChanged: (peers: PresencePeer[], hostId: string) => void;
      onStateSync: (state: MatchState) => void;
      onMoveReceived: (move: MovePacket) => void;
      onActionRequest: (action: PlayerActionPacket) => void;
    }
  ): Promise<void> {
    if (!supabase) {
      throw new Error('Supabase client is not initialized');
    }

    await this.disconnect();

    const channel = supabase.channel(`shadow_room:${roomCode}`, {
      config: {
        presence: { key: localPeer.id },
        broadcast: { self: false }
      }
    });

    channel
      .on('presence', { event: 'sync' }, () => {
        const presenceState = channel.presenceState<PresencePeer>();
        const peers: PresencePeer[] = [];
        for (const entries of Object.values(presenceState)) {
          if (entries && entries.length > 0) {
            peers.push(entries[0]);
          }
        }
        peers.sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id));
        const hostId = peers[0]?.id ?? localPeer.id;
        callbacks.onPeersChanged(peers, hostId);
      })
      .on('broadcast', { event: 'state_sync' }, ({ payload }) => {
        if (payload?.state) {
          callbacks.onStateSync(payload.state as MatchState);
        }
      })
      .on('broadcast', { event: 'move' }, ({ payload }) => {
        if (payload) {
          callbacks.onMoveReceived(payload as MovePacket);
        }
      })
      .on('broadcast', { event: 'action_req' }, ({ payload }) => {
        if (payload) {
          callbacks.onActionRequest(payload as PlayerActionPacket);
        }
      });

    await new Promise<void>((resolve, reject) => {
      channel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track(localPeer);
          resolve();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          reject(new Error(`Realtime channel error: ${status}`));
        }
      });
    });

    this.channel = channel;
  }

  sendMove(move: MovePacket): void {
    if (!this.channel) return;
    const now = performance.now();
    if (now - this.lastMoveSentAt < this.moveThrottleMs) return;
    this.lastMoveSentAt = now;
    void this.channel.send({
      type: 'broadcast',
      event: 'move',
      payload: move
    });
  }

  sendAction(action: PlayerActionPacket): void {
    if (!this.channel) return;
    void this.channel.send({
      type: 'broadcast',
      event: 'action_req',
      payload: action
    });
  }

  broadcastState(state: MatchState): void {
    if (!this.channel) return;
    void this.channel.send({
      type: 'broadcast',
      event: 'state_sync',
      payload: { state }
    });
  }

  async disconnect(): Promise<void> {
    if (this.channel && supabase) {
      await this.channel.untrack();
      await supabase.removeChannel(this.channel);
      this.channel = null;
    }
  }
}
