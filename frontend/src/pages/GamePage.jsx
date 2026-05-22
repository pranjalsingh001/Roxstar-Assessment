// ==========================================================================
// GAME ARENA PAGE COMPONENT
// ==========================================================================
// The core real-time multiplayer screen.
// Connects to Socket.IO, listens to elimination events, controls the
// SpinWheel rotation animations, and displays scrolling live action feeds.

import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import client from '../api/client';
import { useSocketContext } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import SpinWheel from '../components/SpinWheel';
import PlayerList from '../components/PlayerList';
import GameStatus from '../components/GameStatus';

const ArrowLeftIcon = () => (
  <span className="icon icon-sm">
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
    </svg>
  </span>
);

const GamePage = () => {
  const { id: wheelId } = useParams();
  const { socket } = useSocketContext();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [wheel, setWheel] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [eliminatedPlayerId, setEliminatedPlayerId] = useState(null);
  const [winnerId, setWinnerId] = useState(null);
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const announcementEndRef = useRef(null);

  // Auto-scroll announcements log
  useEffect(() => {
    announcementEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [announcements]);

  // Load initial wheel data
  const loadWheel = async () => {
    try {
      const response = await client.get(`/wheels/${wheelId}`);
      const data = response.data.data.wheel;
      setWheel(data);

      if (data.status === 'completed' && data.winnerId) {
        setWinnerId(data.winnerId);
      }
      setLoading(false);
    } catch (error) {
      console.error('Failed to load game details:', error);
      setErrorMsg('Game not found or access denied.');
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWheel();
  }, [wheelId]);

  // Set up realtime websocket events for the specific game room
  useEffect(() => {
    if (!socket || !wheelId) return;

    // Join the specific room for this game
    socket.emit('wheel:join-room', wheelId);

    // 1. Countdown events
    socket.on('wheel:countdown', ({ secondsRemaining }) => {
      setCountdown(secondsRemaining);
    });

    // 2. Game started
    socket.on('wheel:started', ({ participants }) => {
      setWheel((prev) => (prev ? { ...prev, status: 'spinning', participants } : null));
      setAnnouncements((prev) => [...prev, { type: 'start', text: 'The game has started! Eliminations will occur every 7 seconds.' }]);
    });

    // 3. Elimination event
    socket.on('wheel:elimination', ({ eliminated, remainingCount }) => {
      console.log('Realtime Event: Participant eliminated', eliminated);
      
      // Trigger SpinWheel rotation spin
      setEliminatedPlayerId(eliminated.id);

      // Add to announcement feed
      setAnnouncements((prev) => [
        ...prev,
        { type: 'elimination', text: `${eliminated.username} has been eliminated! (${remainingCount} players remaining)` }
      ]);

      // Update participant list status
      setWheel((prev) => {
        if (!prev) return null;
        const updatedParticipants = prev.participants.map((p) =>
          p.userId === eliminated.id ? { ...p, status: 'eliminated' } : p
        );
        return { ...prev, participants: updatedParticipants };
      });
    });

    // 4. Winner declared
    socket.on('wheel:winner', ({ winner, wheel: updatedWheel }) => {
      console.log('Realtime Event: Winner announced', winner);
      setWinnerId(winner.id);
      setWheel(updatedWheel);
      setAnnouncements((prev) => [
        ...prev,
        { type: 'winner', text: `Congratulations! ${winner.username} wins the prize pool of ${updatedWheel.winnerPool} coins!` }
      ]);
    });

    // 5. Game aborted
    socket.on('wheel:aborted', ({ reason }) => {
      alert(`Game aborted: ${reason}. All entry fees refunded.`);
      navigate('/');
    });

    // Cleanup on leaving page
    return () => {
      socket.emit('wheel:leave-room', wheelId);
      socket.off('wheel:countdown');
      socket.off('wheel:started');
      socket.off('wheel:elimination');
      socket.off('wheel:winner');
      socket.off('wheel:aborted');
    };
  }, [socket, wheelId]);

  if (loading) {
    return (
      <div className="container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <div className="pulse-subtle" style={{ fontSize: '1.2rem', color: 'hsl(var(--text-secondary))' }}>
          Entering Arena...
        </div>
      </div>
    );
  }

  if (errorMsg || !wheel) {
    return (
      <div className="container" style={{ textAlign: 'center', marginTop: '60px' }}>
        <div className="glass-card" style={{ maxWidth: '500px', margin: '0 auto' }}>
          <h2>Access Denied</h2>
          <p style={{ color: 'var(--text-secondary)', marginTop: '8px', marginBottom: '24px' }}>{errorMsg || 'Failed to initialize session.'}</p>
          <button onClick={() => navigate('/')} className="btn btn-primary">Return to Lobby</button>
        </div>
      </div>
    );
  }

  const isParticipant = wheel.participants.some(p => p.userId === user?.id);

  return (
    <div className="container fade-in">
      {/* Top Status Header */}
      <GameStatus wheel={wheel} countdown={countdown} />

      {/* Main Grid: Wheel, Player List, Live Feed */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '32px', alignItems: 'start' }}>
        
        {/* Left Segment: The Spin Wheel Animation */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px' }}>
          <div className="glass-card" style={{ padding: '30px', display: 'flex', justifyContent: 'center', alignItems: 'center', width: '100%' }}>
            <SpinWheel 
              participants={wheel.participants} 
              status={wheel.status}
              eliminatedPlayerId={eliminatedPlayerId}
              winnerId={winnerId}
            />
          </div>

          {/* User Specific Status Indicator */}
          {isParticipant && (
            <div className="glass-panel" style={{ width: '100%', padding: '14px 20px', textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
              <span style={{ fontSize: '0.9rem', color: 'hsl(var(--text-secondary))' }}>Your Status:</span>
              {wheel.participants.find(p => p.userId === user?.id)?.status === 'eliminated' ? (
                <span className="badge badge-eliminated">Eliminated</span>
              ) : wheel.winnerId === user?.id ? (
                <span className="badge badge-active" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#047857' }}>Winner!</span>
              ) : (
                <span className="badge badge-active">Active</span>
              )}
            </div>
          )}
        </div>

        {/* Middle Segment: Player Ledger List */}
        <div>
          <PlayerList participants={wheel.participants} />
        </div>

        {/* Right Segment: Live Game Log Feeds */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: '400px' }}>
          <h3 style={{ marginBottom: '16px', borderBottom: '1px solid var(--border-light)', paddingBottom: '8px' }}>
            Live Arena Feed
          </h3>

          <div style={{ flex: 1, overflowY: 'auto', maxHeight: '300px', display: 'flex', flexDirection: 'column', gap: '12px', paddingRight: '8px' }}>
            {announcements.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.9rem' }}>
                {wheel.status === 'waiting' ? 'Lobby is open. Waiting for players to join and start...' : 'Game is beginning...'}
              </p>
            ) : (
              announcements.map((log, idx) => {
                const color = log.type === 'elimination' ? 'hsl(var(--danger))' :
                              log.type === 'winner' ? 'hsl(var(--success))' :
                              log.type === 'start' ? 'hsl(var(--primary))' : 'hsl(var(--text-secondary))';

                return (
                  <div 
                    key={idx} 
                    style={{
                      padding: '10px 14px',
                      background: 'rgba(255, 255, 255, 0.45)',
                      borderLeft: `4px solid ${color}`,
                      borderTop: '1px solid rgba(0, 0, 0, 0.02)',
                      borderRight: '1px solid rgba(0, 0, 0, 0.02)',
                      borderBottom: '1px solid rgba(0, 0, 0, 0.02)',
                      borderRadius: '6px',
                      fontSize: '0.85rem',
                      lineHeight: '1.4',
                      color: 'hsl(var(--text-primary))',
                      boxShadow: 'var(--shadow-soft)'
                    }}
                  >
                    <span style={{ fontWeight: '700', color: color, marginRight: '6px', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      {log.type === 'elimination' ? 'Elimination' : log.type === 'winner' ? 'Winner' : log.type === 'start' ? 'System' : 'Log'}
                    </span>
                    {log.text}
                  </div>
                );
              })
            )}
            <div ref={announcementEndRef} />
          </div>

          <button onClick={() => navigate('/')} className="btn btn-secondary" style={{ marginTop: '24px', width: '100%', gap: '8px' }}>
            <ArrowLeftIcon /> Return to Lobby
          </button>
        </div>

      </div>
    </div>
  );
};

export default GamePage;
