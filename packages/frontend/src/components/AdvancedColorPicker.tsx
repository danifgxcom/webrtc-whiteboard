import { useState, useEffect } from 'react';
import './AdvancedColorPicker.css';

interface AdvancedColorPickerProps {
  selectedColor: string;
  onColorChange: (color: string) => void;
}

// Predefined color palettes
const PRESET_PALETTES = {
  basic: ['#000000', '#FFFFFF', '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF', '#00FFFF'],
  material: ['#F44336', '#E91E63', '#9C27B0', '#673AB7', '#3F51B5', '#2196F3', '#03A9F4', '#00BCD4'],
  pastel: ['#FFB3BA', '#FFDFBA', '#FFFFBA', '#BAFFC9', '#BAE1FF', '#E0BBE4', '#FFDFD3', '#D4F1F4'],
  earth: ['#8B4513', '#A0522D', '#CD853F', '#DEB887', '#F4A460', '#D2691E', '#BC8F8F', '#C19A6B'],
  neon: ['#FF006E', '#FB5607', '#FFBE0B', '#8338EC', '#3A86FF', '#06FFC5', '#FF1654', '#A4FE53'],
};

const RECENT_COLORS_KEY = 'whiteboard-recent-colors';
const MAX_RECENT_COLORS = 10;

// Convert hex to RGB
function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : null;
}

// Convert RGB to hex
function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// Convert RGB to HSL
function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  r /= 255;
  g /= 255;
  b /= 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0,
    s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      case b:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }

  return { h: h * 360, s: s * 100, l: l * 100 };
}

// Convert HSL to RGB
function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  h /= 360;
  s /= 100;
  l /= 100;

  let r, g, b;

  if (s === 0) {
    r = g = b = l;
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };

    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;

    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }

  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255),
  };
}

export function AdvancedColorPicker({ selectedColor, onColorChange }: AdvancedColorPickerProps) {
  const [activePalette, setActivePalette] = useState<keyof typeof PRESET_PALETTES>('basic');
  const [recentColors, setRecentColors] = useState<string[]>([]);
  const [showPicker, setShowPicker] = useState(false);

  // RGB state
  const rgb = hexToRgb(selectedColor) || { r: 0, g: 0, b: 0 };
  const [r, setR] = useState(rgb.r);
  const [g, setG] = useState(rgb.g);
  const [b, setB] = useState(rgb.b);

  // HSL state
  const hsl = rgbToHsl(r, g, b);
  const [h, setH] = useState(hsl.h);
  const [s, setS] = useState(hsl.s);
  const [l, setL] = useState(hsl.l);

  // Load recent colors from localStorage
  useEffect(() => {
    const stored = localStorage.getItem(RECENT_COLORS_KEY);
    if (stored) {
      try {
        setRecentColors(JSON.parse(stored));
      } catch (e) {
        console.error('Failed to parse recent colors:', e);
      }
    }
  }, []);

  // Update RGB when selectedColor changes externally
  useEffect(() => {
    const newRgb = hexToRgb(selectedColor);
    if (newRgb) {
      setR(newRgb.r);
      setG(newRgb.g);
      setB(newRgb.b);

      const newHsl = rgbToHsl(newRgb.r, newRgb.g, newRgb.b);
      setH(newHsl.h);
      setS(newHsl.s);
      setL(newHsl.l);
    }
  }, [selectedColor]);

  const addToRecentColors = (color: string) => {
    setRecentColors((prev) => {
      // Remove color if already exists, then add to front
      const filtered = prev.filter((c) => c !== color);
      const updated = [color, ...filtered].slice(0, MAX_RECENT_COLORS);

      // Save to localStorage
      localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(updated));

      return updated;
    });
  };

  const handlePresetColorClick = (color: string) => {
    onColorChange(color);
    addToRecentColors(color);
  };

  const handleRgbChange = (newR: number, newG: number, newB: number) => {
    setR(newR);
    setG(newG);
    setB(newB);

    const newHsl = rgbToHsl(newR, newG, newB);
    setH(newHsl.h);
    setS(newHsl.s);
    setL(newHsl.l);

    const hex = rgbToHex(newR, newG, newB);
    onColorChange(hex);
    addToRecentColors(hex);
  };

  const handleHslChange = (newH: number, newS: number, newL: number) => {
    setH(newH);
    setS(newS);
    setL(newL);

    const newRgb = hslToRgb(newH, newS, newL);
    setR(newRgb.r);
    setG(newRgb.g);
    setB(newRgb.b);

    const hex = rgbToHex(newRgb.r, newRgb.g, newRgb.b);
    onColorChange(hex);
    addToRecentColors(hex);
  };

  return (
    <div className="advanced-color-picker">
      {/* Palette Selector */}
      <div className="palette-selector">
        {Object.keys(PRESET_PALETTES).map((palette) => (
          <button
            key={palette}
            className={`palette-btn ${activePalette === palette ? 'active' : ''}`}
            onClick={() => setActivePalette(palette as keyof typeof PRESET_PALETTES)}
            title={palette.charAt(0).toUpperCase() + palette.slice(1)}
          >
            {palette.charAt(0).toUpperCase()}
          </button>
        ))}
      </div>

      {/* Preset Colors */}
      <div className="color-grid">
        {PRESET_PALETTES[activePalette].map((color) => (
          <button
            key={color}
            className={`color-button ${selectedColor === color ? 'active' : ''}`}
            style={{
              backgroundColor: color,
              border: color === '#FFFFFF' ? '2px solid #ccc' : '2px solid transparent',
            }}
            onClick={() => handlePresetColorClick(color)}
            title={color}
          />
        ))}
      </div>

      {/* Recent Colors */}
      {recentColors.length > 0 && (
        <>
          <h4 className="section-title">Recent</h4>
          <div className="color-grid recent-colors">
            {recentColors.map((color, idx) => (
              <button
                key={`${color}-${idx}`}
                className={`color-button ${selectedColor === color ? 'active' : ''}`}
                style={{
                  backgroundColor: color,
                  border: color === '#FFFFFF' ? '2px solid #ccc' : '2px solid transparent',
                }}
                onClick={() => handlePresetColorClick(color)}
                title={color}
              />
            ))}
          </div>
        </>
      )}

      {/* Custom Color Picker Toggle */}
      <button className="toggle-picker-btn" onClick={() => setShowPicker(!showPicker)}>
        {showPicker ? '▼ Hide' : '▶ Custom'} Color Picker
      </button>

      {/* Custom Color Picker */}
      {showPicker && (
        <div className="custom-picker">
          {/* Current Color Display */}
          <div className="current-color-display">
            <div className="color-preview" style={{ backgroundColor: selectedColor }} />
            <input
              type="text"
              value={selectedColor}
              onChange={(e) => {
                const color = e.target.value;
                if (/^#[0-9A-F]{6}$/i.test(color)) {
                  onColorChange(color);
                  addToRecentColors(color);
                }
              }}
              className="hex-input"
              placeholder="#000000"
            />
          </div>

          {/* RGB Sliders */}
          <div className="slider-group">
            <label>
              R: {r}
              <input
                type="range"
                min="0"
                max="255"
                value={r}
                onChange={(e) => handleRgbChange(parseInt(e.target.value), g, b)}
                className="slider red"
              />
            </label>
            <label>
              G: {g}
              <input
                type="range"
                min="0"
                max="255"
                value={g}
                onChange={(e) => handleRgbChange(r, parseInt(e.target.value), b)}
                className="slider green"
              />
            </label>
            <label>
              B: {b}
              <input
                type="range"
                min="0"
                max="255"
                value={b}
                onChange={(e) => handleRgbChange(r, g, parseInt(e.target.value))}
                className="slider blue"
              />
            </label>
          </div>

          {/* HSL Sliders */}
          <div className="slider-group">
            <label>
              H: {Math.round(h)}°
              <input
                type="range"
                min="0"
                max="360"
                value={h}
                onChange={(e) => handleHslChange(parseInt(e.target.value), s, l)}
                className="slider hue"
              />
            </label>
            <label>
              S: {Math.round(s)}%
              <input
                type="range"
                min="0"
                max="100"
                value={s}
                onChange={(e) => handleHslChange(h, parseInt(e.target.value), l)}
                className="slider saturation"
              />
            </label>
            <label>
              L: {Math.round(l)}%
              <input
                type="range"
                min="0"
                max="100"
                value={l}
                onChange={(e) => handleHslChange(h, s, parseInt(e.target.value))}
                className="slider lightness"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
