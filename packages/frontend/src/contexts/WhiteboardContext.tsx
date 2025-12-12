import { createContext, useContext, ReactNode, useState, useMemo, useCallback, useEffect } from 'react';
import { DrawingTool, Shape, SerializablePeerHistory, BrushShape } from '@whiteboard/shared';

interface PeerHistory {
  lines: Shape[];
  pointer: number;
}

interface WhiteboardContextValue {
  // Drawing state
  selectedTool: DrawingTool;
  selectedColor: string;
  lineWidth: number;
  fontFamily: string;
  brushShape: BrushShape;
  isPanMode: boolean;

  // Setters
  setSelectedTool: (tool: DrawingTool) => void;
  setSelectedColor: (color: string) => void;
  setLineWidth: (width: number) => void;
  setFontFamily: (font: string) => void;
  setBrushShape: (shape: BrushShape) => void;
  setIsPanMode: (isPan: boolean) => void;

  // History
  peerHistories: Map<string, PeerHistory>;
  setPeerHistories: React.Dispatch<React.SetStateAction<Map<string, PeerHistory>>>;

  // Computed
  shapes: Shape[];
  getWhiteboardState: () => Record<string, SerializablePeerHistory>;
  onInitialStateReceived: (receivedState: Record<string, SerializablePeerHistory>) => void;

  // Actions
  addShape: (shape: Shape, peerId: string) => void;
  undo: (peerId: string) => void;
  redo: (peerId: string) => void;
  updatePointer: (peerId: string, newPointer: number) => void;
  canUndo: (peerId: string) => boolean;
  canRedo: (peerId: string) => boolean;
}

const WhiteboardContext = createContext<WhiteboardContextValue | null>(null);

export function useWhiteboardContext() {
  const context = useContext(WhiteboardContext);
  if (!context) {
    throw new Error('useWhiteboardContext must be used within WhiteboardProvider');
  }
  return context;
}

interface WhiteboardProviderProps {
  children: ReactNode;
  peerId: string;
}

const BRUSH_SHAPE_KEY = 'whiteboard-brush-shape';

export function WhiteboardProvider({ children, peerId }: WhiteboardProviderProps) {
  // Drawing tools state
  const [selectedTool, setSelectedTool] = useState<DrawingTool>(DrawingTool.PEN);
  const [selectedColor, setSelectedColor] = useState('#000000');
  const [lineWidth, setLineWidth] = useState(5);
  const [fontFamily, setFontFamily] = useState('Arial');
  const [brushShape, setBrushShape] = useState<BrushShape>(() => {
    const stored = localStorage.getItem(BRUSH_SHAPE_KEY);
    if (stored && Object.values(BrushShape).includes(stored as BrushShape)) {
      return stored as BrushShape;
    }
    return BrushShape.ROUND;
  });
  const [isPanMode, setIsPanMode] = useState(false);

  // Persist brush shape to localStorage
  useEffect(() => {
    localStorage.setItem(BRUSH_SHAPE_KEY, brushShape);
  }, [brushShape]);

  // History for undo/redo, per-peer
  const [peerHistories, setPeerHistories] = useState<Map<string, PeerHistory>>(() => {
    const initialHistory = new Map([[peerId, { lines: [], pointer: -1 }]]);
    return initialHistory;
  });

  // Compute all visible shapes
  const shapes = useMemo(() => {
    const allShapes: Shape[] = [];
    peerHistories.forEach((history) => {
      allShapes.push(...history.lines.slice(0, history.pointer + 1));
    });
    return allShapes;
  }, [peerHistories]);

  // Get whiteboard state for sync
  const getWhiteboardState = useCallback(() => {
    const serializableHistories: Record<string, SerializablePeerHistory> = {};
    peerHistories.forEach((history, pId) => {
      serializableHistories[pId] = history;
    });
    return serializableHistories;
  }, [peerHistories]);

  // Handle initial state received from another peer
  const onInitialStateReceived = useCallback(
    (receivedState: Record<string, SerializablePeerHistory>) => {
      if (!receivedState || typeof receivedState !== 'object') {
        console.error('[WhiteboardContext] Invalid received state:', receivedState);
        return;
      }

      setPeerHistories((prevPeerHistories) => {
        const newPeerHistories = new Map(prevPeerHistories);

        for (const [pId, history] of Object.entries(receivedState)) {
          if (!history || !Array.isArray(history.lines) || typeof history.pointer !== 'number') {
            console.error(`[WhiteboardContext] Invalid history for peer ${pId}:`, history);
            continue;
          }

          if (pId === peerId) {
            continue; // Never overwrite own history
          }

          const existingHistory = newPeerHistories.get(pId);

          if (!existingHistory) {
            newPeerHistories.set(pId, history);
            continue;
          }

          // Intelligent merge based on timestamps
          const existingNewestTimestamp =
            existingHistory.lines.length > 0
              ? Math.max(...existingHistory.lines.map((line) => line.createdAt))
              : 0;

          const receivedNewestTimestamp =
            history.lines.length > 0
              ? Math.max(...history.lines.map((line) => line.createdAt))
              : 0;

          if (receivedNewestTimestamp > existingNewestTimestamp) {
            newPeerHistories.set(pId, history);
          } else if (history.lines.length > existingHistory.lines.length) {
            newPeerHistories.set(pId, history);
          }
        }

        return newPeerHistories;
      });
    },
    [peerId]
  );

  // Add shape to history
  const addShape = useCallback((shape: Shape, targetPeerId: string) => {
    setPeerHistories((prev) => {
      const newHistories = new Map(prev);
      const history = newHistories.get(targetPeerId) || { lines: [], pointer: -1 };

      // Remove any shapes after current pointer (redo history)
      const newLines = [...history.lines.slice(0, history.pointer + 1), shape];

      newHistories.set(targetPeerId, {
        lines: newLines,
        pointer: newLines.length - 1,
      });

      return newHistories;
    });
  }, []);

  // Undo
  const undo = useCallback((targetPeerId: string) => {
    setPeerHistories((prev) => {
      const newHistories = new Map(prev);
      const history = newHistories.get(targetPeerId);
      if (!history || history.pointer < 0) return prev;

      newHistories.set(targetPeerId, {
        ...history,
        pointer: history.pointer - 1,
      });

      return newHistories;
    });
  }, []);

  // Redo
  const redo = useCallback((targetPeerId: string) => {
    setPeerHistories((prev) => {
      const newHistories = new Map(prev);
      const history = newHistories.get(targetPeerId);
      if (!history || history.pointer >= history.lines.length - 1) return prev;

      newHistories.set(targetPeerId, {
        ...history,
        pointer: history.pointer + 1,
      });

      return newHistories;
    });
  }, []);

  // Update pointer for remote peer
  const updatePointer = useCallback((targetPeerId: string, newPointer: number) => {
    setPeerHistories((prev) => {
      const newHistories = new Map(prev);
      const history = newHistories.get(targetPeerId);
      if (!history) return prev;

      newHistories.set(targetPeerId, {
        ...history,
        pointer: newPointer,
      });

      return newHistories;
    });
  }, []);

  // Can undo/redo
  const canUndo = useCallback(
    (targetPeerId: string) => {
      const history = peerHistories.get(targetPeerId);
      return history ? history.pointer >= 0 : false;
    },
    [peerHistories]
  );

  const canRedo = useCallback(
    (targetPeerId: string) => {
      const history = peerHistories.get(targetPeerId);
      return history ? history.pointer < history.lines.length - 1 : false;
    },
    [peerHistories]
  );

  const value: WhiteboardContextValue = {
    selectedTool,
    selectedColor,
    lineWidth,
    fontFamily,
    brushShape,
    isPanMode,
    setSelectedTool,
    setSelectedColor,
    setLineWidth,
    setFontFamily,
    setBrushShape,
    setIsPanMode,
    peerHistories,
    setPeerHistories,
    shapes,
    getWhiteboardState,
    onInitialStateReceived,
    addShape,
    undo,
    redo,
    updatePointer,
    canUndo,
    canRedo,
  };

  return <WhiteboardContext.Provider value={value}>{children}</WhiteboardContext.Provider>;
}
