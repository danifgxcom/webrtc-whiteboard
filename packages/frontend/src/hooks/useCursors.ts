import { useState, useCallback, useRef } from 'react';
import { WhiteboardMessageType, CursorMoveMessage } from '@whiteboard/shared';

export interface PeerCursor {
  peerId: string;
  x: number;
  y: number;
  visible: boolean;
  color: string;
}

const COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2'];

export function useCursors(
  sendData: (data: unknown) => void,
  peerId: string
) {
  const [peerCursors, setPeerCursors] = useState<Map<string, PeerCursor>>(new Map());
  const colorMap = useRef<Map<string, string>>(new Map());
  const throttleTimer = useRef<NodeJS.Timeout | null>(null);

  const getColorForPeer = useCallback((pId: string): string => {
    if (!colorMap.current.has(pId)) {
      const index = colorMap.current.size % COLORS.length;
      colorMap.current.set(pId, COLORS[index]);
    }
    return colorMap.current.get(pId)!;
  }, []);

  const sendCursorPosition = useCallback((x: number, y: number, visible: boolean) => {
    // Throttle cursor updates to avoid flooding the network
    if (throttleTimer.current) {
      clearTimeout(throttleTimer.current);
    }

    throttleTimer.current = setTimeout(() => {
      const message: CursorMoveMessage = {
        type: WhiteboardMessageType.CURSOR_MOVE,
        peerId,
        x,
        y,
        visible,
      };
      sendData(message);
    }, 16); // ~60 FPS
  }, [sendData, peerId]);

  const handleCursorMove = useCallback((message: CursorMoveMessage) => {
    const { peerId: fromPeerId, x, y, visible } = message;

    if (fromPeerId === peerId) return; // Ignore own cursor

    setPeerCursors(prev => {
      const newMap = new Map(prev);
      newMap.set(fromPeerId, {
        peerId: fromPeerId,
        x,
        y,
        visible,
        color: getColorForPeer(fromPeerId),
      });
      return newMap;
    });
  }, [peerId, getColorForPeer]);

  const removePeerCursor = useCallback((pId: string) => {
    setPeerCursors(prev => {
      const newMap = new Map(prev);
      newMap.delete(pId);
      return newMap;
    });
  }, []);

  return {
    peerCursors,
    sendCursorPosition,
    handleCursorMove,
    removePeerCursor,
  };
}
