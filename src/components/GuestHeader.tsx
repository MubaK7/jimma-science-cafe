import React from 'react';
import { MapPin } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PatternBorder } from './PatternBorder';

interface GuestHeaderProps {
  isHome?: boolean;
}

export const GuestHeader: React.FC<GuestHeaderProps> = ({ isHome = false }) => {
  const { tableNumber, setTablePromptOpen } = useApp();

  return (
    <header className="cafe-header">
      <PatternBorder height={10} />
      <div className="container cafe-header-main">
        <div>
          {isHome ? (
            <h1 className="brand-title">Jimma Science Cafe</h1>
          ) : (
            <div className="brand-title">Jimma Science Cafe</div>
          )}
          <p className="brand-subtitle">Jimma, Ethiopia · Order from your table</p>
        </div>

        <button
          type="button"
          className={`table-chip ${tableNumber ? '' : 'table-chip--missing'}`}
          onClick={() => setTablePromptOpen(true)}
          aria-label={
            tableNumber
              ? `Seated at Table ${tableNumber}. Tap to change table.`
              : 'No table selected. Tap to select your table.'
          }
        >
          <MapPin size={16} aria-hidden="true" />
          <span>{tableNumber ? `Table ${tableNumber}` : 'Select table'}</span>
        </button>
      </div>
    </header>
  );
};
