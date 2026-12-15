import type { SuitColor, UnoAction, UnoMatchState } from '../types/uno';
import type { TableChatMessage } from '../ui/components/TableCommsBar';
import type { VoiceSignalPayload } from './voiceMesh';

export interface PresencePeer {
  id: string;
  codename: string;
  color: SuitColor;
  avatarUrl?: string;
  level: number;
  rankTitle: string;
  joinedAt: number;
}

export interface INetworkAdapter {
  connect(
    roomCode: string,
    localPeer: PresencePeer,
    callbacks: {
      onPeersChanged: (peers: PresencePeer[], hostId: string) => void;
      onStateSync: (state: UnoMatchState) => void;
      onActionRequest: (action: UnoAction) => void;
      onChatMessage: (msg: TableChatMessage) => void;
      onVoiceSignal: (sig: VoiceSignalPayload) => void;
    }
  ): Promise<void>;
  sendAction(action: UnoAction): void;
  sendTargetedState(targetPlayerId: string, state: UnoMatchState): void;
  sendChat(msg: TableChatMessage): void;
  sendVoiceSignal(sig: VoiceSignalPayload): void;
  disconnect(): Promise<void>;
}
