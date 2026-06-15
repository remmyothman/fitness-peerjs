// Minimal PeerJS-compatible WebSocket signaling server
// Works behind any proxy (Render, cPanel, etc.)
const { createServer } = require('http');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 9000;
const server = createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ name: 'rem.my FITNESS PeerJS Server', status: 'ok' }));
});

const wss = new WebSocketServer({ server, path: '/peerjs' });

// Track connected peers by ID
const peers = new Map();

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, 'http://localhost');
  const id = url.searchParams.get('id') || '';
  const token = url.searchParams.get('token') || '';

  if (!id) {
    ws.close(4000, 'Missing peer ID');
    return;
  }

  peers.set(id, ws);
  console.log(`Peer connected: ${id} (${peers.size} online)`);

  ws.send(JSON.stringify({ type: 'OPEN' }));

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());

      // Forward signaling messages to target peer
      if (msg.type === 'OFFER' || msg.type === 'ANSWER' || msg.type === 'CANDIDATE' || msg.type === 'LEAVE') {
        const target = peers.get(msg.dst);
        if (target && target.readyState === 1) {
          target.send(JSON.stringify({
            type: msg.type,
            src: msg.src || id,
            payload: msg.payload,
            dst: msg.dst
          }));
        }
      }
    } catch (e) {
      // Ignore malformed messages
    }
  });

  ws.on('close', () => {
    peers.delete(id);
    console.log(`Peer disconnected: ${id} (${peers.size} online)`);
  });

  ws.on('error', () => {});
});

server.listen(PORT, () => {
  console.log(`PeerJS signaling server running on port ${PORT}`);
});
