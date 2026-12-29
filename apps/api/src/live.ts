import {
  Controller,
  Injectable,
  type BeforeApplicationShutdown,
  Post,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth } from "@nestjs/swagger";
import {
  WebSocketGateway,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  type OnGatewayInit,
} from "@nestjs/websockets";
import type { WebSocket } from "ws";
import { Subject, WorkOSGuard } from "./auth.js";
import { hashToken, newToken } from "./secrets.js";
import { WorkspaceService } from "./workspace.js";

/** Who hears about a change. */
export const room = {
  /** Every guest inside a story, whichever link they used. */
  gist: (id: string) => "gist:" + id,
  /** Guests inside through one link. They share its comments. */
  link: (id: string) => "link:" + id,
  /** Everyone at a link, waiting guests included. */
  door: (id: string) => "door:" + id,
  guest: (id: string) => "guest:" + id,
  owner: (id: string) => "owner:" + id,
  /** The squad on a detective board. */
  case: (id: string) => "case:" + id,
  /** Anyone looking at a board through its view-only link. */
  viewers: (id: string) => "viewers:" + id,
  /** One person's place on one board. */
  detective: (id: string) => "detective:" + id,
};

const ticketLife = 30_000;
const maxTickets = 10_000;
const maxSockets = 5_000;

/**
 * Tells open pages that something changed, never what. They fetch it through
 * the usual checked routes, so a ping gives nothing away.
 *
 * Held in memory, so it covers one API process. A second replica needs a
 * shared channel. Pages also check now and then without a ping.
 */
@Injectable()
export class LiveHub {
  private readonly rooms = new Map<string, Set<WebSocket>>();
  private readonly tickets = new Map<
    string,
    { rooms: string[]; until: number }
  >();

  /** A single-use pass, because browsers cannot send headers with a socket. */
  issue(rooms: string[]) {
    const now = Date.now();
    // Oldest first, so stop at the first one still good.
    for (const [key, { until }] of this.tickets) {
      if (until > now && this.tickets.size < maxTickets) break;
      this.tickets.delete(key);
    }
    const ticket = newToken();
    this.tickets.set(hashToken(ticket), { rooms, until: now + ticketLife });
    return { ticket };
  }

  redeem(ticket: string) {
    const key = hashToken(ticket);
    const found = this.tickets.get(key);
    this.tickets.delete(key);
    return found && found.until > Date.now() ? found.rooms : null;
  }

  join(socket: WebSocket, rooms: string[]) {
    for (const name of rooms) {
      const members = this.rooms.get(name) ?? new Set();
      this.rooms.set(name, members.add(socket));
    }
  }

  leave(socket: WebSocket) {
    for (const [name, members] of this.rooms)
      if (members.delete(socket) && !members.size) this.rooms.delete(name);
  }

  ping(...names: string[]) {
    const sockets = new Set(
      names.flatMap((name) => [...(this.rooms.get(name) ?? [])]),
    );
    for (const socket of sockets) socket.send("changed", () => {});
  }

  /** Ping, then hang up. Whoever may still listen asks for a new ticket. */
  end(name: string) {
    this.ping(name);
    for (const socket of [...(this.rooms.get(name) ?? [])]) {
      this.leave(socket);
      socket.close();
    }
  }
}

@WebSocketGateway({ path: "/v1/live", maxPayload: 256 })
export class LiveGateway
  implements
    OnGatewayInit,
    OnGatewayConnection,
    OnGatewayDisconnect,
    BeforeApplicationShutdown
{
  private readonly sockets = new Map<WebSocket, { alive: boolean }>();
  private beat?: NodeJS.Timeout;
  constructor(private readonly live: LiveHub) {}

  afterInit() {
    // Phones vanish without saying goodbye.
    this.beat = setInterval(() => {
      for (const [socket, state] of this.sockets) {
        if (!state.alive) socket.terminate();
        state.alive = false;
        socket.ping(() => {});
      }
    }, 30_000);
    this.beat.unref();
  }

  handleConnection(socket: WebSocket) {
    if (this.sockets.size >= maxSockets) return socket.close(1013);
    const state = { alive: true };
    this.sockets.set(socket, state);
    socket.on("pong", () => (state.alive = true));
    socket.on("error", () => socket.terminate());
    const late = setTimeout(() => socket.close(1008), 5_000);
    // The ticket is the only thing a client ever says.
    socket.once("message", (data) => {
      clearTimeout(late);
      const rooms = this.live.redeem(String(data));
      if (!rooms) return socket.close(1008);
      this.live.join(socket, rooms);
      socket.send("ready", () => {});
    });
    socket.once("close", () => clearTimeout(late));
  }

  handleDisconnect(socket: WebSocket) {
    this.sockets.delete(socket);
    this.live.leave(socket);
  }

  beforeApplicationShutdown() {
    clearInterval(this.beat);
    for (const socket of this.sockets.keys()) socket.terminate();
  }
}

@ApiBearerAuth()
@UseGuards(WorkOSGuard)
@Controller("live")
export class LiveController {
  constructor(
    private readonly live: LiveHub,
    private readonly users: WorkspaceService,
  ) {}
  @Post() async ticket(@Subject() subject: string) {
    const { id } = await this.users.user(subject);
    return this.live.issue([room.owner(id)]);
  }
}
