import React, { useEffect } from 'react';
import { motion } from 'framer-motion';

function GameSelector({ onClose, onSelectGame }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const cardVariants = {
    initial: { y: 0, scale: 1 },
    hover: {
      y: -8,
      scale: 1.02,
      transition: { type: 'spring', stiffness: 300, damping: 22 }
    }
  };

  const imageVariants = {
    initial: { scale: 1 },
    hover: {
      scale: 1.05,
      transition: { duration: 0.3, ease: 'easeOut' }
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="mini-game-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(3, 7, 18, 0.9)',
        backdropFilter: 'blur(16px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px'
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 30, scale: 0.95 }}
        transition={{ type: 'spring', damping: 25, stiffness: 120 }}
        className="mini-game-container"
        style={{
          width: '1040px',
          maxWidth: '95vw',
          background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.8) 0%, rgba(8, 12, 28, 0.98) 100%)',
          backdropFilter: 'blur(25px)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '32px',
          padding: '40px',
          boxShadow: '0 30px 60px rgba(0, 0, 0, 0.8), inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 0 40px rgba(16, 185, 129, 0.05)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          boxSizing: 'border-box'
        }}
      >
        {/* Header (Pasha Games Logo replace) */}
        <div style={{ marginBottom: '3px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <img
            src="pasha_logo.png"
            alt="Pasha Games"
            style={{
              height: '150px',
              objectFit: 'cover',
              marginBottom: '2px',
              filter: 'drop-shadow(0 0 15px rgba(34, 197, 94, 0.5))'
            }}
          />
          <p style={{ color: '#94a3b8', fontSize: '15px', marginTop: '0px', letterSpacing: '2px' }}>
            Ne oynamak istersin?
          </p>
        </div>

        {/* Grid Container */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          gap: '24px',
          width: '100%',
          boxSizing: 'border-box'
        }}>

          {/* TETRIS CARD */}
          <motion.div
            variants={cardVariants}
            initial="initial"
            whileHover="hover"
            whileTap={{ scale: 0.98 }}
            onClick={() => onSelectGame('tetris')}
            style={{
              height: '330px',
              background: 'linear-gradient(135deg, rgba(20, 30, 55, 0.6) 0%, rgba(10, 15, 35, 0.95) 100%)',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              borderRadius: '24px',
              display: 'flex',
              flexDirection: 'column',
              cursor: 'pointer',
              padding: '10px',
              boxSizing: 'border-box',
              position: 'relative',
              transition: 'border-color 0.3s ease, box-shadow 0.3s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'rgba(16, 185, 129, 0.8)';
              e.currentTarget.style.boxShadow = '0 15px 30px rgba(16, 185, 129, 0.25), 0 0 15px rgba(16, 185, 129, 0.15)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'rgba(16, 185, 129, 0.3)';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            {/* Image container: covers exactly 3/4ths of card height with cover fit */}
            <div style={{
              width: '100%',
              height: '240px',
              borderRadius: '16px',
              overflow: 'hidden',
              border: '1px solid rgba(16, 185, 129, 0.2)',
              background: 'rgba(0, 0, 0, 0.4)'
            }}>
              <motion.img
                variants={imageVariants}
                src="cyber_tetris_cover.png"
                alt="Blok Oyunu"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
            {/* Details area covering remaining 1/4th */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flex: 1, padding: '0 8px', marginTop: '6px' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '700', margin: '0 0 2px 0', color: 'white', textShadow: '0 0 8px rgba(16, 185, 129, 0.3)' }}>Blok Oyunu</h3>
                <p style={{ margin: 0, color: '#8892b0', fontSize: '12px' }}>Klasik Tetris ile zihnini boşalt, ritme ayak uydur.</p>
              </div>
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.15)', border: '1px solid rgba(16, 185, 129, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10B981', fontSize: '14px', fontWeight: 'bold' }}>▶</div>
            </div>
          </motion.div>

          {/* CYBER SNAKE CARD */}
          <motion.div
            variants={cardVariants}
            initial="initial"
            whileHover="hover"
            whileTap={{ scale: 0.98 }}
            onClick={() => onSelectGame('snake')}
            style={{
              height: '330px',
              background: 'linear-gradient(135deg, rgba(30, 25, 55, 0.6) 0%, rgba(10, 15, 35, 0.95) 100%)',
              border: '1px solid rgba(249, 115, 22, 0.3)',
              borderRadius: '24px',
              display: 'flex',
              flexDirection: 'column',
              cursor: 'pointer',
              padding: '10px',
              boxSizing: 'border-box',
              position: 'relative',
              transition: 'border-color 0.3s ease, box-shadow 0.3s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'rgba(249, 115, 22, 0.8)';
              e.currentTarget.style.boxShadow = '0 15px 30px rgba(249, 115, 22, 0.25), 0 0 15px rgba(249, 115, 22, 0.15)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'rgba(249, 115, 22, 0.3)';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            <div style={{
              width: '100%',
              height: '240px',
              borderRadius: '16px',
              overflow: 'hidden',
              border: '1px solid rgba(249, 115, 22, 0.2)',
              background: 'rgba(0, 0, 0, 0.4)'
            }}>
              <motion.img
                variants={imageVariants}
                src="cyber_snake_cover.png"
                alt="Siber Yılan"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flex: 1, padding: '0 8px', marginTop: '6px' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '700', margin: '0 0 2px 0', color: 'white', textShadow: '0 0 8px rgba(249, 115, 22, 0.3)' }}>Siber Yılan</h3>
                <p style={{ margin: 0, color: '#8892b0', fontSize: '12px' }}>Siber ortamda yılanı büyüt ve engellerden kaç.</p>
              </div>
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(249, 115, 22, 0.15)', border: '1px solid rgba(249, 115, 22, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#F97316', fontSize: '14px', fontWeight: 'bold' }}>▶</div>
            </div>
          </motion.div>

          {/* CYBER MEMORY CARD */}
          <motion.div
            variants={cardVariants}
            initial="initial"
            whileHover="hover"
            whileTap={{ scale: 0.98 }}
            onClick={() => onSelectGame('memory')}
            style={{
              height: '330px',
              background: 'linear-gradient(135deg, rgba(25, 20, 55, 0.6) 0%, rgba(10, 15, 35, 0.95) 100%)',
              border: '1px solid rgba(168, 85, 247, 0.3)',
              borderRadius: '24px',
              display: 'flex',
              flexDirection: 'column',
              cursor: 'pointer',
              padding: '10px',
              boxSizing: 'border-box',
              position: 'relative',
              transition: 'border-color 0.3s ease, box-shadow 0.3s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'rgba(168, 85, 247, 0.8)';
              e.currentTarget.style.boxShadow = '0 15px 30px rgba(168, 85, 247, 0.25), 0 0 15px rgba(168, 85, 247, 0.15)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'rgba(168, 85, 247, 0.3)';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            <div style={{
              width: '100%',
              height: '240px',
              borderRadius: '16px',
              overflow: 'hidden',
              border: '1px solid rgba(168, 85, 247, 0.2)',
              background: 'rgba(0, 0, 0, 0.4)'
            }}>
              <motion.img
                variants={imageVariants}
                src="cyber_memory_cover.png"
                alt="Hafıza Kartları"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flex: 1, padding: '0 8px', marginTop: '6px' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '700', margin: '0 0 2px 0', color: 'white', textShadow: '0 0 8px rgba(168, 85, 247, 0.3)' }}>Hafıza Kartları</h3>
                <p style={{ margin: 0, color: '#8892b0', fontSize: '12px' }}>Siber ikonlu kartları eşleştir, hafızanı canlandır.</p>
              </div>
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(168, 85, 247, 0.15)', border: '1px solid rgba(168, 85, 247, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#A855F7', fontSize: '14px', fontWeight: 'bold' }}>▶</div>
            </div>
          </motion.div>

          {/* FLAPPY PASHA CARD */}
          <motion.div
            variants={cardVariants}
            initial="initial"
            whileHover="hover"
            whileTap={{ scale: 0.98 }}
            onClick={() => onSelectGame('flappy')}
            style={{
              height: '330px',
              background: 'linear-gradient(135deg, rgba(35, 20, 45, 0.6) 0%, rgba(10, 15, 35, 0.95) 100%)',
              border: '1px solid rgba(236, 72, 153, 0.3)',
              borderRadius: '24px',
              display: 'flex',
              flexDirection: 'column',
              cursor: 'pointer',
              padding: '10px',
              boxSizing: 'border-box',
              position: 'relative',
              transition: 'border-color 0.3s ease, box-shadow 0.3s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'rgba(236, 72, 153, 0.8)';
              e.currentTarget.style.boxShadow = '0 15px 30px rgba(236, 72, 153, 0.25), 0 0 15px rgba(236, 72, 153, 0.15)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'rgba(236, 72, 153, 0.3)';
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            <div style={{
              width: '100%',
              height: '240px',
              borderRadius: '16px',
              overflow: 'hidden',
              border: '1px solid rgba(236, 72, 153, 0.2)',
              background: 'rgba(0, 0, 0, 0.4)'
            }}>
              <motion.img
                variants={imageVariants}
                src="flappy_pasha_cover.png"
                alt="Flappy Pasha"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flex: 1, padding: '0 8px', marginTop: '6px' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: '700', margin: '0 0 2px 0', color: 'white', textShadow: '0 0 8px rgba(236, 72, 153, 0.3)' }}>Flappy Pasha</h3>
                <p style={{ margin: 0, color: '#8892b0', fontSize: '12px' }}>Siber roketle engelleri aş, en yüksek skora ulaş.</p>
              </div>
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(236, 72, 153, 0.15)', border: '1px solid rgba(236, 72, 153, 0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#EC4899', fontSize: '14px', fontWeight: 'bold' }}>▶</div>
            </div>
          </motion.div>

        </div>

        {/* Back Button (Styled exactly like the Logout button) */}
        <motion.button
          whileHover={{
            scale: 1.03,
            y: -2,
            background: 'rgba(239, 68, 68, 0.2)',
            borderColor: '#ef4444',
            boxShadow: '0 0 25px rgba(239, 68, 68, 0.4), 2px 0 #ff00c1, -2px 0 #ffb800',
            textShadow: '1px 1px 1px rgba(0, 0, 0, 0.5)'
          }}
          whileTap={{ scale: 0.98, y: -1 }}
          onClick={onClose}
          style={{
            marginTop: '35px',
            fontSize: '14px',
            fontWeight: '600',
            fontFamily: "'JetBrains Mono', monospace",
            padding: '14px 40px',
            background: 'rgba(239, 68, 68, 0.1)',
            color: 'white',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            borderRadius: '14px',
            cursor: 'pointer',
            letterSpacing: '1px',
            backdropFilter: 'blur(10px)',
            transition: 'border-color 0.3s ease, background-color 0.3s ease, box-shadow 0.3s ease'
          }}
        >
          Geri Dön
        </motion.button>
      </motion.div>
    </motion.div>
  );
}

export default GameSelector;
