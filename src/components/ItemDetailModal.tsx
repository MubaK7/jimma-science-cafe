import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Minus, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ChosenOptionSnapshot, MenuItem, SelectedOptionInput } from '../types';
import { AccessibleDialog } from './AccessibleDialog';

interface ItemDetailModalProps {
  item: MenuItem | null;
  onClose: () => void;
  onAdded?: (itemName: string) => void;
}

export const ItemDetailModal: React.FC<ItemDetailModalProps> = ({ item, onClose, onAdded }) => {
  const { addToCart } = useApp();
  const [quantity, setQuantity] = useState(1);
  const [selections, setSelections] = useState<Record<string, string[]>>({});
  const [note, setNote] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setQuantity(1);
    setSelections({});
    setNote('');
    setValidationError(null);
  }, [item]);

  const extrasTotal = useMemo(() => {
    if (!item) return 0;
    let sum = 0;
    for (const opt of item.options) {
      const picked = selections[opt.id] || [];
      for (const cid of picked) {
        const c = opt.choices.find((ch) => ch.id === cid);
        if (c) sum += c.extra_price_etb;
      }
    }
    return sum;
  }, [item, selections]);

  if (!item) return null;

  const unitPrice = item.price_etb + extrasTotal;
  const lineTotal = unitPrice * quantity;

  const handleToggleChoice = (optionId: string, choiceId: string, type: 'single' | 'multiple') => {
    setValidationError(null);
    setSelections((prev) => {
      const current = prev[optionId] || [];
      if (type === 'single') {
        return { ...prev, [optionId]: [choiceId] };
      }
      if (current.includes(choiceId)) {
        return { ...prev, [optionId]: current.filter((x) => x !== choiceId) };
      }
      return { ...prev, [optionId]: [...current, choiceId] };
    });
  };

  const handleAdd = () => {
    if (!item.is_available) {
      setValidationError('This item is currently unavailable.');
      return;
    }

    for (const opt of item.options) {
      if (opt.required && (!selections[opt.id] || selections[opt.id].length === 0)) {
        setValidationError(`Please choose "${opt.label}" before adding to your cart.`);
        return;
      }
    }

    const selected_options: SelectedOptionInput[] = item.options
      .map((opt) => ({
        option_id: opt.id,
        choice_ids: selections[opt.id] || [],
      }))
      .filter((s) => s.choice_ids.length > 0);

    const chosen_summary: ChosenOptionSnapshot[] = item.options
      .map((opt) => {
        const picked = selections[opt.id] || [];
        return {
          option_id: opt.id,
          option_label: opt.label,
          choices: picked
            .map((cid) => opt.choices.find((c) => c.id === cid))
            .filter((c): c is NonNullable<typeof c> => Boolean(c)),
        };
      })
      .filter((s) => s.choices.length > 0);

    addToCart({
      item_id: item.id,
      item_name: item.name,
      base_price_etb: item.price_etb,
      unit_price_etb: unitPrice,
      image_url: item.image_url,
      quantity,
      selected_options,
      chosen_summary,
      note: note.trim(),
    });

    onAdded?.(item.name);
    onClose();
  };

  return (
    <AccessibleDialog
      open={Boolean(item)}
      onClose={onClose}
      title={item.name}
      titleId="item-detail-title"
      footer={
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {validationError && (
            <div className="alert-box alert-error" role="alert">
              <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{validationError}</span>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 700 }}>Quantity</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                aria-label="Decrease quantity"
              >
                <Minus size={18} aria-hidden="true" />
              </button>
              <span
                aria-live="polite"
                style={{ minWidth: '28px', textAlign: 'center', fontWeight: 700, fontSize: '1.125rem' }}
              >
                {quantity}
              </span>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                disabled={quantity >= 20}
                aria-label="Increase quantity"
              >
                <Plus size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary btn-full"
            disabled={!item.is_available}
            onClick={handleAdd}
          >
            {item.is_available
              ? `Add to cart · ETB ${lineTotal}`
              : 'Currently unavailable'}
          </button>
        </div>
      }
    >
      <div style={{ aspectRatio: '4 / 3', borderRadius: '14px', overflow: 'hidden', background: 'var(--surface-warm)' }}>
        <img
          src={item.image_url}
          alt={`${item.name} (sample photo)`}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', marginTop: '14px' }}>
        <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Sample editable menu item</span>
        <strong style={{ fontSize: '1.25rem', color: 'var(--accent-green)' }}>ETB {item.price_etb}</strong>
      </div>

      <p style={{ margin: '8px 0 0', color: 'var(--text-primary)' }}>{item.description}</p>

      {item.options.map((opt) => {
        const selected = selections[opt.id] || [];
        return (
          <fieldset key={opt.id} className="option-group">
            <legend className="option-group-legend">
              <span>{opt.label}</span>
              {opt.required ? (
                <span className="required-tag">Required</span>
              ) : (
                <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                  Optional
                </span>
              )}
            </legend>
            <div className="choice-list">
              {opt.choices.map((choice) => {
                const isSelected = selected.includes(choice.id);
                return (
                  <label
                    key={choice.id}
                    className={`choice-row ${isSelected ? 'choice-row--selected' : ''}`}
                  >
                    <span className="choice-left">
                      <input
                        type={opt.type === 'single' ? 'radio' : 'checkbox'}
                        name={`opt-${opt.id}`}
                        checked={isSelected}
                        onChange={() => handleToggleChoice(opt.id, choice.id, opt.type)}
                        style={{ width: '20px', height: '20px', accentColor: '#2F6B4F' }}
                      />
                      <span style={{ fontWeight: 600 }}>{choice.label}</span>
                    </span>
                    <span style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                      {choice.extra_price_etb > 0 ? `+ETB ${choice.extra_price_etb}` : 'Included'}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        );
      })}

      <div className="field-group" style={{ marginTop: '16px', marginBottom: 0 }}>
        <label htmlFor="special-request-input" className="field-label">
          Special request (optional)
        </label>
        <textarea
          id="special-request-input"
          rows={2}
          maxLength={180}
          className="text-input"
          placeholder="For example: no sugar, extra hot, sauce on the side"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
    </AccessibleDialog>
  );
};
