import { DrawingTool } from '@whiteboard/shared';
import { AdvancedColorPicker } from './AdvancedColorPicker';

export interface ToolbarProps {
  selectedTool: DrawingTool;
  selectedColor: string;
  lineWidth: number;
  fontFamily?: string;
  onToolChange: (tool: DrawingTool) => void;
  onColorChange: (color: string) => void;
  onLineWidthChange: (width: number) => void;
  onFontFamilyChange?: (font: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onExport: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

const LINE_WIDTHS = [2, 5, 10, 15];
const FONTS = ['Arial', 'Times New Roman', 'Courier New', 'Georgia', 'Verdana', 'Comic Sans MS'];

export function Toolbar({
  selectedTool,
  selectedColor,
  lineWidth,
  fontFamily = 'Arial',
  onToolChange,
  onColorChange,
  onLineWidthChange,
  onFontFamilyChange,
  onUndo,
  onRedo,
  onClear,
  onExport,
  canUndo,
  canRedo,
}: ToolbarProps) {
  return (
    <div className="toolbar">
      <div className="toolbar-section">
        <h3>Tools</h3>
        <div className="tool-buttons-grid">
          <button
            className={`tool-btn ${selectedTool === DrawingTool.PEN ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.PEN)}
            title="Pen"
          >
            ✏️
          </button>
          <button
            className={`tool-btn ${selectedTool === DrawingTool.ERASER ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.ERASER)}
            title="Eraser"
          >
            🧹
          </button>
          <button
            className={`tool-btn ${selectedTool === DrawingTool.LINE ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.LINE)}
            title="Line"
          >
            📏
          </button>
          <button
            className={`tool-btn ${selectedTool === DrawingTool.TEXT ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.TEXT)}
            title="Text"
          >
            T
          </button>
        </div>

        <h4 style={{ marginTop: '10px', marginBottom: '5px', fontSize: '12px' }}>Brushes</h4>
        <div className="tool-buttons-grid">
          <button
            className={`tool-btn ${selectedTool === DrawingTool.MARKER ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.MARKER)}
            title="Marker (Semi-transparent)"
          >
            🖍️
          </button>
          <button
            className={`tool-btn ${selectedTool === DrawingTool.SPRAY ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.SPRAY)}
            title="Spray / Airbrush"
          >
            💨
          </button>
          <button
            className={`tool-btn ${selectedTool === DrawingTool.CALLIGRAPHY ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.CALLIGRAPHY)}
            title="Calligraphy Pen"
          >
            🖋️
          </button>
        </div>

        {/* Font selector appears right below TEXT button */}
        {selectedTool === DrawingTool.TEXT && onFontFamilyChange && (
          <div style={{ marginTop: '0.5rem' }}>
            <select
              value={fontFamily}
              onChange={(e) => onFontFamilyChange(e.target.value)}
              className="font-selector"
            >
              {FONTS.map((font) => (
                <option key={font} value={font}>
                  {font}
                </option>
              ))}
            </select>
          </div>
        )}

        <h4 style={{ marginTop: '10px', marginBottom: '5px', fontSize: '12px' }}>Rectangles</h4>
        <div className="tool-buttons-grid">
          <button
            className={`tool-btn ${selectedTool === DrawingTool.RECTANGLE ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.RECTANGLE)}
            title="Rectangle (Border)"
          >
            ▭
          </button>
          <button
            className={`tool-btn ${selectedTool === DrawingTool.RECTANGLE_FILLED ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.RECTANGLE_FILLED)}
            title="Rectangle (Filled)"
          >
            ▬
          </button>
        </div>

        <h4 style={{ marginTop: '10px', marginBottom: '5px', fontSize: '12px' }}>Ellipses</h4>
        <div className="tool-buttons-grid">
          <button
            className={`tool-btn ${selectedTool === DrawingTool.ELLIPSE ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.ELLIPSE)}
            title="Ellipse (Border)"
          >
            ○
          </button>
          <button
            className={`tool-btn ${selectedTool === DrawingTool.ELLIPSE_FILLED ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.ELLIPSE_FILLED)}
            title="Ellipse (Filled)"
          >
            ●
          </button>
        </div>
      </div>

      <div className="toolbar-section">
        <h3>Color</h3>
        <AdvancedColorPicker selectedColor={selectedColor} onColorChange={onColorChange} />
      </div>

      <div className="toolbar-section">
        <h3>Width</h3>
        <div className="line-width-buttons">
          {LINE_WIDTHS.map((width) => (
            <button
              key={width}
              className={`width-btn ${lineWidth === width ? 'active' : ''}`}
              onClick={() => onLineWidthChange(width)}
            >
              {width}
            </button>
          ))}
        </div>
      </div>

      <div className="toolbar-section">
        <h3>History</h3>
        <div className="history-buttons">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className="history-btn"
          >
            ⎌ Undo
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            className="history-btn"
          >
            ⎌ Redo
          </button>
        </div>
      </div>

      <div className="toolbar-section">
        <h3>Actions</h3>
        <div className="action-buttons">
          <button
            onClick={onClear}
            title="Clear all drawings"
            className="action-btn clear-btn"
          >
            🗑️ Clear All
          </button>
          <button
            onClick={onExport}
            title="Export as PNG"
            className="action-btn export-btn"
          >
            💾 Export PNG
          </button>
        </div>
      </div>
    </div>
  );
}
