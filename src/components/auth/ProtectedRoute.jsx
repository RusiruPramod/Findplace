import React from 'react';
import { Navigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';

export default function ProtectedRoute({ allowedRoles = [], children }) {
  const { currentUser } = useApp();

  if (!currentUser) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(currentUser.role)) {
    const fallback = currentUser.role === 'admin' ? '/admin' : currentUser.role === 'owner' ? '/owner' : '/';
    return <Navigate to={fallback} replace />;
  }

  return children;
}
