import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, Info, RefreshCw, Search, X } from 'lucide-react';
import { DemoBanner } from '../components/DemoBanner';
import { FloatingGuestBar } from '../components/FloatingGuestBar';
import { GuestHeader } from '../components/GuestHeader';
import { ItemDetailModal } from '../components/ItemDetailModal';
import { useApp } from '../context/AppContext';
import type { MenuItem } from '../types';

export const MenuHomePage: React.FC = () => {
  const {
    categories,
    items,
    menuLoading,
    menuError,
    refreshMenu,
    activeOrderIds,
    tableNumber,
  } = useApp();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null);
  const [addedFeedback, setAddedFeedback] = useState<string | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredBySearch = useMemo(() => {
    if (!normalizedQuery) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(normalizedQuery) ||
        item.description.toLowerCase().includes(normalizedQuery)
    );
  }, [items, normalizedQuery]);

  const visibleCategories = useMemo(() => {
    const base =
      selectedCategory === 'all'
        ? categories
        : categories.filter((c) => c.id === selectedCategory);

    return base
      .map((cat) => ({
        category: cat,
        items: filteredBySearch.filter((item) => item.category_id === cat.id),
      }))
      .filter((group) => group.items.length > 0);
  }, [categories, selectedCategory, filteredBySearch]);

  const handleItemAdded = (itemName: string) => {
    setAddedFeedback(`Added ${itemName} to your cart.`);
    window.setTimeout(() => setAddedFeedback(null), 3500);
  };

  return (
    <div className="guest-shell">
      <DemoBanner />
      <GuestHeader isHome />

      <main className="container" style={{ flex: 1 }}>
        <div className="sample-notice">
          <Info size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>
            <strong>Sample menu &amp; prices (ETB):</strong> Editable placeholder dishes for
            demonstration, not Jimma Science Cafe’s finalized menu.
          </span>
        </div>

        {activeOrderIds.length > 0 && (
          <div
            className="alert-box alert-success"
            style={{
              marginTop: '12px',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Clock size={18} aria-hidden="true" />
              <span>You have a recent order{tableNumber ? ` for Table ${tableNumber}` : ''}.</span>
            </div>
            <Link to={`/order/${activeOrderIds[0]}`} className="btn btn-green btn-sm">
              Track order status
            </Link>
          </div>
        )}

        {addedFeedback && (
          <div
            className="alert-box alert-success"
            role="status"
            aria-live="polite"
            style={{ marginTop: '12px', alignItems: 'center' }}
          >
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>{addedFeedback}</span>
          </div>
        )}

        <div className="search-wrap">
          <label htmlFor="menu-search-input" className="sr-only">
            Search the menu
          </label>
          <Search size={18} className="search-icon" aria-hidden="true" />
          <input
            id="menu-search-input"
            type="search"
            className="search-input"
            placeholder="Search coffee, tea, food..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
            >
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>

        <nav className="category-tabs" aria-label="Menu categories">
          <button
            type="button"
            className={`cat-tab ${selectedCategory === 'all' ? 'cat-tab--active' : ''}`}
            onClick={() => setSelectedCategory('all')}
            aria-pressed={selectedCategory === 'all'}
          >
            All items
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`cat-tab ${selectedCategory === cat.id ? 'cat-tab--active' : ''}`}
              onClick={() => setSelectedCategory(cat.id)}
              aria-pressed={selectedCategory === cat.id}
            >
              {cat.name}
            </button>
          ))}
        </nav>

        {menuError && (
          <div
            className="alert-box alert-error"
            role="alert"
            style={{
              marginTop: '16px',
              flexDirection: 'column',
              alignItems: 'flex-start',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertCircle size={18} aria-hidden="true" />
              <span>{menuError}</span>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={refreshMenu}>
              <RefreshCw size={16} aria-hidden="true" />
              Retry loading menu
            </button>
          </div>
        )}

        {menuLoading && items.length === 0 ? (
          <section aria-label="Loading menu" style={{ marginTop: '20px' }}>
            <div className="menu-grid">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="menu-card" style={{ padding: '14px', gap: '10px' }}>
                  <div className="skeleton" style={{ aspectRatio: '4 / 3', width: '100%' }} />
                  <div className="skeleton" style={{ height: '20px', width: '68%' }} />
                  <div className="skeleton" style={{ height: '14px', width: '92%' }} />
                  <div className="skeleton" style={{ height: '44px', width: '100%' }} />
                </div>
              ))}
            </div>
          </section>
        ) : visibleCategories.length === 0 ? (
          <section
            aria-live="polite"
            style={{
              background: 'var(--surface-card)',
              border: '1px solid var(--border-soft)',
              borderRadius: '18px',
              padding: '28px 18px',
              textAlign: 'center',
              marginTop: '20px',
            }}
          >
            <h2 style={{ margin: '0 0 8px', fontSize: '1.1875rem' }}>
              No items match “{searchQuery || 'your filter'}”
            </h2>
            <p style={{ margin: '0 0 16px', color: 'var(--text-muted)' }}>
              Try another keyword or clear your search to see the full sample menu.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
            >
              Clear search
            </button>
          </section>
        ) : (
          visibleCategories.map(({ category, items: catItems }) => (
            <section
              key={category.id}
              className="category-section"
              aria-labelledby={`cat-heading-${category.id}`}
            >
              <h2 id={`cat-heading-${category.id}`} className="category-heading">
                <span>{category.name}</span>
                <span style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--text-muted)' }}>
                  {catItems.length} {catItems.length === 1 ? 'item' : 'items'}
                </span>
              </h2>

              <div className="menu-grid">
                {catItems.map((item) => (
                  <article
                    key={item.id}
                    className={`menu-card ${item.is_available ? '' : 'menu-card--unavailable'}`}
                  >
                    <div className="menu-card-media">
                      <img
                        src={item.image_url}
                        alt={`${item.name} (sample image)`}
                        loading="lazy"
                        className="menu-card-img"
                      />
                      <span className="sample-photo-badge">Sample photo</span>
                      {!item.is_available && (
                        <span className="unavailable-badge">Unavailable</span>
                      )}
                    </div>

                    <div className="menu-card-body">
                      <div className="menu-card-top">
                        <h3 className="menu-card-title">{item.name}</h3>
                        <span className="menu-card-price">ETB {item.price_etb}</span>
                      </div>

                      <p className="menu-card-desc">{item.description}</p>

                      <div className="menu-card-actions">
                        <button
                          type="button"
                          className={`btn btn-full ${item.is_available ? 'btn-primary' : 'btn-secondary'}`}
                          disabled={!item.is_available}
                          onClick={() => setActiveItem(item)}
                        >
                          {item.is_available
                            ? item.options.length > 0
                              ? 'Choose options'
                              : 'View & add'
                            : 'Unavailable'}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))
        )}
      </main>

      <FloatingGuestBar />
      <ItemDetailModal
        item={activeItem}
        onClose={() => setActiveItem(null)}
        onAdded={handleItemAdded}
      />
    </div>
  );
};
