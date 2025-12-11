import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  DrawingTool,
  generatePeerId,
  generateRoomId,
  Shape,
  WhiteboardMessageType,
  WhiteboardMessage,
  SerializablePeerHistory,
} from '@whiteboard/shared';
import { config } from './config';
import { useSignaling } from './hooks/useSignaling';
import { useWebRTC } from './hooks/useWebRTC';
import { Whiteboard, WhiteboardRef } from './components/Whiteboard';
import { Toolbar } from './components/Toolbar';
import { ConnectionStatus } from './components/ConnectionStatus';
import { FileSharing } from './components/FileSharing';
import { ScreenShareViewer } from './components/ScreenShareViewer';
import { ZoomControls } from './components/ZoomControls';
import { LaserPointerButton } from './components/LaserPointerButton';
import { ThemeSwitcher } from './components/ThemeSwitcher';
import { useFileSharing } from './hooks/useFileSharing';
import { useCursors } from './hooks/useCursors';
import { useScreenShare } from './hooks/useScreenShare';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useZoomPan } from './hooks/useZoomPan';
import { useLaserPointer } from './hooks/useLaserPointer';
import { useReactions } from './hooks/useReactions';
import { ReactionPicker } from './components/ReactionPicker';
import { FloatingReaction } from './components/FloatingReaction';
import { useVideoAudio } from './hooks/useVideoAudio';
import { VideoGrid } from './components/VideoGrid';
import { CallNotification } from './components/CallNotification';

// Type for a peer's history
interface PeerHistory {
  lines: Shape[];
  pointer: number;
}

function App() {
  const [peerId] = useState(() => generatePeerId());
  const [roomId] = useState(() => {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('room') || generateRoomId();
  });

  const [selectedTool, setSelectedTool] = useState<DrawingTool>(DrawingTool.PEN);
  const [selectedColor, setSelectedColor] = useState('#000000');
  const [lineWidth, setLineWidth] = useState(5);
  const [fontFamily, setFontFamily] = useState('Arial');
  const whiteboardRef = useRef<WhiteboardRef>(null);
  const [isPanMode, setIsPanMode] = useState(false);

  // History for undo/redo, now per-peer
  const [peerHistories, setPeerHistories] = useState<Map<string, PeerHistory>>(() => {
    const initialHistory = new Map([[peerId, { lines: [], pointer: -1 }]]);
    return initialHistory;
  });

  const { client, isConnected, peers, joinRoom, sendMessage, onMessage } = useSignaling(config.signalingServerUrl);

  // This callback is now primarily for App.tsx to react to a data channel opening,
  // not to send initial state, as that's handled by useWebRTC.
  const handleDataChannelOpen = useCallback(() => {
    // Data channel opened
  }, []);

  // Callback to provide the current whiteboard state to useWebRTC
  const getWhiteboardState = useCallback(() => {
    const serializableHistories: Record<string, SerializablePeerHistory> = {};
    peerHistories.forEach((history, pId) => {
      serializableHistories[pId] = history;
    });
    return serializableHistories;
  }, [peerHistories]);

  // Callback to handle initial state received from another peer
  const onInitialStateReceived = useCallback((receivedState: Record<string, SerializablePeerHistory>) => {
    // Validate received state
    if (!receivedState || typeof receivedState !== 'object') {
      console.error('[App] Invalid received state:', receivedState);
      return;
    }

    setPeerHistories(prevPeerHistories => {
      const newPeerHistories = new Map(prevPeerHistories);

      for (const [pId, history] of Object.entries(receivedState)) {
        // Validate each history entry
        if (!history || !Array.isArray(history.lines) || typeof history.pointer !== 'number') {
          console.error(`[App] Invalid history for peer ${pId}:`, history);
          continue;
        }

        // Never overwrite our own local history
        if (pId === peerId) {
          continue;
        }

        const existingHistory = newPeerHistories.get(pId);

        // If we don't have history for this peer, just add it
        if (!existingHistory) {
          newPeerHistories.set(pId, history);
          continue;
        }

        // If we already have history, do an intelligent merge based on timestamps
        // We'll keep the version with more recent content
        const existingNewestTimestamp = existingHistory.lines.length > 0
          ? Math.max(...existingHistory.lines.map(line => line.createdAt))
          : 0;

        const receivedNewestTimestamp = history.lines.length > 0
          ? Math.max(...history.lines.map(line => line.createdAt))
          : 0;

        if (receivedNewestTimestamp > existingNewestTimestamp) {
          newPeerHistories.set(pId, history);
        } else if (history.lines.length > existingHistory.lines.length) {
          // If timestamps are similar but received has more lines, use that
          newPeerHistories.set(pId, history);
        }
      }

      return newPeerHistories;
    });
  }, [peerId]);

  // Screen share remote track handler ref
  const screenShareHandlerRef = useRef<((peerId: string, stream: MediaStream) => void) | null>(null);

  // Video/audio remote track handler ref
  const videoAudioHandlerRef = useRef<((peerId: string, stream: MediaStream) => void) | null>(null);

  const handleRemoteTrack = useCallback((fromPeerId: string, stream: MediaStream) => {
    // Check if it's a screen share stream or video/audio stream
    const videoTracks = stream.getVideoTracks();
    if (videoTracks.length > 0) {
      // Check track content hint to distinguish screen share from camera
      const isScreenShare = videoTracks[0].getSettings().displaySurface !== undefined;

      if (isScreenShare) {
        screenShareHandlerRef.current?.(fromPeerId, stream);
      } else {
        videoAudioHandlerRef.current?.(fromPeerId, stream);
      }
    } else {
      // Audio-only stream, send to video/audio handler
      videoAudioHandlerRef.current?.(fromPeerId, stream);
    }
  }, []);

  const { sendData, onDataReceived, addTrack, removeAllTracks } = useWebRTC({
    signalingClient: client,
    peerId,
    iceServers: config.iceServers,
    onDataChannelOpen: handleDataChannelOpen,
    onRemoteTrack: handleRemoteTrack,
    getWhiteboardState: getWhiteboardState, // Pass the new function
    onInitialStateReceived: onInitialStateReceived, // Pass the new function
  });

  const {
    transfers,
    sendFile,
    acceptFile,
    rejectFile,
    cancelFile,
    handleFileMessage,
    downloadFile,
  } = useFileSharing(sendData, sendMessage, onMessage, peerId, roomId);

  const {
    peerCursors,
    sendCursorPosition,
    handleCursorMove,
  } = useCursors(sendData, peerId);

  const {
    screenShareState,
    startScreenShare,
    stopScreenShare,
    handleScreenShareStart,
    handleScreenShareStop,
    handleRemoteStream,
  } = useScreenShare(sendData, addTrack, removeAllTracks, peerId);

  const {
    peerLasers,
    isLocalLaserActive,
    showLaser,
    handleLaserMessage,
  } = useLaserPointer(sendData, peerId);

  // Track cursor position for reactions
  const [lastCursorPos, setLastCursorPos] = useState({ x: 100, y: 100 });

  const {
    activeReactions,
    sendReaction,
    handleReactionMessage,
  } = useReactions(sendData, peerId);

  const {
    localStream,
    peerStreams,
    isAudioEnabled,
    isVideoEnabled,
    isCallActive,
    incomingCall,
    requestCall,
    stopCall,
    acceptCall,
    rejectCall,
    toggleAudio,
    toggleVideo,
    addPeerStream,
    handleCallRequest,
    handleCallAccept,
    handleCallReject,
    handleCallEnd,
  } = useVideoAudio({
    addTrack,
    removeAllTracks,
    sendData,
    peerId,
  });

  // Connect video/audio handler
  useEffect(() => {
    videoAudioHandlerRef.current = addPeerStream;
  }, [addPeerStream]);

  // Wrapper to track cursor position and send to peers
  const handleLocalCursorMove = useCallback((x: number, y: number, visible: boolean) => {
    setLastCursorPos({ x, y });
    sendCursorPosition(x, y, visible);
  }, [sendCursorPosition]);

  // Connect screen share remote stream handler
  useEffect(() => {
    screenShareHandlerRef.current = handleRemoteStream;
  }, [handleRemoteStream]);

  useEffect(() => {
    if (isConnected) {
      joinRoom(roomId, peerId);
    }
  }, [isConnected, roomId, peerId, joinRoom]);

  // Function to add a line to a specific peer's history
  const addLineToPeerHistory = useCallback((targetPeerId: string, shape: Shape) => {
    setPeerHistories(prevPeerHistories => {
      const newPeerHistories = new Map(prevPeerHistories);
      const peerHistory = newPeerHistories.get(targetPeerId) || { lines: [], pointer: -1 };

      // If pointer is not at the end, truncate "future" history for this peer
      const newLines = peerHistory.lines.slice(0, peerHistory.pointer + 1);
      newLines.push(shape);

      newPeerHistories.set(targetPeerId, {
        lines: newLines,
        pointer: newLines.length - 1,
      });
      return newPeerHistories;
    });
  }, []);

  // Function to update a specific peer's history pointer
  const updatePeerHistoryPointer = useCallback((targetPeerId: string, newPointer: number) => {
    setPeerHistories(prevPeerHistories => {
      const newPeerHistories = new Map(prevPeerHistories);
      const peerHistory = newPeerHistories.get(targetPeerId);

      if (peerHistory) {
        newPeerHistories.set(targetPeerId, {
          ...peerHistory,
          pointer: newPointer,
        });
      }
      return newPeerHistories;
    });
  }, []);

  useEffect(() => {
    onDataReceived((fromPeerId, data) => {
      try {
        const parsedData: WhiteboardMessage = data as WhiteboardMessage; // Data is already parsed in useWebRTC

        // Handle file sharing messages
        if (parsedData.type === WhiteboardMessageType.FILE_AVAILABLE) {
          handleFileMessage(fromPeerId, parsedData);
          return;
        }

        // Handle cursor messages
        if (parsedData.type === WhiteboardMessageType.CURSOR_MOVE) {
          handleCursorMove(parsedData);
          return;
        }

        // Handle screen share messages
        if (parsedData.type === WhiteboardMessageType.SCREEN_SHARE_START) {
          handleScreenShareStart(parsedData);
          return;
        }

        if (parsedData.type === WhiteboardMessageType.SCREEN_SHARE_STOP) {
          handleScreenShareStop(parsedData);
          return;
        }

        // Handle laser pointer
        if (parsedData.type === WhiteboardMessageType.LASER_POINTER) {
          handleLaserMessage(parsedData);
          return;
        }

        // Handle reactions
        if (parsedData.type === WhiteboardMessageType.REACTION) {
          handleReactionMessage(parsedData);
          return;
        }

        // Handle call messages
        if (parsedData.type === WhiteboardMessageType.CALL_REQUEST) {
          handleCallRequest(parsedData);
          return;
        }
        if (parsedData.type === WhiteboardMessageType.CALL_ACCEPT) {
          handleCallAccept(parsedData);
          return;
        }
        if (parsedData.type === WhiteboardMessageType.CALL_REJECT) {
          handleCallReject(parsedData);
          return;
        }
        if (parsedData.type === WhiteboardMessageType.CALL_END) {
          handleCallEnd(parsedData);
          return;
        }

        // Handle whiteboard messages
        if (parsedData.type === WhiteboardMessageType.DRAW) {
          addLineToPeerHistory(parsedData.shape.createdBy, parsedData.shape);
        } else if (parsedData.type === WhiteboardMessageType.UNDO_REDO_POINTER_UPDATE) {
          updatePeerHistoryPointer(parsedData.targetPeerId, parsedData.newHistoryPointer);
        }
        // WhiteboardMessageType.INITIAL_STATE and REQUEST_INITIAL_STATE are now handled within useWebRTC
      } catch (error) {
        console.error('[App] Failed to parse received data:', error);
      }
    });
  }, [onDataReceived, addLineToPeerHistory, updatePeerHistoryPointer, handleFileMessage, handleCursorMove, handleScreenShareStart, handleScreenShareStop, handleLaserMessage, handleReactionMessage]);

  const handleDrawing = (shape: Shape) => {
    // Add local drawing to history
    addLineToPeerHistory(peerId, shape);
    // Send local drawing to peers
    sendData({ type: WhiteboardMessageType.DRAW, shape });
  };

  const handleUndo = () => {
    setPeerHistories(prevPeerHistories => {
      const newPeerHistories = new Map(prevPeerHistories);
      const localPeerHistory = newPeerHistories.get(peerId);

      if (localPeerHistory) {
        const newPointer = Math.max(-1, localPeerHistory.pointer - 1);
        newPeerHistories.set(peerId, { ...localPeerHistory, pointer: newPointer });
        // Send undo action to peers
        sendData({
          type: WhiteboardMessageType.UNDO_REDO_POINTER_UPDATE,
          targetPeerId: peerId,
          newHistoryPointer: newPointer,
        });
      }
      return newPeerHistories;
    });
  };

  const handleRedo = () => {
    setPeerHistories(prevPeerHistories => {
      const newPeerHistories = new Map(prevPeerHistories);
      const localPeerHistory = newPeerHistories.get(peerId);

      if (localPeerHistory) {
        const newPointer = Math.min(localPeerHistory.lines.length - 1, localPeerHistory.pointer + 1);
        newPeerHistories.set(peerId, { ...localPeerHistory, pointer: newPointer });
        // Send redo action to peers
        sendData({
          type: WhiteboardMessageType.UNDO_REDO_POINTER_UPDATE,
          targetPeerId: peerId,
          newHistoryPointer: newPointer,
        });
      }
      return newPeerHistories;
    });
  };

  // Derive current drawings from all peer histories
  const currentDrawings = useMemo(() => {
    const allVisibleShapes: Shape[] = [];
    peerHistories.forEach(peerHistory => {
      allVisibleShapes.push(...peerHistory.lines.slice(0, peerHistory.pointer + 1));
    });
    // Sort by creation time to maintain chronological order
    const sortedDrawings = allVisibleShapes.sort((a, b) => a.createdAt - b.createdAt);
    return sortedDrawings;
  }, [peerHistories]);

  // Check canUndo/canRedo for the local peer
  const localPeerHistory = peerHistories.get(peerId);
  const canUndo = localPeerHistory ? localPeerHistory.pointer > -1 : false;
  const canRedo = localPeerHistory ? localPeerHistory.pointer < localPeerHistory.lines.length - 1 : false;

  // Zoom & Pan
  const {
    transform: zoomTransform,
    zoomIn,
    zoomOut,
    resetZoom,
    handleWheel,
    startPan,
    updatePan,
    endPan,
  } = useZoomPan();

  // Keyboard shortcuts
  useKeyboardShortcuts({
    onToolChange: setSelectedTool,
    onUndo: handleUndo,
    onRedo: handleRedo,
    onTogglePanMode: setIsPanMode,
    onZoomIn: zoomIn,
    onZoomOut: zoomOut,
    onResetZoom: resetZoom,
    canUndo,
    canRedo,
  });

  const handleCopyLink = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomId);
    navigator.clipboard.writeText(url.href);
  };

  const handleClear = () => {
    if (confirm('Are you sure you want to clear the entire whiteboard? This action cannot be undone.')) {
      // Clear all peer histories
      setPeerHistories(new Map([[peerId, { lines: [], pointer: -1 }]]));
      // Note: This only clears locally. In a real app, you'd want to sync this with peers
    }
  };

  const handleExport = () => {
    whiteboardRef.current?.exportImage();
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>WebRTC Whiteboard</h1>
        <div className="room-info">
          <ThemeSwitcher />
          <span>Room: {roomId}</span>
          <button onClick={handleCopyLink} className="copy-button">
            📋 Copy Link
          </button>
        </div>
        <ConnectionStatus isConnected={isConnected} peersCount={peers.size} />
      </header>

      <div className="app-content">
        <Toolbar
          selectedTool={selectedTool}
          selectedColor={selectedColor}
          lineWidth={lineWidth}
          fontFamily={fontFamily}
          onToolChange={setSelectedTool}
          onColorChange={setSelectedColor}
          onLineWidthChange={setLineWidth}
          onFontFamilyChange={setFontFamily}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onClear={handleClear}
          onExport={handleExport}
          canUndo={canUndo}
          canRedo={canRedo}
        />
        <main className="canvas-container">
          <Whiteboard
            ref={whiteboardRef}
            width={window.innerWidth - 470}
            height={window.innerHeight - 100}
            tool={selectedTool}
            color={selectedColor}
            lineWidth={lineWidth}
            fontFamily={fontFamily}
            onDrawing={handleDrawing}
            currentDrawings={currentDrawings}
            localPeerId={peerId}
            peerCursors={peerCursors}
            onCursorMove={handleLocalCursorMove}
            isPanMode={isPanMode}
            zoomTransform={zoomTransform}
            onWheel={handleWheel}
            onPanStart={startPan}
            onPanMove={updatePan}
            onPanEnd={endPan}
            peerLasers={peerLasers}
            onLaserPointer={showLaser}
          />
        </main>
        <aside className="sidebar-right">
          <FileSharing
            transfers={transfers}
            onSendFile={sendFile}
            onAcceptFile={acceptFile}
            onRejectFile={rejectFile}
            onCancelFile={cancelFile}
            onDownloadFile={downloadFile}
          />
        </aside>
      </div>

      {/* Bottom controls bar */}
      <div className="bottom-controls-bar">
        {/* Video/Audio controls */}
        <div className="video-audio-controls">
          {!isCallActive ? (
            <button
              onClick={requestCall}
              className="btn-call-start"
              title="Start video call"
            >
              📹 Call
            </button>
          ) : (
            <>
              <button
                onClick={toggleAudio}
                className={`btn-video-audio ${!isAudioEnabled ? 'disabled' : ''}`}
                title={isAudioEnabled ? 'Mute audio' : 'Unmute audio'}
              >
                {isAudioEnabled ? '🎤' : '🔇'}
              </button>
              <button
                onClick={toggleVideo}
                className={`btn-video-audio ${!isVideoEnabled ? 'disabled' : ''}`}
                title={isVideoEnabled ? 'Turn off video' : 'Turn on video'}
              >
                {isVideoEnabled ? '📹' : '📷'}
              </button>
              <button
                onClick={stopCall}
                className="btn-call-end"
                title="End call"
              >
                📞 End
              </button>
            </>
          )}
        </div>

        {/* Laser pointer indicator */}
        <LaserPointerButton isActive={isLocalLaserActive} />

        {/* Zoom controls */}
        <ZoomControls
          scale={zoomTransform.scale}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onReset={resetZoom}
        />

        {/* Screen share button */}
        {!screenShareState.isSharing && !screenShareState.sharingPeerId && (
          <button
            onClick={startScreenShare}
            className="btn-screen-share"
            title="Share screen"
          >
            🖥️ Share
          </button>
        )}

        {screenShareState.isSharing && (
          <button
            onClick={stopScreenShare}
            className="btn-screen-share active"
            title="Stop sharing"
          >
            ⏹️ Stop
          </button>
        )}
      </div>

      {/* Call Notification */}
      {incomingCall && (
        <CallNotification
          callerPeerId={incomingCall.from}
          hasVideo={incomingCall.hasVideo}
          hasAudio={incomingCall.hasAudio}
          onAccept={acceptCall}
          onReject={rejectCall}
        />
      )}

      {/* Video Grid */}
      {isCallActive && (
        <VideoGrid
          localStream={localStream}
          peerStreams={peerStreams}
          isAudioEnabled={isAudioEnabled}
          isVideoEnabled={isVideoEnabled}
        />
      )}

      {/* Reaction picker */}
      <ReactionPicker
        onReaction={(emoji) => sendReaction(emoji, lastCursorPos.x, lastCursorPos.y)}
      />

      {/* Floating reactions overlay */}
      <div className="reactions-overlay">
        {activeReactions.map(reaction => (
          <FloatingReaction key={reaction.id} reaction={reaction} />
        ))}
      </div>

      {/* Screen share viewer */}
      {screenShareState.sharingPeerId && screenShareState.sharingPeerId !== peerId && (
        <ScreenShareViewer
          stream={screenShareState.stream}
          sharingPeerId={screenShareState.sharingPeerId}
          onClose={() => {}}
        />
      )}
    </div>
  );
}

export default App;
