import React from 'react';
import { useSubscriptions, Subscription } from '../../stores/subscriptions';

export default function SubscriptionList() {
  const { subscriptions, unsubscribe, loading } = useSubscriptions();

  if (loading) {
    return <div>Loading subscriptions...</div>;
  }

  if (subscriptions.length === 0) {
    return (
      <div style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
        No subscriptions yet. Subscribe to repositories to receive notifications.
      </div>
    );
  }

  return (
    <div>
      {subscriptions.map((sub: Subscription) => (
        <div
          key={sub.id}
          style={{
            padding: '15px',
            marginBottom: '10px',
            border: '1px solid #ddd',
            borderRadius: '4px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontWeight: 'bold' }}>
              {sub.owner}/{sub.repo}
            </div>
            {sub.workflowId && (
              <div style={{ fontSize: '12px', color: '#666' }}>
                Workflow ID: {sub.workflowId}
              </div>
            )}
          </div>
          <button
            onClick={() => unsubscribe(sub.id)}
            style={{
              padding: '5px 15px',
              backgroundColor: '#dc3545',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
          >
            Unsubscribe
          </button>
        </div>
      ))}
    </div>
  );
}

