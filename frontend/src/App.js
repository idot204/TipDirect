import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import '@/App.css';

import AuthPage from '@/pages/AuthPage';
import OnboardingPage from '@/pages/OnboardingPage';
import DashboardPage from '@/pages/DashboardPage';
import GuestTipPage from '@/pages/GuestTipPage';
import PlatformAdminLogin from '@/pages/PlatformAdminLogin';
import PlatformAdminDashboard from '@/pages/PlatformAdminDashboard';
import ProtectedRoute from '@/components/ProtectedRoute';
import PlatformAdminRoute from '@/components/PlatformAdminRoute';

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/admin" element={<PlatformAdminLogin />} />
          <Route path="/admin/dashboard" element={
            <PlatformAdminRoute>
              <PlatformAdminDashboard />
            </PlatformAdminRoute>
          } />
          <Route path="/onboarding" element={
            <ProtectedRoute>
              <OnboardingPage />
            </ProtectedRoute>
          } />
          <Route path="/dashboard" element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          } />
          <Route path="/tip/:restaurantId" element={<GuestTipPage />} />
          <Route path="/:slug/tips" element={<GuestTipPage />} />
          <Route path="/" element={<Navigate to="/auth" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-center" richColors />
    </div>
  );
}

export default App;
