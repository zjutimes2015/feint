/**
 * Cloudflare Worker + Durable Object (`RingRoom`) for FEINT Mode A 1v1 Live Boxing Ring.
 *
 * Uses WebSocket Hibernation API (`acceptWebSocket`, `webSocketMessage`, `webSocketClose`)
 * and DO Alarms so idle rooms incur $0 compute duration while active 1v1 reaction-window
 * matches run with authoritative server-side hit/dodge/KO adjudication.
 */
import { DurableObject } from 'cloudflare:workers';
import {
  createRingMatchState,
  launchStrike,
  resolveDefense,
  tickRingState,
  type RingDefenseType,
  type RingMatchState,
  type RingSlot,
  type RingStrikeType,
} from '../../../src/lib/ring/protocol';

export interface Env {
  RING_ROOM: DurableObjectNamespace<RingRoom>;
}

type ClientMsg =
  | { type: 'join'; name?: string }
  | { type: 'strike'; strike: RingStrikeType }
  | { type: 'defend'; defense: RingDefenseType }
  | { type: 'guard_state'; tight: boolean }
  | { type: 'rematch' };

export class RingRoom extends DurableObject<Env> {
  private state: RingMatchState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS ring_history (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          room_code TEXT NOT NULL,
          winner TEXT NOT NULL,
          reason TEXT NOT NULL,
          hp_a INTEGER NOT NULL,
          hp_b INTEGER NOT NULL,
          finished_at INTEGER NOT NULL
        )
      `);
      const saved = await this.ctx.storage.get<RingMatchState>('match_state');
      if (saved) this.state = saved;
    });
  }

  private async persistAndBroadcast(): Promise<void> {
    if (!this.state) return;
    await this.ctx.storage.put('match_state', this.state);

    // Schedule an alarm for the earliest expiring reaction window or round end
    if (this.state.status === 'fighting') {
      const candidates = [this.state.endsAtMs];
      if (this.state.incoming.A)
        candidates.push(this.state.incoming.A.expiresAtMs);
      if (this.state.incoming.B)
        candidates.push(this.state.incoming.B.expiresAtMs);
      const nextWake = Math.min(...candidates);
      await this.ctx.storage.setAlarm(nextWake);
    } else if (this.state.status === 'finished' && this.state.winner) {
      this.ctx.storage.sql.exec(
        'INSERT INTO ring_history (room_code, winner, reason, hp_a, hp_b, finished_at) VALUES (?, ?, ?, ?, ?, ?)',
        this.state.roomCode,
        this.state.winner,
        this.state.winReason ?? 'decision',
        this.state.players.A.hp,
        this.state.players.B.hp,
        Date.now()
      );
    }

    const sockets = this.ctx.getWebSockets();
    const spectatorsCount = sockets.filter((s) =>
      this.ctx.getTags(s).includes('SPECTATOR')
    ).length;

    const payload = JSON.stringify({
      type: 'state',
      state: this.state,
      spectatorsCount,
    });
    for (const ws of sockets) {
      try {
        ws.send(payload);
      } catch {
        // Closed socket will be cleaned up on close event
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const roomCode = (url.searchParams.get('room') || 'RING01')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 8);

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return Response.json({
        ok: true,
        roomCode,
        playersConnected: this.ctx.getWebSockets().length,
        status: this.state?.status ?? 'waiting',
      });
    }

    const activeSockets = this.ctx.getWebSockets();
    const hasA = activeSockets.some((s) => this.ctx.getTags(s).includes('A'));
    const hasB = activeSockets.some((s) => this.ctx.getTags(s).includes('B'));
    const slot: RingSlot | 'SPECTATOR' = !hasA
      ? 'A'
      : !hasB
        ? 'B'
        : 'SPECTATOR';

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, [slot]);

    if (!this.state) {
      this.state = {
        ...createRingMatchState(
          roomCode,
          'Corner A',
          'Corner B',
          120,
          Date.now()
        ),
        status: 'waiting',
      };
    }

    server.send(JSON.stringify({ type: 'welcome', slot, roomCode }));

    // Start fight automatically once both Corner A and Corner B are connected
    const updatedSockets = this.ctx.getWebSockets();
    const bothReady =
      updatedSockets.some((s) => this.ctx.getTags(s).includes('A')) &&
      updatedSockets.some((s) => this.ctx.getTags(s).includes('B'));

    if (bothReady && this.state.status === 'waiting') {
      const now = Date.now();
      this.state = createRingMatchState(
        roomCode,
        this.state.players.A.name,
        this.state.players.B.name,
        120,
        now
      );
    }

    await this.persistAndBroadcast();
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(
    ws: WebSocket,
    message: string | ArrayBuffer
  ): Promise<void> {
    if (!this.state || typeof message !== 'string') return;
    const tags = this.ctx.getTags(ws);
    const slot = tags.includes('A') ? 'A' : tags.includes('B') ? 'B' : null;
    if (!slot) return;

    let msg: ClientMsg;
    try {
      msg = JSON.parse(message) as ClientMsg;
    } catch {
      return;
    }

    const now = Date.now();
    this.state = tickRingState(this.state, now);

    if (msg.type === 'join' && msg.name) {
      const cleanName = msg.name.trim().slice(0, 24) || `Corner ${slot}`;
      this.state = {
        ...this.state,
        players: {
          ...this.state.players,
          [slot]: { ...this.state.players[slot], name: cleanName },
        },
      };
    } else if (msg.type === 'guard_state') {
      this.state = {
        ...this.state,
        players: {
          ...this.state.players,
          [slot]: {
            ...this.state.players[slot],
            guardTight: Boolean(msg.tight),
          },
        },
      };
    } else if (msg.type === 'strike') {
      this.state = launchStrike(this.state, slot, msg.strike, now);
    } else if (msg.type === 'defend') {
      this.state = resolveDefense(this.state, slot, msg.defense, now);
    } else if (msg.type === 'rematch' && this.state.status === 'finished') {
      this.state = createRingMatchState(
        this.state.roomCode,
        this.state.players.A.name,
        this.state.players.B.name,
        120,
        now
      );
    }

    await this.persistAndBroadcast();
  }

  async alarm(): Promise<void> {
    if (!this.state) return;
    this.state = tickRingState(this.state, Date.now());
    await this.persistAndBroadcast();
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    try {
      ws.close();
    } catch {
      // already closed
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/healthz') {
      return Response.json({ ok: true, service: 'feint-ring-room' });
    }
    const match = url.pathname.match(/^\/ws\/([A-Za-z0-9]{2,12})$/);
    if (!match) {
      return Response.json(
        { error: 'Use /ws/<ROOM_CODE> to join a 1v1 boxing ring' },
        { status: 404 }
      );
    }
    const roomCode = match[1].toUpperCase();
    const stub = env.RING_ROOM.getByName(roomCode);
    const forwardUrl = new URL(request.url);
    forwardUrl.searchParams.set('room', roomCode);
    return stub.fetch(new Request(forwardUrl.toString(), request));
  },
};
