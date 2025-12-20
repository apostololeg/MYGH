import React from 'react';

import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import { useAuth } from './stores/auth';

function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div>Loading...</div>;
  }

  return user ? <Dashboard /> : <Home />;
}

export default App;

