// Termi-Chat's server, without the network. Every function does what the handler with the same name in server.js does.

export interface Socket {
  id: string;
  room?: string;
  /** What is on this terminal. */
  screen: readonly string[];
}

export interface Server {
  sockets: readonly Socket[];
  /** How many people are in each room. An empty room doesn't exist. */
  rooms: Readonly<Record<string, number>>;
}

function count(rooms: Server['rooms'], room: string, change: number): Server['rooms'] {
  const { [room]: old = 0, ...others } = rooms;
  return old + change > 0 ? { ...others, [room]: old + change } : others;
}

const change = (server: Server, id: string, to: (socket: Socket) => Socket): Server =>
  ({ ...server, sockets: server.sockets.map(socket => (socket.id === id ? to(socket) : socket)) });

export function joinRoom(server: Server, id: string, room: string): Server {
  const { room: old } = server.sockets.find(socket => socket.id === id)!;
  const left = old ? count(server.rooms, old, -1) : server.rooms;
  return { ...change(server, id, socket => ({ ...socket, room, screen: [...socket.screen, `Joined room ${room}`] })), rooms: count(left, room, 1) };
}

export function roomMessage(server: Server, id: string, text: string): Server {
  const { room } = server.sockets.find(socket => socket.id === id)!;
  if (!room) return server;
  return {
    ...server,
    sockets: server.sockets.map(socket => {
      if (socket.id === id) return { ...socket, screen: [...socket.screen, `> ${text}`] };
      // Everyone else in the room gets it, and the sender doesn't.
      return socket.room === room ? { ...socket, screen: [...socket.screen, `[${id.slice(0, 4)}]: ${text}`] } : socket;
    }),
  };
}

export const START: Server = [['kQ3x9B', 'tea'], ['Zp7vLm', 'tea'], ['aW2e0T', 'chess']].reduce(
  (server, [id, room]) => joinRoom({ ...server, sockets: [...server.sockets, { id, screen: [] }] }, id, room),
  { sockets: [], rooms: {} } as Server,
);
