import { DrawingTool, BrushShape } from '@whiteboard/shared';
import { AdvancedColorPicker } from './AdvancedColorPicker';
import { BrushSettings } from './BrushSettings';
import { useState, useEffect } from 'react';

export interface ToolbarProps {
  selectedTool: DrawingTool;
  selectedColor: string;
  lineWidth: number;
  fontFamily?: string;
  brushShape: BrushShape;
  onToolChange: (tool: DrawingTool) => void;
  onColorChange: (color: string) => void;
  onLineWidthChange: (width: number) => void;
  onFontFamilyChange?: (font: string) => void;
  onBrushShapeChange: (shape: BrushShape) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onExport: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

const LINE_WIDTHS = [2, 5, 10, 15];
const FONTS = ['Arial', 'Times New Roman', 'Courier New', 'Georgia', 'Verdana', 'Comic Sans MS'];

// Herramientas que muestran brush settings
const BRUSH_TOOLS = [
  DrawingTool.PEN,
  DrawingTool.ERASER,
  DrawingTool.SPRAY,
  DrawingTool.MARKER,
  DrawingTool.CALLIGRAPHY,
] as const;

const SECTIONS_KEY = 'toolbar-collapsed-sections';

type SectionName = 'drawing-tools' | 'shapes' | 'color' | 'width' | 'history' | 'actions';

export function Toolbar({
  selectedTool,
  selectedColor,
  lineWidth,
  fontFamily = 'Arial',
  brushShape,
  onToolChange,
  onColorChange,
  onLineWidthChange,
  onFontFamilyChange,
  onBrushShapeChange,
  onUndo,
  onRedo,
  onClear,
  onExport,
  canUndo,
  canRedo,
}: ToolbarProps) {
  // Load collapsed sections from localStorage
  const [collapsedSections, setCollapsedSections] = useState<Set<SectionName>>(() => {
    const stored = localStorage.getItem(SECTIONS_KEY);
    if (stored) {
      try {
        return new Set(JSON.parse(stored));
      } catch {
        return new Set();
      }
    }
    return new Set();
  });

  // Save to localStorage whenever collapsedSections changes
  useEffect(() => {
    localStorage.setItem(SECTIONS_KEY, JSON.stringify(Array.from(collapsedSections)));
  }, [collapsedSections]);

  const toggleSection = (section: SectionName) => {
    setCollapsedSections((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(section)) {
        newSet.delete(section);
      } else {
        newSet.add(section);
      }
      return newSet;
    });
  };

  const isCollapsed = (section: SectionName) => collapsedSections.has(section);

  return (
    <div className="toolbar">
      <div className="toolbar-section">
        <div className="section-header" onClick={() => toggleSection('drawing-tools')}>
          <h3>Drawing Tools</h3>
          <button className="collapse-btn" aria-label="Toggle section">
            {isCollapsed('drawing-tools') ? '▶' : '▼'}
          </button>
        </div>
        {!isCollapsed('drawing-tools') && (
        <div className="tool-buttons-large-grid">
          <button
            className={`tool-btn-large ${selectedTool === DrawingTool.PEN ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.PEN)}
            title="Pen"
          >
            <span className="tool-icon">✏️</span>
            <span className="tool-label">Pen</span>
          </button>
          <button
            className={`tool-btn-large ${selectedTool === DrawingTool.MARKER ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.MARKER)}
            title="Marker (Semi-transparent)"
          >
            <span className="tool-icon">🖍️</span>
            <span className="tool-label">Marker</span>
          </button>
          <button
            className={`tool-btn-large ${selectedTool === DrawingTool.SPRAY ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.SPRAY)}
            title="Spray / Airbrush"
          >
            <span className="tool-icon">💨</span>
            <span className="tool-label">Spray</span>
          </button>
          <button
            className={`tool-btn-large ${selectedTool === DrawingTool.CALLIGRAPHY ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.CALLIGRAPHY)}
            title="Calligraphy Pen"
          >
            <span className="tool-icon">🖋️</span>
            <span className="tool-label">Calligraphy</span>
          </button>
          <button
            className={`tool-btn-large ${selectedTool === DrawingTool.ERASER ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.ERASER)}
            title="Eraser"
          >
            <span className="tool-icon">🧹</span>
            <span className="tool-label">Eraser</span>
          </button>
          <button
            className={`tool-btn-large ${selectedTool === DrawingTool.LINE ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.LINE)}
            title="Line"
          >
            <span className="tool-icon">📏</span>
            <span className="tool-label">Line</span>
          </button>
          <button
            className={`tool-btn-large ${selectedTool === DrawingTool.TEXT ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.TEXT)}
            title="Text"
          >
            <span className="tool-icon">T</span>
            <span className="tool-label">Text</span>
          </button>
        </div>
        )}

        {/* Font selector appears right below TEXT button */}
        {!isCollapsed('drawing-tools') && selectedTool === DrawingTool.TEXT && onFontFamilyChange && (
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

        {/* Brush settings appear right below brush tool buttons */}
        {!isCollapsed('drawing-tools') && BRUSH_TOOLS.includes(selectedTool as any) && (
          <BrushSettings
            lineWidth={lineWidth}
            brushShape={brushShape}
            onBrushShapeChange={onBrushShapeChange}
            onLineWidthChange={onLineWidthChange}
          />
        )}
      </div>

      <div className="toolbar-section">
        <div className="section-header" onClick={() => toggleSection('shapes')}>
          <h3>Shapes</h3>
          <button className="collapse-btn" aria-label="Toggle section">
            {isCollapsed('shapes') ? '▶' : '▼'}
          </button>
        </div>
        {!isCollapsed('shapes') && (
        <div className="tool-buttons-large-grid">
          <button
            className={`tool-btn-large ${selectedTool === DrawingTool.RECTANGLE ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.RECTANGLE)}
            title="Rectangle (Border)"
          >
            <span className="tool-icon">▭</span>
            <span className="tool-label">Rectangle</span>
          </button>
          <button
            className={`tool-btn-large ${selectedTool === DrawingTool.RECTANGLE_FILLED ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.RECTANGLE_FILLED)}
            title="Rectangle (Filled)"
          >
            <span className="tool-icon">▬</span>
            <span className="tool-label">Filled Rect</span>
          </button>
          <button
            className={`tool-btn-large ${selectedTool === DrawingTool.ELLIPSE ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.ELLIPSE)}
            title="Ellipse (Border)"
          >
            <span className="tool-icon">○</span>
            <span className="tool-label">Ellipse</span>
          </button>
          <button
            className={`tool-btn-large ${selectedTool === DrawingTool.ELLIPSE_FILLED ? 'active' : ''}`}
            onClick={() => onToolChange(DrawingTool.ELLIPSE_FILLED)}
            title="Ellipse (Filled)"
          >
            <span className="tool-icon">●</span>
            <span className="tool-label">Filled Ellipse</span>
          </button>
        </div>
        )}
      </div>

      <div className="toolbar-section">
        <div className="section-header" onClick={() => toggleSection('color')}>
          <h3>Color</h3>
          <button className="collapse-btn" aria-label="Toggle section">
            {isCollapsed('color') ? '▶' : '▼'}
          </button>
        </div>
        {!isCollapsed('color') && (
          <AdvancedColorPicker selectedColor={selectedColor} onColorChange={onColorChange} />
        )}
      </div>

      <div className="toolbar-section">
        <div className="section-header" onClick={() => toggleSection('width')}>
          <h3>Width</h3>
          <button className="collapse-btn" aria-label="Toggle section">
            {isCollapsed('width') ? '▶' : '▼'}
          </button>
        </div>
        {!isCollapsed('width') && (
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
        )}
      </div>

      <div className="toolbar-section">
        <div className="section-header" onClick={() => toggleSection('history')}>
          <h3>History</h3>
          <button className="collapse-btn" aria-label="Toggle section">
            {isCollapsed('history') ? '▶' : '▼'}
          </button>
        </div>
        {!isCollapsed('history') && (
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
        )}
      </div>

      <div className="toolbar-section">
        <div className="section-header" onClick={() => toggleSection('actions')}>
          <h3>Actions</h3>
          <button className="collapse-btn" aria-label="Toggle section">
            {isCollapsed('actions') ? '▶' : '▼'}
          </button>
        </div>
        {!isCollapsed('actions') && (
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
        )}
      </div>
    </div>
  );
}
