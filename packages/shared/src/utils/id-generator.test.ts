import { generateId, generateRoomId, generatePeerId, generateShapeId } from './id-generator';

describe('id-generator', () => {
  describe('generateId', () => {
    it('should generate unique IDs', () => {
      const id1 = generateId();
      const id2 = generateId();
      expect(id1).not.toBe(id2);
    });

    it('should include prefix when provided', () => {
      const id = generateId('test');
      expect(id).toMatch(/^test-/);
    });

    it('should not include prefix when not provided', () => {
      const id = generateId();
      expect(id).not.toMatch(/^test-/);
    });

    it('should generate IDs with expected format', () => {
      const id = generateId('prefix');
      // Format: prefix-{timestamp}-{random}
      expect(id.split('-')).toHaveLength(3);
    });
  });

  describe('generateRoomId', () => {
    it('should generate room ID with correct prefix', () => {
      const id = generateRoomId();
      expect(id).toMatch(/^room-/);
    });

    it('should generate unique room IDs', () => {
      const id1 = generateRoomId();
      const id2 = generateRoomId();
      expect(id1).not.toBe(id2);
    });
  });

  describe('generatePeerId', () => {
    it('should generate peer ID with correct prefix', () => {
      const id = generatePeerId();
      expect(id).toMatch(/^peer-/);
    });

    it('should generate unique peer IDs', () => {
      const id1 = generatePeerId();
      const id2 = generatePeerId();
      expect(id1).not.toBe(id2);
    });
  });

  describe('generateShapeId', () => {
    it('should generate shape ID with correct prefix', () => {
      const id = generateShapeId();
      expect(id).toMatch(/^shape-/);
    });

    it('should generate unique shape IDs', () => {
      const id1 = generateShapeId();
      const id2 = generateShapeId();
      expect(id1).not.toBe(id2);
    });
  });
});
