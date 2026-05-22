// ==========================================================================
// PLAYER LIST SIDEBAR COMPONENT
// ==========================================================================
// Displays the participants in a beautiful list.
// Highlights active, eliminated, and winning players.

import React from 'react';

const PlayerList = ({ participants }) => {
  // Separate active and eliminated players
  const activePlayers = participants.filter(p => p.status !== 'eliminated');
  const eliminatedPlayers = participants
    .filter(p => p.status === 'eliminated')
    .sort((a, b) => (b.eliminationOrder || 0) - (a.eliminationOrder || 0)); // Show most recently eliminated first

  return (
    <div className="glass-card" style={{ height: '100%', minWidth: '280px' }}>
      <h3 style={{ marginBottom: '16px', borderBottom: '1px solid var(--border-light)', paddingBottom: '8px' }}>
        Participants ({participants.length})
      </h3>
      
      {participants.length === 0 ? (
        <p style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>No one has joined yet.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          
          {/* Active Players */}
          <div>
            <h4 style={{ color: 'hsl(var(--secondary))', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
              Active ({activePlayers.length})
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {activePlayers.map((player) => (
                <div 
                  key={player.id} 
                  className="data-row"
                  style={{
                    padding: '8px 12px'
                  }}
                >
                  <span style={{ fontWeight: '500' }}>{player.user.username}</span>
                  <span className="badge badge-active">Active</span>
                </div>
              ))}
            </div>
          </div>

          {/* Eliminated Players */}
          {eliminatedPlayers.length > 0 && (
            <div>
              <h4 style={{ color: 'hsl(var(--danger))', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>
                Eliminated ({eliminatedPlayers.length})
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {eliminatedPlayers.map((player) => (
                  <div 
                    key={player.id} 
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 12px',
                      background: 'rgba(220, 38, 38, 0.03)',
                      border: '1px solid rgba(220, 38, 38, 0.08)',
                      borderRadius: '6px',
                      opacity: 0.7
                    }}
                  >
                    <span style={{ textDecoration: 'line-through', color: 'hsl(var(--text-muted))' }}>
                      {player.user.username}
                    </span>
                    <span className="badge badge-eliminated" style={{ fontSize: '0.7rem' }}>
                      #{player.eliminationOrder} OUT
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  );
};

export default PlayerList;
