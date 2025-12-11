import { useState, useCallback, useEffect, useRef } from 'react';
import { WhiteboardMessageType, CallRequestMessage, CallAcceptMessage, CallRejectMessage, CallEndMessage } from '@whiteboard/shared';

export interface PeerMediaStream {
  peerId: string;
  stream: MediaStream;
  audioEnabled: boolean;
  videoEnabled: boolean;
}

export interface IncomingCall {
  from: string;
  hasVideo: boolean;
  hasAudio: boolean;
}

export interface UseVideoAudioParams {
  addTrack: (track: MediaStreamTrack, stream: MediaStream) => Promise<void>;
  removeAllTracks: () => Promise<void>;
  sendData: (data: unknown) => void;
  peerId: string;
}

export function useVideoAudio({ addTrack, removeAllTracks, sendData, peerId }: UseVideoAudioParams) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [peerStreams, setPeerStreams] = useState<Map<string, PeerMediaStream>>(new Map());
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isCallActive, setIsCallActive] = useState(false);
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);

  // Start local media stream (called after acceptance or on initiating)
  const startCall = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      localStreamRef.current = stream;
      setLocalStream(stream);
      setIsCallActive(true);
      setIsAudioEnabled(true);
      setIsVideoEnabled(true);

      // Add all tracks to peer connections
      for (const track of stream.getTracks()) {
        await addTrack(track, stream);
      }

      return stream;
    } catch (error) {
      console.error('[useVideoAudio] Error starting call:', error);
      throw error;
    }
  }, [addTrack]);

  // Request call to all peers
  const requestCall = useCallback(async () => {
    const message: CallRequestMessage = {
      type: WhiteboardMessageType.CALL_REQUEST,
      from: peerId,
      hasVideo: true,
      hasAudio: true,
    };
    sendData(message);

    // Auto-start our own stream
    await startCall();
  }, [sendData, peerId, startCall]);

  // Accept incoming call
  const acceptCall = useCallback(async () => {
    if (!incomingCall) return;

    // Send accept message
    const message: CallAcceptMessage = {
      type: WhiteboardMessageType.CALL_ACCEPT,
      from: peerId,
    };
    sendData(message);

    // Start local stream
    await startCall();

    // Clear incoming call
    setIncomingCall(null);
  }, [incomingCall, peerId, sendData, startCall]);

  // Reject incoming call
  const rejectCall = useCallback(() => {
    if (!incomingCall) return;

    const message: CallRejectMessage = {
      type: WhiteboardMessageType.CALL_REJECT,
      from: peerId,
    };
    sendData(message);

    setIncomingCall(null);
  }, [incomingCall, peerId, sendData]);

  // Stop local media stream
  const stopCall = useCallback(async () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
      localStreamRef.current = null;
      setLocalStream(null);
    }

    // Send end call message
    const message: CallEndMessage = {
      type: WhiteboardMessageType.CALL_END,
      from: peerId,
    };
    sendData(message);

    // Remove all tracks from peer connections
    await removeAllTracks();

    setIsCallActive(false);
    setPeerStreams(new Map());
  }, [removeAllTracks, peerId, sendData]);

  // Toggle audio
  const toggleAudio = useCallback(() => {
    if (localStreamRef.current) {
      const audioTracks = localStreamRef.current.getAudioTracks();
      audioTracks.forEach(track => {
        track.enabled = !track.enabled;
      });
      setIsAudioEnabled(audioTracks[0]?.enabled ?? false);
    }
  }, []);

  // Toggle video
  const toggleVideo = useCallback(() => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
      videoTracks.forEach(track => {
        track.enabled = !track.enabled;
      });
      setIsVideoEnabled(videoTracks[0]?.enabled ?? false);
    }
  }, []);

  // Add peer stream
  const addPeerStream = useCallback((peerId: string, stream: MediaStream) => {
    setPeerStreams(prev => {
      const newMap = new Map(prev);
      newMap.set(peerId, {
        peerId,
        stream,
        audioEnabled: stream.getAudioTracks()[0]?.enabled ?? false,
        videoEnabled: stream.getVideoTracks()[0]?.enabled ?? false,
      });
      return newMap;
    });
  }, []);

  // Remove peer stream
  const removePeerStream = useCallback((peerId: string) => {
    setPeerStreams(prev => {
      const newMap = new Map(prev);
      newMap.delete(peerId);
      return newMap;
    });
  }, []);

  // Handle call messages
  const handleCallRequest = useCallback((message: CallRequestMessage) => {
    console.log('[useVideoAudio] Received call request from', message.from);
    setIncomingCall({
      from: message.from,
      hasVideo: message.hasVideo,
      hasAudio: message.hasAudio,
    });
  }, []);

  const handleCallAccept = useCallback(async (_message: CallAcceptMessage) => {
    // Peer accepted, start local stream if not already started
    if (!isCallActive) {
      await startCall();
    }
  }, [isCallActive, startCall]);

  const handleCallReject = useCallback((_message: CallRejectMessage) => {
    // Call was rejected, stop local stream if active
    if (isCallActive) {
      stopCall();
    }
  }, [isCallActive, stopCall]);

  const handleCallEnd = useCallback((message: CallEndMessage) => {
    // Remove peer stream
    removePeerStream(message.from);
  }, [removePeerStream]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  return {
    localStream,
    peerStreams,
    isAudioEnabled,
    isVideoEnabled,
    isCallActive,
    incomingCall,
    requestCall,
    startCall,
    stopCall,
    acceptCall,
    rejectCall,
    toggleAudio,
    toggleVideo,
    addPeerStream,
    removePeerStream,
    handleCallRequest,
    handleCallAccept,
    handleCallReject,
    handleCallEnd,
  };
}
