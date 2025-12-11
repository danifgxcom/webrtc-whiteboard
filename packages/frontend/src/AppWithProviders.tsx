import { WebRTCProvider } from './contexts/WebRTCContext';
import { WhiteboardProvider } from './contexts/WhiteboardContext';
import AppContent from './App';

function AppWithProviders() {
  return (
    <WebRTCProvider>
      {/* WebRTCProvider generates peerId, WhiteboardProvider needs to access it via context */}
      <WhiteboardProviderWrapper />
    </WebRTCProvider>
  );
}

// Helper component to access peerId from WebRTCContext and pass it to WhiteboardProvider
import { useWebRTCContext } from './contexts/WebRTCContext';

function WhiteboardProviderWrapper() {
  const { peerId } = useWebRTCContext();

  return (
    <WhiteboardProvider peerId={peerId}>
      <AppContent />
    </WhiteboardProvider>
  );
}

export default AppWithProviders;
