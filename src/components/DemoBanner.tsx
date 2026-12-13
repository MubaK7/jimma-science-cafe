import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Info, RotateCcw, Server, WifiOff } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { resetDemoStore } from '../services/dataClient';

export const DemoBanner: React.FC = () => {
  const {
    mode,
    setDemoMode,
    selectTableNumber,
    refreshMenu,
    simulateOffline,
    toggleSimulateOffline,
    setTablePromptOpen,
  } = useApp();
  const [toolsOpen, setToolsOpen] = useState(false);

  if (mode !== 'demo') return null;

  const testInvalidTable = () => {
    const url = new URL(window.location.href);
    url.searchParams.set('table', 'abc');
    window.location.assign(url.toString());
  };

  const clearTable = () => {
    sessionStorage.removeItem('jsc_table_number_v1');
    const url = new URL(window.location.href);
    url.searchParams.delete('table');
    window.history.replaceState({}, '', url.toString());
    setTablePromptOpen(true);
  };

  const handleResetDemo = () => {
    resetDemoStore();
    refreshMenu();
  };

  const handleExitDemo = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('mode');
    window.history.replaceState({}, '', url.toString());
    setDemoMode(false);
  };

  return (
    <aside aria-label="Demo mode notice" className="demo-banner">
      <div className="demo-banner-inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Info size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
          <span>
            <strong>Demo mode</strong> – orders stay in this browser and are not sent to the cafe.
          </span>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => setToolsOpen((o) => !o)}
          aria-expanded={toolsOpen}
        >
          Demo tools: test tables
          {toolsOpen ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
        </button>
      </div>

      {toolsOpen && (
        <div className="demo-tools-panel">
          <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            Test QR table links and error states without printing a QR code:
          </div>
          <div className="demo-tools-grid">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => selectTableNumber(3)}>
              Simulate ?table=3
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => selectTableNumber(5)}>
              Simulate ?table=5
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => selectTableNumber(12)}>
              Simulate ?table=12
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={clearTable}>
              No table
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={testInvalidTable}>
              Invalid (?table=abc)
            </button>
            <button
              type="button"
              className={`btn btn-sm ${simulateOffline ? 'btn-danger-outline' : 'btn-secondary'}`}
              onClick={() => toggleSimulateOffline(!simulateOffline)}
            >
              <WifiOff size={16} aria-hidden="true" />
              {simulateOffline ? 'Network error ON (turn off)' : 'Simulate network error'}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetDemo}>
              <RotateCcw size={16} aria-hidden="true" />
              Reset demo data
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExitDemo}>
              <Server size={16} aria-hidden="true" />
              Exit demo mode
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};
