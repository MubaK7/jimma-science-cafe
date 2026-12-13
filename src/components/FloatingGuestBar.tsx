import React from 'react';
import { BellRing, ShoppingBag } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const FloatingGuestBar: React.FC = () => {
  const {
    cartCount,
    cartTotalEtb,
    setCartOpen,
    setWaiterSheetOpen,
    openWaiterRequests,
  } = useApp();

  const hasOpenWaiter = openWaiterRequests.length > 0;

  return (
    <div className="floating-bar" role="region" aria-label="Quick guest actions">
      <div className="floating-bar-inner">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setWaiterSheetOpen(true)}
          aria-label={
            hasOpenWaiter
              ? `Call waiter (${openWaiterRequests.length} active request sent)`
              : 'Call waiter'
          }
        >
          <BellRing size={18} aria-hidden="true" />
          <span>{hasOpenWaiter ? 'Request sent' : 'Call waiter'}</span>
        </button>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setCartOpen(true)}
          aria-label={`Open cart, ${cartCount} items, ETB ${cartTotalEtb}`}
        >
          <ShoppingBag size={18} aria-hidden="true" />
          <span>
            Cart · {cartCount} · ETB {cartTotalEtb}
          </span>
        </button>
      </div>
    </div>
  );
};
