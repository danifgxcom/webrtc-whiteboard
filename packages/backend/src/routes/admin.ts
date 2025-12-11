import { Express, Request, Response } from 'express';
import { SignalingService } from '../services/signaling-service.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createAdminRoutes(app: Express, signalingService: SignalingService): void {
  const roomManager = signalingService.getRoomManager();
  const fileStorage = signalingService.getFileStorage();

  // Get server statistics
  app.get('/api/admin/stats', (_req: Request, res: Response) => {
    const roomStats = roomManager.getStats();
    const fileStats = fileStorage.getStats();
    const fileLimits = fileStorage.getLimits();

    res.json({
      rooms: roomStats,
      files: fileStats,
      limits: fileLimits,
      uptime: process.uptime(),
      memory: process.memoryUsage(),
    });
  });

  // Get all rooms with details
  app.get('/api/admin/rooms', (_req: Request, res: Response) => {
    const rooms = roomManager.getAllRooms();
    const roomsWithFiles = rooms.map(room => {
      const roomFiles = fileStorage.getRoomFiles(room.roomId);
      return {
        ...room,
        files: roomFiles.length,
        filesSize: roomFiles.reduce((sum, f) => sum + f.fileSize, 0),
      };
    });

    res.json({
      rooms: roomsWithFiles,
      total: roomsWithFiles.length,
    });
  });

  // Get specific room details
  app.get('/api/admin/rooms/:roomId', (req: Request, res: Response) => {
    const { roomId } = req.params;
    const rooms = roomManager.getAllRooms();
    const room = rooms.find(r => r.roomId === roomId);

    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }

    const files = fileStorage.getRoomFiles(roomId);

    res.json({
      ...room,
      files,
    });
  });

  // Close a specific room
  app.delete('/api/admin/rooms/:roomId', (req: Request, res: Response) => {
    const { roomId } = req.params;

    // Close the room (disconnect all peers)
    const roomClosed = roomManager.closeRoom(roomId);

    if (!roomClosed) {
      return res.status(404).json({ error: 'Room not found' });
    }

    // Delete all files for the room
    fileStorage.deleteRoomFiles(roomId);

    res.json({
      success: true,
      message: `Room ${roomId} closed and all files deleted`,
    });
  });

  // Get all files across all rooms
  app.get('/api/admin/files', (_req: Request, res: Response) => {
    const allRooms = fileStorage.getAllRooms();

    res.json({
      rooms: allRooms,
      total: allRooms.reduce((sum, r) => sum + r.fileCount, 0),
    });
  });

  // Delete a specific file
  app.delete('/api/admin/files/:roomId/:fileId', (req: Request, res: Response) => {
    const { roomId, fileId } = req.params;

    const deleted = fileStorage.deleteFile(roomId, fileId);

    if (!deleted) {
      return res.status(404).json({ error: 'File not found' });
    }

    res.json({
      success: true,
      message: `File ${fileId} deleted`,
    });
  });

  // Serve admin HTML page
  app.get('/admin', (_req: Request, res: Response) => {
    res.send(`
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin Panel - WebRTC Whiteboard</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: #f5f5f5;
      padding: 20px;
    }
    .container { max-width: 1200px; margin: 0 auto; }
    h1 { color: #333; margin-bottom: 30px; }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 20px;
      margin-bottom: 30px;
    }
    .stat-card {
      background: white;
      padding: 20px;
      border-radius: 8px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    .stat-card h3 { color: #666; font-size: 14px; margin-bottom: 10px; }
    .stat-card .value { font-size: 32px; font-weight: bold; color: #2196F3; }
    .stat-card .label { font-size: 12px; color: #999; margin-top: 5px; }

    .section {
      background: white;
      padding: 20px;
      border-radius: 8px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
      margin-bottom: 20px;
    }
    .section h2 { margin-bottom: 20px; color: #333; }

    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 12px; text-align: left; border-bottom: 1px solid #eee; }
    th { background: #f9f9f9; font-weight: 600; color: #666; }
    tr:hover { background: #f9f9f9; }

    .btn {
      padding: 8px 16px;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-size: 14px;
      transition: all 0.2s;
    }
    .btn-danger {
      background: #f44336;
      color: white;
    }
    .btn-danger:hover { background: #d32f2f; }
    .btn-primary {
      background: #2196F3;
      color: white;
    }
    .btn-primary:hover { background: #1976D2; }

    .badge {
      display: inline-block;
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 600;
    }
    .badge-success { background: #4CAF50; color: white; }
    .badge-info { background: #2196F3; color: white; }

    .loading { text-align: center; padding: 40px; color: #999; }
    .error { background: #ffebee; color: #c62828; padding: 12px; border-radius: 4px; margin-bottom: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <h1>🎨 WebRTC Whiteboard - Admin Panel</h1>

    <div class="stats" id="stats"></div>

    <div class="section">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
        <h2>Active Rooms</h2>
        <button class="btn btn-primary" onclick="loadData()">🔄 Refresh</button>
      </div>
      <div id="rooms"></div>
    </div>
  </div>

  <script>
    async function loadData() {
      try {
        // Load stats
        const statsRes = await fetch('/api/admin/stats');
        const stats = await statsRes.json();

        // Load rooms
        const roomsRes = await fetch('/api/admin/rooms');
        const rooms = await roomsRes.json();

        renderStats(stats);
        renderRooms(rooms.rooms);
      } catch (error) {
        console.error('Error loading data:', error);
        document.getElementById('rooms').innerHTML = '<div class="error">Error loading data</div>';
      }
    }

    function renderStats(stats) {
      const formatBytes = (bytes) => {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
      };

      const formatUptime = (seconds) => {
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        return \`\${hours}h \${minutes}m\`;
      };

      document.getElementById('stats').innerHTML = \`
        <div class="stat-card">
          <h3>Active Rooms</h3>
          <div class="value">\${stats.rooms.totalRooms}</div>
          <div class="label">\${stats.rooms.totalPeers} peers connected</div>
        </div>
        <div class="stat-card">
          <h3>Stored Files</h3>
          <div class="value">\${stats.files.totalFiles}</div>
          <div class="label">\${formatBytes(stats.files.totalSize)}</div>
        </div>
        <div class="stat-card">
          <h3>File Limits</h3>
          <div class="value">\${stats.limits.maxFilesPerRoom}</div>
          <div class="label">Max \${formatBytes(stats.limits.maxFileSize)} per file</div>
        </div>
        <div class="stat-card">
          <h3>Server Uptime</h3>
          <div class="value">\${formatUptime(stats.uptime)}</div>
          <div class="label">Memory: \${formatBytes(stats.memory.heapUsed)}</div>
        </div>
      \`;
    }

    function renderRooms(rooms) {
      if (rooms.length === 0) {
        document.getElementById('rooms').innerHTML = '<div class="loading">No active rooms</div>';
        return;
      }

      const formatBytes = (bytes) => {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
      };

      const formatDate = (timestamp) => {
        return new Date(timestamp).toLocaleString();
      };

      document.getElementById('rooms').innerHTML = \`
        <table>
          <thead>
            <tr>
              <th>Room ID</th>
              <th>Peers</th>
              <th>Files</th>
              <th>Total Size</th>
              <th>Created At</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            \${rooms.map(room => \`
              <tr>
                <td><code>\${room.roomId}</code></td>
                <td><span class="badge badge-info">\${room.peerCount}</span></td>
                <td>\${room.files}</td>
                <td>\${formatBytes(room.filesSize)}</td>
                <td>\${formatDate(room.createdAt)}</td>
                <td>
                  <button class="btn btn-danger" onclick="closeRoom('\${room.roomId}')">
                    Close Room
                  </button>
                </td>
              </tr>
            \`).join('')}
          </tbody>
        </table>
      \`;
    }

    async function closeRoom(roomId) {
      if (!confirm(\`Are you sure you want to close room \${roomId}? All peers will be disconnected and files deleted.\`)) {
        return;
      }

      try {
        const res = await fetch(\`/api/admin/rooms/\${roomId}\`, {
          method: 'DELETE',
        });

        if (res.ok) {
          alert('Room closed successfully');
          loadData();
        } else {
          alert('Error closing room');
        }
      } catch (error) {
        console.error('Error closing room:', error);
        alert('Error closing room');
      }
    }

    // Auto-refresh every 5 seconds
    loadData();
    setInterval(loadData, 5000);
  </script>
</body>
</html>
    `);
  });
}
