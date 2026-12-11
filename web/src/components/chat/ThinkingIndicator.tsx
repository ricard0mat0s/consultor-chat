import thinkingDots from '../../assets/thinking-dots.svg';
import './ThinkingIndicator.css';

interface ThinkingIndicatorProps {
  label?: string;
}

export function ThinkingIndicator({
  label = 'Consultor está pensando...',
}: ThinkingIndicatorProps) {
  return (
    <div className="thinking-indicator" role="status" aria-live="polite">
      <img
        src={thinkingDots}
        alt=""
        width={28}
        height={6}
        className="thinking-indicator__dots"
        aria-hidden="true"
      />
      <span className="thinking-indicator__label">{label}</span>
    </div>
  );
}
