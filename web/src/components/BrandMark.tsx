import nocorpLogo from '../assets/nocorp-logo.svg';
import './BrandMark.css';

interface BrandMarkProps {
  compact?: boolean;
}

export function BrandMark({ compact = false }: BrandMarkProps) {
  return (
    <div className="brand-mark">
      <img
        src={nocorpLogo}
        alt="Nocorp"
        width={126}
        height={24}
        className="brand-mark__logo"
      />
      {!compact && (
        <>
          <span className="brand-mark__divider" aria-hidden="true" />
          <span className="brand-mark__subtitle">Consultor de Consórcio</span>
        </>
      )}
    </div>
  );
}
