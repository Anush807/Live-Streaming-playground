// server.js - Enhanced for OBS -> YOLO Processing Pipeline
const NodeMediaServer = require("node-media-server");
const express = require("express");
const path = require("path");
const os = require("os");

const httpConfig = {
  port: 8000,
  allow_origin: "*",
  mediaroot: "./media"
};

const rtmpConfig = {
  port: 1935,
  chunk_size: 60000,
  gop_cache: true,
  ping: 10,
  ping_timeout: 60
};

const transformationConfig = {
  ffmpeg: "ffmpeg",
  tasks: [
    {
      app: "live",
      hls: true,
      hlsFlags: "[hls_time=2:hls_list_size=3:hls_flags=delete_segments]",
      hlsKeep: false
    }
  ],
  MediaRoot: "./media"
};

const config = {
  http: httpConfig,
  rtmp: rtmpConfig,
  trans: transformationConfig
};

const nms = new NodeMediaServer(config);

// Event handlers for monitoring streams
nms.on('prePublish', (id, StreamPath, args) => {
  console.log('\n[Stream Event] Publisher connected');
  console.log('  Stream Path:', StreamPath);
  console.log('  Stream ID:', id);
  
  // Detect which stream is being published
  if (StreamPath === '/live/stream') {
    console.log('  📹 OBS Input Stream detected');
    console.log('  ℹ️  Python processor should now receive this stream');
  } else if (StreamPath === '/live/processed') {
    console.log('  ✅ Processed Stream (YOLO output) detected');
    console.log('  ℹ️  Viewers can now watch the processed stream');
  }
});

nms.on('postPublish', (id, StreamPath, args) => {
  console.log(`\n[Stream Event] Stream started: ${StreamPath}`);
});

nms.on('donePublish', (id, StreamPath, args) => {
  console.log(`\n[Stream Event] Stream ended: ${StreamPath}`);
});

nms.run();

const app = express();
app.use(express.static("public"));

app.get("/streamer", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "streamer.html"));
});

app.get("/viewer", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "viewer.html"));
});

// New endpoint for processed stream viewer
app.get("/processed-viewer", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "processed-viewer.html"));
});

const EXPRESS_PORT = 3000;

// Get local network IPv4
function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (let iface of Object.values(interfaces)) {
    for (let config of iface) {
      if (
        config.family === "IPv4" &&
        !config.internal &&
        (config.address.startsWith("192.") ||
         config.address.startsWith("10.") ||
         config.address.startsWith("172.") )
      ) {
        return config.address;
      }
    }
  }
  return "localhost";
}

const localIP = getLocalIP();

const server = app.listen(EXPRESS_PORT, "0.0.0.0", () => {
  console.log("\n" + "=".repeat(70));
  console.log("🎬 STREAMING SERVER WITH YOLO PROCESSING");
  console.log("=".repeat(70));
  
  console.log("\n📡 Server Status:");
  console.log("  ✅ Express Server: http://localhost:" + EXPRESS_PORT);
  console.log("  ✅ RTMP Server: Port " + rtmpConfig.port);
  console.log("  ✅ HLS Server: Port " + httpConfig.port);
  
  console.log("\n🔧 Setup Instructions:");
  console.log("  1. Start this server (already running ✓)");
  console.log("  2. Configure OBS:");
  console.log("     - Settings > Stream");
  console.log("     - Server: rtmp://localhost:1935/live");
  console.log("     - Stream Key: stream");
  console.log("  3. Start Python processor:");
  console.log("     python rtmp_stream_processor.py");
  console.log("  4. Start OBS streaming");
  
  console.log("\n📺 Stream URLs:");
  console.log("\n  OBS Input Stream (raw with bg removal):");
  console.log("    RTMP: rtmp://localhost:1935/live/stream");
  console.log("    HLS:  http://localhost:8000/live/stream/index.m3u8");
  
  console.log("\n  Processed Stream (with YOLO detection):");
  console.log("    RTMP: rtmp://localhost:1935/live/processed");
  console.log("    HLS:  http://localhost:8000/live/processed/index.m3u8");
  console.log("    Web:  http://localhost:3000/processed-viewer");
  
  console.log("\n🌐 Network Access (LAN):");
  console.log(`  OBS Server: rtmp://${localIP}:1935/live`);
  console.log(`  Viewer: http://${localIP}:3000/processed-viewer`);
  
  console.log("\n💡 VLC Player URLs:");
  console.log("  Raw stream:       rtmp://" + localIP + ":1935/live/stream");
  console.log("  Processed stream: rtmp://" + localIP + ":1935/live/processed");
  
  console.log("\n" + "=".repeat(70));
  console.log("Server ready! Waiting for OBS stream...\n");
});

process.on('SIGINT', () => {
  console.log('\n\n🛑 Shutting down server...');
  server.close(() => {
    console.log('✅ Server stopped successfully');
    process.exit(0);
  });
});