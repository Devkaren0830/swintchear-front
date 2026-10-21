import { useState } from "react";

const EMOJIS = [
  "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🙂", "😉", "😊",
  "😍", "🥰", "😘", "😎", "🤔", "😢", "😭", "😡", "🥳", "🤗",
  "👋", "👍", "👎", "👏", "🙏", "💪", "🤝", "❤️", "🧡", "💛",
  "💚", "💙", "💜", "💔", "🔥", "✨", "🎉", "✅", "⭐", "💯",
  "☀️", "🌈", "🍕", "☕", "🎂", "🚀", "🐶", "🐱", "🌹", "🙌",
];

export default function EmojiPicker({ onSelect }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="sw-emoji-picker-wrap">
      <button
        type="button"
        className={`sw-icon-btn sw-emoji-picker-toggle ${open ? "active" : ""}`}
        title="Insertar emoji"
        aria-label="Abrir selector de emojis"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">☺</span>
      </button>
      {open && (
        <div className="sw-emoji-picker" role="group" aria-label="Emojis">
          {EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="sw-emoji-picker-option"
              aria-label={`Insertar ${emoji}`}
              onClick={() => {
                onSelect(emoji);
                setOpen(false);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
