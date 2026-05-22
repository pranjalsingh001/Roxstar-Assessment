// ==========================================================================
// ADMIN CONTROL PANEL PAGE COMPONENT
// ==========================================================================
// Provides administrators with direct controls to set entry fees, launch game
// instances, adjust split configuration percentages, and audit system health.

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';

const GearIcon = () => (
  <span className="icon icon-lg" style={{ color: 'hsl(var(--primary))' }}>
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.43l-1.003.828c-.293.241-.438.613-.43.992a7.723 7.723 0 010 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.43l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 010-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  </span>
);

const AdminPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [activeWheel, setActiveWheel] = useState(null);
  const [entryFee, setEntryFee] = useState(100);
  
  // Game splits config
  const [winnerPct, setWinnerPct] = useState(70);
  const [adminPct, setAdminPct] = useState(20);
  const [appPct, setAppPct] = useState(10);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  // Guard routing
  useEffect(() => {
    if (user && user.role !== 'admin') {
      navigate('/');
    }
  }, [user]);

  // Load configs and active game status
  const loadConfigData = async () => {
    try {
      setLoading(true);
      const activeRes = await client.get('/wheels/active');
      setActiveWheel(activeRes.data.data.wheel);

      const configRes = await client.get('/config');
      const configObj = configRes.data.data.config;

      if (configObj.winner_pool_pct) setWinnerPct(parseInt(configObj.winner_pool_pct.value, 10));
      if (configObj.admin_pool_pct) setAdminPct(parseInt(configObj.admin_pool_pct.value, 10));
      if (configObj.app_pool_pct) setAppPct(parseInt(configObj.app_pool_pct.value, 10));

    } catch (error) {
      console.error('Failed to load admin configs:', error);
      setStatusMsg({ type: 'error', text: 'Failed to retrieve game configuration.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfigData();
  }, []);

  // Handle configuration updates
  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setStatusMsg({ type: '', text: '' });

    if (winnerPct + adminPct + appPct !== 100) {
      setStatusMsg({ type: 'error', text: 'Percentages must sum to exactly 100%!' });
      return;
    }

    setActionLoading(true);
    try {
      await client.put('/config', {
        winnerPoolPct: winnerPct,
        adminPoolPct: adminPct,
        appPoolPct: appPct,
      });
      setStatusMsg({ type: 'success', text: 'Game percentages configuration saved.' });
    } catch (error) {
      const msg = error.response?.data?.message || 'Failed to update configuration.';
      setStatusMsg({ type: 'error', text: msg });
    } finally {
      setActionLoading(false);
    }
  };

  // Launch new Spin Wheel game
  const handleCreateWheel = async (e) => {
    e.preventDefault();
    setStatusMsg({ type: '', text: '' });
    setActionLoading(true);

    try {
      const response = await client.post('/wheels', { entryFee: parseInt(entryFee, 10) });
      setActiveWheel(response.data.data.wheel);
      setStatusMsg({ type: 'success', text: 'Spin wheel initialized successfully. Countdown started!' });
      navigate('/');
    } catch (error) {
      const msg = error.response?.data?.message || 'Failed to initialize wheel.';
      setStatusMsg({ type: 'error', text: msg });
    } finally {
      setActionLoading(false);
    }
  };

  // Abort/Cancel active game
  const handleAbortWheel = async () => {
    if (!activeWheel) return;
    if (!window.confirm('Are you sure you want to abort the current game and refund all participants?')) return;

    setStatusMsg({ type: '', text: '' });
    setActionLoading(true);

    try {
      await client.post(`/wheels/${activeWheel.id}/abort`);
      setActiveWheel(null);
      setStatusMsg({ type: 'success', text: 'Spin wheel aborted and refunded successfully!' });
    } catch (error) {
      const msg = error.response?.data?.message || 'Failed to abort wheel.';
      setStatusMsg({ type: 'error', text: msg });
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <div className="pulse-subtle" style={{ fontSize: '1.2rem', color: 'hsl(var(--text-secondary))' }}>
          Loading Admin Control Console...
        </div>
      </div>
    );
  }

  return (
    <div className="container fade-in">
      <div style={{ marginBottom: '40px', display: 'flex', alignItems: 'center', gap: '12px' }}>
        <GearIcon />
        <div>
          <h1 style={{ fontSize: '2.2rem', lineHeight: '1.2' }} className="text-gradient">
            Admin Console
          </h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '4px' }}>
            Manage game instances, entry pricing, and coin split ratios.
          </p>
        </div>
      </div>

      {statusMsg.text && (
        <div className={`alert ${statusMsg.type === 'success' ? 'alert-success' : 'alert-error'}`} style={{ marginBottom: '32px' }}>
          {statusMsg.text}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '32px' }}>
        
        {/* Left Card: Initialize Game Wheel */}
        <div className="glass-card">
          <h3 style={{ marginBottom: '20px', borderBottom: '1px solid var(--border-light)', paddingBottom: '8px' }}>
            Initialize Spin Wheel
          </h3>

          {activeWheel ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="alert alert-warning" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}>
                <h4 style={{ fontWeight: '700' }}>Active Wheel in Progress</h4>
                <p style={{ fontSize: '0.85rem', lineHeight: '1.4' }}>
                  A wheel (ID: {activeWheel.id.slice(0, 8)}) is currently in the <strong>{activeWheel.status}</strong> state.
                  You must wait for this session to complete or abort it before launching another.
                </p>
              </div>
              
              <button 
                onClick={() => navigate(`/game/${activeWheel.id}`)}
                className="btn btn-primary"
                style={{ width: '100%' }}
              >
                Go to Active Arena
              </button>

              <button 
                onClick={handleAbortWheel}
                className="btn btn-danger"
                style={{ width: '100%' }}
                disabled={actionLoading}
              >
                {actionLoading ? 'Aborting...' : 'Abort & Refund Game'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleCreateWheel}>
              <div className="form-group" style={{ marginBottom: '24px' }}>
                <label className="form-label">Entry Fee (Coins)</label>
                <input
                  type="number"
                  className="form-input"
                  value={entryFee}
                  onChange={(e) => setEntryFee(Math.max(10, parseInt(e.target.value, 10)))}
                  min="10"
                  max="10000"
                  required
                />
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '6px', display: 'block' }}>
                  Min 10 coins. Players must pay this amount to join the pool.
                </span>
              </div>

              <button 
                type="submit" 
                className="btn btn-primary" 
                style={{ width: '100%', padding: '12px' }}
                disabled={actionLoading}
              >
                {actionLoading ? 'Initializing...' : 'Launch Spin Wheel Game'}
              </button>
            </form>
          )}
        </div>

        {/* Right Card: Coin Distribution Split configuration */}
        <div className="glass-card">
          <h3 style={{ marginBottom: '20px', borderBottom: '1px solid var(--border-light)', paddingBottom: '8px' }}>
            Coin Pool Configuration
          </h3>

          <form onSubmit={handleSaveConfig}>
            <div className="form-group">
              <label className="form-label">Winner Pool Split (%)</label>
              <input
                type="number"
                className="form-input"
                value={winnerPct}
                onChange={(e) => setWinnerPct(Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)))}
                min="0"
                max="100"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Creator/Owner Split (%)</label>
              <input
                type="number"
                className="form-input"
                value={adminPct}
                onChange={(e) => setAdminPct(Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)))}
                min="0"
                max="100"
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: '24px' }}>
              <label className="form-label">App/Platform Split (%)</label>
              <input
                type="number"
                className="form-input"
                value={appPct}
                onChange={(e) => setAppPct(Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)))}
                min="0"
                max="100"
                required
              />
            </div>

            {/* Sum Tracker */}
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px', background: 'rgba(255, 255, 255, 0.40)', borderRadius: '6px', marginBottom: '24px', border: `1px solid ${winnerPct + adminPct + appPct === 100 ? 'rgba(16,185,129,0.3)' : 'rgba(220,38,38,0.2)'}` }}>
              <span>Total Sum:</span>
              <strong style={{ color: winnerPct + adminPct + appPct === 100 ? '#047857' : '#dc2626' }}>
                {winnerPct + adminPct + appPct}% (Must equal 100%)
              </strong>
            </div>

            <button 
              type="submit" 
              className="btn btn-secondary" 
              style={{ width: '100%', padding: '12px' }}
              disabled={actionLoading || (winnerPct + adminPct + appPct !== 100)}
            >
              {actionLoading ? 'Saving...' : 'Save Configuration'}
            </button>
          </form>
        </div>

      </div>
    </div>
  );
};

export default AdminPage;
