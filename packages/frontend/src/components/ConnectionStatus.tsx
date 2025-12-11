export interface ConnectionStatusProps {
  isConnected: boolean;
  peersCount: number;
}

export function ConnectionStatus({ isConnected, peersCount }: ConnectionStatusProps) {
  return (
    <div className="connection-status">
      <div className={`status-indicator ${isConnected ? 'connected' : 'disconnected'}`}>
        <span className="status-dot" />
        <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
      </div>
      <div className="peers-count">Peers: {peersCount}</div>
    </div>
  );
}
