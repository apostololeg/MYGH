import React, { useEffect } from 'react';
import { useAuth } from '../stores/auth';
import { useSubscriptions } from '../stores/subscriptions';
import { websocketService } from '../services/websocket';
import { pushNotificationService } from '../services/pushNotifications';
import RepoList from '../components/RepoList/RepoList';
import SubscriptionList from '../components/SubscriptionList/SubscriptionList';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const { subscriptions, refresh } = useSubscriptions();

  useEffect(() => {
    websocketService.connect();
    pushNotificationService.initialize();

    websocketService.on('workflow_run', (message) => {
      console.log('Workflow update:', message);
      refresh();
    });

    return () => {
      websocketService.disconnect();
    };
  }, [refresh]);

  return (
    <div style={{ padding: '20px', maxWidth: '1200px', margin: '0 auto' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '30px',
          paddingBottom: '20px',
          borderBottom: '1px solid #ddd',
        }}
      >
        <div>
          <h1>GitHub Actions Monitor</h1>
          <p style={{ color: '#666', marginTop: '5px' }}>
            Welcome, {user?.login}
          </p>
        </div>
        <button onClick={logout}>Logout</button>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
        <div>
          <h2>Repositories</h2>
          <RepoList />
        </div>
        <div>
          <h2>Subscriptions ({subscriptions.length})</h2>
          <SubscriptionList />
        </div>
      </div>
    </div>
  );
}

