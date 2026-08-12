import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';

const TECH_ICONS = ['🤖', '🛸', '🚀', '🎮', '💻', '⚡', '🔋', '🌌'];

function CyberMemory({ onClose }) {
  const [cards, setCards] = useState([]);
  const [flipped, setFlipped] = useState([]); // indices of currently flipped
  const [matched, setMatched] = useState([]); // indices of matched
  const [moves, setMoves] = useState(0);
  const [gameWon, setGameWon] = useState(false);

  // Shuffle and Initialize
  const initGame = useCallback(() => {
    // Duplicate icons to make pairs
    const doubleIcons = [...TECH_ICONS, ...TECH_ICONS];
    // Fisher-Yates Shuffle
    for (let i = doubleIcons.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [doubleIcons[i], doubleIcons[j]] = [doubleIcons[j], doubleIcons[i]];
    }
    setCards(doubleIcons);
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setGameWon(false);
  }, []);

  useEffect(() => {
    initGame();
  }, [initGame]);

  // ESC Listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleCardClick = (idx) => {
    // Ignore if already flipped, matched, or if two cards are already flipped
    if (flipped.includes(idx) || matched.includes(idx) || flipped.length >= 2 || gameWon) return;

    const newFlipped = [...flipped, idx];
    setFlipped(newFlipped);

    if (newFlipped.length === 2) {
      setMoves(prev => prev + 1);
      const [firstIdx, secondIdx] = newFlipped;
      
      // Match check
      if (cards[firstIdx] === cards[secondIdx]) {
        // Keep them matched
        setTimeout(() => {
          const newMatched = [...matched, firstIdx, secondIdx];
          setMatched(newMatched);
          setFlipped([]);

          // Win check
          if (newMatched.length === cards.length) {
            setGameWon(true);
          }
        }, 300);
      } else {
        // Flip back
        setTimeout(() => {
          setFlipped([]);
        }, 1000);
      }
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="mini-game-overlay"
    >
      <div className="mini-game-container" style={{ width: 'auto', height: '94vh', padding: '2vh 4vh' }}>
        
        {/* HEADER */}
        <div className="mini-game-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '15px', marginBottom: '2vh' }}>
          <img src="pasha_logo.png" alt="Logo" style={{ height: '4vh', filter: 'brightness(0) invert(1)', dropShadow: '0 0 10px rgba(255,255,255,0.5)' }} />
          <h2 style={{ fontSize: '3.5vh', margin: 0, textShadow: '0 0 10px rgba(168,85,247,0.5)', color: 'var(--primary-purple)' }}>Siber Hafıza Kartları</h2>
        </div>

        <div style={{ display: 'flex', gap: '4vh', justifyContent: 'center', height: '80vh', alignItems: 'center' }}>
          
          {/* CARDS GRID */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gridTemplateRows: 'repeat(4, 1fr)',
            gap: '20px',
            width: '560px',
            height: '560px',
            background: 'rgba(15, 23, 42, 0.8)',
            border: '3px solid var(--primary-purple)',
            borderRadius: '20px',
            padding: '25px',
            boxShadow: '0 0 35px rgba(168, 85, 247, 0.25)',
            position: 'relative'
          }}>
            {cards.map((icon, idx) => {
              const isFlipped = flipped.includes(idx) || matched.includes(idx);
              const isMatched = matched.includes(idx);

              return (
                <div
                  key={idx}
                  onClick={() => handleCardClick(idx)}
                  style={{
                    perspective: '1000px',
                    cursor: 'pointer',
                    width: '100%',
                    height: '100%',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      position: 'relative',
                      transformStyle: 'preserve-3d',
                      transition: 'transform 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
                      transform: isFlipped ? 'rotateY(180deg)' : 'none',
                    }}
                  >
                    {/* CARD COVER (BACK) */}
                    <div
                      style={{
                        position: 'absolute',
                        top: 0, left: 0, right: 0, bottom: 0,
                        backfaceVisibility: 'hidden',
                        background: 'radial-gradient(circle, #2e1065 0%, #0f172a 100%)',
                        border: '2px solid var(--primary-purple)',
                        borderRadius: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '40px',
                        boxShadow: 'inset 0 0 20px rgba(168, 85, 247, 0.3)'
                      }}
                    >
                      <span style={{ filter: 'brightness(0) invert(1) opacity(0.15)', fontSize: '42px' }}>👾</span>
                    </div>

                    {/* CARD ICON (FRONT) */}
                    <div
                      style={{
                        position: 'absolute',
                        top: 0, left: 0, right: 0, bottom: 0,
                        backfaceVisibility: 'hidden',
                        transform: 'rotateY(180deg)',
                        background: isMatched ? 'rgba(34, 197, 94, 0.15)' : 'rgba(30, 41, 59, 0.9)',
                        border: isMatched ? '2px solid #22C55E' : '2px solid var(--primary-purple)',
                        borderRadius: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '52px',
                        boxShadow: isMatched ? '0 0 20px rgba(34, 197, 94, 0.5)' : 'none',
                        transition: 'border 0.3s, background 0.3s'
                      }}
                    >
                      <span>{icon}</span>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Game Win Banner */}
            {gameWon && (
              <div style={{
                position: 'absolute',
                top: 0, left: 0, right: 0, bottom: 0,
                background: 'rgba(15, 23, 42, 0.95)',
                borderRadius: '12px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontFamily: 'Outfit, sans-serif'
              }}>
                <h3 style={{ fontSize: '38px', color: '#22C55E', marginBottom: '10px', textShadow: '0 0 15px rgba(34,197,94,0.6)' }}>Tebrikler! 🎉</h3>
                <p style={{ fontSize: '22px', marginBottom: '20px' }}>Hafızan harika! {moves} hamlede bitirdin.</p>
                <button 
                  onClick={initGame} 
                  className="game-btn" 
                  style={{ background: 'var(--primary-purple)', padding: '10px 25px', fontSize: '18px' }}
                >
                  Tekrar Oyna
                </button>
              </div>
            )}
          </div>

          {/* SIDE PANEL */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5vh', minWidth: '180px', justifyContent: 'center' }}>
            <div style={{ background: 'var(--bg-sidebar)', padding: '1.5vh', borderRadius: '12px', border: '1px solid var(--dark-navy)' }}>
              <div style={{ fontSize: '1.4vh', color: '#94a3b8', fontWeight: 'bold' }}>HAMLE SAYISI</div>
              <div style={{ fontSize: '4vh', color: 'var(--primary-purple)', fontWeight: '900', textShadow: '0 0 10px rgba(168,85,247,0.3)' }}>{moves}</div>
            </div>

            <div style={{ background: 'var(--bg-sidebar)', padding: '1.5vh', borderRadius: '12px', border: '1px solid var(--dark-navy)' }}>
              <div style={{ fontSize: '1.4vh', color: '#94a3b8', fontWeight: 'bold' }}>EŞLEŞMELER</div>
              <div style={{ fontSize: '4vh', color: '#22C55E', fontWeight: '900', textShadow: '0 0 10px rgba(34,197,94,0.3)' }}>
                {matched.length / 2} / 8
              </div>
            </div>

            <div style={{ marginTop: '2vh', display: 'flex', flexDirection: 'column', gap: '1.5vh' }}>
              <button 
                onClick={initGame} 
                className="game-btn" 
                style={{ background: '#475569', color: 'white', fontSize: '1.8vh', padding: '1.2vh' }}
              >
                🔄 Karıştır
              </button>
              <button onClick={onClose} className="game-btn cancel-btn" style={{ fontSize: '1.8vh', padding: '1.2vh' }}>Geri Dön</button>
            </div>
          </div>

        </div>
      </div>
    </motion.div>
  );
}

export default CyberMemory;
