import type { RealtimeChannel } from '@supabase/supabase-js';
import type { UnoAction, UnoMatchState } from '../types/uno';
import type { TableChatMessage } from '../ui/components/TableCommsBar';
import type { INetworkAdapter, PresencePeer } from './networkAdapter';
import { supabase } from './supabaseClient';
import type { VoiceSignalPayload } from './voiceMesh';

export class SupabaseRealtimeAdapter implements INetworkAdapter {
  private channel: RealtimeChannel | null = null;
  private localId = '';

  async connect(
    roomCode: string,
    localPeer: PresencePeer,
    callbacks: {
      onPeersChanged: (peers: PresencePeer[], hostId: string) => void;
      onStateSync: (state: UnoMatchState) => void;
      onActionRequest: (action: UnoAction) => void;
      onChatMessage: (msg: TableChatMessage) => void;
      onVoiceSignal: (sig: VoiceSignalPayload) => void;
    }
  ): Promise<void> {
    if (!supabase) {
      throw new Error('Supabase client is not initialized');
    }

    await this.disconnect();
    this.localId = localPeer.id;

    const channel = supabase.channel(`uno_room:${roomCode}`, {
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
          if (entries && entries.length > 0) peers.push(entries[0]);
        }
        peers.sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id));
        const hostId = peers[0]?.id ?? localPeer.id;
        callbacks.onPeersChanged(peers, hostId);
      })
      .on('broadcast', { event: 'state_sync' }, ({ payload }) => {
        if (payload?.forPlayerId === this.localId && payload?.state) {
          callbacks.onStateSync(payload.state as UnoMatchState);
        }
      })
      .on('broadcast', { event: 'action_req' }, ({ payload }) => {
        if (payload) callbacks.onActionRequest(payload as UnoAction);
      })
      .on('broadcast', { event: 'chat_msg' }, ({ payload }) => {
        if (payload) callbacks.onChatMessage(payload as TableChatMessage);
      })
      .on('broadcast', { event: 'voice_sig' }, ({ payload }) => {
        if (payload) callbacks.onVoiceSignal(payload as VoiceSignalPayload);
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

  sendAction(action: UnoAction): void {
    if (!this.channel) return;
    void this.channel.send({ type: 'broadcast', event: 'action_req', payload: action });
  }

  sendTargetedState(targetPlayerId: string, state: UnoMatchState): void {
    if (!this.channel) return;
    void this.channel.send({
      type: 'broadcast',
      event: 'state_sync',
      payload: { forPlayerId: targetPlayerId, state }
    });
  }

  sendChat(msg: TableChatMessage): void {
    if (!this.channel) return;
    void this.channel.send({ type: 'broadcast', event: 'chat_msg', payload: msg });
  }

  sendVoiceSignal(sig: VoiceSignalPayload): void {
    if (!this.channel) return;
    void this.channel.send({ type: 'broadcast', event: 'voice_sig', payload: sig });
  }

  async disconnect(): Promise<void> {
    if (this.channel && supabase) {
      await this.channel.untrack();
      await supabase.removeChannel(this.channel);
      this.channel = null;
    }
  }
}
