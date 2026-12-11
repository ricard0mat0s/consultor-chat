import './HistoryItem.css';

export interface HistoryItemProps {
  title: string;
  preview: string;
  timeLabel: string;
  active?: boolean;
  onClick: () => void;
}

export function HistoryItem({
  title,
  preview,
  timeLabel,
  active = false,
  onClick,
}: HistoryItemProps) {
  return (
    <button
      type="button"
      className={`history-item ${active ? 'history-item--active' : ''}`}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
    >
      <div className="history-item__top">
        <span className="history-item__title">{title}</span>
        {timeLabel && <span className="history-item__time">{timeLabel}</span>}
      </div>
      <span className="history-item__preview">{preview}</span>
    </button>
  );
}
