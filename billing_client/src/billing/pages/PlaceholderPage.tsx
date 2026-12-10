import React from 'react';

const PlaceholderPage: React.FC = () => {
  return (
    <div style={{ padding: '2rem' }}>
      <h2 style={{ marginBottom: '0.5rem' }}>No access</h2>
      <p style={{ color: 'var(--color-text-muted)' }}>
        No menus are assigned to this user. Ask an admin to grant User Permission.
      </p>
    </div>
  );
};

export default PlaceholderPage;
