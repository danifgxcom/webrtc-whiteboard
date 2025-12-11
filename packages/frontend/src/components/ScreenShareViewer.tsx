import { useEffect, useRef } from 'react';

export interface ScreenShareViewerProps {
  stream: MediaStream | null;
  sharingPeerId: string | null;
  onClose: () => void;
}

export function ScreenShareViewer({ stream, sharingPeerId, onClose }: ScreenShareViewerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  if (!stream || !sharingPeerId) {
    return null;
  }

  return (
    <div className="screen-share-overlay">
      <div className="screen-share-container">
        <div className="screen-share-header">
          <span>🖥️ {sharingPeerId.slice(-8)} is sharing their screen</span>
          <button onClick={onClose} className="btn-close-share">✕</button>
        </div>
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="screen-share-video"
        />
      </div>
    </div>
  );
}
