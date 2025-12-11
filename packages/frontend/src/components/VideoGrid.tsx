import { useEffect, useRef } from 'react';
import { PeerMediaStream } from '../hooks/useVideoAudio';

interface VideoGridProps {
  localStream: MediaStream | null;
  peerStreams: Map<string, PeerMediaStream>;
  isAudioEnabled: boolean;
  isVideoEnabled: boolean;
}

function VideoTile({
  stream,
  peerId,
  isLocal,
  audioEnabled,
  videoEnabled
}: {
  stream: MediaStream;
  peerId: string;
  isLocal?: boolean;
  audioEnabled: boolean;
  videoEnabled: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="video-tile">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
        className={`video-element ${!videoEnabled ? 'video-disabled' : ''}`}
      />
      {!videoEnabled && (
        <div className="video-placeholder">
          <div className="video-placeholder-icon">📹</div>
        </div>
      )}
      <div className="video-label">
        <span>{isLocal ? 'You' : `Peer ${peerId.slice(0, 8)}`}</span>
        {!audioEnabled && <span className="muted-indicator">🔇</span>}
      </div>
    </div>
  );
}

export function VideoGrid({ localStream, peerStreams, isAudioEnabled, isVideoEnabled }: VideoGridProps) {
  const peerArray = Array.from(peerStreams.values());
  const totalVideos = (localStream ? 1 : 0) + peerArray.length;

  if (totalVideos === 0) return null;

  return (
    <div className={`video-grid video-grid-${Math.min(totalVideos, 4)}`}>
      {localStream && (
        <VideoTile
          stream={localStream}
          peerId="local"
          isLocal
          audioEnabled={isAudioEnabled}
          videoEnabled={isVideoEnabled}
        />
      )}
      {peerArray.map((peerStream) => (
        <VideoTile
          key={peerStream.peerId}
          stream={peerStream.stream}
          peerId={peerStream.peerId}
          audioEnabled={peerStream.audioEnabled}
          videoEnabled={peerStream.videoEnabled}
        />
      ))}
    </div>
  );
}
