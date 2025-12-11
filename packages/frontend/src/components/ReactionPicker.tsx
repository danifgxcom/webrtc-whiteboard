import { useState } from 'react';

interface ReactionPickerProps {
  onReaction: (emoji: string) => void;
}

const EMOJIS = ['👍', '❤️', '😂', '🎉', '👏', '🔥'];

export function ReactionPicker({ onReaction }: ReactionPickerProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleEmojiClick = (emoji: string) => {
    onReaction(emoji);
    setIsOpen(false);
  };

  return (
    <div className="reaction-picker">
      {isOpen && (
        <div className="reaction-picker-panel">
          {EMOJIS.map(emoji => (
            <button
              key={emoji}
              className="reaction-emoji-btn"
              onClick={() => handleEmojiClick(emoji)}
              title={`React with ${emoji}`}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
      <button
        className="btn-reaction-toggle"
        onClick={() => setIsOpen(!isOpen)}
        title="Send Reaction"
      >
        😊
      </button>
    </div>
  );
}
