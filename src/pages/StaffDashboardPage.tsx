import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  AlertCircle,
  ArrowUpDown,
  Bell,
  CheckCircle2,
  ChefHat,
  Clock,
  Coffee,
  Edit3,
  LogOut,
  Plus,
  QrCode,
  Trash2,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { PatternBorder } from '../components/PatternBorder';
import { useApp } from '../context/AppContext';
import {
  fetchMenu,
  staffCreateCategory,
  staffDeleteMenuItem,
  staffFetchOrders,
  staffFetchWaiterRequests,
  staffGetMe,
  staffLogout,
  staffResolveWaiterRequest,
  staffSaveMenuItem,
  staffToggleItemAvailability,
  staffUpdateOrderStatus,
} from '../services/dataClient';
import type { Category, MenuItem, Order, OrderStatus, StaffSession, WaiterRequest } from '../types';

type OrderFilter = 'active' | 'ready' | 'completed';

const NEXT_ACTION: Partial<Record<OrderStatus, { next: OrderStatus; label: string }>> = {
  received: { next: 'preparing', label: 'Start preparing' },
  preparing: { next: 'ready', label: 'Mark ready' },
  ready: { next: 'served', label: 'Mark served' },
};

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso;
  }
}

function formatAge(iso: string) {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  return `${hrs}h ${min % 60}m ago`;
}

function playNewOrderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // ignore browser audio restriction
  }
}

function StatusBadge({ status }: { status: OrderStatus }) {
  const map: Record<OrderStatus, { label: string; icon: React.ReactNode }> = {
    received: { label: 'Received', icon: <Clock size={14} aria-hidden="true" /> },
    preparing: { label: 'Preparing', icon: <ChefHat size={14} aria-hidden="true" /> },
    ready: { label: 'Ready', icon: <Coffee size={14} aria-hidden="true" /> },
    served: { label: 'Served', icon: <CheckCircle2 size={14} aria-hidden="true" /> },
    cancelled: { label: 'Cancelled', icon: <XCircle size={14} aria-hidden="true" /> },
  };
  const info = map[status];
  return (
    <span className={`status-pill status-pill--${status}`}>
      {info.icon}
      <span>{info.label}</span>
    </span>
  );
}

export const StaffDashboardPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { mode, modeReady, refreshMenu: refreshGuestMenu } = useApp();

  const activeTab: 'orders' | 'requests' | 'menu' = location.pathname.startsWith('/staff/requests')
    ? 'requests'
    : location.pathname.startsWith('/staff/menu')
      ? 'menu'
      : 'orders';

  const [session, setSession] = useState<StaffSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [orders, setOrders] = useState<Order[]>([]);
  const [requests, setRequests] = useState<WaiterRequest[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);

  const [orderFilter, setOrderFilter] = useState<OrderFilter>('active');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [newOrderCount, setNewOrderCount] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [, setTick] = useState(0);

  // Manager editing states
  const [editingItem, setEditingItem] = useState<Partial<MenuItem> | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [qrTableNum, setQrTableNum] = useState(12);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const knownOrderIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!modeReady) return;
    staffGetMe(mode).then((s) => {
      if (!s) {
        navigate('/staff/login', { replace: true });
        return;
      }
      setSession(s);
      setAuthChecked(true);
    });
  }, [mode, modeReady, navigate]);

  const loadDashboardData = useCallback(async () => {
    if (!modeReady || !authChecked) return;
    try {
      const [ordList, reqList, menuData] = await Promise.all([
        staffFetchOrders(mode, sortOrder),
        staffFetchWaiterRequests(mode),
        fetchMenu(mode),
      ]);

      if (knownOrderIdsRef.current !== null) {
        const incoming = ordList.filter(
          (o) => o.status === 'received' && !knownOrderIdsRef.current?.has(o.id)
        );
        if (incoming.length > 0) {
          setNewOrderCount((c) => c + incoming.length);
          if (soundEnabled) playNewOrderChime();
        }
      }
      knownOrderIdsRef.current = new Set(ordList.map((o) => o.id));

      setOrders(ordList);
      setRequests(reqList);
      setCategories(menuData.categories);
      setMenuItems(menuData.items);
      setActionError(null);
    } catch (err) {
      const status = (err as Error & { status?: number })?.status;
      if (status === 401) {
        navigate('/staff/login', { replace: true });
        return;
      }
      setActionError(err instanceof Error ? err.message : 'Unable to refresh dashboard.');
    }
  }, [authChecked, mode, modeReady, navigate, sortOrder, soundEnabled]);

  useEffect(() => {
    if (!authChecked) return;
    loadDashboardData();
    const poll = window.setInterval(loadDashboardData, 4000);
    const clock = window.setInterval(() => setTick((t) => t + 1), 15000);

    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel('jsc_demo_sync');
      bc.onmessage = () => loadDashboardData();
    } catch {
      // ignore
    }

    return () => {
      window.clearInterval(poll);
      window.clearInterval(clock);
      bc?.close();
    };
  }, [authChecked, loadDashboardData]);

  // QR code preview for manager/staff
  useEffect(() => {
    if (activeTab !== 'menu') return;
    const targetUrl = `${window.location.origin}/?table=${qrTableNum}`;
    QRCode.toDataURL(targetUrl, { width: 220, margin: 2, color: { dark: '#3B2417', light: '#FFFFFF' } })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [activeTab, qrTableNum]);

  const handleLogout = async () => {
    await staffLogout(mode);
    navigate('/staff/login', { replace: true });
  };

  const handleAdvanceStatus = async (orderId: string, nextStatus: OrderStatus) => {
    setActionError(null);
    try {
      await staffUpdateOrderStatus(mode, orderId, nextStatus, session?.user.role);
      setNewOrderCount(0);
      await loadDashboardData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update order status.');
    }
  };

  const handleResolveRequest = async (reqId: string) => {
    setActionError(null);
    try {
      await staffResolveWaiterRequest(mode, reqId);
      await loadDashboardData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to resolve request.');
    }
  };

  const handleToggleAvailability = async (item: MenuItem) => {
    setActionError(null);
    try {
      await staffToggleItemAvailability(mode, item.id, !item.is_available);
      await loadDashboardData();
      await refreshGuestMenu();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update item availability.');
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setActionError(null);
    try {
      await staffSaveMenuItem(mode, editingItem);
      setEditingItem(null);
      await loadDashboardData();
      await refreshGuestMenu();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save menu item.');
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    setActionError(null);
    try {
      await staffDeleteMenuItem(mode, itemId);
      await loadDashboardData();
      await refreshGuestMenu();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete menu item.');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setActionError(null);
    try {
      await staffCreateCategory(mode, newCategoryName.trim());
      setNewCategoryName('');
      await loadDashboardData();
      await refreshGuestMenu();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to create category.');
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderFilter === 'active') return o.status === 'received' || o.status === 'preparing';
      if (orderFilter === 'ready') return o.status === 'ready';
      return o.status === 'served' || o.status === 'cancelled';
    });
  }, [orders, orderFilter]);

  const openRequests = useMemo(() => requests.filter((r) => r.status === 'open'), [requests]);
  const resolvedRequests = useMemo(() => requests.filter((r) => r.status === 'resolved'), [requests]);

  if (!authChecked || !session) {
    return (
      <div className="staff-shell" style={{ padding: '40px 16px', textAlign: 'center' }}>
        Checking staff session...
      </div>
    );
  }

  const isManager = session.user.role === 'manager';

  return (
    <div className="staff-shell">
      <PatternBorder height={8} />

      <header className="staff-topbar">
        <div className="staff-topbar-inner">
          <div>
            <h1 style={{ margin: 0, fontFamily: 'Georgia, serif', fontSize: '1.375rem' }}>
              Jimma Science Cafe · Staff Dashboard
            </h1>
            <div style={{ fontSize: '0.875rem', opacity: 0.9 }}>
              Signed in as <strong>{session.user.name}</strong> ({isManager ? 'Manager' : 'Staff'}) ·{' '}
              {mode === 'demo' ? 'Browser demo storage' : 'Live SQLite server'}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setSoundEnabled((s) => !s)}
              aria-pressed={soundEnabled}
            >
              {soundEnabled ? <Volume2 size={16} aria-hidden="true" /> : <VolumeX size={16} aria-hidden="true" />}
              Sound {soundEnabled ? 'On' : 'Off'}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
              <LogOut size={16} aria-hidden="true" />
              Log out
            </button>
          </div>
        </div>
      </header>

      <nav className="staff-nav" aria-label="Staff sections">
        <div className="staff-nav-inner">
          <Link
            to="/staff"
            className={`btn btn-sm ${activeTab === 'orders' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <ChefHat size={16} aria-hidden="true" />
            Orders ({orders.filter((o) => o.status === 'received' || o.status === 'preparing').length})
          </Link>
          <Link
            to="/staff/requests"
            className={`btn btn-sm ${activeTab === 'requests' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <Bell size={16} aria-hidden="true" />
            Waiter requests ({openRequests.length} open)
          </Link>
          <Link
            to="/staff/menu"
            className={`btn btn-sm ${activeTab === 'menu' ? 'btn-primary' : 'btn-secondary'}`}
          >
            <UtensilsCrossed size={16} aria-hidden="true" />
            Menu
          </Link>
        </div>
      </nav>

      <main className="staff-main">
        {actionError && (
          <div className="alert-box alert-error" role="alert" style={{ marginBottom: '16px' }}>
            <AlertCircle size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{actionError}</span>
          </div>
        )}

        {newOrderCount > 0 && (
          <div
            className="alert-box alert-success"
            role="status"
            aria-live="polite"
            style={{ marginBottom: '16px', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <span>
              <strong>{newOrderCount} new order(s)</strong> arrived!
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setNewOrderCount(0)}>
              Dismiss
            </button>
          </div>
        )}

        {activeTab === 'orders' && (
          <section aria-label="Incoming orders board">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                marginBottom: '16px',
              }}
            >
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`cat-tab ${orderFilter === 'active' ? 'cat-tab--active' : ''}`}
                  onClick={() => setOrderFilter('active')}
                >
                  Active ({orders.filter((o) => o.status === 'received' || o.status === 'preparing').length})
                </button>
                <button
                  type="button"
                  className={`cat-tab ${orderFilter === 'ready' ? 'cat-tab--active' : ''}`}
                  onClick={() => setOrderFilter('ready')}
                >
                  Ready ({orders.filter((o) => o.status === 'ready').length})
                </button>
                <button
                  type="button"
                  className={`cat-tab ${orderFilter === 'completed' ? 'cat-tab--active' : ''}`}
                  onClick={() => setOrderFilter('completed')}
                >
                  Served / Completed (
                  {orders.filter((o) => o.status === 'served' || o.status === 'cancelled').length})
                </button>
              </div>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSortOrder((s) => (s === 'newest' ? 'oldest' : 'newest'))}
              >
                <ArrowUpDown size={16} aria-hidden="true" />
                {sortOrder === 'newest' ? 'Newest first' : 'Oldest first'}
              </button>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="staff-card" style={{ textAlign: 'center', padding: '32px' }}>
                <h2 style={{ margin: '0 0 6px', fontSize: '1.1875rem' }}>No orders in this view</h2>
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                  New guest orders from table QR links appear here automatically.
                </p>
              </div>
            ) : (
              <div className="staff-orders-grid">
                {filteredOrders.map((order) => {
                  const nextAction = NEXT_ACTION[order.status];
                  return (
                    <article key={order.id} className="staff-card">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                        <div>
                          <strong style={{ fontSize: '1.25rem' }}>Table {order.table_number}</strong>
                          <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                            {order.order_number} · {formatTime(order.created_at)} ({formatAge(order.created_at)})
                          </div>
                        </div>
                        <StatusBadge status={order.status} />
                      </div>

                      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '8px' }}>
                        {order.lines.map((line) => (
                          <li
                            key={line.id}
                            style={{
                              borderTop: '1px solid var(--border-soft)',
                              paddingTop: '8px',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                              <strong>
                                {line.quantity} × {line.item_name_snapshot}
                              </strong>
                              <span>ETB {line.unit_price_snapshot * line.quantity}</span>
                            </div>
                            {line.chosen_options.length > 0 && (
                              <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                                {line.chosen_options
                                  .map((o) => `${o.option_label}: ${o.choices.map((c) => c.label).join(', ')}`)
                                  .join(' · ')}
                              </div>
                            )}
                            {line.note && (
                              <div
                                style={{
                                  marginTop: '3px',
                                  padding: '4px 8px',
                                  borderRadius: '6px',
                                  background: 'var(--accent-amber-soft)',
                                  fontSize: '0.875rem',
                                }}
                              >
                                Note: {line.note}
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>

                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          borderTop: '1px solid var(--border-soft)',
                          paddingTop: '8px',
                          fontWeight: 700,
                        }}
                      >
                        <span>Total</span>
                        <span>ETB {order.total_etb}</span>
                      </div>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {nextAction && (
                          <button
                            type="button"
                            className="btn btn-green"
                            style={{ flex: 1 }}
                            onClick={() => handleAdvanceStatus(order.id, nextAction.next)}
                          >
                            {nextAction.label}
                          </button>
                        )}
                        {isManager && order.status !== 'served' && order.status !== 'cancelled' && (
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => handleAdvanceStatus(order.id, 'cancelled')}
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'requests' && (
          <section aria-label="Waiter requests">
            <h2 style={{ margin: '0 0 12px', fontSize: '1.25rem' }}>
              Open requests ({openRequests.length})
            </h2>

            {openRequests.length === 0 ? (
              <div className="staff-card" style={{ marginBottom: '24px' }}>
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                  No open waiter calls right now.
                </p>
              </div>
            ) : (
              <div className="staff-orders-grid" style={{ marginBottom: '28px' }}>
                {openRequests.map((req) => (
                  <article key={req.id} className="staff-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '1.25rem' }}>Table {req.table_number}</strong>
                      <span className="status-pill status-pill--received">{req.type}</span>
                    </div>
                    {req.note && (
                      <div style={{ background: 'var(--surface-warm)', padding: '8px 10px', borderRadius: '8px' }}>
                        {req.note}
                      </div>
                    )}
                    <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                      Sent {formatTime(req.created_at)} ({formatAge(req.created_at)})
                    </div>
                    <button
                      type="button"
                      className="btn btn-green"
                      onClick={() => handleResolveRequest(req.id)}
                    >
                      <CheckCircle2 size={18} aria-hidden="true" />
                      Resolve request
                    </button>
                  </article>
                ))}
              </div>
            )}

            <h2 style={{ margin: '0 0 12px', fontSize: '1.125rem', color: 'var(--text-muted)' }}>
              Resolved history ({resolvedRequests.length})
            </h2>
            {resolvedRequests.length === 0 ? (
              <div className="staff-card">
                <p style={{ margin: 0, color: 'var(--text-muted)' }}>No resolved requests yet.</p>
              </div>
            ) : (
              <div className="staff-orders-grid">
                {resolvedRequests.map((req) => (
                  <article key={req.id} className="staff-card" style={{ opacity: 0.85 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>Table {req.table_number}</strong>
                      <span className="status-pill status-pill--served">{req.type} · Resolved</span>
                    </div>
                    {req.note && <div style={{ fontSize: '0.875rem' }}>{req.note}</div>}
                    <div style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
                      Requested {formatTime(req.created_at)}
                      {req.resolved_at ? ` · Resolved ${formatTime(req.resolved_at)}` : ''}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'menu' && (
          <section aria-label="Menu availability and management">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                marginBottom: '16px',
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Menu availability &amp; sample items</h2>
                <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.9375rem' }}>
                  Toggle items on or off during service. {isManager ? 'As Manager, you can also add or edit items.' : 'Sign in as Manager to edit prices or add dishes.'}
                </p>
              </div>

              {isManager && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    setEditingItem({
                      name: '',
                      description: 'Sample item: ',
                      price_etb: 80,
                      category_id: categories[0]?.id || 'hot-drinks',
                      image_url: '/images/menu/jimma-buna.jpg',
                      is_available: true,
                    })
                  }
                >
                  <Plus size={18} aria-hidden="true" />
                  Add menu item
                </button>
              )}
            </div>

            {isManager && (
              <form
                onSubmit={handleAddCategory}
                className="staff-card"
                style={{
                  marginBottom: '18px',
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'flex-end',
                }}
              >
                <div style={{ flex: 1, minWidth: '200px' }}>
                  <label htmlFor="new-cat-name" className="field-label" style={{ display: 'block', marginBottom: '6px' }}>
                    Add category (Manager)
                  </label>
                  <input
                    id="new-cat-name"
                    type="text"
                    className="text-input"
                    style={{ width: '100%' }}
                    placeholder="e.g. Fresh Juices"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-secondary">
                  Add category
                </button>
              </form>
            )}

            {editingItem && isManager && (
              <form
                onSubmit={handleSaveItem}
                className="staff-card"
                style={{ marginBottom: '20px', borderColor: 'var(--accent-green)' }}
              >
                <h3 style={{ margin: 0 }}>
                  {editingItem.id ? `Edit item: ${editingItem.name}` : 'New menu item'}
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                  <div className="field-group" style={{ marginBottom: 0 }}>
                    <label htmlFor="edit-item-name" className="field-label">Item name</label>
                    <input
                      id="edit-item-name"
                      type="text"
                      required
                      className="text-input"
                      value={editingItem.name || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                    />
                  </div>
                  <div className="field-group" style={{ marginBottom: 0 }}>
                    <label htmlFor="edit-item-cat" className="field-label">Category</label>
                    <select
                      id="edit-item-cat"
                      className="text-input"
                      value={editingItem.category_id || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, category_id: e.target.value })}
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field-group" style={{ marginBottom: 0 }}>
                    <label htmlFor="edit-item-price" className="field-label">Price (ETB)</label>
                    <input
                      id="edit-item-price"
                      type="number"
                      min={1}
                      required
                      className="text-input"
                      value={editingItem.price_etb || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, price_etb: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div className="field-group" style={{ marginBottom: 0 }}>
                  <label htmlFor="edit-item-desc" className="field-label">Description</label>
                  <textarea
                    id="edit-item-desc"
                    rows={2}
                    className="text-input"
                    value={editingItem.description || ''}
                    onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                  />
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setEditingItem(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-green">
                    Save item
                  </button>
                </div>
              </form>
            )}

            {categories.map((cat) => {
              const catItems = menuItems.filter((m) => m.category_id === cat.id);
              return (
                <div key={cat.id} style={{ marginBottom: '22px' }}>
                  <h3 style={{ margin: '0 0 10px', fontFamily: 'Georgia, serif' }}>{cat.name}</h3>
                  <div style={{ display: 'grid', gap: '10px' }}>
                    {catItems.map((item) => (
                      <div
                        key={item.id}
                        className="staff-card"
                        style={{
                          flexDirection: 'row',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '12px 14px',
                        }}
                      >
                        <div style={{ flex: '1 1 240px' }}>
                          <div style={{ fontWeight: 700, fontSize: '1.0625rem' }}>
                            {item.name} · <span style={{ color: 'var(--accent-green)' }}>ETB {item.price_etb}</span>
                          </div>
                          <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
                            {item.description}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={item.is_available}
                            aria-label={`${item.name} availability`}
                            className={`toggle-switch ${item.is_available ? 'toggle-switch--on' : 'toggle-switch--off'}`}
                            onClick={() => handleToggleAvailability(item)}
                          >
                            {item.is_available ? 'Available' : 'Unavailable'}
                          </button>

                          {isManager && (
                            <>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => setEditingItem(item)}
                                aria-label={`Edit ${item.name}`}
                              >
                                <Edit3 size={16} aria-hidden="true" />
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger-outline btn-sm"
                                onClick={() => handleDeleteItem(item.id)}
                                aria-label={`Delete ${item.name}`}
                              >
                                <Trash2 size={16} aria-hidden="true" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            <div className="staff-card" style={{ marginTop: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <QrCode size={20} aria-hidden="true" />
                <h3 style={{ margin: 0 }}>Table QR Code Generator (Staff / Manager Tool)</h3>
              </div>
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9375rem' }}>
                Preview the QR link for any table. Print QR codes only after setting your final HTTPS domain.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px' }}>
                <div>
                  <label htmlFor="qr-table-select" className="field-label" style={{ display: 'block', marginBottom: '6px' }}>
                    Choose table
                  </label>
                  <select
                    id="qr-table-select"
                    className="text-input"
                    value={qrTableNum}
                    onChange={(e) => setQrTableNum(Number(e.target.value))}
                  >
                    {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>Table {n}</option>
                    ))}
                  </select>
                  <div style={{ marginTop: '8px', fontSize: '0.875rem', wordBreak: 'break-all' }}>
                    <code>{`${window.location.origin}/?table=${qrTableNum}`}</code>
                  </div>
                </div>
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt={`QR code for Table ${qrTableNum}`}
                    width={160}
                    height={160}
                    style={{ border: '1px solid var(--border-soft)', borderRadius: '10px', padding: '6px', background: '#fff' }}
                  />
                )}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
