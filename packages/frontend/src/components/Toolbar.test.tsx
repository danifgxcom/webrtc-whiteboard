import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Toolbar } from './Toolbar';
import { DrawingTool, BrushShape } from '@whiteboard/shared';

describe('Toolbar', () => {
  const defaultProps = {
    selectedTool: DrawingTool.PEN,
    selectedColor: '#000000',
    lineWidth: 5,
    fontFamily: 'Arial',
    brushShape: BrushShape.ROUND,
    onToolChange: vi.fn(),
    onColorChange: vi.fn(),
    onLineWidthChange: vi.fn(),
    onFontFamilyChange: vi.fn(),
    onBrushShapeChange: vi.fn(),
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    onClear: vi.fn(),
    onExport: vi.fn(),
    canUndo: false,
    canRedo: false,
  };

  it('should render toolbar sections', () => {
    render(<Toolbar {...defaultProps} />);
    expect(screen.getByText('Drawing Tools')).toBeInTheDocument();
    expect(screen.getByText('Color')).toBeInTheDocument();
    expect(screen.getByText('Width')).toBeInTheDocument();
  });

  it('should call onToolChange when tool button is clicked', () => {
    render(<Toolbar {...defaultProps} />);
    const eraserButton = screen.getByTitle('Eraser');
    fireEvent.click(eraserButton);
    expect(defaultProps.onToolChange).toHaveBeenCalledWith(DrawingTool.ERASER);
  });

  it('should call onColorChange when color button is clicked', () => {
    render(<Toolbar {...defaultProps} />);
    const redButton = screen.getByTitle('#FF0000');
    fireEvent.click(redButton);
    expect(defaultProps.onColorChange).toHaveBeenCalledWith('#FF0000');
  });

  it('should call onLineWidthChange when line width button is clicked', () => {
    render(<Toolbar {...defaultProps} />);
    const width10Button = screen.getByText('10');
    fireEvent.click(width10Button);
    expect(defaultProps.onLineWidthChange).toHaveBeenCalledWith(10);
  });

  it('should highlight active tool', () => {
    render(<Toolbar {...defaultProps} selectedTool={DrawingTool.PEN} />);
    const penButton = screen.getByTitle('Pen');
    expect(penButton).toHaveClass('active');
  });

  it('should highlight active color', () => {
    render(<Toolbar {...defaultProps} selectedColor="#FF0000" />);
    const redButton = screen.getByTitle('#FF0000');
    expect(redButton).toHaveClass('active');
  });

  it('should highlight active line width', () => {
    render(<Toolbar {...defaultProps} lineWidth={10} />);
    const width10Button = screen.getByText('10');
    expect(width10Button).toHaveClass('active');
  });
});
