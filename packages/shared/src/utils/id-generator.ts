/**
 * Generates a unique ID using timestamp and random string
 */
export function generateId(prefix = ''): string {
  const timestamp = Date.now().toString(36);
  const randomStr = Math.random().toString(36).substring(2, 9);
  return prefix ? `${prefix}-${timestamp}-${randomStr}` : `${timestamp}-${randomStr}`;
}

/**
 * Generates a room ID
 */
export function generateRoomId(): string {
  return generateId('room');
}

/**
 * Generates a peer ID
 */
export function generatePeerId(): string {
  return generateId('peer');
}

/**
 * Generates a shape ID
 */
export function generateShapeId(): string {
  return generateId('shape');
}
