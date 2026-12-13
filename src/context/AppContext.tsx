import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  detectAppMode,
  fetchMenu,
  fetchTableOpenWaiterRequests,
  getCachedMenu,
  getSimulateNetworkFailure,
  setSimulateNetworkFailure,
} from '../services/dataClient';
import type {
  AppMode,
  CartLine,
  Category,
  MenuItem,
  RestaurantTable,
  WaiterRequest,
} from '../types';

const TABLE_STORAGE_KEY = 'jsc_table_number_v1';
const CART_STORAGE_KEY = 'jsc_cart_v1';
const ACTIVE_ORDERS_KEY = 'jsc_active_orders_v1';

interface AppContextValue {
  mode: AppMode;
  modeReady: boolean;
  setDemoMode: (isDemo: boolean) => void;
  tableNumber: number | null;
  tableError: string | null;
  tablePromptOpen: boolean;
  setTablePromptOpen: (open: boolean) => void;
  selectTableNumber: (num: number) => void;
  clearTableError: () => void;
  categories: Category[];
  items: MenuItem[];
  tables: RestaurantTable[];
  menuLoading: boolean;
  menuError: string | null;
  refreshMenu: () => Promise<void>;
  cart: CartLine[];
  addToCart: (line: Omit<CartLine, 'cart_line_id'>) => void;
  updateCartQuantity: (cartLineId: string, quantity: number) => void;
  removeCartLine: (cartLineId: string) => void;
  clearCart: () => void;
  cartCount: number;
  cartTotalEtb: number;
  unavailableCartLineIds: Set<string>;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  waiterSheetOpen: boolean;
  setWaiterSheetOpen: (open: boolean) => void;
  openWaiterRequests: WaiterRequest[];
  refreshWaiterRequests: () => Promise<void>;
  activeOrderIds: string[];
  rememberOrderId: (id: string) => void;
  simulateOffline: boolean;
  toggleSimulateOffline: (enabled: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadSavedCart(): CartLine[] {
  try {
    const raw = sessionStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadSavedOrderIds(): string[] {
  try {
    const raw = sessionStorage.getItem(ACTIVE_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [mode, setMode] = useState<AppMode>('demo');
  const [modeReady, setModeReady] = useState(false);

  const [categories, setCategories] = useState<Category[]>(() => getCachedMenu()?.categories || []);
  const [items, setItems] = useState<MenuItem[]>(() => getCachedMenu()?.items || []);
  const [tables, setTables] = useState<RestaurantTable[]>(() => getCachedMenu()?.tables || []);
  const [menuLoading, setMenuLoading] = useState(true);
  const [menuError, setMenuError] = useState<string | null>(null);

  const [tableNumber, setTableNumber] = useState<number | null>(() => {
    const saved = sessionStorage.getItem(TABLE_STORAGE_KEY);
    const num = saved ? Number(saved) : NaN;
    return Number.isInteger(num) && num > 0 ? num : null;
  });
  const [tableError, setTableError] = useState<string | null>(null);
  const [tablePromptOpen, setTablePromptOpen] = useState(false);
  const [urlTableChecked, setUrlTableChecked] = useState(false);

  const [cart, setCart] = useState<CartLine[]>(loadSavedCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [waiterSheetOpen, setWaiterSheetOpen] = useState(false);
  const [openWaiterRequests, setOpenWaiterRequests] = useState<WaiterRequest[]>([]);
  const [activeOrderIds, setActiveOrderIds] = useState<string[]>(loadSavedOrderIds);
  const [simulateOffline, setSimulateOffline] = useState<boolean>(getSimulateNetworkFailure);

  useEffect(() => {
    let active = true;
    detectAppMode().then((detected) => {
      if (!active) return;
      setMode(detected);
      setModeReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const refreshMenu = useCallback(async () => {
    if (!modeReady) return;
    setMenuError(null);
    try {
      const payload = await fetchMenu(mode);
      setCategories(payload.categories);
      setItems(payload.items);
      setTables(payload.tables);
    } catch (err) {
      setMenuError(err instanceof Error ? err.message : 'Unable to load menu right now.');
    } finally {
      setMenuLoading(false);
    }
  }, [mode, modeReady]);

  useEffect(() => {
    if (!modeReady) return;
    setMenuLoading(true);
    refreshMenu();
  }, [modeReady, refreshMenu]);

  // Keep menu freshness synced every 15s and across browser tabs in demo mode
  useEffect(() => {
    if (!modeReady) return;
    const interval = setInterval(() => {
      refreshMenu();
    }, 15000);

    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel('jsc_demo_sync');
      bc.onmessage = () => {
        refreshMenu();
      };
    } catch {
      // ignore
    }

    return () => {
      clearInterval(interval);
      bc?.close();
    };
  }, [modeReady, refreshMenu]);

  // Resolve ?table=... once active tables are loaded
  useEffect(() => {
    if (tables.length === 0 || urlTableChecked) return;
    setUrlTableChecked(true);

    const isGuestPath = !window.location.pathname.startsWith('/staff');
    const params = new URLSearchParams(window.location.search);
    const rawParam = params.get('table');

    if (rawParam !== null) {
      const parsed = Number(rawParam.trim());
      const valid = Number.isInteger(parsed) && tables.some((t) => t.number === parsed && t.is_active);
      if (valid) {
        setTableNumber(parsed);
        setTableError(null);
        sessionStorage.setItem(TABLE_STORAGE_KEY, String(parsed));
      } else {
        setTableNumber(null);
        sessionStorage.removeItem(TABLE_STORAGE_KEY);
        setTableError(
          rawParam.trim()
            ? `Table "${rawParam}" is not valid. Please choose an active table (1–${tables.length}).`
            : 'Please select your table number before ordering.'
        );
        if (isGuestPath) setTablePromptOpen(true);
      }
      return;
    }

    // No query param: check saved table
    const saved = sessionStorage.getItem(TABLE_STORAGE_KEY);
    const savedNum = saved ? Number(saved) : NaN;
    const validSaved =
      Number.isInteger(savedNum) && tables.some((t) => t.number === savedNum && t.is_active);
    if (validSaved) {
      setTableNumber(savedNum);
    } else {
      setTableNumber(null);
      if (isGuestPath) {
        setTablePromptOpen(true);
      }
    }
  }, [tables, urlTableChecked]);

  useEffect(() => {
    sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    sessionStorage.setItem(ACTIVE_ORDERS_KEY, JSON.stringify(activeOrderIds));
  }, [activeOrderIds]);

  const refreshWaiterRequests = useCallback(async () => {
    if (!modeReady || !tableNumber) {
      setOpenWaiterRequests([]);
      return;
    }
    try {
      const reqs = await fetchTableOpenWaiterRequests(mode, tableNumber);
      setOpenWaiterRequests(reqs);
    } catch {
      // keep previous list quietly on transient polling errors
    }
  }, [mode, modeReady, tableNumber]);

  useEffect(() => {
    refreshWaiterRequests();
    if (!tableNumber || !modeReady) return;
    const id = setInterval(refreshWaiterRequests, 10000);
    return () => clearInterval(id);
  }, [tableNumber, modeReady, refreshWaiterRequests]);

  const selectTableNumber = useCallback(
    (num: number) => {
      const valid = tables.length === 0 || tables.some((t) => t.number === num && t.is_active);
      if (!valid) {
        setTableError(`Table ${num} is not an active table.`);
        return;
      }
      setTableNumber(num);
      setTableError(null);
      setTablePromptOpen(false);
      sessionStorage.setItem(TABLE_STORAGE_KEY, String(num));

      const url = new URL(window.location.href);
      if (!url.pathname.startsWith('/staff')) {
        url.searchParams.set('table', String(num));
        window.history.replaceState({}, '', url.toString());
      }
    },
    [tables]
  );

  const clearTableError = useCallback(() => setTableError(null), []);

  const addToCart = useCallback((line: Omit<CartLine, 'cart_line_id'>) => {
    setCart((prev) => {
      const keySig = JSON.stringify({
        item_id: line.item_id,
        selected_options: line.selected_options,
        note: line.note.trim(),
      });
      const match = prev.find(
        (existing) =>
          JSON.stringify({
            item_id: existing.item_id,
            selected_options: existing.selected_options,
            note: existing.note.trim(),
          }) === keySig
      );
      if (match) {
        return prev.map((c) =>
          c.cart_line_id === match.cart_line_id
            ? { ...c, quantity: Math.min(20, c.quantity + line.quantity) }
            : c
        );
      }
      return [...prev, { ...line, cart_line_id: crypto.randomUUID() }];
    });
  }, []);

  const updateCartQuantity = useCallback((cartLineId: string, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) return prev.filter((c) => c.cart_line_id !== cartLineId);
      return prev.map((c) =>
        c.cart_line_id === cartLineId ? { ...c, quantity: Math.min(20, quantity) } : c
      );
    });
  }, []);

  const removeCartLine = useCallback((cartLineId: string) => {
    setCart((prev) => prev.filter((c) => c.cart_line_id !== cartLineId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const unavailableCartLineIds = useMemo(() => {
    const ids = new Set<string>();
    if (items.length === 0) return ids;
    for (const line of cart) {
      const item = items.find((m) => m.id === line.item_id);
      if (!item || !item.is_available) {
        ids.add(line.cart_line_id);
      }
    }
    return ids;
  }, [cart, items]);

  const cartCount = useMemo(() => cart.reduce((sum, line) => sum + line.quantity, 0), [cart]);
  const cartTotalEtb = useMemo(
    () => cart.reduce((sum, line) => sum + line.unit_price_etb * line.quantity, 0),
    [cart]
  );

  const rememberOrderId = useCallback((id: string) => {
    setActiveOrderIds((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 5));
  }, []);

  const setDemoMode = useCallback((isDemo: boolean) => {
    if (isDemo) {
      sessionStorage.setItem('jsc_force_mode', 'demo');
      setMode('demo');
    } else {
      sessionStorage.removeItem('jsc_force_mode');
      detectAppMode().then((m) => setMode(m));
    }
  }, []);

  const toggleSimulateOffline = useCallback((enabled: boolean) => {
    setSimulateNetworkFailure(enabled);
    setSimulateOffline(enabled);
  }, []);

  return (
    <AppContext.Provider
      value={{
        mode,
        modeReady,
        setDemoMode,
        tableNumber,
        tableError,
        tablePromptOpen,
        setTablePromptOpen,
        selectTableNumber,
        clearTableError,
        categories,
        items,
        tables,
        menuLoading,
        menuError,
        refreshMenu,
        cart,
        addToCart,
        updateCartQuantity,
        removeCartLine,
        clearCart,
        cartCount,
        cartTotalEtb,
        unavailableCartLineIds,
        cartOpen,
        setCartOpen,
        waiterSheetOpen,
        setWaiterSheetOpen,
        openWaiterRequests,
        refreshWaiterRequests,
        activeOrderIds,
        rememberOrderId,
        simulateOffline,
        toggleSimulateOffline,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
