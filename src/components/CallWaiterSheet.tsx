import React, { useEffect, useState } from 'react';
import { AlertCircle, BellRing, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { submitWaiterRequest } from '../services/dataClient';
import type { WaiterRequestType } from '../types';
import { AccessibleDialog } from './AccessibleDialog';

const REQUEST_TYPES: Array<{ type: WaiterRequestType; hint: string }> = [
  { type: 'Assistance', hint: 'Questions or help at the table' },
  { type: 'Napkins / Cutlery', hint: 'Extra napkins, spoons, or forks' },
  { type: 'Water', hint: 'Drinking water for the table' },
  { type: 'The bill', hint: 'Ready to pay at the table' },
  { type: 'Other', hint: 'Write a short note below' },
];

export const CallWaiterSheet: React.FC = () => {
  const {
    mode,
    tableNumber,
    setTablePromptOpen,
    waiterSheetOpen,
    setWaiterSheetOpen,
    openWaiterRequests,
    refreshWaiterRequests,
  } = useApp();

  const [selectedType, setSelectedType] = useState<WaiterRequestType>('Assistance');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedText, setConfirmedText] = useState<string | null>(null);

  useEffect(() => {
    if (waiterSheetOpen) {
      setError(null);
      setConfirmedText(null);
      setNote('');
    }
  }, [waiterSheetOpen]);

  const isSelectedAlreadyOpen = openWaiterRequests.some((r) => r.type === selectedType);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableNumber) {
      setWaiterSheetOpen(false);
      setTablePromptOpen(true);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await submitWaiterRequest(mode, {
        table_number: tableNumber,
        type: selectedType,
        note,
      });
      await refreshWaiterRequests();
      if (res.duplicate) {
        setConfirmedText(
          `Your "${selectedType}" request for Table ${tableNumber} is already open.`
        );
      } else {
        setConfirmedText(
          mode === 'demo'
            ? `Demo waiter request ("${selectedType}") saved locally for Table ${tableNumber} — not sent to cafe staff.`
            : `Request sent: "${selectedType}" for Table ${tableNumber}. A waiter has been notified.`
        );
      }
      setNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AccessibleDialog
      open={waiterSheetOpen}
      onClose={() => setWaiterSheetOpen(false)}
      title={tableNumber ? `Call waiter · Table ${tableNumber}` : 'Call waiter'}
      titleId="call-waiter-title"
      footer={
        tableNumber ? (
          <button
            type="submit"
            form="call-waiter-form"
            className="btn btn-green btn-full"
            disabled={submitting || isSelectedAlreadyOpen}
          >
            <BellRing size={18} aria-hidden="true" />
            {isSelectedAlreadyOpen
              ? 'Request sent (waiting for staff)'
              : submitting
                ? 'Sending request...'
                : 'Send request'}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-full"
            onClick={() => {
              setWaiterSheetOpen(false);
              setTablePromptOpen(true);
            }}
          >
            Select your table first
          </button>
        )
      }
    >
      {!tableNumber ? (
        <div className="alert-box alert-warning" role="status">
          <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>Please select your table number so a waiter knows where to come.</span>
        </div>
      ) : (
        <form id="call-waiter-form" onSubmit={handleSubmit}>
          <p style={{ marginTop: 0, color: 'var(--text-muted)' }}>
            Let us know what you need at <strong>Table {tableNumber}</strong>.
          </p>

          {confirmedText && (
            <div className="alert-box alert-success" role="status" style={{ marginBottom: '14px' }}>
              <CheckCircle2 size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{confirmedText}</span>
            </div>
          )}

          {error && (
            <div className="alert-box alert-error" role="alert" style={{ marginBottom: '14px' }}>
              <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{error}</span>
            </div>
          )}

          <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
            <legend className="field-label" style={{ marginBottom: '8px' }}>
              What do you need?
            </legend>
            <div className="choice-list" style={{ marginTop: 0 }}>
              {REQUEST_TYPES.map((opt) => {
                const isSelected = selectedType === opt.type;
                const alreadySent = openWaiterRequests.some((r) => r.type === opt.type);
                return (
                  <label
                    key={opt.type}
                    className={`choice-row ${isSelected ? 'choice-row--selected' : ''}`}
                  >
                    <span className="choice-left">
                      <input
                        type="radio"
                        name="waiter-request-type"
                        checked={isSelected}
                        onChange={() => {
                          setSelectedType(opt.type);
                          setConfirmedText(null);
                          setError(null);
                        }}
                        style={{ width: '20px', height: '20px', accentColor: '#2F6B4F' }}
                      />
                      <span>
                        <strong style={{ display: 'block' }}>{opt.type}</strong>
                        <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                          {opt.hint}
                        </span>
                      </span>
                    </span>
                    {alreadySent && (
                      <span
                        style={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          background: 'var(--accent-green-soft)',
                          color: 'var(--accent-green)',
                          padding: '3px 8px',
                          borderRadius: '999px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Request sent
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="field-group" style={{ marginTop: '14px', marginBottom: 0 }}>
            <label htmlFor="waiter-note-input" className="field-label">
              Short note (optional)
            </label>
            <input
              id="waiter-note-input"
              type="text"
              maxLength={160}
              className="text-input"
              placeholder="e.g. 2 glasses of water, extra spoon"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </form>
      )}
    </AccessibleDialog>
  );
};
