import { useState, useCallback, useRef } from 'react';
import Konva from 'konva';

export interface ZoomPanState {
  scale: number;
  x: number;
  y: number;
}

export interface UseZoomPanConfig {
  minScale?: number;
  maxScale?: number;
  zoomStep?: number;
}

export function useZoomPan(config: UseZoomPanConfig = {}) {
  const {
    minScale = 0.1,
    maxScale = 5,
    zoomStep = 0.1,
  } = config;

  const [transform, setTransform] = useState<ZoomPanState>({
    scale: 1,
    x: 0,
    y: 0,
  });

  const isPanning = useRef(false);
  const lastPanPoint = useRef({ x: 0, y: 0 });

  // Zoom in/out
  const zoom = useCallback((delta: number, centerX?: number, centerY?: number) => {
    setTransform(prev => {
      const newScale = Math.max(minScale, Math.min(maxScale, prev.scale + delta));

      if (newScale === prev.scale) return prev; // No change

      // If center point provided, zoom to that point
      if (centerX !== undefined && centerY !== undefined) {
        const scaleRatio = newScale / prev.scale;
        return {
          scale: newScale,
          x: centerX - (centerX - prev.x) * scaleRatio,
          y: centerY - (centerY - prev.y) * scaleRatio,
        };
      }

      return { ...prev, scale: newScale };
    });
  }, [minScale, maxScale]);

  const zoomIn = useCallback(() => zoom(zoomStep), [zoom, zoomStep]);
  const zoomOut = useCallback(() => zoom(-zoomStep), [zoom, zoomStep]);

  const resetZoom = useCallback(() => {
    setTransform({ scale: 1, x: 0, y: 0 });
  }, []);

  // Handle wheel zoom
  const handleWheel = useCallback((e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();

    const stage = e.target.getStage();
    if (!stage) return;

    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    // Determine zoom direction
    const delta = e.evt.deltaY > 0 ? -zoomStep : zoomStep;

    zoom(delta, pointer.x, pointer.y);
  }, [zoom, zoomStep]);

  // Pan with middle mouse or space+drag
  const startPan = useCallback((x: number, y: number) => {
    isPanning.current = true;
    lastPanPoint.current = { x, y };
  }, []);

  const updatePan = useCallback((x: number, y: number) => {
    if (!isPanning.current) return;

    const dx = x - lastPanPoint.current.x;
    const dy = y - lastPanPoint.current.y;

    setTransform(prev => ({
      ...prev,
      x: prev.x + dx,
      y: prev.y + dy,
    }));

    lastPanPoint.current = { x, y };
  }, []);

  const endPan = useCallback(() => {
    isPanning.current = false;
  }, []);

  // Convert stage coordinates to canvas coordinates
  const stageToCanvas = useCallback((stageX: number, stageY: number) => {
    return {
      x: (stageX - transform.x) / transform.scale,
      y: (stageY - transform.y) / transform.scale,
    };
  }, [transform]);

  // Convert canvas coordinates to stage coordinates
  const canvasToStage = useCallback((canvasX: number, canvasY: number) => {
    return {
      x: canvasX * transform.scale + transform.x,
      y: canvasY * transform.scale + transform.y,
    };
  }, [transform]);

  return {
    transform,
    zoomIn,
    zoomOut,
    resetZoom,
    handleWheel,
    startPan,
    updatePan,
    endPan,
    isPanning: isPanning.current,
    stageToCanvas,
    canvasToStage,
  };
}
