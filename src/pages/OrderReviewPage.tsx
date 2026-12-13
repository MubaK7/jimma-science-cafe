import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, MapPin, RefreshCw } from 'lucide-react';
import { DemoBanner } from '../components/DemoBanner';
import { FloatingGuestBar } from '../components/FloatingGuestBar';
import { GuestHeader } from '../components/GuestHeader';
import { useApp } from '../context/AppContext';
import { submitOrder } from '../services/dataClient';

export const OrderReviewPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    mode,
    tableNumber,
    setTablePromptOpen,
    cart,
    cartTotalEtb,
    unavailableCartLineIds,
    clearCart,
    setCartOpen,
    rememberOrderId,
  } = useApp();

  // Stable idempotency key per cart revision so double-tap or network retry sends the same key
  const [orderKey, setOrderKey] = useState<string>(() => crypto.randomUUID());
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setOrderKey(crypto.randomUUID());
    setSubmitError(null);
  }, [cart.length, cartTotalEtb, tableNumber]);

  const hasUnavailable = unavailableCartLineIds.size > 0;

  const handleConfirm = async () => {
    if (submitting) return;
    if (!tableNumber) {
      setTablePromptOpen(true);
      return;
    }
    if (cart.length === 0 || hasUnavailable) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await submitOrder(mode, {
        table_number: tableNumber,
        order_key: orderKey,
        lines: cart.map((line) => ({
          item_id: line.item_id,
          quantity: line.quantity,
          selected_options: line.selected_options,
          note: line.note,
        })),
      });
      clearCart();
      rememberOrderId(result.order.id);
      navigate(`/order/${result.order.id}`, { state: { order: result.order } });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Could not send your order right now. Your cart has been kept — please retry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="guest-shell">
      <DemoBanner />
      <GuestHeader />

      <main className="container-narrow" style={{ paddingTop: '18px', paddingBottom: '24px', flex: 1 }}>
        <Link
          to={tableNumber ? `/?table=${tableNumber}` : '/'}
          className="btn btn-secondary btn-sm"
          style={{ marginBottom: '14px' }}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to menu
        </Link>

        <h1 style={{ margin: '0 0 12px', fontFamily: 'Georgia, serif', fontSize: '1.625rem' }}>
          Review your order
        </h1>

        <div
          style={{
            background: 'var(--surface-card)',
            border: `1.5px solid ${tableNumber ? 'var(--accent-green)' : 'var(--alert-red)'}`,
            borderRadius: '14px',
            padding: '14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginBottom: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <MapPin size={20} aria-hidden="true" color={tableNumber ? '#2F6B4F' : '#A23B2A'} />
            <div>
              <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Delivering to</div>
              <strong style={{ fontSize: '1.125rem' }}>
                {tableNumber ? `Table ${tableNumber}` : 'No table selected'}
              </strong>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setTablePromptOpen(true)}
          >
            {tableNumber ? 'Change table' : 'Select table'}
          </button>
        </div>

        {cart.length === 0 ? (
          <div
            style={{
              background: 'var(--surface-card)',
              border: '1px solid var(--border-soft)',
              borderRadius: '16px',
              padding: '24px',
              textAlign: 'center',
            }}
          >
            <h2 style={{ margin: '0 0 8px' }}>Your cart is empty</h2>
            <p style={{ margin: '0 0 16px', color: 'var(--text-muted)' }}>
              Add drinks or food from the menu before confirming an order.
            </p>
            <Link to={tableNumber ? `/?table=${tableNumber}` : '/'} className="btn btn-primary">
              Browse menu
            </Link>
          </div>
        ) : (
          <>
            {hasUnavailable && (
              <div className="alert-box alert-error" role="alert" style={{ marginBottom: '14px' }}>
                <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong>Some items are no longer available.</strong> Open your cart and remove
                  highlighted items before confirming.
                  <div style={{ marginTop: '8px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setCartOpen(true)}
                    >
                      Edit cart
                    </button>
                  </div>
                </div>
              </div>
            )}

            {submitError && (
              <div className="alert-box alert-error" role="alert" style={{ marginBottom: '14px' }}>
                <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <div>{submitError}</div>
                  <div style={{ fontSize: '0.875rem', marginTop: '4px' }}>
                    Your cart items are preserved. You can safely tap Confirm order again.
                  </div>
                </div>
              </div>
            )}

            <section
              aria-label="Order summary"
              style={{
                background: 'var(--surface-card)',
                border: '1px solid var(--border-soft)',
                borderRadius: '16px',
                padding: '16px',
                marginBottom: '16px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '12px',
                }}
              >
                <h2 style={{ margin: 0, fontSize: '1.125rem' }}>Order summary</h2>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setCartOpen(true)}
                >
                  Edit items
                </button>
              </div>

              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '12px' }}>
                {cart.map((line) => {
                  const isUnavail = unavailableCartLineIds.has(line.cart_line_id);
                  return (
                    <li
                      key={line.cart_line_id}
                      style={{
                        borderBottom: '1px solid var(--border-soft)',
                        paddingBottom: '10px',
                        color: isUnavail ? 'var(--alert-red)' : 'inherit',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
                        <strong>
                          {line.quantity} × {line.item_name}
                        </strong>
                        <strong style={{ whiteSpace: 'nowrap' }}>
                          ETB {line.unit_price_etb * line.quantity}
                        </strong>
                      </div>
                      {line.chosen_summary.length > 0 && (
                        <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                          {line.chosen_summary
                            .map((o) => `${o.option_label}: ${o.choices.map((c) => c.label).join(', ')}`)
                            .join(' · ')}
                        </div>
                      )}
                      {line.note && (
                        <div style={{ fontSize: '0.875rem', fontStyle: 'italic', marginTop: '2px' }}>
                          Note: “{line.note}”
                        </div>
                      )}
                      {isUnavail && (
                        <div style={{ fontSize: '0.8125rem', fontWeight: 700, marginTop: '4px' }}>
                          Unavailable — please remove in cart
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  marginTop: '14px',
                  fontSize: '1.1875rem',
                }}
              >
                <strong>Total (sample ETB)</strong>
                <strong style={{ color: 'var(--accent-green)', fontSize: '1.375rem' }}>
                  ETB {cartTotalEtb}
                </strong>
              </div>
            </section>

            <div className="alert-box alert-warning" style={{ marginBottom: '16px' }}>
              <CheckCircle2 size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                {mode === 'demo'
                  ? 'Demo mode: confirming saves this sample order locally in your browser only — it is not sent to Jimma Science Cafe.'
                  : 'Payment is settled at your table or counter after service.'}
              </span>
            </div>

            <button
              type="button"
              className="btn btn-green btn-full"
              disabled={submitting || !tableNumber || hasUnavailable}
              aria-busy={submitting}
              onClick={handleConfirm}
              style={{ minHeight: '52px', fontSize: '1.0625rem' }}
            >
              {submitting ? (
                <>
                  <RefreshCw size={18} aria-hidden="true" />
                  {mode === 'demo' ? 'Saving demo order...' : 'Submitting order...'}
                </>
              ) : (
                `Confirm order · Table ${tableNumber ?? '—'} · ETB ${cartTotalEtb}`
              )}
            </button>
          </>
        )}
      </main>

      <FloatingGuestBar />
    </div>
  );
};
