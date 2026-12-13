import { SAMPLE_CATEGORIES, SAMPLE_MENU_ITEMS, SAMPLE_TABLES } from '../data/sampleMenu';
import type {
  AppMode,
  Category,
  MenuItem,
  MenuPayload,
  Order,
  OrderStatus,
  SelectedOptionInput,
  StaffSession,
  WaiterRequest,
  WaiterRequestType,
} from '../types';

const DEMO_STORAGE_KEY = 'jsc_demo_store_v1';
const DEMO_SESSION_KEY = 'jsc_demo_staff_session_v1';
const SERVER_TOKEN_KEY = 'jsc_staff_token_v1';
const MENU_CACHE_KEY = 'jsc_menu_cache_v1';

interface DemoStore {
  categories: Category[];
  items: MenuItem[];
  orders: Order[];
  waiter_requests: WaiterRequest[];
  order_seq: number;
}

const DEMO_STAFF_USERS = [
  { id: 'user-staff-1', username: 'staff', password: 'staff123', name: 'Abebe Tadesse (Waiter/Kitchen)', role: 'staff' as const },
  { id: 'user-manager-1', username: 'manager', password: 'manager123', name: 'Mubarek Cafe Manager', role: 'manager' as const },
];

const NEXT_STATUS: Record<string, OrderStatus> = {
  received: 'preparing',
  preparing: 'ready',
  ready: 'served',
};

let simulateNetworkFailure = false;

export function setSimulateNetworkFailure(enabled: boolean) {
  simulateNetworkFailure = enabled;
}

export function getSimulateNetworkFailure() {
  return simulateNetworkFailure;
}

function assertNetworkHealthy() {
  if (simulateNetworkFailure || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    throw new Error('Could not connect to the service. Please check your connection and try again.');
  }
}

function loadDemoStore(): DemoStore {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoStore;
      if (parsed && Array.isArray(parsed.categories) && Array.isArray(parsed.items)) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt storage and re-seed
  }
  const initial: DemoStore = {
    categories: structuredClone(SAMPLE_CATEGORIES),
    items: structuredClone(SAMPLE_MENU_ITEMS),
    orders: [],
    waiter_requests: [],
    order_seq: 101,
  };
  saveDemoStore(initial);
  return initial;
}

function saveDemoStore(store: DemoStore) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(store));
  try {
    const bc = new BroadcastChannel('jsc_demo_sync');
    bc.postMessage({ type: 'updated', at: Date.now() });
    bc.close();
  } catch {
    // BroadcastChannel optional
  }
}

export function resetDemoStore() {
  localStorage.removeItem(DEMO_STORAGE_KEY);
  loadDemoStore();
}

export function getStoredStaffToken(): string {
  return sessionStorage.getItem(SERVER_TOKEN_KEY) || '';
}

export function setStoredStaffToken(token: string) {
  if (token) {
    sessionStorage.setItem(SERVER_TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(SERVER_TOKEN_KEY);
  }
}

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  assertNetworkHealthy();
  const headers = new Headers(init?.headers || {});
  if (!headers.has('Content-Type') && init?.body) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getStoredStaffToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(url, { ...init, headers });
  } catch {
    throw new Error('Network error: unable to reach the cafe server. Your cart is safe.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`) as Error & {
      status?: number;
      unavailable_items?: string[];
    };
    err.status = res.status;
    err.unavailable_items = data?.unavailable_items;
    throw err;
  }
  return data as T;
}

export async function detectAppMode(): Promise<AppMode> {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const isStaffPath = window.location.pathname.startsWith('/staff');
    if (params.get('mode') === 'demo') {
      if (!isStaffPath) {
        sessionStorage.setItem('jsc_force_mode', 'demo');
      }
      return 'demo';
    }
    if (params.get('mode') === 'server') {
      sessionStorage.removeItem('jsc_force_mode');
    } else if (!isStaffPath && sessionStorage.getItem('jsc_force_mode') === 'demo') {
      return 'demo';
    }
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1800);
    const res = await fetch('/api/health', { signal: controller.signal });
    clearTimeout(timeout);
    if (res.ok) return 'server';
  } catch {
    // Fall back cleanly to browser-only Demo Mode when no backend is running
  }
  return 'demo';
}

export function getCachedMenu(): MenuPayload | null {
  try {
    const raw = sessionStorage.getItem(MENU_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt: number; payload: MenuPayload };
    if (Date.now() - parsed.savedAt < 1000 * 60 * 5) {
      return parsed.payload;
    }
  } catch {
    // ignore cache error
  }
  return null;
}

export async function fetchMenu(mode: AppMode): Promise<MenuPayload> {
  assertNetworkHealthy();
  if (mode === 'server') {
    const payload = await apiFetch<MenuPayload>('/api/menu');
    try {
      sessionStorage.setItem(MENU_CACHE_KEY, JSON.stringify({ savedAt: Date.now(), payload }));
    } catch {
      // ignore storage quota
    }
    return payload;
  }

  const store = loadDemoStore();
  return {
    categories: [...store.categories].sort((a, b) => a.sort_order - b.sort_order),
    items: [...store.items].sort((a, b) => a.sort_order - b.sort_order),
    tables: SAMPLE_TABLES,
  };
}

export async function submitOrder(
  mode: AppMode,
  payload: {
    table_number: number;
    order_key: string;
    lines: Array<{
      item_id: string;
      quantity: number;
      selected_options: SelectedOptionInput[];
      note: string;
    }>;
  }
): Promise<{ order: Order; duplicate: boolean }> {
  assertNetworkHealthy();
  if (mode === 'server') {
    return apiFetch<{ order: Order; duplicate: boolean }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  const store = loadDemoStore();
  const existing = store.orders.find((o) => o.order_key === payload.order_key);
  if (existing) {
    return { order: existing, duplicate: true };
  }

  const validTable = SAMPLE_TABLES.find((t) => t.number === payload.table_number && t.is_active);
  if (!validTable) {
    throw new Error(`Table ${payload.table_number} is not a valid table.`);
  }

  const unavailable: string[] = [];
  let totalEtb = 0;

  const orderLines = payload.lines.map((raw) => {
    const item = store.items.find((m) => m.id === raw.item_id);
    if (!item) throw new Error('An item in your cart no longer exists.');
    if (!item.is_available) {
      unavailable.push(item.name);
    }

    let extras = 0;
    const chosenSummary = item.options
      .map((opt) => {
        const sel = raw.selected_options.find((s) => s.option_id === opt.id);
        const ids = sel?.choice_ids || [];
        if (opt.required && ids.length === 0) {
          throw new Error(`Please choose "${opt.label}" for ${item.name}.`);
        }
        const matched = ids
          .map((cid) => opt.choices.find((c) => c.id === cid))
          .filter((c): c is NonNullable<typeof c> => Boolean(c));
        for (const c of matched) extras += c.extra_price_etb;
        return { option_id: opt.id, option_label: opt.label, choices: matched };
      })
      .filter((s) => s.choices.length > 0);

    const unitPrice = item.price_etb + extras;
    totalEtb += unitPrice * raw.quantity;
    return {
      id: crypto.randomUUID(),
      item_id: item.id,
      item_name_snapshot: item.name,
      unit_price_snapshot: unitPrice,
      quantity: raw.quantity,
      chosen_options: chosenSummary,
      note: raw.note.trim().slice(0, 180),
    };
  });

  if (unavailable.length > 0) {
    throw new Error(`Unavailable items cannot be ordered: ${unavailable.join(', ')}.`);
  }

  const now = new Date().toISOString();
  const order: Order = {
    id: crypto.randomUUID(),
    order_number: `DEMO-${store.order_seq++}`,
    order_key: payload.order_key,
    table_number: payload.table_number,
    status: 'received',
    total_etb: totalEtb,
    created_at: now,
    updated_at: now,
    lines: orderLines,
  };
  store.orders.unshift(order);
  saveDemoStore(store);
  return { order, duplicate: false };
}

export async function fetchOrderStatus(mode: AppMode, orderId: string): Promise<Order> {
  assertNetworkHealthy();
  if (mode === 'server') {
    const res = await apiFetch<{ order: Order }>(`/api/orders/${encodeURIComponent(orderId)}`);
    return res.order;
  }
  const store = loadDemoStore();
  const found = store.orders.find((o) => o.id === orderId);
  if (!found) throw new Error('Order not found.');
  return found;
}

export async function submitWaiterRequest(
  mode: AppMode,
  payload: { table_number: number; type: WaiterRequestType; note: string }
): Promise<{ request: WaiterRequest; duplicate: boolean }> {
  assertNetworkHealthy();
  if (mode === 'server') {
    return apiFetch<{ request: WaiterRequest; duplicate: boolean }>('/api/waiter-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }
  const store = loadDemoStore();
  const existingOpen = store.waiter_requests.find(
    (r) => r.table_number === payload.table_number && r.type === payload.type && r.status === 'open'
  );
  if (existingOpen) {
    return { request: existingOpen, duplicate: true };
  }
  const req: WaiterRequest = {
    id: crypto.randomUUID(),
    table_number: payload.table_number,
    type: payload.type,
    note: payload.note.trim().slice(0, 160),
    status: 'open',
    created_at: new Date().toISOString(),
    resolved_at: null,
  };
  store.waiter_requests.unshift(req);
  saveDemoStore(store);
  return { request: req, duplicate: false };
}

export async function fetchTableOpenWaiterRequests(
  mode: AppMode,
  tableNumber: number
): Promise<WaiterRequest[]> {
  if (mode === 'server') {
    const res = await apiFetch<{ requests: WaiterRequest[] }>(
      `/api/waiter-requests/table/${encodeURIComponent(tableNumber)}`
    );
    return res.requests;
  }
  const store = loadDemoStore();
  return store.waiter_requests.filter((r) => r.table_number === tableNumber && r.status === 'open');
}

// ---- Staff API ----

export async function staffLogin(
  mode: AppMode,
  username: string,
  password: string
): Promise<StaffSession> {
  if (mode === 'server') {
    const session = await apiFetch<StaffSession>('/api/staff/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setStoredStaffToken(session.token);
    return session;
  }

  const found = DEMO_STAFF_USERS.find(
    (u) => u.username === username.trim().toLowerCase() && u.password === password
  );
  if (!found) {
    throw new Error('Invalid username or password.');
  }
  const session: StaffSession = {
    token: `demo-token-${crypto.randomUUID()}`,
    expiresAt: Date.now() + 30 * 60 * 1000,
    user: { id: found.id, username: found.username, name: found.name, role: found.role },
  };
  sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
  return session;
}

export async function staffGetMe(mode: AppMode): Promise<StaffSession | null> {
  if (mode === 'server') {
    const token = getStoredStaffToken();
    if (!token) return null;
    try {
      const res = await apiFetch<{ user: StaffSession['user']; expiresAt: number }>('/api/staff/me');
      return { token, user: res.user, expiresAt: res.expiresAt };
    } catch {
      setStoredStaffToken('');
      return null;
    }
  }

  try {
    const raw = sessionStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as StaffSession;
    if (session.expiresAt <= Date.now()) {
      sessionStorage.removeItem(DEMO_SESSION_KEY);
      return null;
    }
    session.expiresAt = Date.now() + 30 * 60 * 1000;
    sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
    return session;
  } catch {
    return null;
  }
}

export async function staffLogout(mode: AppMode): Promise<void> {
  if (mode === 'server') {
    try {
      await apiFetch('/api/staff/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredStaffToken('');
    return;
  }
  sessionStorage.removeItem(DEMO_SESSION_KEY);
}

export async function staffFetchOrders(
  mode: AppMode,
  sort: 'newest' | 'oldest' = 'newest'
): Promise<Order[]> {
  if (mode === 'server') {
    const res = await apiFetch<{ orders: Order[] }>(`/api/staff/orders?sort=${sort}`);
    return res.orders;
  }
  const store = loadDemoStore();
  return [...store.orders].sort((a, b) =>
    sort === 'oldest'
      ? a.created_at.localeCompare(b.created_at)
      : b.created_at.localeCompare(a.created_at)
  );
}

export async function staffUpdateOrderStatus(
  mode: AppMode,
  orderId: string,
  status: OrderStatus,
  userRole?: string
): Promise<Order> {
  if (mode === 'server') {
    const res = await apiFetch<{ order: Order }>(`/api/staff/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    return res.order;
  }
  const store = loadDemoStore();
  const order = store.orders.find((o) => o.id === orderId);
  if (!order) throw new Error('Order not found.');
  if (status === 'cancelled') {
    if (userRole !== 'manager') throw new Error('Only managers can cancel orders.');
  } else if (NEXT_STATUS[order.status] !== status) {
    throw new Error(`Cannot change status from ${order.status} to ${status}.`);
  }
  order.status = status;
  order.updated_at = new Date().toISOString();
  saveDemoStore(store);
  return order;
}

export async function staffFetchWaiterRequests(mode: AppMode): Promise<WaiterRequest[]> {
  if (mode === 'server') {
    const res = await apiFetch<{ requests: WaiterRequest[] }>('/api/staff/waiter-requests');
    return res.requests;
  }
  const store = loadDemoStore();
  return [...store.waiter_requests].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
    return b.created_at.localeCompare(a.created_at);
  });
}

export async function staffResolveWaiterRequest(
  mode: AppMode,
  requestId: string
): Promise<WaiterRequest> {
  if (mode === 'server') {
    const res = await apiFetch<{ request: WaiterRequest }>(
      `/api/staff/waiter-requests/${encodeURIComponent(requestId)}`,
      { method: 'PATCH' }
    );
    return res.request;
  }
  const store = loadDemoStore();
  const req = store.waiter_requests.find((r) => r.id === requestId);
  if (!req) throw new Error('Waiter request not found.');
  req.status = 'resolved';
  req.resolved_at = new Date().toISOString();
  saveDemoStore(store);
  return req;
}

export async function staffToggleItemAvailability(
  mode: AppMode,
  itemId: string,
  isAvailable: boolean
): Promise<MenuItem> {
  if (mode === 'server') {
    const res = await apiFetch<{ item: MenuItem }>(`/api/staff/menu-items/${encodeURIComponent(itemId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_available: isAvailable }),
    });
    return res.item;
  }
  const store = loadDemoStore();
  const item = store.items.find((m) => m.id === itemId);
  if (!item) throw new Error('Menu item not found.');
  item.is_available = isAvailable;
  saveDemoStore(store);
  return item;
}

export async function staffSaveMenuItem(
  mode: AppMode,
  itemData: Partial<MenuItem> & { id?: string }
): Promise<MenuItem> {
  if (mode === 'server') {
    if (itemData.id) {
      const res = await apiFetch<{ item: MenuItem }>(
        `/api/staff/menu-items/${encodeURIComponent(itemData.id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify(itemData),
        }
      );
      return res.item;
    }
    const res = await apiFetch<{ item: MenuItem }>('/api/staff/menu-items', {
      method: 'POST',
      body: JSON.stringify(itemData),
    });
    return res.item;
  }

  const store = loadDemoStore();
  if (itemData.id) {
    const existing = store.items.find((m) => m.id === itemData.id);
    if (!existing) throw new Error('Menu item not found.');
    Object.assign(existing, {
      name: itemData.name ?? existing.name,
      description: itemData.description ?? existing.description,
      price_etb: itemData.price_etb ?? existing.price_etb,
      category_id: itemData.category_id ?? existing.category_id,
      image_url: itemData.image_url ?? existing.image_url,
      is_available: itemData.is_available ?? existing.is_available,
    });
    saveDemoStore(store);
    return existing;
  }

  const created: MenuItem = {
    id: `item-${crypto.randomUUID().slice(0, 8)}`,
    category_id: itemData.category_id || store.categories[0]?.id || 'hot-drinks',
    name: itemData.name || 'New sample item',
    description: itemData.description || '',
    price_etb: Number(itemData.price_etb || 50),
    image_url: itemData.image_url || '/images/menu/jimma-buna.jpg',
    is_available: itemData.is_available ?? true,
    sort_order: store.items.length + 1,
    options: [],
  };
  store.items.push(created);
  saveDemoStore(store);
  return created;
}

export async function staffDeleteMenuItem(mode: AppMode, itemId: string): Promise<void> {
  if (mode === 'server') {
    await apiFetch(`/api/staff/menu-items/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
    return;
  }
  const store = loadDemoStore();
  store.items = store.items.filter((m) => m.id !== itemId);
  saveDemoStore(store);
}

export async function staffCreateCategory(mode: AppMode, name: string): Promise<Category> {
  if (mode === 'server') {
    const res = await apiFetch<{ category: Category }>('/api/staff/categories', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
    return res.category;
  }
  const store = loadDemoStore();
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `cat-${Date.now()}`;
  const cat: Category = { id, name: name.trim(), sort_order: store.categories.length + 1 };
  store.categories.push(cat);
  saveDemoStore(store);
  return cat;
}
