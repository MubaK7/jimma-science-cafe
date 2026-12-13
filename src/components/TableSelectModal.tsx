import React, { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AccessibleDialog } from './AccessibleDialog';

export const TableSelectModal: React.FC = () => {
  const {
    tablePromptOpen,
    setTablePromptOpen,
    tableNumber,
    tableError,
    clearTableError,
    tables,
    selectTableNumber,
  } = useApp();

  const [manualInput, setManualInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (tablePromptOpen) {
      setManualInput(tableNumber ? String(tableNumber) : '');
      setLocalError(null);
    }
  }, [tablePromptOpen, tableNumber]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(manualInput.trim());
    if (!Number.isInteger(num) || !tables.some((t) => t.number === num && t.is_active)) {
      setLocalError(`Please enter a valid table number between 1 and ${tables.length || 20}.`);
      return;
    }
    selectTableNumber(num);
  };

  return (
    <AccessibleDialog
      open={tablePromptOpen}
      onClose={() => {
        clearTableError();
        setTablePromptOpen(false);
      }}
      title="Confirm your table number"
      titleId="table-select-title"
      footer={
        <button
          type="button"
          className="btn btn-secondary btn-full"
          onClick={() => {
            clearTableError();
            setTablePromptOpen(false);
          }}
        >
          Browse menu first
        </button>
      }
    >
      <p style={{ marginTop: 0, color: 'var(--text-muted)' }}>
        Check the number printed on your table QR card so our team brings your order to the right table.
      </p>

      {(tableError || localError) && (
        <div className="alert-box alert-error" role="alert" style={{ marginBottom: '14px' }}>
          <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{localError || tableError}</span>
        </div>
      )}

      <form onSubmit={handleManualSubmit} style={{ marginBottom: '16px' }}>
        <label htmlFor="manual-table-input" className="field-label" style={{ display: 'block', marginBottom: '6px' }}>
          Enter table number
        </label>
        <div style={{ display: 'flex', gap: '8px' }}>
          <input
            id="manual-table-input"
            type="number"
            inputMode="numeric"
            min={1}
            max={tables.length || 20}
            className="text-input"
            style={{ flex: 1 }}
            placeholder="e.g. 12"
            value={manualInput}
            onChange={(e) => {
              setManualInput(e.target.value);
              setLocalError(null);
            }}
          />
          <button type="submit" className="btn btn-primary">
            Set table
          </button>
        </div>
      </form>

      <div>
        <div className="field-label" style={{ marginBottom: '8px' }}>
          Or tap your table
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '8px',
          }}
        >
          {tables.map((t) => {
            const active = t.number === tableNumber;
            return (
              <button
                key={t.id}
                type="button"
                className={`btn btn-sm ${active ? 'btn-green' : 'btn-secondary'}`}
                onClick={() => selectTableNumber(t.number)}
                aria-pressed={active}
              >
                {t.number}
              </button>
            );
          })}
        </div>
      </div>
    </AccessibleDialog>
  );
};
