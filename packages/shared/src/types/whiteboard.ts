/**
 * Whiteboard drawing tool types
 */
export enum DrawingTool {
  PEN = 'pen',
  ERASER = 'eraser',
  LINE = 'line',
  RECTANGLE = 'rectangle',
  RECTANGLE_FILLED = 'rectangle-filled',
  ELLIPSE = 'ellipse',
  ELLIPSE_FILLED = 'ellipse-filled',
  TEXT = 'text',
  SELECT = 'select',
  // New brush types
  SPRAY = 'spray',
  CALLIGRAPHY = 'calligraphy',
  MARKER = 'marker',
}

/**
 * Brush shape types for drawing tools
 */
export enum BrushShape {
  ROUND = 'round',
  SQUARE = 'square',
  FLAT = 'flat',
}

/**
 * Point on the canvas
 */
export interface Point {
  x: number;
  y: number;
}

/**
 * Drawing style configuration
 */
export interface DrawingStyle {
  color: string;
  lineWidth: number;
  opacity: number;
  fill?: string; // Fill color for shapes
  fontFamily?: string; // Font family for text
  fontSize?: number; // Font size for text
  brushShape?: BrushShape; // Brush shape for drawing tools
}

/**
 * Base shape interface
 */
export interface BaseShape {
  id: string; // Unique ID for the shape
  type: DrawingTool;
  style: DrawingStyle;
  createdBy: string; // Peer ID of the creator
  createdAt: number;
}

/**
 * Path shape (for pen, eraser, and brush tools)
 */
export interface PathShape extends BaseShape {
  type: DrawingTool.PEN | DrawingTool.ERASER | DrawingTool.SPRAY | DrawingTool.CALLIGRAPHY | DrawingTool.MARKER;
  points: number[]; // Changed from Point[] to number[] for Konva compatibility
}

/**
 * Line shape
 */
export interface LineShape extends BaseShape {
  type: DrawingTool.LINE;
  start: Point;
  end: Point;
}

/**
 * Rectangle shape (border only)
 */
export interface RectangleShape extends BaseShape {
  type: DrawingTool.RECTANGLE;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Rectangle shape (filled)
 */
export interface RectangleFilledShape extends BaseShape {
  type: DrawingTool.RECTANGLE_FILLED;
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Ellipse shape (border only)
 */
export interface EllipseShape extends BaseShape {
  type: DrawingTool.ELLIPSE;
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
}

/**
 * Ellipse shape (filled)
 */
export interface EllipseFilledShape extends BaseShape {
  type: DrawingTool.ELLIPSE_FILLED;
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
}

/**
 * Text shape
 */
export interface TextShape extends BaseShape {
  type: DrawingTool.TEXT;
  x: number;
  y: number;
  text: string;
}

export type Shape =
  | PathShape
  | LineShape
  | RectangleShape
  | RectangleFilledShape
  | EllipseShape
  | EllipseFilledShape
  | TextShape;

// --- New message types for WebRTC communication ---
export enum WhiteboardMessageType {
  DRAW = 'draw',
  UNDO_REDO_POINTER_UPDATE = 'undo-redo-pointer-update',
  INITIAL_STATE = 'initial-state', // Message to send the full whiteboard state
  REQUEST_INITIAL_STATE = 'request-initial-state', // Message to request the full whiteboard state
  FILE_AVAILABLE = 'file-available', // Notify peers that a file is available on server
  CURSOR_MOVE = 'cursor-move', // Share cursor position
  SCREEN_SHARE_START = 'screen-share-start', // Notify that screen sharing started
  SCREEN_SHARE_STOP = 'screen-share-stop', // Notify that screen sharing stopped
  LASER_POINTER = 'laser-pointer', // Temporary laser pointer for presentations
  REACTION = 'reaction', // Real-time emoji reactions
  CALL_REQUEST = 'call-request', // Request to start a video/audio call
  CALL_ACCEPT = 'call-accept', // Accept an incoming call
  CALL_REJECT = 'call-reject', // Reject an incoming call
  CALL_END = 'call-end', // End an active call
}

// Message for drawing a new line/shape
export interface DrawMessage {
  type: WhiteboardMessageType.DRAW;
  shape: Shape;
}

// Message for updating a peer's history pointer (undo/redo)
export interface UndoRedoPointerUpdateMessage {
  type: WhiteboardMessageType.UNDO_REDO_POINTER_UPDATE;
  targetPeerId: string; // The peer whose history pointer is being updated
  newHistoryPointer: number; // The new pointer value
}

// Type for a peer's history (JSON-serializable version)
export interface SerializablePeerHistory {
  lines: Shape[];
  pointer: number;
}

// Message for sending initial whiteboard state
export interface InitialStateMessage {
  type: WhiteboardMessageType.INITIAL_STATE;
  peerHistories: Record<string, SerializablePeerHistory>; // Use Record for JSON serialization
}

// Message for requesting initial whiteboard state
export interface RequestInitialStateMessage {
  type: WhiteboardMessageType.REQUEST_INITIAL_STATE;
  fromPeerId: string; // The peer requesting the state
}

// File available notification (sent via WebRTC when file is uploaded to server)
export interface FileAvailableMessage {
  type: WhiteboardMessageType.FILE_AVAILABLE;
  fileId: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  fromPeerId: string;
  uploadedAt: number;
}

// Cursor move message
export interface CursorMoveMessage {
  type: WhiteboardMessageType.CURSOR_MOVE;
  peerId: string;
  x: number;
  y: number;
  visible: boolean;
}

// Screen share start message
export interface ScreenShareStartMessage {
  type: WhiteboardMessageType.SCREEN_SHARE_START;
  peerId: string;
}

// Screen share stop message
export interface ScreenShareStopMessage {
  type: WhiteboardMessageType.SCREEN_SHARE_STOP;
  peerId: string;
}

// Laser pointer message
export interface LaserPointerMessage {
  type: WhiteboardMessageType.LASER_POINTER;
  peerId: string;
  x: number;
  y: number;
  visible: boolean;
}

// Reaction message
export interface ReactionMessage {
  type: WhiteboardMessageType.REACTION;
  peerId: string;
  emoji: string;
  x: number;
  y: number;
  id: string;
  timestamp: number;
}

// Call request message
export interface CallRequestMessage {
  type: WhiteboardMessageType.CALL_REQUEST;
  from: string;
  hasVideo: boolean;
  hasAudio: boolean;
}

// Call accept message
export interface CallAcceptMessage {
  type: WhiteboardMessageType.CALL_ACCEPT;
  from: string;
}

// Call reject message
export interface CallRejectMessage {
  type: WhiteboardMessageType.CALL_REJECT;
  from: string;
}

// Call end message
export interface CallEndMessage {
  type: WhiteboardMessageType.CALL_END;
  from: string;
}

export type WhiteboardMessage =
  | DrawMessage
  | UndoRedoPointerUpdateMessage
  | InitialStateMessage
  | RequestInitialStateMessage
  | FileAvailableMessage
  | CursorMoveMessage
  | ScreenShareStartMessage
  | ScreenShareStopMessage
  | LaserPointerMessage
  | ReactionMessage
  | CallRequestMessage
  | CallAcceptMessage
  | CallRejectMessage
  | CallEndMessage;
