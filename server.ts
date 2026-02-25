/**
 * Development WebSocket server (Bun built-in WS support).
 * Run with: bun run server
 *
 * Echoes every message back, and broadcasts a timestamp ping every 3 seconds.
 */

type SocketData = { id: string };

const clients = new Set<{ send(data: string): void }>();

const server = Bun.serve<SocketData, {}>({
  port: 8080,

  fetch(req, srv) {
    const upgraded = srv.upgrade(req, { data: { id: crypto.randomUUID() } });
    if (upgraded) return undefined;
    return new Response("WebSocket server — connect via ws://", { status: 200 });
  },

  websocket: {
    open(ws) {
      clients.add(ws);
      console.log(`[+] client connected: ${ws.data.id} (total: ${clients.size})`);
      ws.send(JSON.stringify({ type: "welcome", id: ws.data.id }));
    },

    message(ws, data) {
      const text = typeof data === "string" ? data : new TextDecoder().decode(data);
      console.log(`[→] ${ws.data.id}: ${text}`);
      // Echo back to sender
      ws.send(JSON.stringify({ type: "echo", data: text }));
    },

    close(ws) {
      clients.delete(ws);
      console.log(`[-] client disconnected: ${ws.data.id} (total: ${clients.size})`);
    },
  },
});

console.log(`WebSocket server running on ws://localhost:${server.port}`);

// Broadcast a timestamp ping to all clients every 3 seconds
setInterval(() => {
  const msg = JSON.stringify({ type: "ping", time: new Date().toISOString() });
  for (const client of clients) {
    client.send(msg);
  }
}, 3000);
