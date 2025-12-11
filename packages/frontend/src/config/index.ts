export const config = {
  signalingServerUrl: import.meta.env.VITE_SIGNALING_SERVER_URL || 'ws://localhost:3001',
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ] as RTCIceServer[],
};
