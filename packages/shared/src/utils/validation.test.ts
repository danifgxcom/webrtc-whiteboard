import { SignalingMessageType } from '../types';
import { isValidSignalingMessage, isValidRoomId, isValidPeerId } from './validation';

describe('validation', () => {
  describe('isValidSignalingMessage', () => {
    it('should return true for valid signaling message', () => {
      const message = {
        type: SignalingMessageType.JOIN_ROOM,
        payload: { roomId: 'test', peerId: 'peer1' },
      };
      expect(isValidSignalingMessage(message)).toBe(true);
    });

    it('should return false for null', () => {
      expect(isValidSignalingMessage(null)).toBe(false);
    });

    it('should return false for undefined', () => {
      expect(isValidSignalingMessage(undefined)).toBe(false);
    });

    it('should return false for object without type', () => {
      expect(isValidSignalingMessage({ payload: {} })).toBe(false);
    });

    it('should return false for invalid type', () => {
      expect(isValidSignalingMessage({ type: 'invalid' })).toBe(false);
    });

    it('should return false for non-object', () => {
      expect(isValidSignalingMessage('string')).toBe(false);
      expect(isValidSignalingMessage(123)).toBe(false);
    });
  });

  describe('isValidRoomId', () => {
    it('should return true for valid room ID', () => {
      expect(isValidRoomId('room-123')).toBe(true);
      expect(isValidRoomId('a')).toBe(true);
    });

    it('should return false for empty string', () => {
      expect(isValidRoomId('')).toBe(false);
    });

    it('should return false for too long string', () => {
      const longString = 'a'.repeat(65);
      expect(isValidRoomId(longString)).toBe(false);
    });

    it('should return false for non-string', () => {
      expect(isValidRoomId(123)).toBe(false);
      expect(isValidRoomId(null)).toBe(false);
      expect(isValidRoomId(undefined)).toBe(false);
    });
  });

  describe('isValidPeerId', () => {
    it('should return true for valid peer ID', () => {
      expect(isValidPeerId('peer-123')).toBe(true);
      expect(isValidPeerId('a')).toBe(true);
    });

    it('should return false for empty string', () => {
      expect(isValidPeerId('')).toBe(false);
    });

    it('should return false for too long string', () => {
      const longString = 'a'.repeat(65);
      expect(isValidPeerId(longString)).toBe(false);
    });

    it('should return false for non-string', () => {
      expect(isValidPeerId(123)).toBe(false);
      expect(isValidPeerId(null)).toBe(false);
      expect(isValidPeerId(undefined)).toBe(false);
    });
  });
});
