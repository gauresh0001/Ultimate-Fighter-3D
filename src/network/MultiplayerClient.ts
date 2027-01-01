import { ArenaId, FighterId, FighterRuntimeInput, MatchSnapshot, NetworkRoomState } from '../game/types';

export interface MultiplayerEvents {
  onStatus?: (status: 'connecting' | 'connected' | 'disconnected' | 'error') => void;
  onLatency?: (ms: number) => void;
  onRoomUpdate?: (role: 'host' | 'guest', room: NetworkRoomState) => void;
  onMatchStart?: (payload: {
    hostFighter: FighterId;
    guestFighter: FighterId;
    hostName: string;
    guestName: string;
    arenaId: ArenaId;
  }) => void;
  onGuestInput?: (input: FighterRuntimeInput, seq: number) => void;
  onHostState?: (state: MatchSnapshot, seq: number) => void;
  onPeerDisconnected?: (message: string) => void;
  onPaused?: (paused: boolean) => void;
  onError?: (message: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private pingTimer: number | null = null;
  private sendSeq = 0;
  private lastRecvSeq = 0;
  public role: 'host' | 'guest' | null = null;
  public room: NetworkRoomState | null = null;
  private events: MultiplayerEvents = {};

  public setEvents(events: MultiplayerEvents): void {
    this.events = events;
  }

  public connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws`;
      this.events.onStatus?.('connecting');
      const socket = new WebSocket(url);
      this.ws = socket;

      const timeout = window.setTimeout(() => {
        socket.close();
        reject(new Error('Connection timed out'));
      }, 6000);

      socket.onopen = () => {
        window.clearTimeout(timeout);
        this.events.onStatus?.('connected');
        this.startHeartbeat();
        resolve();
      };

      socket.onerror = () => {
        window.clearTimeout(timeout);
        this.events.onStatus?.('error');
        this.events.onError?.('Unable to reach multiplayer server.');
        reject(new Error('WebSocket error'));
      };

      socket.onclose = () => {
        this.stopHeartbeat();
        this.events.onStatus?.('disconnected');
      };

      socket.onmessage = (ev) => {
        this.handleMessage(String(ev.data));
      };
    });
  }

  private handleMessage(raw: string): void {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    const type = String(msg.type || '');
    if (type === 'pong') {
      const sentTs = Number(msg.ts || 0);
      if (sentTs > 0) {
        this.events.onLatency?.(Math.max(1, Math.round(performance.now() - sentTs)));
      }
      return;
    }

    if (type === 'room:created') {
      this.role = 'host';
      this.room = msg.room as NetworkRoomState;
      this.lastRecvSeq = 0;
      this.events.onRoomUpdate?.('host', this.room);
      return;
    }

    if (type === 'room:joined') {
      this.role = 'guest';
      this.room = msg.room as NetworkRoomState;
      this.lastRecvSeq = 0;
      this.events.onRoomUpdate?.('guest', this.room);
      return;
    }

    if (type === 'room:state') {
      this.room = msg.room as NetworkRoomState;
      if (this.role) {
        this.events.onRoomUpdate?.(this.role, this.room);
      }
      return;
    }

    if (type === 'room:error') {
      this.events.onError?.(String(msg.message || 'Multiplayer error'));
      return;
    }

    if (type === 'match:started') {
      this.sendSeq = 0;
      this.lastRecvSeq = 0;
      this.events.onMatchStart?.({
        hostFighter: msg.hostFighter as FighterId,
        guestFighter: msg.guestFighter as FighterId,
        hostName: String(msg.hostName || 'PLAYER 1'),
        guestName: String(msg.guestName || 'PLAYER 2'),
        arenaId: msg.arenaId as ArenaId,
      });
      return;
    }

    if (type === 'guest:input') {
      const seq = Number(msg.seq || 0);
      if (seq <= this.lastRecvSeq) return;
      this.lastRecvSeq = seq;
      this.events.onGuestInput?.(msg.input as FighterRuntimeInput, seq);
      return;
    }

    if (type === 'host:state') {
      const seq = Number(msg.seq || 0);
      if (seq <= this.lastRecvSeq) return;
      this.lastRecvSeq = seq;
      this.events.onHostState?.(msg.state as MatchSnapshot, seq);
      return;
    }

    if (type === 'peer:disconnected') {
      this.events.onPeerDisconnected?.(String(msg.message || 'Opponent disconnected.'));
      return;
    }

    if (type === 'match:paused') {
      this.events.onPaused?.(Boolean(msg.paused));
    }
  }

  public async createRoom(
    fighterId: FighterId,
    arenaId: ArenaId,
    playerName: string,
  ): Promise<void> {
    await this.connect();
    this.send({ type: 'room:create', fighterId, arenaId, playerName });
  }

  public async joinRoom(
    code: string,
    fighterId: FighterId,
    playerName: string,
  ): Promise<void> {
    await this.connect();
    this.send({ type: 'room:join', code, fighterId, playerName });
  }

  public updateName(playerName: string): void {
    this.send({ type: 'lobby:name', playerName });
  }

  public selectFighter(fighterId: FighterId, arenaId?: ArenaId): void {
    this.send({ type: 'lobby:select', fighterId, arenaId });
  }

  public setReady(ready: boolean): void {
    this.send({ type: 'lobby:ready', ready });
  }

  public startMatch(): void {
    this.send({ type: 'match:start' });
  }

  public requestRematch(): void {
    this.send({ type: 'match:rematch' });
  }

  public sendGuestInput(input: FighterRuntimeInput): void {
    this.sendSeq += 1;
    this.send({
      type: 'guest:input',
      seq: this.sendSeq,
      ts: Date.now(),
      input,
    });
  }

  public sendHostState(state: MatchSnapshot): void {
    this.sendSeq += 1;
    this.send({
      type: 'host:state',
      seq: this.sendSeq,
      ts: Date.now(),
      state,
    });
  }

  public leaveRoom(): void {
    this.send({ type: 'room:leave' });
    this.role = null;
    this.room = null;
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.pingTimer = window.setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'ping', ts: performance.now() }));
      }
    }, 1500);
  }

  private stopHeartbeat(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  public disconnect(): void {
    this.stopHeartbeat();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.role = null;
    this.room = null;
  }
}

export const multiplayerClient = new MultiplayerClient();
