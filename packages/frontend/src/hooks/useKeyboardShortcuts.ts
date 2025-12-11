import { useEffect, useRef, useCallback } from 'react';
import { DrawingTool } from '@whiteboard/shared';

export interface KeyboardShortcutsConfig {
  onToolChange: (tool: DrawingTool) => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onResetZoom?: () => void;
  onTogglePanMode?: (enabled: boolean) => void;
  canUndo: boolean;
  canRedo: boolean;
}

export function useKeyboardShortcuts(config: KeyboardShortcutsConfig) {
  const spacePressed = useRef(false);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Ignore if typing in input/textarea/contenteditable
      const target = e.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable
      ) {
        return;
      }

      // Space key for temporary pan mode
      if (e.code === 'Space' && !spacePressed.current) {
        e.preventDefault();
        spacePressed.current = true;
        config.onTogglePanMode?.(true);
        return;
      }

      // Tool shortcuts (without modifiers)
      if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
        switch (e.key.toLowerCase()) {
          case 'p':
            e.preventDefault();
            config.onToolChange(DrawingTool.PEN);
            break;
          case 'e':
            e.preventDefault();
            config.onToolChange(DrawingTool.ERASER);
            break;
          case 'l':
            e.preventDefault();
            config.onToolChange(DrawingTool.LINE);
            break;
          case 'r':
            e.preventDefault();
            config.onToolChange(DrawingTool.RECTANGLE);
            break;
          case 't':
            e.preventDefault();
            config.onToolChange(DrawingTool.TEXT);
            break;
        }
      }

      // Zoom shortcuts (without Ctrl/Cmd)
      if (!e.ctrlKey && !e.metaKey) {
        if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          config.onZoomIn?.();
        } else if (e.key === '-' || e.key === '_') {
          e.preventDefault();
          config.onZoomOut?.();
        } else if (e.key === '0') {
          e.preventDefault();
          config.onResetZoom?.();
        }
      }

      // Undo/Redo with Ctrl/Cmd
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'z' && !e.shiftKey && config.canUndo) {
          e.preventDefault();
          config.onUndo();
        } else if (
          ((e.key === 'y') || (e.key === 'z' && e.shiftKey)) &&
          config.canRedo
        ) {
          e.preventDefault();
          config.onRedo();
        }
      }
    },
    [config]
  );

  const handleKeyUp = useCallback(
    (e: KeyboardEvent) => {
      if (e.code === 'Space' && spacePressed.current) {
        e.preventDefault();
        spacePressed.current = false;
        config.onTogglePanMode?.(false);
      }
    },
    [config]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleKeyDown, handleKeyUp]);

  return { spacePressed: spacePressed.current };
}
