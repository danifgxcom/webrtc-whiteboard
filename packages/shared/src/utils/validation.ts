import { SignalingMessageType, AnySignalingMessage } from '../types/index.js';

/**
 * Validates if a message is a valid signaling message
 */
export function isValidSignalingMessage(message: unknown): message is AnySignalingMessage {
  if (!message || typeof message !== 'object') {
    return false;
  }

  const msg = message as Record<string, unknown>;

  if (!msg.type || typeof msg.type !== 'string') {
    return false;
  }

  return Object.values(SignalingMessageType).includes(msg.type as SignalingMessageType);
}

/**
 * Validates room ID format
 */
export function isValidRoomId(roomId: unknown): roomId is string {
  return typeof roomId === 'string' && roomId.length > 0 && roomId.length <= 64;
}

/**
 * Validates peer ID format
 */
export function isValidPeerId(peerId: unknown): peerId is string {
  return typeof peerId === 'string' && peerId.length > 0 && peerId.length <= 64;
}
