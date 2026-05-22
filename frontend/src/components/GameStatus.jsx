// ==========================================================================
// GAME STATUS BAR COMPONENT
// ==========================================================================
// Renders current game metrics (Pool size, countdown, state, requirements).

import React from 'react';

const CoinIcon = () => (
  <span className="icon icon-md" style={{ color: 'hsl(var(--warning))' }}>
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
      <circle cx="12" cy="12" r="9" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v8m-2.5-6h5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5h-3c-.83 0-1.5.67-1.5 1.5s.67 1.5 1.5 1.5h5" />
    </svg>
  </span>
);

const TrophyIcon = () => (
  <span className="icon icon-md" style={{ color: 'hsl(var(--primary))' }}>
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 15a4 4 0 004-4V5H8v6a4 4 0 004 4zm0 0v4m-4 0h8m3-9h.5a2.5 2.5 0 000-5H16v5h1.5zm-11 0h.5V5H4.5a2.5 2.5 0 000 5H6v-5z" />
    </svg>
  </span>
);

const GameStatus = ({ wheel, countdown }) => {
  if (!wheel) return null;

  const getStatusTextAndColor = () => {
    switch (wheel.status) {
      case 'waiting':
        return { text: 'Waiting for Players', color: 'hsl(var(--warning))' };
      case 'active':
        return { text: 'Preparing Game', color: 'hsl(var(--secondary))' };
      case 'spinning':
        return { text: 'Eliminations In Progress', color: 'hsl(var(--accent))' };
      case 'completed':
        return { text: 'Game Completed', color: 'hsl(var(--success))' };
      case 'aborted':
        return { text: 'Game Aborted', color: 'hsl(var(--danger))' };
      default:
        return { text: 'Unknown', color: 'hsl(var(--text-muted))' };
    }
  };

  const statusInfo = getStatusTextAndColor();

  return (
    <div className="glass-panel" style={{ padding: '20px 24px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px', marginBottom: '24px', borderLeft: `6px solid ${statusInfo.color}` }}>
      
      {/* Game State */}
      <div>
        <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-secondary))', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</span>
        <h3 style={{ color: statusInfo.color, marginTop: '2px' }}>{statusInfo.text}</h3>
      </div>

      {/* Entry Fee */}
      <div>
        <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-secondary))', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Entry Fee</span>
        <h3 style={{ marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <CoinIcon /> {wheel.entryFee}
        </h3>
      </div>

      {/* Prize Pool */}
      <div>
        <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-secondary))', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Prize Pool</span>
        <h3 style={{ color: 'hsl(var(--secondary))', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <TrophyIcon /> {wheel.winnerPool} coins
        </h3>
      </div>

      {/* Action / Countdown */}
      <div>
        <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-secondary))', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          {wheel.status === 'waiting' ? 'Auto-starts in' : 'Time Elapsed'}
        </span>
        <h3 style={{ color: 'hsl(var(--text-primary))', marginTop: '2px' }}>
          {wheel.status === 'waiting' ? (
            countdown !== null ? (
              <span className="pulse-subtle" style={{ color: countdown <= 10 ? 'hsl(var(--danger))' : 'hsl(var(--text-primary))' }}>
                {Math.floor(countdown / 60)}:{(countdown % 60).toString().padStart(2, '0')}
              </span>
            ) : (
              '--:--'
            )
          ) : (
            <span style={{ color: 'hsl(var(--secondary))' }}>Running</span>
          )}
        </h3>
      </div>

    </div>
  );
};

export default GameStatus;
