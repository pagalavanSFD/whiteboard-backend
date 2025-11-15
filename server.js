const express = require("express");
const path = require("path");
const http = require("http");
const WebSocket = require("ws");
const setupWSConnection = require("y-websocket/bin/utils").setupWSConnection;

const PORT = process.env.PORT || 3000;
const app = express();

// Serve static files from the React build
app.use(express.static(path.join(__dirname, "../client/dist")));

// Health check endpoint
app.get("/health", (req, res) => res.json({ ok: true }));

// Serve React app for all other routes
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../client/dist/index.html"));
});

const server = http.createServer(app);

const wss = new WebSocket.Server({
  noServer: true,
  perMessageDeflate: false,
});

// heartbeat to prevent idle kills
setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, 10000);

// Handle WebSocket upgrades
server.on("upgrade", (request, socket, head) => {
  request.headers["x-forwarded-proto"] = "wss";

  wss.handleUpgrade(request, socket, head, (ws) => {
    ws.isAlive = true;
    ws.on("pong", () => (ws.isAlive = true));

    setupWSConnection(ws, request, {
      gc: false,
      maxDebounceTime: 0,
      maxWriteTimeout: 0,
    });
  });
});

server.listen(PORT, () => {
  console.log(`🟢 Replit Yjs WebSocket + frontend running on :${PORT}`);
});
