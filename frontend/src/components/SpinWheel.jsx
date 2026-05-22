// ==========================================================================
// DYNAMIC SVG SPIN WHEEL COMPONENT
// ==========================================================================
// Renders a beautiful, animated SVG spin wheel that maps participants to segments.
// When an elimination occurs, it spins and lands exactly on the eliminated player.
//
// HOW THE MATH WORKS:
// 1. A circle is 360 degrees. We divide 360 by the number of participants.
// 2. Each segment is drawn as an SVG path (arc) from starting to ending angles.
// 3. To land on segment i, we calculate: targetAngle = 270 - segmentCenterAngle.
// 4. We add multiple full rotations (e.g. 5 * 360) to create a high-speed spin effect.
// 5. CSS transition handles the deceleration curve (ease-out-cubic equivalent).

import React, { useEffect, useState, useRef } from 'react';

const WheelIcon = () => (
  <span className="icon icon-hero" style={{ color: 'hsl(var(--primary))', marginBottom: '16px' }}>
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="3" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M4.93 19.07l14.14-14.14" />
    </svg>
  </span>
);

const BoltIcon = () => (
  <span className="icon icon-md" style={{ color: 'hsl(var(--accent))' }}>
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
      <path fillRule="evenodd" d="M14.615 1.595a.75.75 0 01.359.852L12.972 9.75h5.378a.75.75 0 01.53 1.28l-9 9a.75.75 0 01-1.28-.53v-7.322H3.228a.75.75 0 01-.53-1.28l9-9a.75.75 0 011.917.427z" clipRule="evenodd" />
    </svg>
  </span>
);

const SpinWheel = ({ participants, status, eliminatedPlayerId, winnerId }) => {
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const currentRotationRef = useRef(0);
  const lastTargetPlayerIdRef = useRef(null);

  const numSegments = participants.length;
  const anglePerSegment = numSegments > 0 ? 360 / numSegments : 0;

  // Colors for segments — alternating between Premium Violet and Light Slate
  const colors = [
    'hsl(var(--primary))', // Premium Violet (even segments)
    '#f1f5f9',             // Minimal Light Slate (odd segments)
  ];

  // Calculate coordinates for SVG polar paths
  const getCoordinatesForPercent = (percent) => {
    const x = Math.cos(2 * Math.PI * percent);
    const y = Math.sin(2 * Math.PI * percent);
    return [x, y];
  };

  // Helper to draw segment arcs
  const drawSegmentPath = (index) => {
    const startPercent = index / numSegments;
    const endPercent = (index + 1) / numSegments;

    const [startX, startY] = getCoordinatesForPercent(startPercent);
    const [endX, endY] = getCoordinatesForPercent(endPercent);

    // Large arc flag is 0 if arc is < 180 degrees
    const largeArcFlag = endPercent - startPercent > 0.5 ? 1 : 0;

    // Radius of 150
    const r = 150;
    const pathData = [
      `M 0 0`,
      `L ${startX * r} ${startY * r}`,
      `A ${r} ${r} 0 ${largeArcFlag} 1 ${endX * r} ${endY * r}`,
      `Z`
    ].join(' ');

    return pathData;
  };

  // Handle spin trigger on elimination or game end
  useEffect(() => {
    if (numSegments < 1) return;

    // Check if we should spin
    const targetPlayerId = eliminatedPlayerId || winnerId;
    if (!targetPlayerId || targetPlayerId === lastTargetPlayerIdRef.current) return;

    // Find the participant index
    const targetIndex = participants.findIndex(p => p.user.id === targetPlayerId);
    if (targetIndex === -1) return;

    lastTargetPlayerIdRef.current = targetPlayerId;
    setIsSpinning(true);

    // Calculate angles
    // 0 degrees starts at the right (3 o'clock).
    // SVG segments are drawn clockwise.
    // The indicator pointer is at 12 o'clock (270 degrees).
    const startAngle = targetIndex * anglePerSegment;
    const centerAngle = startAngle + anglePerSegment / 2;

    // To align the target center with the 12 o'clock pointer:
    // rotation = 270 - centerAngle
    const targetAngle = 270 - centerAngle;

    // We add 4-6 full spins to make it feel like a real spin wheel
    const extraSpins = 4 * 360;
    
    // Calculate new absolute rotation (must always increase to spin forward)
    let newRotation = targetAngle - extraSpins;
    
    // Normalize newRotation to be less than current, but spinning clockwise (negative degrees in standard rotation)
    // To spin clockwise, we subtract degrees (or add negative degrees)
    const baseRotation = Math.floor(currentRotationRef.current / 360) * 360;
    const targetAbsolute = baseRotation + targetAngle - (5 * 360);

    setRotation(targetAbsolute);
    currentRotationRef.current = targetAbsolute;

    // Spin completes in 3.5 seconds
    const timer = setTimeout(() => {
      setIsSpinning(false);
    }, 3500);

    return () => clearTimeout(timer);
  }, [eliminatedPlayerId, winnerId, participants]);

  // Reset rotation when game resets/waiting
  useEffect(() => {
    if (status === 'waiting') {
      setRotation(0);
      currentRotationRef.current = 0;
      lastTargetPlayerIdRef.current = null;
      setIsSpinning(false);
    }
  }, [status]);

  if (numSegments === 0) {
    return (
      <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '400px', width: '400px', borderRadius: '50%', border: '4px dashed rgba(0,0,0,0.08)' }}>
        <WheelIcon />
        <h3 style={{ color: 'hsl(var(--text-secondary))', textAlign: 'center', padding: '0 20px' }}>Waiting for Wheel Creation</h3>
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', width: '440px', height: '440px', margin: '0 auto' }}>
      {/* Outer Pointer Indicator */}
      <div className="wheel-pointer"></div>

      {/* Rotating Wheel Container */}
      <div 
        className={`wheel-container ${status === 'waiting' && !isSpinning ? 'spin-slow-anim' : ''}`}
        style={{
          transform: `rotate(${rotation}deg)`,
          transition: isSpinning ? 'transform 3.5s cubic-bezier(0.1, 0.8, 0.2, 1)' : 'none',
        }}
      >
        <svg viewBox="-180 -180 360 360" width="100%" height="100%">
          <defs>
            <radialGradient id="wheel-center-grad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </radialGradient>
          </defs>

          {/* Render Wheel Segments */}
          {participants.map((participant, index) => {
            const isEliminated = participant.status === 'eliminated';
            const isWinner = participant.status === 'winner';
            const color = colors[index % colors.length];

            // Math to place label text in the middle of each segment
            const midAngle = (index * anglePerSegment + anglePerSegment / 2) * (Math.PI / 180);
            // Put text at 65% of radius
            const textX = Math.cos(midAngle) * 95;
            const textY = Math.sin(midAngle) * 95;
            // Rotate label to align with segment angle
            const labelRotation = index * anglePerSegment + anglePerSegment / 2;

            // Make text color dynamic: Winner / Even segments = white, Odd = HSL text color
            const isEven = index % 2 === 0;
            const textColor = isWinner ? '#ffffff' : (isEven ? '#ffffff' : 'hsl(var(--secondary))');

            return (
              <g key={participant.id} style={{ opacity: isEliminated ? 0.25 : 1, transition: 'opacity 0.5s ease' }}>
                {/* Segment Slice */}
                <path
                  d={drawSegmentPath(index)}
                  fill={isWinner ? '#10b981' : color}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                {/* Participant Name */}
                <text
                  x={textX}
                  y={textY}
                  fill={textColor}
                  fontWeight="bold"
                  fontSize="10px"
                  fontFamily="Outfit"
                  textAnchor="middle"
                  dominantBaseline="central"
                  transform={`rotate(${labelRotation}, ${textX}, ${textY})`}
                >
                  {participant.user.username.slice(0, 10)}
                </text>
              </g>
            );
          })}

          {/* Center Hub */}
          <circle cx="0" cy="0" r="30" fill="url(#wheel-center-grad)" stroke="hsl(var(--primary))" strokeWidth="4" />
          
          {/* Neon inner border */}
          <circle cx="0" cy="0" r="148" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="4" />
        </svg>
      </div>
      
      {/* Decorative Hub Center Icon */}
      <div style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: '40px',
        height: '40px',
        backgroundColor: '#ffffff',
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 0 10px rgba(99,102,241,0.20)',
        pointerEvents: 'none',
        zIndex: 5
      }}>
        <BoltIcon />
      </div>
    </div>
  );
};

export default SpinWheel;
