// ==========================================================================
// LOBBY PAGE COMPONENT
// ==========================================================================
// The primary hub for users to view active wheels, join them, navigate to the
// live game arena, and see transaction/history records.

import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocketContext } from '../context/SocketContext';

// --- SVG Icons ---
const WheelIcon = ({ className = "icon icon-lg", style }) => (
  <span className={className} style={{ color: 'hsl(var(--primary))', ...style }}>
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="3" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M4.93 19.07l14.14-14.14" />
    </svg>
  </span>
);

const CoinIcon = ({ className = "icon icon-md", style }) => (
  <span className={className} style={{ color: 'hsl(var(--warning))', ...style }}>
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
      <circle cx="12" cy="12" r="9" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v8m-2.5-6h5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5h-3c-.83 0-1.5.67-1.5 1.5s.67 1.5 1.5 1.5h5" />
    </svg>
  </span>
);

const TrophyIcon = ({ className = "icon icon-md", style }) => (
  <span className={className} style={{ color: 'hsl(var(--secondary))', ...style }}>
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 15a4 4 0 004-4V5H8v6a4 4 0 004 4zm0 0v4m-4 0h8m3-9h.5a2.5 2.5 0 000-5H16v5h1.5zm-11 0h.5V5H4.5a2.5 2.5 0 000 5H6v-5z" />
    </svg>
  </span>
);

const CheckCircleIcon = () => (
  <span className="icon icon-md" style={{ color: '#047857', marginRight: '6px' }}>
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  </span>
);

const GearIcon = () => (
  <span className="icon icon-sm" style={{ color: '#ffffff' }}>
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.43l-1.003.828c-.293.241-.438.613-.43.992a7.723 7.723 0 010 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.43l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 010-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  </span>
);

const ClockIcon = () => (
  <span className="icon icon-lg" style={{ color: 'hsl(var(--primary))' }}>
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  </span>
);

const MoonIcon = () => (
  <span className="icon icon-hero" style={{ color: 'hsl(var(--text-muted))', marginBottom: '16px', display: 'block', marginLeft: 'auto', marginRight: 'auto' }}>
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
    </svg>
  </span>
);

const LobbyPage = () => {
  const { user, refreshUser } = useAuth();
  const { socket } = useSocketContext();
  const navigate = useNavigate();

  const [activeWheel, setActiveWheel] = useState(null);
  const [history, setHistory] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Load active wheel, recent games history, and user's transactions
  const loadData = async () => {
    try {
      setLoading(true);
      const activeRes = await client.get('/wheels/active');
      setActiveWheel(activeRes.data.data.wheel);

      const historyRes = await client.get('/wheels/history');
      setHistory(historyRes.data.data.wheels);

      const transRes = await client.get('/transactions');
      setTransactions(transRes.data.data.transactions);
    } catch (error) {
      console.error('Error loading lobby data:', error);
      setErrorMsg('Failed to load arena lobby data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Listen to socket events for realtime lobby updates
  useEffect(() => {
    if (!socket) return;

    // Listen for new wheel creation
    socket.on('wheel:created', ({ wheel }) => {
      console.log('Realtime Event: Wheel created', wheel);
      setActiveWheel(wheel);
      // Refresh history as well in case one was just finished
      loadData();
    });

    // Listen for players joining in the lobby
    socket.on('wheel:player-joined', ({ wheel }) => {
      console.log('Realtime Event: Player joined', wheel);
      setActiveWheel(prev => (prev && prev.id === wheel.id ? wheel : prev));
    });

    // Listen for game starts, updates, aborts, and completions
    socket.on('wheel:started', ({ wheelId }) => {
      setActiveWheel(prev => (prev && prev.id === wheelId ? { ...prev, status: 'spinning' } : prev));
    });

    socket.on('wheel:winner', ({ wheelId, wheel }) => {
      setActiveWheel(prev => (prev && prev.id === wheelId ? wheel : prev));
      loadData(); // Reload all history and transaction balances
    });

    socket.on('wheel:aborted', ({ wheelId }) => {
      setActiveWheel(prev => (prev && prev.id === wheelId ? { ...prev, status: 'aborted' } : prev));
      loadData(); // Reload balances
    });

    return () => {
      socket.off('wheel:created');
      socket.off('wheel:player-joined');
      socket.off('wheel:started');
      socket.off('wheel:winner');
      socket.off('wheel:aborted');
    };
  }, [socket]);

  // Join Wheel handler
  const handleJoin = async () => {
    if (!activeWheel) return;
    setErrorMsg('');
    setActionLoading(true);

    try {
      const response = await client.post(`/wheels/${activeWheel.id}/join`);
      setActiveWheel(response.data.data.wheel);
      await refreshUser(); // Update coin balance in global state
    } catch (error) {
      const msg = error.response?.data?.message || 'Failed to join wheel.';
      setErrorMsg(msg);
    } finally {
      setActionLoading(false);
    }
  };

  // Start Wheel handler (Admin only)
  const handleStart = async () => {
    if (!activeWheel) return;
    setErrorMsg('');
    setActionLoading(true);

    try {
      await client.post(`/wheels/${activeWheel.id}/start`);
      // Navigation is handled inside the socket event or manual
      navigate(`/game/${activeWheel.id}`);
    } catch (error) {
      const msg = error.response?.data?.message || 'Failed to start game.';
      setErrorMsg(msg);
    } finally {
      setActionLoading(false);
    }
  };

  const hasJoined = activeWheel?.participants?.some((p) => p.userId === user?.id);
  const minParticipantsMet = activeWheel?.participants?.length >= 3;

  if (loading) {
    return (
      <div className="container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <div className="pulse-subtle" style={{ fontSize: '1.2rem', fontWeight: '600', color: 'hsl(var(--text-secondary))' }}>
          Loading Arena Lobby...
        </div>
      </div>
    );
  }

  return (
    <div className="container fade-in">
      {/* Page Title */}
      <div style={{ marginBottom: '40px', textAlign: 'center' }}>
        <h1 style={{ fontSize: '2.5rem', marginBottom: '8px' }}>
          Welcome to the <span className="text-gradient">Multiplayer Arena</span>
        </h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Join open game lobbies, compete, and claim your share of coin pools!
        </p>
      </div>

      {errorMsg && (
        <div className="alert alert-error" style={{ marginBottom: '32px' }}>
          {errorMsg}
        </div>
      )}

      {/* Main Grid: Active Game vs History & Ledger */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '32px' }}>
        
        {/* Left Side: Active Game Panel */}
        <div>
          <h2 style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <WheelIcon /> Active Lobby
          </h2>

          {activeWheel ? (
            <div className="glass-card" style={{ borderLeft: `6px solid ${activeWheel.status === 'waiting' ? 'hsl(var(--warning))' : 'hsl(var(--secondary))'}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
                <div>
                  <span className={`badge ${activeWheel.status === 'waiting' ? 'badge-waiting' : 'badge-active'}`}>
                    {activeWheel.status}
                  </span>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                    ID: {activeWheel.id.slice(0, 8)}...
                  </p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Entry Fee</span>
                  <h3 style={{ fontSize: '1.4rem', display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'flex-end', marginTop: '2px' }}>
                    <CoinIcon /> {activeWheel.entryFee}
                  </h3>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px', padding: '16px', background: 'rgba(255, 255, 255, 0.40)', borderRadius: '10px', border: '1px solid var(--border-light)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Pool Allocation:</span>
                  <span style={{ fontWeight: '600' }}>70% Winner / 20% Admin / 10% App</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Winner Pool:</span>
                  <span style={{ fontWeight: '600', color: 'hsl(var(--secondary))', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <TrophyIcon /> {activeWheel.winnerPool} coins
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Creator:</span>
                  <span style={{ fontWeight: '600' }}>{activeWheel.creator?.username}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Participants:</span>
                  <strong style={{ color: minParticipantsMet ? '#047857' : '#92400e' }}>
                    {activeWheel.participants?.length || 0} / Min 3
                  </strong>
                </div>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {activeWheel.status === 'waiting' && (
                  <>
                    {!hasJoined ? (
                      <button 
                        onClick={handleJoin} 
                        className="btn btn-primary" 
                        style={{ width: '100%', padding: '14px' }}
                        disabled={actionLoading || user?.coins < activeWheel.entryFee}
                      >
                        {actionLoading ? 'Processing...' : `Pay Entry Fee & Join (Fee: ${activeWheel.entryFee})`}
                      </button>
                    ) : (
                      <div className="alert alert-success" style={{ justifyContent: 'center', fontWeight: '600', padding: '12px', borderRadius: '8px' }}>
                        <CheckCircleIcon /> You have joined this lobby
                      </div>
                    )}

                    {user?.role === 'admin' && (
                      <button 
                        onClick={handleStart} 
                        className="btn btn-secondary" 
                        style={{ width: '100%', padding: '12px', gap: '6px' }}
                        disabled={actionLoading || !minParticipantsMet}
                      >
                        <GearIcon /> {actionLoading ? 'Starting...' : 'Force Start Game (Admin)'}
                      </button>
                    )}
                  </>
                )}

                {/* Entry to active spinning/completed game */}
                {(hasJoined || activeWheel.status !== 'waiting') && (
                  <button 
                    onClick={() => navigate(`/game/${activeWheel.id}`)} 
                    className="btn btn-primary"
                    style={{ width: '100%', padding: '14px', background: 'linear-gradient(135deg, hsl(var(--primary)) 0%, hsl(var(--secondary)) 100%)', boxShadow: '0 4px 16px rgba(99, 102, 241, 0.25)' }}
                  >
                    Enter Live Arena →
                  </button>
                )}
              </div>

            </div>
          ) : (
            <div className="glass-card" style={{ textAlign: 'center', padding: '40px' }}>
              <MoonIcon />
              <h3>No Active Lobby</h3>
              <p style={{ color: 'var(--text-secondary)', marginTop: '8px', marginBottom: '24px' }}>
                There is currently no active spin wheel game.
              </p>
              {user?.role === 'admin' ? (
                <Link to="/admin" className="btn btn-primary" style={{ gap: '6px' }}>
                  <GearIcon /> Initialize Spin Wheel
                </Link>
              ) : (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', fontStyle: 'italic' }}>
                  Wait for an admin to launch a new spin wheel.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right Side: History & Ledger */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
          
          {/* History */}
          <div>
            <h2 style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <ClockIcon /> Past Games
            </h2>
            <div className="glass-panel" style={{ maxHeight: '250px', overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {history.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', textAlign: 'center', fontStyle: 'italic', padding: '20px 0' }}>
                  No games have been completed yet.
                </p>
              ) : (
                history.map((game) => (
                  <div key={game.id} className="data-row">
                    <div>
                      <strong style={{ fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {game.status === 'completed' && game.winner ? (
                          <>
                            <TrophyIcon className="icon icon-sm" />
                            Winner: {game.winner.username}
                          </>
                        ) : 'Aborted (Refunded)'}
                      </strong>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        Fee: <CoinIcon className="icon icon-sm" /> {game.entryFee} | Players: {game._count?.participants || 0}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '0.85rem', fontWeight: '700', color: game.status === 'completed' ? '#047857' : '#dc2626' }}>
                        {game.status === 'completed' ? `+${game.winnerPool} coins` : 'Refund'}
                      </span>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                        {new Date(game.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* User Coin Transactions */}
          <div>
            <h2 style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <CoinIcon className="icon icon-lg" /> Coin Transaction Ledger
            </h2>
            <div className="glass-panel" style={{ maxHeight: '250px', overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {transactions.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', textAlign: 'center', fontStyle: 'italic', padding: '20px 0' }}>
                  No coin transaction ledger records.
                </p>
              ) : (
                transactions.map((t) => {
                  const isDebit = t.amount < 0;
                  const displayColor = isDebit ? '#dc2626' : '#047857';
                  return (
                    <div key={t.id} className="data-row">
                      <div>
                        <strong style={{ fontSize: '0.9rem', textTransform: 'uppercase', color: displayColor }}>
                          {t.type.replace('_', ' ')}
                        </strong>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          Balance after: <CoinIcon className="icon icon-sm" /> {t.balanceAfter}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontWeight: '800', color: displayColor }}>
                          {isDebit ? '' : '+'}{t.amount}
                        </span>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                          {new Date(t.createdAt).toLocaleDateString()} {new Date(t.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};

export default LobbyPage;
