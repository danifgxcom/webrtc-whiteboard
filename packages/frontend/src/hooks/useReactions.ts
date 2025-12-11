import { useState, useCallback, useRef } from 'react';
import { WhiteboardMessageType, ReactionMessage } from '@whiteboard/shared';

export interface Reaction {
  id: string;
  peerId: string;
  emoji: string;
  x: number;
  y: number;
  timestamp: number;
}

const REACTION_AUTO_REMOVE_DELAY = 3000; // 3 seconds

export function useReactions(
  sendData: (data: unknown) => void,
  peerId: string
) {
  const [activeReactions, setActiveReactions] = useState<Reaction[]>([]);
  const removeTimers = useRef<Map<string, NodeJS.Timeout>>(new Map());

  const sendReaction = useCallback((emoji: string, x: number, y: number) => {
    const id = `${peerId}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const timestamp = Date.now();

    const reaction: Reaction = {
      id,
      peerId,
      emoji,
      x,
      y,
      timestamp,
    };

    // Broadcast to peers
    const message: ReactionMessage = {
      type: WhiteboardMessageType.REACTION,
      peerId,
      emoji,
      x,
      y,
      id,
      timestamp,
    };
    sendData(message);

    // Add locally
    setActiveReactions(prev => [...prev, reaction]);

    // Auto-remove after delay
    const timer = setTimeout(() => {
      setActiveReactions(prev => prev.filter(r => r.id !== id));
      removeTimers.current.delete(id);
    }, REACTION_AUTO_REMOVE_DELAY);

    removeTimers.current.set(id, timer);
  }, [sendData, peerId]);

  const handleReactionMessage = useCallback((message: ReactionMessage) => {
    const { peerId: fromPeerId, emoji, x, y, id, timestamp } = message;

    // Don't add own reactions (already added locally)
    if (fromPeerId === peerId) return;

    const reaction: Reaction = {
      id,
      peerId: fromPeerId,
      emoji,
      x,
      y,
      timestamp,
    };

    // Add to active reactions
    setActiveReactions(prev => [...prev, reaction]);

    // Auto-remove after delay
    const timer = setTimeout(() => {
      setActiveReactions(prev => prev.filter(r => r.id !== id));
      removeTimers.current.delete(id);
    }, REACTION_AUTO_REMOVE_DELAY);

    removeTimers.current.set(id, timer);
  }, [peerId]);

  return {
    activeReactions,
    sendReaction,
    handleReactionMessage,
  };
}
