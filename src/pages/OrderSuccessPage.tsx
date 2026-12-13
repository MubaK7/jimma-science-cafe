import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  RefreshCw,
} from 'lucide-react';
import { DemoBanner } from '../components/DemoBanner';
import { FloatingGuestBar } from '../components/FloatingGuestBar';
import { GuestHeader } from '../components/GuestHeader';
import { useApp } from '../context/AppContext';
import { fetchOrderStatus } from '../services/dataClient';
import type { Order, OrderStatus } from '../types';

const STEPS: Array<{ key: OrderStatus; label: string; icon: React.ReactNode }> = [
  { key: 'received', label: 'Received', icon: <Clock size={18} aria-hidden="true" /> },
  { key: 'preparing', label: 'Preparing', icon: <ChefHat size={18} aria-hidden="true" /> },
  { key: 'ready', label: 'Ready', icon: <Coffee size={18} aria-hidden="true" /> },
];

function stepIndex(status: OrderStatus): number {
  if (status === 'received') return 0;
  if (status === 'preparing') return 1;
  if (status === 'ready' || status === 'served') return 2;
  return -1;
}

export const OrderSuccessPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const initialStateOrder = (location.state as { order?: Order } | null)?.order || null;

  const { mode, modeReady, tableNumber, setWaiterSheetOpen } = useApp();
  const [order, setOrder] = useState<Order | null>(initialStateOrder);
  const [loading, setLoading] = useState(!initialStateOrder);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    if (!modeReady || !id) return;
    try {
      const fresh = await fetchOrderStatus(mode, id);
      setOrder(fresh);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh order status.');
    } finally {
      setLoading(false);
    }
  }, [id, mode, modeReady]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  useEffect(() => {
    if (!modeReady || !id) return;
    const interval = window.setInterval(loadOrder, 4000);

    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel('jsc_demo_sync');
      bc.onmessage = () => loadOrder();
    } catch {
      // ignore
    }

    return () => {
      window.clearInterval(interval);
      bc?.close();
    };
  }, [id, modeReady, loadOrder]);

  const activeStepIdx = order ? stepIndex(order.status) : 0;

  return (
    <div className="guest-shell">
      <DemoBanner />
      <GuestHeader />

      <main className="container-narrow" style={{ paddingTop: '20px', paddingBottom: '28px', flex: 1 }}>
        <h1 style={{ margin: '0 0 12px', fontFamily: 'Georgia, serif', fontSize: '1.625rem' }}>
          Order status
        </h1>

        {loading && !order ? (
          <div className="staff-card">
            <div className="skeleton" style={{ height: '28px', width: '60%' }} />
            <div className="skeleton" style={{ height: '64px', width: '100%' }} />
          </div>
        ) : error && !order ? (
          <div className="alert-box alert-error" role="alert">
            <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <div>{error}</div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ marginTop: '10px' }}
                onClick={loadOrder}
              >
                <RefreshCw size={16} aria-hidden="true" />
                Retry
              </button>
            </div>
          </div>
        ) : order ? (
          <>
            <div
              className={`alert-box ${mode === 'demo' ? 'alert-warning' : 'alert-success'}`}
              role="status"
              aria-live="polite"
              style={{ marginBottom: '16px' }}
            >
              <CheckCircle2 size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong style={{ display: 'block', fontSize: '1.0625rem' }}>
                  {mode === 'demo'
                    ? `Demo order recorded locally (${order.order_number})`
                    : `Order ${order.order_number} received for Table ${order.table_number}`}
                </strong>
                <span>
                  {mode === 'demo'
                    ? `Table ${order.table_number} · Stored only in this browser (not sent to Jimma Science Cafe).`
                    : 'Your order is recorded in the staff dashboard. Status updates automatically below.'}
                </span>
              </div>
            </div>

            {order.status === 'cancelled' ? (
              <div className="alert-box alert-error" role="status" aria-live="polite" style={{ marginBottom: '16px' }}>
                <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>This order was cancelled by the cafe manager. Tap Call waiter if you need help.</span>
              </div>
            ) : (
              <section
                aria-label="Live preparation progress"
                aria-live="polite"
                style={{
                  background: 'var(--surface-card)',
                  border: '1px solid var(--border-soft)',
                  borderRadius: '16px',
                  padding: '16px',
                  marginBottom: '16px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <strong>Table {order.table_number}</strong>
                  <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                    {order.status === 'served'
                      ? 'Completed (Served)'
                      : `Current step: ${order.status.toUpperCase()}`}
                  </span>
                </div>

                <div className="status-steps">
                  {STEPS.map((step, idx) => {
                    const isDone = order.status === 'served' || idx < activeStepIdx;
                    const isCurrent = order.status !== 'served' && idx === activeStepIdx;
                    return (
                      <div
                        key={step.key}
                        className={`status-step ${
                          isCurrent ? 'status-step--active' : isDone ? 'status-step--done' : ''
                        }`}
                      >
                        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '4px' }}>
                          {step.icon}
                        </div>
                        <div style={{ fontSize: '0.9375rem' }}>{step.label}</div>
                        <div style={{ fontSize: '0.75rem', marginTop: '2px' }}>
                          {isCurrent ? 'In progress' : isDone ? 'Done' : 'Pending'}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {order.status === 'served' && (
                  <div className="alert-box alert-success">
                    <CheckCircle2 size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>Order served at Table {order.table_number}. Enjoy!</span>
                  </div>
                )}
              </section>
            )}

            <section
              aria-label="Ordered items"
              style={{
                background: 'var(--surface-card)',
                border: '1px solid var(--border-soft)',
                borderRadius: '16px',
                padding: '16px',
                marginBottom: '18px',
              }}
            >
              <h2 style={{ margin: '0 0 12px', fontSize: '1.125rem' }}>
                Order {order.order_number} · Summary
              </h2>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '10px' }}>
                {order.lines.map((line) => (
                  <li
                    key={line.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '10px',
                      borderBottom: '1px solid var(--border-soft)',
                      paddingBottom: '8px',
                    }}
                  >
                    <div>
                      <strong>
                        {line.quantity} × {line.item_name_snapshot}
                      </strong>
                      {line.chosen_options.length > 0 && (
                        <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                          {line.chosen_options
                            .map((o) => `${o.option_label}: ${o.choices.map((c) => c.label).join(', ')}`)
                            .join(' · ')}
                        </div>
                      )}
                      {line.note && (
                        <div style={{ fontSize: '0.875rem', fontStyle: 'italic' }}>
                          Note: “{line.note}”
                        </div>
                      )}
                    </div>
                    <strong style={{ whiteSpace: 'nowrap' }}>
                      ETB {line.unit_price_snapshot * line.quantity}
                    </strong>
                  </li>
                ))}
              </ul>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: '12px',
                  fontSize: '1.125rem',
                }}
              >
                <strong>Total</strong>
                <strong style={{ color: 'var(--accent-green)' }}>ETB {order.total_etb}</strong>
              </div>
            </section>

            <div style={{ display: 'grid', gap: '10px', gridTemplateColumns: '1fr 1fr' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setWaiterSheetOpen(true)}
              >
                <BellRing size={18} aria-hidden="true" />
                Call waiter
              </button>
              <Link
                to={tableNumber ? `/?table=${tableNumber}` : '/'}
                className="btn btn-primary"
              >
                Place another order
              </Link>
            </div>
          </>
        ) : null}
      </main>

      <FloatingGuestBar />
    </div>
  );
};
