import { useState, useCallback, useRef } from 'react';
import { WhiteboardMessageType, LaserPointerMessage } from '@whiteboard/shared';

export interface LaserPointer {
  peerId: string;
  x: number;
  y: number;
  visible: boolean;
}

const LASER_AUTO_HIDE_DELAY = 2500; // 2.5 seconds

export function useLaserPointer(
  sendData: (data: unknown) => void,
  peerId: string
) {
  const [peerLasers, setPeerLasers] = useState<Map<string, LaserPointer>>(new Map());
  const [isLocalLaserActive, setIsLocalLaserActive] = useState(false);
  const hideTimers = useRef<Map<string, NodeJS.Timeout>>(new Map());

  const showLaser = useCallback((x: number, y: number) => {
    const message: LaserPointerMessage = {
      type: WhiteboardMessageType.LASER_POINTER,
      peerId,
      x,
      y,
      visible: true,
    };
    sendData(message);
    setIsLocalLaserActive(true);

    // Auto-hide after delay
    if (hideTimers.current.has('local')) {
      clearTimeout(hideTimers.current.get('local')!);
    }

    const timer = setTimeout(() => {
      hideLaser();
    }, LASER_AUTO_HIDE_DELAY);

    hideTimers.current.set('local', timer);
  }, [sendData, peerId]);

  const hideLaser = useCallback(() => {
    const message: LaserPointerMessage = {
      type: WhiteboardMessageType.LASER_POINTER,
      peerId,
      x: 0,
      y: 0,
      visible: false,
    };
    sendData(message);
    setIsLocalLaserActive(false);

    if (hideTimers.current.has('local')) {
      clearTimeout(hideTimers.current.get('local')!);
      hideTimers.current.delete('local');
    }
  }, [sendData, peerId]);

  const handleLaserMessage = useCallback((message: LaserPointerMessage) => {
    const { peerId: fromPeerId, x, y, visible } = message;

    if (fromPeerId === peerId) return; // Ignore own laser

    setPeerLasers(prev => {
      const newMap = new Map(prev);

      if (visible) {
        newMap.set(fromPeerId, {
          peerId: fromPeerId,
          x,
          y,
          visible: true,
        });

        // Auto-hide remote laser after delay
        if (hideTimers.current.has(fromPeerId)) {
          clearTimeout(hideTimers.current.get(fromPeerId)!);
        }

        const timer = setTimeout(() => {
          setPeerLasers(prev2 => {
            const newMap2 = new Map(prev2);
            newMap2.delete(fromPeerId);
            return newMap2;
          });
          hideTimers.current.delete(fromPeerId);
        }, LASER_AUTO_HIDE_DELAY);

        hideTimers.current.set(fromPeerId, timer);
      } else {
        newMap.delete(fromPeerId);
        if (hideTimers.current.has(fromPeerId)) {
          clearTimeout(hideTimers.current.get(fromPeerId)!);
          hideTimers.current.delete(fromPeerId);
        }
      }

      return newMap;
    });
  }, [peerId]);

  return {
    peerLasers,
    isLocalLaserActive,
    showLaser,
    hideLaser,
    handleLaserMessage,
  };
}
