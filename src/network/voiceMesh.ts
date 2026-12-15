export type VoiceSignalPayload =
  | { type: 'voice_join'; from: string }
  | { type: 'voice_leave'; from: string }
  | { type: 'offer'; from: string; to: string; sdp: RTCSessionDescriptionInit }
  | { type: 'answer'; from: string; to: string; sdp: RTCSessionDescriptionInit }
  | { type: 'ice'; from: string; to: string; candidate: RTCIceCandidateInit };

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

/**
 * Lightweight WebRTC peer-to-peer mesh over Supabase Realtime signaling.
 * Keeps audio off servers (100% Free Tier) and monitors AudioContext levels
 * for live avatar speaking indicators.
 */
export class VoiceMeshManager {
  private localId = '';
  private localStream: MediaStream | null = null;
  private peers = new Map<string, RTCPeerConnection>();
  private audioEls = new Map<string, HTMLAudioElement>();
  private analysers = new Map<string, { analyser: AnalyserNode; data: Uint8Array }>();
  private audioCtx: AudioContext | null = null;
  private meterTimer: number | null = null;
  private micMuted = false;
  private forcedSilence = false;
  private deafened = false;
  private active = false;
  private sendSignal: ((sig: VoiceSignalPayload) => void) | null = null;
  private onSpeakingChange: ((speakingIds: string[]) => void) | null = null;

  configure(
    localId: string,
    sendSignal: (sig: VoiceSignalPayload) => void,
    onSpeakingChange: (speakingIds: string[]) => void
  ): void {
    this.localId = localId;
    this.sendSignal = sendSignal;
    this.onSpeakingChange = onSpeakingChange;
  }

  async joinVoice(peerIds: string[]): Promise<{ ok: boolean; error?: string }> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return { ok: false, error: 'Browser microphone API unavailable' };
    }
    try {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false
      });
    } catch {
      return { ok: false, error: 'Microphone permission denied — Text Chat still active' };
    }

    this.active = true;
    this.applyMicEnabled();
    this.attachAnalyser(this.localId, this.localStream);
    this.startMeterLoop();
    this.sendSignal?.({ type: 'voice_join', from: this.localId });

    for (const peerId of peerIds) {
      if (peerId !== this.localId && this.localId.localeCompare(peerId) < 0) {
        await this.initiateOffer(peerId);
      }
    }
    return { ok: true };
  }

  setMicMuted(muted: boolean): void {
    this.micMuted = muted;
    this.applyMicEnabled();
  }

  setForcedSilence(silenced: boolean): void {
    this.forcedSilence = silenced;
    this.applyMicEnabled();
  }

  setDeafened(deafened: boolean): void {
    this.deafened = deafened;
    for (const el of this.audioEls.values()) {
      el.muted = deafened;
    }
  }

  private applyMicEnabled(): void {
    if (!this.localStream) return;
    const enabled = !this.micMuted && !this.forcedSilence;
    for (const track of this.localStream.getAudioTracks()) {
      track.enabled = enabled;
    }
  }

  async handleSignal(sig: VoiceSignalPayload): Promise<void> {
    if (!this.active) return;
    if (sig.from === this.localId) return;

    if (sig.type === 'voice_leave') {
      this.closePeer(sig.from);
      return;
    }

    if (sig.type === 'voice_join') {
      if (this.localId.localeCompare(sig.from) < 0) {
        await this.initiateOffer(sig.from);
      }
      return;
    }

    if (sig.to !== this.localId) return;

    if (sig.type === 'offer') {
      const pc = this.ensurePeer(sig.from);
      await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.sendSignal?.({ type: 'answer', from: this.localId, to: sig.from, sdp: answer });
    } else if (sig.type === 'answer') {
      const pc = this.peers.get(sig.from);
      if (pc && pc.signalingState !== 'stable') {
        await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
      }
    } else if (sig.type === 'ice') {
      const pc = this.peers.get(sig.from);
      if (pc && sig.candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(sig.candidate));
        } catch {
          // Ignore late ICE candidates after peer teardown
        }
      }
    }
  }

  private ensurePeer(remoteId: string): RTCPeerConnection {
    const existing = this.peers.get(remoteId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(ICE_SERVERS);
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.sendSignal?.({
          type: 'ice',
          from: this.localId,
          to: remoteId,
          candidate: e.candidate.toJSON()
        });
      }
    };

    pc.ontrack = (e) => {
      const stream = e.streams[0];
      if (!stream) return;
      let audio = this.audioEls.get(remoteId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        this.audioEls.set(remoteId, audio);
      }
      audio.srcObject = stream;
      audio.muted = this.deafened;
      void audio.play().catch(() => {});
      this.attachAnalyser(remoteId, stream);
    };

    this.peers.set(remoteId, pc);
    return pc;
  }

  private async initiateOffer(remoteId: string): Promise<void> {
    const pc = this.ensurePeer(remoteId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    this.sendSignal?.({ type: 'offer', from: this.localId, to: remoteId, sdp: offer });
  }

  private attachAnalyser(id: string, stream: MediaStream): void {
    if (typeof window === 'undefined') return;
    if (!this.audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.audioCtx = new Ctor();
    }
    try {
      const src = this.audioCtx.createMediaStreamSource(stream);
      const analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      this.analysers.set(id, { analyser, data: new Uint8Array(analyser.frequencyBinCount) });
    } catch {
      // Ignore analyser attachment failures on unsupported streams
    }
  }

  private startMeterLoop(): void {
    if (this.meterTimer !== null) window.clearInterval(this.meterTimer);
    this.meterTimer = window.setInterval(() => {
      const speaking: string[] = [];
      for (const [id, entry] of this.analysers.entries()) {
        if (id === this.localId && (this.micMuted || this.forcedSilence)) continue;
        entry.analyser.getByteFrequencyData(entry.data as Uint8Array<ArrayBuffer>);
        let sum = 0;
        for (let i = 0; i < entry.data.length; i++) sum += entry.data[i];
        const avg = sum / Math.max(1, entry.data.length);
        if (avg > 14) speaking.push(id);
      }
      this.onSpeakingChange?.(speaking);
    }, 180);
  }

  private closePeer(remoteId: string): void {
    const pc = this.peers.get(remoteId);
    if (pc) {
      pc.close();
      this.peers.delete(remoteId);
    }
    const audio = this.audioEls.get(remoteId);
    if (audio) {
      audio.srcObject = null;
      this.audioEls.delete(remoteId);
    }
    this.analysers.delete(remoteId);
  }

  leaveVoice(): void {
    if (this.active) {
      this.sendSignal?.({ type: 'voice_leave', from: this.localId });
    }
    this.active = false;
    if (this.meterTimer !== null) {
      window.clearInterval(this.meterTimer);
      this.meterTimer = null;
    }
    for (const id of [...this.peers.keys()]) {
      this.closePeer(id);
    }
    if (this.localStream) {
      for (const t of this.localStream.getTracks()) t.stop();
      this.localStream = null;
    }
    this.analysers.clear();
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.onSpeakingChange?.([]);
  }
}
