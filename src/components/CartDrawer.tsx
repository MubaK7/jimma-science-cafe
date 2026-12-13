import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AccessibleDialog } from './AccessibleDialog';

export const CartDrawer: React.FC = () => {
  const navigate = useNavigate();
  const {
    cart,
    cartOpen,
    setCartOpen,
    cartTotalEtb,
    updateCartQuantity,
    removeCartLine,
    unavailableCartLineIds,
    tableNumber,
    setTablePromptOpen,
  } = useApp();

  const hasUnavailable = unavailableCartLineIds.size > 0;

  const handleReview = () => {
    setCartOpen(false);
    if (!tableNumber) {
      setTablePromptOpen(true);
      return;
    }
    navigate('/review');
  };

  return (
    <AccessibleDialog
      open={cartOpen}
      onClose={() => setCartOpen(false)}
      title={tableNumber ? `Your cart · Table ${tableNumber}` : 'Your cart'}
      titleId="cart-drawer-title"
      footer={
        cart.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontWeight: 700, fontSize: '1.0625rem' }}>Order total</span>
              <strong style={{ fontSize: '1.25rem', color: 'var(--accent-green)' }}>
                ETB {cartTotalEtb}
              </strong>
            </div>
            {!tableNumber && (
              <div className="alert-box alert-warning" role="status">
                <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>Please select your table number before placing the order.</span>
              </div>
            )}
            <button
              type="button"
              className="btn btn-primary btn-full"
              disabled={hasUnavailable}
              onClick={handleReview}
            >
              {tableNumber ? 'Review order' : 'Select table & review'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-full"
            onClick={() => setCartOpen(false)}
          >
            Back to menu
          </button>
        )
      }
    >
      {cart.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '28px 12px' }}>
          <ShoppingBag size={42} aria-hidden="true" style={{ margin: '0 auto 12px', color: 'var(--text-muted)' }} />
          <h3 style={{ margin: '0 0 6px' }}>Your cart is empty</h3>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            Tap any drink or dish from the menu to customize it and add it here.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {hasUnavailable && (
            <div className="alert-box alert-error" role="alert">
              <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                One or more items in your cart just became unavailable. Remove highlighted items to continue.
              </span>
            </div>
          )}

          {cart.map((line) => {
            const isUnavailable = unavailableCartLineIds.has(line.cart_line_id);
            return (
              <div
                key={line.cart_line_id}
                style={{
                  border: `1.5px solid ${isUnavailable ? 'var(--alert-red)' : 'var(--border-soft)'}`,
                  background: isUnavailable ? 'var(--alert-red-soft)' : 'var(--surface-card)',
                  borderRadius: '14px',
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1.0625rem' }}>{line.item_name}</div>
                    {isUnavailable && (
                      <span
                        style={{
                          display: 'inline-block',
                          marginTop: '4px',
                          background: 'var(--alert-red)',
                          color: '#fff',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '999px',
                        }}
                      >
                        Unavailable now — remove item
                      </span>
                    )}
                  </div>
                  <strong style={{ whiteSpace: 'nowrap', color: 'var(--accent-green)' }}>
                    ETB {line.unit_price_etb * line.quantity}
                  </strong>
                </div>

                {line.chosen_summary.length > 0 && (
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                    {line.chosen_summary
                      .map((opt) => `${opt.option_label}: ${opt.choices.map((c) => c.label).join(', ')}`)
                      .join(' · ')}
                  </div>
                )}

                {line.note && (
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-primary)', fontStyle: 'italic' }}>
                    Note: “{line.note}”
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => updateCartQuantity(line.cart_line_id, line.quantity - 1)}
                      aria-label={`Decrease quantity of ${line.item_name}`}
                    >
                      <Minus size={16} aria-hidden="true" />
                    </button>
                    <span style={{ minWidth: '24px', textAlign: 'center', fontWeight: 700 }}>
                      {line.quantity}
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => updateCartQuantity(line.cart_line_id, line.quantity + 1)}
                      disabled={line.quantity >= 20}
                      aria-label={`Increase quantity of ${line.item_name}`}
                    >
                      <Plus size={16} aria-hidden="true" />
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn btn-danger-outline btn-sm"
                    onClick={() => removeCartLine(line.cart_line_id)}
                    aria-label={`Remove ${line.item_name} from cart`}
                  >
                    <Trash2 size={16} aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AccessibleDialog>
  );
};
