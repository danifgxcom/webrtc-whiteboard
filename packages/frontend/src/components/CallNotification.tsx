interface CallNotificationProps {
  callerPeerId: string;
  hasVideo: boolean;
  hasAudio: boolean;
  onAccept: () => void;
  onReject: () => void;
}

export function CallNotification({
  callerPeerId,
  hasVideo,
  hasAudio,
  onAccept,
  onReject,
}: CallNotificationProps) {
  const callType = hasVideo ? '📹 Video' : hasAudio ? '🎤 Audio' : '';

  return (
    <div className="call-notification">
      <div className="call-notification-content">
        <div className="call-notification-icon">📞</div>
        <div className="call-notification-text">
          <div className="call-notification-title">Incoming {callType} Call</div>
          <div className="call-notification-subtitle">
            From Peer {callerPeerId.slice(0, 8)}...
          </div>
        </div>
      </div>
      <div className="call-notification-actions">
        <button onClick={onReject} className="btn-call-reject">
          ✕ Reject
        </button>
        <button onClick={onAccept} className="btn-call-accept">
          ✓ Accept
        </button>
      </div>
    </div>
  );
}
