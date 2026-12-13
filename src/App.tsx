import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CallWaiterSheet } from './components/CallWaiterSheet';
import { CartDrawer } from './components/CartDrawer';
import { TableSelectModal } from './components/TableSelectModal';
import { AppProvider } from './context/AppContext';
import { MenuHomePage } from './pages/MenuHomePage';
import { OrderReviewPage } from './pages/OrderReviewPage';
import { OrderSuccessPage } from './pages/OrderSuccessPage';

const StaffLoginPage = lazy(() =>
  import('./pages/StaffLoginPage').then((m) => ({ default: m.StaffLoginPage }))
);
const StaffDashboardPage = lazy(() =>
  import('./pages/StaffDashboardPage').then((m) => ({ default: m.StaffDashboardPage }))
);

const AppRoutes: React.FC = () => {
  const location = useLocation();
  const isStaffRoute = location.pathname.startsWith('/staff');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <>
      <Suspense fallback={<div style={{ padding: '32px', textAlign: 'center' }}>Loading...</div>}>
        <Routes>
          <Route path="/" element={<MenuHomePage />} />
          <Route path="/review" element={<OrderReviewPage />} />
          <Route path="/order/:id" element={<OrderSuccessPage />} />
          <Route path="/staff/login" element={<StaffLoginPage />} />
          <Route path="/staff" element={<StaffDashboardPage />} />
          <Route path="/staff/requests" element={<StaffDashboardPage />} />
          <Route path="/staff/menu" element={<StaffDashboardPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>

      {!isStaffRoute && (
        <>
          <TableSelectModal />
          <CartDrawer />
          <CallWaiterSheet />
        </>
      )}
    </>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
};

export default App;
