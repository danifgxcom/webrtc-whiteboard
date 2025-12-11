import { useState, useCallback, useRef } from 'react';
import { WhiteboardMessageType, ScreenShareStartMessage, ScreenShareStopMessage } from '@whiteboard/shared';

export interface ScreenShareState {
  isSharing: boolean;
  sharingPeerId: string | null;
  stream: MediaStream | null;
}

export function useScreenShare(
  sendData: (data: unknown) => void,
  addTrack: (track: MediaStreamTrack, stream: MediaStream) => Promise<void>,
  removeAllTracks: () => Promise<void>,
  peerId: string
) {
  const [screenShareState, setScreenShareState] = useState<ScreenShareState>({
    isSharing: false,
    sharingPeerId: null,
    stream: null,
  });
  const streamRef = useRef<MediaStream | null>(null);

  const startScreenShare = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          cursor: 'always',
        } as MediaTrackConstraints,
        audio: false,
      });

      streamRef.current = stream;

      // Add video track to all peer connections
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        await addTrack(videoTrack, stream);
      }

      // Send notification to peers
      const message: ScreenShareStartMessage = {
        type: WhiteboardMessageType.SCREEN_SHARE_START,
        peerId,
      };
      sendData(message);

      setScreenShareState({
        isSharing: true,
        sharingPeerId: peerId,
        stream,
      });

      // Handle when user stops sharing via browser UI
      stream.getVideoTracks()[0].onended = () => {
        stopScreenShare();
      };

    } catch (error) {
      console.error('[ScreenShare] Error starting screen share:', error);
      throw error;
    }
  }, [sendData, addTrack, peerId]);

  const stopScreenShare = useCallback(async () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    // Remove tracks from peer connections
    await removeAllTracks();

    // Send notification to peers
    const message: ScreenShareStopMessage = {
      type: WhiteboardMessageType.SCREEN_SHARE_STOP,
      peerId,
    };
    sendData(message);

    setScreenShareState({
      isSharing: false,
      sharingPeerId: null,
      stream: null,
    });

  }, [sendData, removeAllTracks, peerId]);

  const handleScreenShareStart = useCallback((message: ScreenShareStartMessage) => {
    if (message.peerId === peerId) return; // Ignore own messages

    setScreenShareState(prev => ({
      ...prev,
      sharingPeerId: message.peerId,
    }));

  }, [peerId]);

  const handleScreenShareStop = useCallback((message: ScreenShareStopMessage) => {
    if (message.peerId === peerId) return; // Ignore own messages

    setScreenShareState(prev => ({
      ...prev,
      sharingPeerId: null,
      stream: null,
    }));

  }, [peerId]);

  const handleRemoteStream = useCallback((fromPeerId: string, stream: MediaStream) => {
    setScreenShareState(prev => ({
      ...prev,
      sharingPeerId: fromPeerId,
      stream,
    }));
  }, []);

  return {
    screenShareState,
    startScreenShare,
    stopScreenShare,
    handleScreenShareStart,
    handleScreenShareStop,
    handleRemoteStream,
  };
}
