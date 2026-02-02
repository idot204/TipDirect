import React from 'react';
import { Navigate } from 'react-router-dom';

const PlatformAdminRoute = ({ children }) => {
  const platformAdminToken = localStorage.getItem('platform_admin_token');
  const isPlatformAdmin = localStorage.getItem('is_platform_admin');
  
  // Hard guard: Only allow if both platform admin token and flag exist
  if (!platformAdminToken || isPlatformAdmin !== 'true') {
    // Redirect restaurant users or unauthenticated users away
    return <Navigate to="/auth" replace />;
  }
  
  return children;
};

export default PlatformAdminRoute;
