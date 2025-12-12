import { useEffect, useCallback, useMemo, useRef, useState } from 'react';
import {
  Shape,
  WhiteboardMessageType,
  WhiteboardMessage,
  CursorMoveMessage,
  ScreenShareStartMessage,
  ScreenShareStopMessage,
  LaserPointerMessage,
  ReactionMessage,
  CallRequestMessage,
  CallAcceptMessage,
  CallRejectMessage,
  CallEndMessage
} from '@whiteboard/shared';
import { Whiteboard, WhiteboardRef } from './components/Whiteboard';
import { Toolbar } from './components/Toolbar';
import { ConnectionStatus } from './components/ConnectionStatus';
import { FileSharing } from './components/FileSharing';
import { ScreenShareViewer } from './components/ScreenShareViewer';
import { ZoomControls } from './components/ZoomControls';
import { LaserPointerButton } from './components/LaserPointerButton';
import { ThemeSwitcher } from './components/ThemeSwitcher';
import { ReactionPicker } from './components/ReactionPicker';
import { FloatingReaction } from './components/FloatingReaction';
import { VideoGrid } from './components/VideoGrid';
import { CallNotification } from './components/CallNotification';
import { useFileSharing } from './hooks/useFileSharing';
import { useCursors } from './hooks/useCursors';
import { useScreenShare } from './hooks/useScreenShare';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { useZoomPan } from './hooks/useZoomPan';
import { useLaserPointer } from './hooks/useLaserPointer';
import { useReactions } from './hooks/useReactions';
import { useVideoAudio } from './hooks/useVideoAudio';
import { useMessageRouter } from './hooks/useMessageRouter';
import { useWebRTCContext } from './contexts/WebRTCContext';
import { useWhiteboardContext } from './contexts/WhiteboardContext';

function AppContent() {
  const {
    peerId,
    roomId,
    isConnected,
    peers,
    sendData,
    onDataReceived,
    addTrack,
    removeAllTracks,
    sendMessage,
    onMessage,
    joinRoom,
    setOnRemoteTrack,
    setGetWhiteboardState,
    setOnInitialStateReceived,
  } = useWebRTCContext();

  const {
    selectedTool,
    selectedColor,
    lineWidth,
    fontFamily,
    brushShape,
    isPanMode,
    setSelectedTool,
    setSelectedColor,
    setLineWidth,
    setFontFamily,
    setBrushShape,
    setIsPanMode,
    shapes,
    peerHistories,
    addShape,
    undo,
    redo,
    updatePointer,
    canUndo: canUndoForPeer,
    canRedo: canRedoForPeer,
    getWhiteboardState,
    onInitialStateReceived,
  } = useWhiteboardContext();

  const whiteboardRef = useRef<WhiteboardRef>(null);

  // Connect whiteboard state callbacks to WebRTC
  useEffect(() => {
    setGetWhiteboardState(() => getWhiteboardState);
    setOnInitialStateReceived(() => onInitialStateReceived);
  }, [setGetWhiteboardState, setOnInitialStateReceived, getWhiteboardState, onInitialStateReceived]);

  // Join room when connected
  useEffect(() => {
    if (isConnected) {
      joinRoom(roomId, peerId);
    }
  }, [isConnected, roomId, peerId, joinRoom]);

  // Screen share remote track handler ref
  const screenShareHandlerRef = useRef<((peerId: string, stream: MediaStream) => void) | null>(null);

  // Video/audio remote track handler ref
  const videoAudioHandlerRef = useRef<((peerId: string, stream: MediaStream) => void) | null>(null);

  const handleRemoteTrack = useCallback((fromPeerId: string, stream: MediaStream) => {
    const videoTracks = stream.getVideoTracks();
    if (videoTracks.length > 0) {
      const isScreenShare = videoTracks[0].getSettings().displaySurface !== undefined;

      if (isScreenShare) {
        screenShareHandlerRef.current?.(fromPeerId, stream);
      } else {
        videoAudioHandlerRef.current?.(fromPeerId, stream);
      }
    } else {
      videoAudioHandlerRef.current?.(fromPeerId, stream);
    }
  }, []);

  // Connect remote track handler to WebRTC
  useEffect(() => {
    setOnRemoteTrack(() => handleRemoteTrack);
  }, [setOnRemoteTrack, handleRemoteTrack]);

  const {
    transfers,
    sendFile,
    acceptFile,
    rejectFile,
    cancelFile,
    handleFileMessage,
    downloadFile,
  } = useFileSharing(sendData, sendMessage, onMessage, peerId, roomId);

  const { peerCursors, sendCursorPosition, handleCursorMove } = useCursors(sendData, peerId);

  const {
    screenShareState,
    startScreenShare,
    stopScreenShare,
    handleScreenShareStart,
    handleScreenShareStop,
    handleRemoteStream,
  } = useScreenShare(sendData, addTrack, removeAllTracks, peerId);

  const { peerLasers, isLocalLaserActive, showLaser, handleLaserMessage } = useLaserPointer(sendData, peerId);

  // Track cursor position for reactions
  const [lastCursorPos, setLastCursorPos] = useState({ x: 100, y: 100 });

  const { activeReactions, sendReaction, handleReactionMessage } = useReactions(sendData, peerId);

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

  // Connect screen share remote stream handler
  useEffect(() => {
    screenShareHandlerRef.current = handleRemoteStream;
  }, [handleRemoteStream]);

  // Wrapper to track cursor position and send to peers
  const handleLocalCursorMove = useCallback(
    (x: number, y: number, visible: boolean) => {
      setLastCursorPos({ x, y });
      sendCursorPosition(x, y, visible);
    },
    [sendCursorPosition]
  );

  // Handle incoming data messages with declarative routing
  const messageRoutes = useMemo(
    () => ({
      [WhiteboardMessageType.FILE_AVAILABLE]: handleFileMessage,
      [WhiteboardMessageType.CURSOR_MOVE]: (_fromPeerId: string, msg: WhiteboardMessage) => handleCursorMove(msg as CursorMoveMessage),
      [WhiteboardMessageType.SCREEN_SHARE_START]: (_fromPeerId: string, msg: WhiteboardMessage) => handleScreenShareStart(msg as ScreenShareStartMessage),
      [WhiteboardMessageType.SCREEN_SHARE_STOP]: (_fromPeerId: string, msg: WhiteboardMessage) => handleScreenShareStop(msg as ScreenShareStopMessage),
      [WhiteboardMessageType.LASER_POINTER]: (_fromPeerId: string, msg: WhiteboardMessage) => handleLaserMessage(msg as LaserPointerMessage),
      [WhiteboardMessageType.REACTION]: (_fromPeerId: string, msg: WhiteboardMessage) => handleReactionMessage(msg as ReactionMessage),
      [WhiteboardMessageType.CALL_REQUEST]: (_fromPeerId: string, msg: WhiteboardMessage) => handleCallRequest(msg as CallRequestMessage),
      [WhiteboardMessageType.CALL_ACCEPT]: (_fromPeerId: string, msg: WhiteboardMessage) => handleCallAccept(msg as CallAcceptMessage),
      [WhiteboardMessageType.CALL_REJECT]: (_fromPeerId: string, msg: WhiteboardMessage) => handleCallReject(msg as CallRejectMessage),
      [WhiteboardMessageType.CALL_END]: (_fromPeerId: string, msg: WhiteboardMessage) => handleCallEnd(msg as CallEndMessage),
      [WhiteboardMessageType.DRAW]: (_fromPeerId: string, msg: WhiteboardMessage) => {
        const drawMsg = msg as any;
        addShape(drawMsg.shape, drawMsg.shape.createdBy);
      },
      [WhiteboardMessageType.UNDO_REDO_POINTER_UPDATE]: (_fromPeerId: string, msg: WhiteboardMessage) => {
        const undoRedoMsg = msg as any;
        updatePointer(undoRedoMsg.targetPeerId, undoRedoMsg.newHistoryPointer);
      },
    }),
    [
      handleFileMessage,
      handleCursorMove,
      handleScreenShareStart,
      handleScreenShareStop,
      handleLaserMessage,
      handleReactionMessage,
      handleCallRequest,
      handleCallAccept,
      handleCallReject,
      handleCallEnd,
      addShape,
      updatePointer,
    ]
  );

  useMessageRouter({ onDataReceived, routes: messageRoutes });

  const handleDrawing = (shape: Shape) => {
    // Add local drawing to history
    addShape(shape, peerId);
    // Send local drawing to peers
    sendData({ type: WhiteboardMessageType.DRAW, shape });
  };

  const handleUndo = useCallback(() => {
    const localHistory = peerHistories.get(peerId);
    if (!localHistory || localHistory.pointer < 0) return;

    const newPointer = localHistory.pointer - 1;
    undo(peerId);

    // Send undo action to peers
    sendData({
      type: WhiteboardMessageType.UNDO_REDO_POINTER_UPDATE,
      targetPeerId: peerId,
      newHistoryPointer: newPointer,
    });
  }, [undo, peerId, peerHistories, sendData]);

  const handleRedo = useCallback(() => {
    const localHistory = peerHistories.get(peerId);
    if (!localHistory || localHistory.pointer >= localHistory.lines.length - 1) return;

    const newPointer = localHistory.pointer + 1;
    redo(peerId);

    // Send redo action to peers
    sendData({
      type: WhiteboardMessageType.UNDO_REDO_POINTER_UPDATE,
      targetPeerId: peerId,
      newHistoryPointer: newPointer,
    });
  }, [redo, peerId, peerHistories, sendData]);

  // Check canUndo/canRedo for the local peer
  const canUndo = canUndoForPeer(peerId);
  const canRedo = canRedoForPeer(peerId);

  // Zoom & Pan
  const { transform: zoomTransform, zoomIn, zoomOut, resetZoom, handleWheel, startPan, updatePan, endPan } = useZoomPan();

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
      // Note: This implementation would need to be added to WhiteboardContext
      console.warn('[App] Clear functionality needs to be implemented in WhiteboardContext');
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
          brushShape={brushShape}
          onToolChange={setSelectedTool}
          onColorChange={setSelectedColor}
          onLineWidthChange={setLineWidth}
          onFontFamilyChange={setFontFamily}
          onBrushShapeChange={setBrushShape}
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
            brushShape={brushShape}
            onDrawing={handleDrawing}
            currentDrawings={shapes}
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
            <button onClick={requestCall} className="btn-call-start" title="Start video call">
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
              <button onClick={stopCall} className="btn-call-end" title="End call">
                📞 End
              </button>
            </>
          )}
        </div>

        {/* Laser pointer indicator */}
        <LaserPointerButton isActive={isLocalLaserActive} />

        {/* Zoom controls */}
        <ZoomControls scale={zoomTransform.scale} onZoomIn={zoomIn} onZoomOut={zoomOut} onReset={resetZoom} />

        {/* Screen share button */}
        {!screenShareState.isSharing && !screenShareState.sharingPeerId && (
          <button onClick={startScreenShare} className="btn-screen-share" title="Share screen">
            🖥️ Share
          </button>
        )}

        {screenShareState.isSharing && (
          <button onClick={stopScreenShare} className="btn-screen-share active" title="Stop sharing">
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
      <ReactionPicker onReaction={(emoji) => sendReaction(emoji, lastCursorPos.x, lastCursorPos.y)} />

      {/* Floating reactions overlay */}
      <div className="reactions-overlay">
        {activeReactions.map((reaction) => (
          <FloatingReaction key={reaction.id} reaction={reaction} />
        ))}
      </div>

      {/* Screen share viewer */}
      {screenShareState.sharingPeerId && screenShareState.sharingPeerId !== peerId && (
        <ScreenShareViewer stream={screenShareState.stream} sharingPeerId={screenShareState.sharingPeerId} onClose={() => {}} />
      )}
    </div>
  );
}

export default AppContent;
