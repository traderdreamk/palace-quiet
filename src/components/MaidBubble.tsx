import type { RefObject } from 'react';

interface MaidBubbleProps {
  bubbleRef: RefObject<HTMLDivElement>;
  text: string | null;
  visible: boolean;
}

export function MaidBubble({ bubbleRef, text, visible }: MaidBubbleProps) {
  return (
    <div
      ref={bubbleRef}
      className="maid-bubble"
      style={{
        opacity: visible && text ? 1 : 0,
        left: -9999,
        top: -9999,
      }}
      aria-live="polite"
    >
      {text ?? ''}
    </div>
  );
}
