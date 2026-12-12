import type { GadgetId, MatchState, SabotageType, SuitColor, Vec2 } from '../types/game';

export interface PresencePeer {
  id: string;
  codename: string;
  color: SuitColor;
  gadget: GadgetId;
  joinedAt: number;
}

export interface MovePacket {
  playerId: string;
  pos: Vec2;
  vel: Vec2;
  aimAngle: number;
  inVent: boolean;
}

export type PlayerActionPacket =
  | { type: 'complete_task'; playerId: string; taskId: string }
  | { type: 'kill'; killerId: string; victimId: string }
  | { type: 'sabotage'; moleId: string; sabotageType: SabotageType }
  | { type: 'repair_sabotage'; playerId: string; nodeId: string }
  | { type: 'report_body'; reporterId: string; bodyId: string }
  | { type: 'emergency_meeting'; callerId: string }
  | { type: 'vote'; voterId: string; targetId: string | 'skip' }
  | { type: 'chat'; senderId: string; text: string }
  | { type: 'vent_move'; playerId: string; inVent: boolean; pos: Vec2 };

export interface INetworkAdapter {
  connect(
    roomCode: string,
    localPeer: PresencePeer,
    callbacks: {
      onPeersChanged: (peers: PresencePeer[], hostId: string) => void;
      onStateSync: (state: MatchState) => void;
      onMoveReceived: (move: MovePacket) => void;
      onActionRequest: (action: PlayerActionPacket) => void;
    }
  ): Promise<void>;
  sendMove(move: MovePacket): void;
  sendAction(action: PlayerActionPacket): void;
  broadcastState(state: MatchState): void;
  disconnect(): Promise<void>;
}
