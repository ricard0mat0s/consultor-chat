import type { ReactNode } from 'react';
import statusDot from '../../assets/status-dot.svg';
import type { MessageRecord } from '../../lib/chatApi';
import './MessageBubble.css';

interface MessageBubbleProps {
  message: MessageRecord;
}

const CURRENCY_OR_BOLD_REGEX = /(\*\*[^*]+\*\*|R\$\s?\d[\d.,]*)/g;

function renderFormattedInline(line: string): ReactNode[] {
  const parts = line.split(CURRENCY_OR_BOLD_REGEX);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (/^R\$\s?\d[\d.,]*$/.test(part)) {
      return (
        <span key={index} className="message-bubble__currency">
          {part}
        </span>
      );
    }
    return <span key={index}>{part}</span>;
  });
}

function renderAssistantBody(text: string): ReactNode {
  const blocks = text.trim().split(/\n{2,}/);
  return blocks.map((block, blockIdx) => {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const isList = lines.length > 0 && lines.every((l) => /^[-*•]\s+/.test(l));

    if (isList) {
      return (
        <ul key={blockIdx} className="message-bubble__list">
          {lines.map((item, itemIdx) => (
            <li key={itemIdx}>{renderFormattedInline(item.replace(/^[-*•]\s+/, ''))}</li>
          ))}
        </ul>
      );
    }

    return (
      <p key={blockIdx} className="message-bubble__paragraph">
        {lines.map((line, lineIdx) => (
          <span key={lineIdx}>
            {lineIdx > 0 && <br />}
            {renderFormattedInline(line)}
          </span>
        ))}
      </p>
    );
  });
}

export function MessageBubble({ message }: MessageBubbleProps) {
  if (message.role === 'user') {
    return (
      <div className="message-row message-row--user">
        <div className="message-bubble message-bubble--user">
          <p className="message-bubble__user-text">{message.text}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="message-row message-row--assistant">
      <article className="message-bubble message-bubble--assistant" aria-label="Resposta do Consultor Nocorp">
        <div className="message-bubble__header">
          <img
            src={statusDot}
            alt=""
            width={7}
            height={7}
            className="message-bubble__dot"
            aria-hidden="true"
          />
          <span className="message-bubble__sender">Consultor Nocorp</span>
        </div>
        <div className="message-bubble__content">{renderAssistantBody(message.text)}</div>
      </article>
    </div>
  );
}
