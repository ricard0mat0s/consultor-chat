import { useRef, type FormEvent, type KeyboardEvent } from 'react';
import arrowRightIcon from '../../assets/icon-arrow-right.svg';
import './Composer.css';

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  sending?: boolean;
  placeholder?: string;
}

export function Composer({
  value,
  onChange,
  onSubmit,
  disabled = false,
  sending = false,
  placeholder = 'Pergunte sobre consórcio, tipo de moto ou valor da parcela...',
}: ComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const canSend = value.trim().length > 0 && !disabled && !sending;

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend) return;
    onSubmit();
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (canSend) {
        onSubmit();
        if (textareaRef.current) {
          textareaRef.current.style.height = 'auto';
        }
      }
    }
  }

  function handleInputChange(nextValue: string) {
    onChange(nextValue);
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
    }
  }

  return (
    <form className="chat-composer" onSubmit={handleFormSubmit}>
      <textarea
        ref={textareaRef}
        rows={1}
        className={`chat-composer__input ${value.length === 0 ? 'chat-composer__input--empty' : ''}`}
        aria-label="Mensagem para o consultor"
        placeholder={placeholder}
        value={value}
        onChange={(e) => handleInputChange(e.target.value)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
      />
      <button
        type="submit"
        className="chat-composer__send"
        aria-label="Enviar mensagem"
        disabled={!canSend}
        aria-busy={sending || undefined}
      >
        <img
          src={arrowRightIcon}
          alt=""
          width={18}
          height={18}
          className="chat-composer__send-icon"
          aria-hidden="true"
        />
      </button>
    </form>
  );
}
