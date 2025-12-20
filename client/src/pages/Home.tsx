import React from 'react';
import { useAuth } from '../stores/auth';

export default function Home() {
  const { login } = useAuth();

  return (
    <div style={{ padding: '40px', textAlign: 'center' }}>
      <h1>GitHub Actions Monitor</h1>
      <p style={{ margin: '20px 0', fontSize: '18px' }}>
        Monitor your GitHub Actions builds and receive real-time notifications
      </p>
      <button
        onClick={login}
        style={{
          padding: '12px 24px',
          fontSize: '16px',
          backgroundColor: '#24292e',
          color: 'white',
          border: 'none',
          borderRadius: '6px',
          cursor: 'pointer',
        }}
      >
        Sign in with GitHub
      </button>
    </div>
  );
}

