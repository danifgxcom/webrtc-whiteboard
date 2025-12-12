import { BrushShape } from '@whiteboard/shared';
import './BrushSettings.css';

export interface BrushSettingsProps {
  lineWidth: number;
  brushShape: BrushShape;
  onBrushShapeChange: (shape: BrushShape) => void;
  onLineWidthChange: (width: number) => void;
}

export function BrushSettings({ lineWidth, brushShape, onBrushShapeChange, onLineWidthChange }: BrushSettingsProps) {
  // Mapeo de formas a íconos/labels
  const shapes = [
    { value: BrushShape.ROUND, icon: '●', label: 'Round' },
    { value: BrushShape.SQUARE, icon: '■', label: 'Square' },
    { value: BrushShape.FLAT, icon: '▬', label: 'Flat' },
  ];

  return (
    <div className="brush-settings">
      {/* Slider de tamaño */}
      <div className="brush-size-slider">
        <label className="brush-settings-label">
          Size: <span className="brush-size-value">{lineWidth}px</span>
        </label>
        <input
          type="range"
          min="1"
          max="50"
          value={lineWidth}
          onChange={(e) => onLineWidthChange(Number(e.target.value))}
          className="size-slider"
        />
      </div>

      {/* Selector de formas */}
      <div className="brush-shape-selector">
        <label className="brush-settings-label">Brush Shape</label>
        <div className="brush-shape-buttons">
          {shapes.map((shape) => (
            <button
              key={shape.value}
              className={`brush-shape-btn ${brushShape === shape.value ? 'active' : ''}`}
              onClick={() => onBrushShapeChange(shape.value)}
              title={shape.label}
            >
              <span className="shape-icon">{shape.icon}</span>
              <span className="shape-label">{shape.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Preview del tamaño y forma */}
      <div className="brush-preview">
        <label className="brush-settings-label">Preview</label>
        <div className="brush-preview-container">
          <div
            className={`brush-preview-dot brush-preview-${brushShape}`}
            style={{
              width: `${Math.min(lineWidth * 2, 40)}px`,
              height: `${Math.min(lineWidth * 2, 40)}px`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
