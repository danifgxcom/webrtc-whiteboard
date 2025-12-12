import { useRef, useState, forwardRef, useImperativeHandle, useEffect } from 'react';
import { Stage, Layer, Line, Rect, Ellipse, Text, Circle, Group } from 'react-konva';
import { DrawingTool, Shape, BrushShape } from '@whiteboard/shared';
import Konva from 'konva';
import { PeerCursor } from '../hooks/useCursors';
import { ZoomPanState } from '../hooks/useZoomPan';
import { LaserPointer } from '../hooks/useLaserPointer';

export interface WhiteboardProps {
  width: number;
  height: number;
  tool: DrawingTool;
  color: string;
  lineWidth: number;
  fontFamily: string;
  brushShape: BrushShape;
  onDrawing?: (shape: Shape) => void;
  currentDrawings: Shape[];
  localPeerId: string;
  peerCursors?: Map<string, PeerCursor>;
  onCursorMove?: (x: number, y: number, visible: boolean) => void;
  isPanMode?: boolean;
  zoomTransform?: ZoomPanState;
  onWheel?: (e: Konva.KonvaEventObject<WheelEvent>) => void;
  onPanStart?: (x: number, y: number) => void;
  onPanMove?: (x: number, y: number) => void;
  onPanEnd?: () => void;
  peerLasers?: Map<string, LaserPointer>;
  onLaserPointer?: (x: number, y: number) => void;
}

export interface WhiteboardRef {
  exportImage: () => void;
}

export const Whiteboard = forwardRef<WhiteboardRef, WhiteboardProps>(({
  width,
  height,
  tool,
  color,
  lineWidth,
  fontFamily,
  brushShape,
  onDrawing,
  currentDrawings,
  localPeerId,
  peerCursors = new Map(),
  onCursorMove,
  isPanMode = false,
  zoomTransform,
  onWheel,
  onPanStart,
  onPanMove,
  onPanEnd,
  peerLasers = new Map(),
  onLaserPointer,
}, ref) => {
  const isDrawing = useRef(false);
  const [currentShape, setCurrentShape] = useState<Shape | null>(null);
  const stageRef = useRef<Konva.Stage>(null);

  // Text editor state
  const [textEditor, setTextEditor] = useState<{
    visible: boolean;
    x: number;
    y: number;
    text: string;
  }>({
    visible: false,
    x: 0,
    y: 0,
    text: '',
  });
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const textEditorOpenTime = useRef(0);
  const isCanceling = useRef(false);

  // Function to create text shape and close editor
  const finishTextEditing = () => {
    const timeSinceOpen = Date.now() - textEditorOpenTime.current;

    // If user canceled with Escape, don't save
    if (isCanceling.current) {
      setTextEditor({ visible: false, x: 0, y: 0, text: '' });
      isCanceling.current = false;
      return;
    }

    // Ignore blur events that happen too quickly after opening (likely focus conflicts)
    if (timeSinceOpen < 100) {
      return;
    }

    if (textEditor.text.trim()) {
      // Convert stage coordinates to canvas coordinates
      const canvasX = (textEditor.x - (zoomTransform?.x || 0)) / (zoomTransform?.scale || 1);
      const canvasY = (textEditor.y - (zoomTransform?.y || 0)) / (zoomTransform?.scale || 1);

      const textShape: Shape = {
        id: Date.now().toString() + Math.random().toString(36).substring(2, 9),
        type: DrawingTool.TEXT,
        style: {
          color,
          lineWidth,
          opacity: 1,
          fontFamily,
          fontSize: lineWidth * 5, // Scale font size with line width
        },
        createdBy: localPeerId,
        createdAt: Date.now(),
        x: canvasX,
        y: canvasY,
        text: textEditor.text,
      };
      if (onDrawing) {
        onDrawing(textShape);
      }
    }
    setTextEditor({ visible: false, x: 0, y: 0, text: '' });
  };

  // Effect to focus textarea when it becomes visible
  useEffect(() => {
    if (textEditor.visible && textAreaRef.current) {
      textAreaRef.current.focus();
    }
  }, [textEditor.visible]);

  useImperativeHandle(ref, () => ({
    exportImage: () => {
      const stage = stageRef.current;
      if (!stage) return;

      const dataURL = stage.toDataURL({ pixelRatio: 2 });
      const link = document.createElement('a');
      link.download = `whiteboard-${Date.now()}.png`;
      link.href = dataURL;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }));

  // Helper function to convert stage coordinates to canvas coordinates
  const stageToCanvas = (stageX: number, stageY: number) => {
    if (!zoomTransform) return { x: stageX, y: stageY };
    return {
      x: (stageX - zoomTransform.x) / zoomTransform.scale,
      y: (stageY - zoomTransform.y) / zoomTransform.scale,
    };
  };

  const handleMouseDown = (e: any) => {
    const stagePos = e.target.getStage().getPointerPosition();
    if (!stagePos) return;

    // Check for laser pointer (Shift+Click)
    if (e.evt.shiftKey && onLaserPointer) {
      // Use stage coordinates directly (not canvas) so laser appears where you click visually
      onLaserPointer(stagePos.x, stagePos.y);
      return;
    }

    // Check for pan mode (middle-click or Space+drag)
    const isMiddleButton = e.evt.button === 1;
    const isSpaceDrag = isPanMode && e.evt.button === 0;

    if (isMiddleButton || isSpaceDrag) {
      onPanStart?.(stagePos.x, stagePos.y);
      return;
    }

    isDrawing.current = true;

    // Convert stage coordinates to canvas coordinates
    const pos = stageToCanvas(stagePos.x, stagePos.y);

    // For text tool, show inline editor
    if (tool === DrawingTool.TEXT) {
      // If editor is already visible, finish current text first
      if (textEditor.visible && textEditor.text.trim()) {
        // Force finish immediately by resetting time
        textEditorOpenTime.current = 0;
        finishTextEditing();
      }

      // Open new editor
      textEditorOpenTime.current = Date.now();
      setTextEditor({
        visible: true,
        x: stagePos.x,
        y: stagePos.y,
        text: '',
      });

      isDrawing.current = false;
      return;
    }

    // Handle PEN, ERASER, and brush tools (freehand drawing)
    if (
      tool === DrawingTool.PEN ||
      tool === DrawingTool.ERASER ||
      tool === DrawingTool.SPRAY ||
      tool === DrawingTool.MARKER ||
      tool === DrawingTool.CALLIGRAPHY
    ) {
      setCurrentShape({
        id: Date.now().toString() + Math.random().toString(36).substring(2, 9),
        type: tool,
        style: { color, lineWidth, opacity: 1, brushShape },
        createdBy: localPeerId,
        createdAt: Date.now(),
        points: [pos.x, pos.y],
      } as Shape);
      return;
    }

    // Handle shapes (LINE, RECTANGLE, ELLIPSE, etc.)
    const baseShape = {
      id: Date.now().toString() + Math.random().toString(36).substring(2, 9),
      style: { color, lineWidth, opacity: 1 },
      createdBy: localPeerId,
      createdAt: Date.now(),
    };

    if (tool === DrawingTool.LINE) {
      setCurrentShape({
        ...baseShape,
        type: DrawingTool.LINE,
        start: { x: pos.x, y: pos.y },
        end: { x: pos.x, y: pos.y },
      } as Shape);
    } else if (tool === DrawingTool.RECTANGLE || tool === DrawingTool.RECTANGLE_FILLED) {
      setCurrentShape({
        ...baseShape,
        type: tool,
        x: pos.x,
        y: pos.y,
        width: 0,
        height: 0,
      } as Shape);
    } else if (tool === DrawingTool.ELLIPSE || tool === DrawingTool.ELLIPSE_FILLED) {
      setCurrentShape({
        ...baseShape,
        type: tool,
        x: pos.x,
        y: pos.y,
        radiusX: 0,
        radiusY: 0,
      } as Shape);
    }
  };

  const handleMouseMove = (e: any) => {
    const stage = e.target.getStage();
    const stagePos = stage.getPointerPosition();
    if (!stagePos) return;

    // Handle panning
    if (onPanMove) {
      onPanMove(stagePos.x, stagePos.y);
    }

    if (!isDrawing.current || !currentShape) {
      return;
    }

    // Convert stage coordinates to canvas coordinates
    const point = stageToCanvas(stagePos.x, stagePos.y);

    // Handle PEN, ERASER, and brush tools
    if (
      currentShape.type === DrawingTool.PEN ||
      currentShape.type === DrawingTool.ERASER ||
      currentShape.type === DrawingTool.SPRAY ||
      currentShape.type === DrawingTool.MARKER ||
      currentShape.type === DrawingTool.CALLIGRAPHY
    ) {
      setCurrentShape((prevShape) => {
        if (
          !prevShape ||
          (prevShape.type !== DrawingTool.PEN &&
            prevShape.type !== DrawingTool.ERASER &&
            prevShape.type !== DrawingTool.SPRAY &&
            prevShape.type !== DrawingTool.MARKER &&
            prevShape.type !== DrawingTool.CALLIGRAPHY)
        )
          return prevShape;
        return {
          ...prevShape,
          points: [...prevShape.points, point.x, point.y],
        };
      });
      return;
    }

    // Handle LINE
    if (currentShape.type === DrawingTool.LINE) {
      setCurrentShape((prevShape) => {
        if (!prevShape || prevShape.type !== DrawingTool.LINE) return prevShape;
        return {
          ...prevShape,
          end: { x: point.x, y: point.y },
        };
      });
      return;
    }

    // Handle RECTANGLE
    if (currentShape.type === DrawingTool.RECTANGLE || currentShape.type === DrawingTool.RECTANGLE_FILLED) {
      setCurrentShape((prevShape) => {
        if (!prevShape || (prevShape.type !== DrawingTool.RECTANGLE && prevShape.type !== DrawingTool.RECTANGLE_FILLED)) return prevShape;
        return {
          ...prevShape,
          width: point.x - prevShape.x,
          height: point.y - prevShape.y,
        };
      });
      return;
    }

    // Handle ELLIPSE
    if (currentShape.type === DrawingTool.ELLIPSE || currentShape.type === DrawingTool.ELLIPSE_FILLED) {
      setCurrentShape((prevShape) => {
        if (!prevShape || (prevShape.type !== DrawingTool.ELLIPSE && prevShape.type !== DrawingTool.ELLIPSE_FILLED)) return prevShape;
        const radiusX = Math.abs(point.x - prevShape.x);
        const radiusY = Math.abs(point.y - prevShape.y);
        return {
          ...prevShape,
          radiusX,
          radiusY,
        };
      });
    }
  };

  const handleMouseUp = () => {
    onPanEnd?.();
    isDrawing.current = false;
    if (currentShape && onDrawing) {
      onDrawing(currentShape);
    }
    setCurrentShape(null);
  };

  const renderShape = (shape: Shape, key: string) => {
    if (shape.type === DrawingTool.PEN || shape.type === DrawingTool.ERASER) {
      const shapeBrush = shape.style.brushShape || BrushShape.ROUND;
      const lineCap = shapeBrush === BrushShape.ROUND ? 'round' : 'square';
      const lineJoin = shapeBrush === BrushShape.ROUND ? 'round' : shapeBrush === BrushShape.SQUARE ? 'miter' : 'bevel';
      const strokeWidth = shapeBrush === BrushShape.FLAT ? shape.style.lineWidth * 2.5 : shape.style.lineWidth;

      return (
        <Line
          key={key}
          points={shape.points}
          stroke={shape.style.color}
          strokeWidth={strokeWidth}
          tension={0.5}
          lineCap={lineCap}
          lineJoin={lineJoin}
          globalCompositeOperation={
            shape.type === DrawingTool.ERASER ? 'destination-out' : 'source-over'
          }
        />
      );
    }

    if (shape.type === DrawingTool.MARKER) {
      const shapeBrush = shape.style.brushShape || BrushShape.ROUND;
      const lineCap = shapeBrush === BrushShape.ROUND ? 'round' : 'square';
      const lineJoin = shapeBrush === BrushShape.ROUND ? 'round' : shapeBrush === BrushShape.SQUARE ? 'miter' : 'bevel';
      const strokeWidth = shapeBrush === BrushShape.FLAT ? shape.style.lineWidth * 3 : shape.style.lineWidth * 1.5;

      return (
        <Line
          key={key}
          points={shape.points}
          stroke={shape.style.color}
          strokeWidth={strokeWidth}
          tension={0.5}
          lineCap={lineCap}
          lineJoin={lineJoin}
          opacity={0.6}
        />
      );
    }

    if (shape.type === DrawingTool.CALLIGRAPHY) {
      const shapeBrush = shape.style.brushShape || BrushShape.FLAT;
      const lineCap = shapeBrush === BrushShape.ROUND ? 'round' : 'square';
      const lineJoin = shapeBrush === BrushShape.ROUND ? 'round' : shapeBrush === BrushShape.SQUARE ? 'miter' : 'bevel';
      const strokeWidth = shapeBrush === BrushShape.FLAT ? shape.style.lineWidth * 2.5 : shape.style.lineWidth * 2;

      return (
        <Line
          key={key}
          points={shape.points}
          stroke={shape.style.color}
          strokeWidth={strokeWidth}
          tension={0.3}
          lineCap={lineCap}
          lineJoin={lineJoin}
        />
      );
    }

    if (shape.type === DrawingTool.SPRAY) {
      // Generate spray particles along the path
      // Use deterministic pseudo-random based on point index to avoid re-randomizing on every render
      const seededRandom = (seed: number) => {
        const x = Math.sin(seed) * 10000;
        return x - Math.floor(x);
      };

      const particles: JSX.Element[] = [];
      const points = shape.points;
      const shapeIdHash = parseInt(shape.id.substring(0, 8), 36) || 0;

      for (let i = 0; i < points.length - 1; i += 2) {
        const x = points[i];
        const y = points[i + 1];

        // Create multiple particles around each point
        const particleCount = 5;
        for (let j = 0; j < particleCount; j++) {
          // Use deterministic random based on shape ID, point index, and particle index
          const seed = shapeIdHash + i * 1000 + j;
          const offsetX = (seededRandom(seed) - 0.5) * shape.style.lineWidth * 2;
          const offsetY = (seededRandom(seed + 1) - 0.5) * shape.style.lineWidth * 2;
          const size = seededRandom(seed + 2) * 2 + 0.5;
          const opacity = 0.3 + seededRandom(seed + 3) * 0.4;

          particles.push(
            <Circle
              key={`${key}-particle-${i}-${j}`}
              x={x + offsetX}
              y={y + offsetY}
              radius={size}
              fill={shape.style.color}
              opacity={opacity}
            />
          );
        }
      }

      return <>{particles}</>;
    }

    if (shape.type === DrawingTool.LINE) {
      return (
        <Line
          key={key}
          points={[shape.start.x, shape.start.y, shape.end.x, shape.end.y]}
          stroke={shape.style.color}
          strokeWidth={shape.style.lineWidth}
          lineCap="round"
        />
      );
    }

    if (shape.type === DrawingTool.RECTANGLE) {
      return (
        <Rect
          key={key}
          x={shape.x}
          y={shape.y}
          width={shape.width}
          height={shape.height}
          stroke={shape.style.color}
          strokeWidth={shape.style.lineWidth}
        />
      );
    }

    if (shape.type === DrawingTool.RECTANGLE_FILLED) {
      return (
        <Rect
          key={key}
          x={shape.x}
          y={shape.y}
          width={shape.width}
          height={shape.height}
          fill={shape.style.color}
        />
      );
    }

    if (shape.type === DrawingTool.ELLIPSE) {
      return (
        <Ellipse
          key={key}
          x={shape.x + shape.radiusX}
          y={shape.y + shape.radiusY}
          radiusX={shape.radiusX}
          radiusY={shape.radiusY}
          stroke={shape.style.color}
          strokeWidth={shape.style.lineWidth}
        />
      );
    }

    if (shape.type === DrawingTool.ELLIPSE_FILLED) {
      return (
        <Ellipse
          key={key}
          x={shape.x + shape.radiusX}
          y={shape.y + shape.radiusY}
          radiusX={shape.radiusX}
          radiusY={shape.radiusY}
          fill={shape.style.color}
        />
      );
    }

    if (shape.type === DrawingTool.TEXT) {
      return (
        <Text
          key={key}
          x={shape.x}
          y={shape.y}
          text={shape.text}
          fontSize={shape.style.fontSize || 20}
          fontFamily={shape.style.fontFamily || 'Arial'}
          fill={shape.style.color}
        />
      );
    }

    return null;
  };

  const handleStageMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
    handleMouseMove(e);

    // Send cursor position to peers
    if (onCursorMove) {
      const stage = e.target.getStage();
      if (stage) {
        const point = stage.getPointerPosition();
        if (point) {
          onCursorMove(point.x, point.y, true);
        }
      }
    }
  };

  const handleStageMouseLeave = () => {
    // Hide cursor when mouse leaves canvas
    if (onCursorMove) {
      onCursorMove(0, 0, false);
    }
  };

  return (
    <div className="whiteboard-container" style={{ position: 'relative', width: '100%', height: '100%' }}>
      <Stage
        ref={stageRef}
        width={width}
        height={height}
        scaleX={zoomTransform?.scale ?? 1}
        scaleY={zoomTransform?.scale ?? 1}
        x={zoomTransform?.x ?? 0}
        y={zoomTransform?.y ?? 0}
        onWheel={onWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleStageMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleStageMouseLeave}
        className="whiteboard-stage"
        style={{ cursor: isPanMode ? 'grab' : 'crosshair' }}
      >
        <Layer>
          {currentDrawings.map((shape) => renderShape(shape, shape.id))}
          {currentShape && renderShape(currentShape, 'current-shape')}
        </Layer>

        {/* Peer cursors layer */}
        <Layer>
          {Array.from(peerCursors.values()).map((cursor) =>
            cursor.visible ? (
              <Group key={cursor.peerId} x={cursor.x} y={cursor.y}>
                <Circle
                  radius={8}
                  fill={cursor.color}
                  opacity={0.8}
                />
                <Text
                  text={cursor.peerId.slice(-6)}
                  fontSize={10}
                  fill={cursor.color}
                  x={12}
                  y={-5}
                  fontStyle="bold"
                />
              </Group>
            ) : null
          )}
        </Layer>

        {/* Laser pointers layer */}
        <Layer>
          {Array.from(peerLasers.values()).map((laser) =>
            laser.visible ? (
              <Group key={`laser-${laser.peerId}`}>
                {/* Outer glow */}
                <Circle
                  x={laser.x}
                  y={laser.y}
                  radius={20}
                  fill="rgba(255, 0, 0, 0.2)"
                  opacity={0.6}
                />
                {/* Middle ring */}
                <Circle
                  x={laser.x}
                  y={laser.y}
                  radius={12}
                  fill="rgba(255, 0, 0, 0.4)"
                  opacity={0.8}
                />
                {/* Inner dot */}
                <Circle
                  x={laser.x}
                  y={laser.y}
                  radius={6}
                  fill="red"
                  opacity={1}
                />
              </Group>
            ) : null
          )}
        </Layer>
      </Stage>

      {/* Inline Text Editor */}
      {textEditor.visible && (
        <textarea
          ref={textAreaRef}
          value={textEditor.text}
          onChange={(e) => setTextEditor({ ...textEditor, text: e.target.value })}
          onBlur={finishTextEditing}
          onMouseDown={(e) => {
            // Prevent blur when clicking inside the textarea
            e.stopPropagation();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              isCanceling.current = true;
              setTextEditor({ visible: false, x: 0, y: 0, text: '' });
            } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              // Force finish by resetting time
              textEditorOpenTime.current = 0;
              finishTextEditing();
            }
          }}
          style={{
            position: 'absolute',
            left: `${textEditor.x}px`,
            top: `${textEditor.y}px`,
            fontSize: `${lineWidth * 5}px`,
            fontFamily: fontFamily,
            color: color,
            background: 'rgba(255, 255, 255, 0.95)',
            border: `2px solid ${color}`,
            borderRadius: '4px',
            padding: '8px',
            minWidth: '200px',
            minHeight: '40px',
            resize: 'both',
            outline: 'none',
            zIndex: 1000,
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
          }}
          placeholder="Escribe aquí... (Ctrl+Enter para confirmar, Esc para cancelar)"
          autoFocus
        />
      )}
    </div>
  );
});
