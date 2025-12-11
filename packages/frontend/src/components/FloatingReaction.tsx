import { Reaction } from '../hooks/useReactions';

interface FloatingReactionProps {
  reaction: Reaction;
}

export function FloatingReaction({ reaction }: FloatingReactionProps) {
  return (
    <div
      className="floating-reaction"
      style={{
        left: `${reaction.x}px`,
        top: `${reaction.y}px`,
      }}
    >
      {reaction.emoji}
    </div>
  );
}
