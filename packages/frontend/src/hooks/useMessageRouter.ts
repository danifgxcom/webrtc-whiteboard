import { useEffect } from 'react';
import { WhiteboardMessage, WhiteboardMessageType } from '@whiteboard/shared';

type MessageHandler = (fromPeerId: string, message: WhiteboardMessage) => void;

interface MessageRoutes {
  [WhiteboardMessageType.FILE_AVAILABLE]?: MessageHandler;
  [WhiteboardMessageType.CURSOR_MOVE]?: MessageHandler;
  [WhiteboardMessageType.SCREEN_SHARE_START]?: MessageHandler;
  [WhiteboardMessageType.SCREEN_SHARE_STOP]?: MessageHandler;
  [WhiteboardMessageType.LASER_POINTER]?: MessageHandler;
  [WhiteboardMessageType.REACTION]?: MessageHandler;
  [WhiteboardMessageType.CALL_REQUEST]?: MessageHandler;
  [WhiteboardMessageType.CALL_ACCEPT]?: MessageHandler;
  [WhiteboardMessageType.CALL_REJECT]?: MessageHandler;
  [WhiteboardMessageType.CALL_END]?: MessageHandler;
  [WhiteboardMessageType.DRAW]?: MessageHandler;
  [WhiteboardMessageType.UNDO_REDO_POINTER_UPDATE]?: MessageHandler;
  [WhiteboardMessageType.REQUEST_INITIAL_STATE]?: MessageHandler;
  [WhiteboardMessageType.INITIAL_STATE]?: MessageHandler;
}

interface UseMessageRouterConfig {
  onDataReceived: (handler: (fromPeerId: string, data: unknown) => void) => void;
  routes: MessageRoutes;
}

/**
 * Custom hook to route WebRTC data channel messages to appropriate handlers
 *
 * Simplifies message handling by providing a declarative routing table
 * instead of imperative if/else chains.
 *
 * @example
 * ```typescript
 * useMessageRouter({
 *   onDataReceived,
 *   routes: {
 *     [WhiteboardMessageType.DRAW]: (fromPeerId, msg) => handleDraw(msg),
 *     [WhiteboardMessageType.CURSOR_MOVE]: (fromPeerId, msg) => handleCursor(msg),
 *   }
 * });
 * ```
 */
export function useMessageRouter({ onDataReceived, routes }: UseMessageRouterConfig) {
  useEffect(() => {
    onDataReceived((fromPeerId: string, data: unknown) => {
      try {
        const message = data as WhiteboardMessage;

        // Find and execute the appropriate handler
        const handler = routes[message.type];
        if (handler) {
          handler(fromPeerId, message);
        } else {
          // Log unhandled message types for debugging
          console.warn(`[MessageRouter] No handler for message type: ${message.type}`);
        }
      } catch (error) {
        console.error('[MessageRouter] Failed to process message:', error);
      }
    });
  }, [onDataReceived, routes]);
}
