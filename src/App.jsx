import React, { useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import Navbar from './components/common/Navbar';
import Footer from './components/common/Footer';
import Toast from './components/common/Toast';
import LoadingScreen from './components/common/LoadingScreen';
import VisitorIntentPopup, { hasAnsweredIntent } from './components/common/VisitorIntentPopup';
import AuthModal from './components/auth/AuthModal';
import ProtectedRoute from './components/auth/ProtectedRoute';
import HomePage from './pages/HomePage';
import ExplorePage from './pages/ExplorePage';
import MapPage from './pages/MapPage';
import PropertyDetailPage from './pages/PropertyDetailPage';
import SavedPage from './pages/SavedPage';
import CommunityPage from './pages/CommunityPage';
import BookingsPage from './pages/BookingsPage';
import MessagesPage from './pages/MessagesPage';
import ProfilePage from './pages/ProfilePage';
import OwnerDashboardPage from './pages/OwnerDashboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';

export default function App() {
  const [stage, setStage] = useState('loading'); // 'loading' -> 'intent' -> 'ready'

  const handleLoadingDone = () => {
    if (hasAnsweredIntent()) {
      setStage('ready');
    } else {
      setStage('intent');
    }
  };

  return (
    <AppProvider>
      <BrowserRouter>
        {stage === 'loading' && <LoadingScreen onComplete={handleLoadingDone} />}
        <VisitorIntentPopup open={stage === 'intent'} onComplete={() => setStage('ready')} />
        <div className="flex min-h-screen flex-col bg-white text-slate-900">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/map" element={<MapPage />} />
              <Route path="/community" element={<CommunityPage />} />
              <Route path="/property/:slug" element={<PropertyDetailPage />} />
              <Route path="/saved" element={<SavedPage />} />
              <Route path="/bookings" element={<BookingsPage />} />
              <Route path="/messages" element={<MessagesPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route
                path="/owner"
                element={
                  <ProtectedRoute allowedRoles={['owner', 'admin']}>
                    <OwnerDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<HomePage />} />
            </Routes>
          </main>
          <Footer />
          <AuthModal />
          <Toast />
        </div>
      </BrowserRouter>
    </AppProvider>
  );
}
