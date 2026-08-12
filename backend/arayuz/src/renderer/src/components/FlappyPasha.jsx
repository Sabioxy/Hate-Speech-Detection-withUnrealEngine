import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

function FlappyPasha({ onClose }) {
  const canvasRef = useRef(null);
  const [gameState, setGameState] = useState('start'); // start, playing, gameover
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);

  // Sharing mutable state across high-speed animation loop
  const stateRef = useRef({
    gameState: 'start',
    score: 0,
    bestScore: 0,
    bird: {
      x: 120,
      y: 250,
      radius: 18,
      hitboxRadius: 13, // Classic responsive hitbox
      velocity: 0,
      gravity: 0.38, // Classic gravity
      jump: -6.2, // Classic snappy jump!
      angle: 0,
      wingPhase: 0,
    },
    pipes: [],
    particles: [], // Exhaust exhaust glow
    sparks: [], // Spark splash on crash
    floatingTexts: [], // +1 indicators
    lastPipeSpawn: 0,
    frame: 0,
  });

  // Load best score
  useEffect(() => {
    const savedBest = localStorage.getItem('pasha_flappy_best');
    if (savedBest) {
      const best = parseInt(savedBest, 10);
      setBestScore(best);
      stateRef.current.bestScore = best;
    }
  }, []);

  // Spawn Pipe function
  const spawnPipe = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = canvas.width;
    const height = canvas.height;

    const gap = 150; // Standard original Flappy Bird gap (highly satisfying & challenging!)
    const minHeight = 60;
    const maxHeight = height - gap - minHeight;
    const topHeight = Math.floor(Math.random() * (maxHeight - minHeight)) + minHeight;

    stateRef.current.pipes.push({
      x: width,
      topHeight: topHeight,
      bottomHeight: height - topHeight - gap,
      width: 75,
      passed: false,
    });
  };

  // Jump/Fly Action
  const handleJump = () => {
    const state = stateRef.current;

    if (state.gameState === 'start') {
      state.gameState = 'playing';
      setGameState('playing');
      state.pipes = [];
      state.particles = [];
      state.sparks = [];
      state.floatingTexts = [];
      state.score = 0;
      setScore(0);
      state.bird.y = 240;
      state.bird.velocity = state.bird.jump; // Fly UP immediately!
      state.lastPipeSpawn = state.frame + 40; // Spawns first pipe after 150 frames (gives 2.5 seconds prep time!)
    } else if (state.gameState === 'playing') {
      state.bird.velocity = state.bird.jump; // Apply smooth upward impulse
    } else if (state.gameState === 'gameover') {
      // Restart game state
      state.bird.x = 120;
      state.bird.y = 240;
      state.bird.velocity = state.bird.jump; // Initial fly up
      state.bird.angle = -0.3;
      state.pipes = [];
      state.particles = [];
      state.sparks = [];
      state.floatingTexts = [];
      state.score = 0;
      setScore(0);
      state.gameState = 'playing';
      setGameState('playing');
      state.lastPipeSpawn = state.frame + 40; // Prep time on restart
    }
  };

  // Prevent stale closure in event listeners
  const jumpRef = useRef(handleJump);
  useEffect(() => {
    jumpRef.current = handleJump;
  });

  // Global Keydown & Mousedown Listeners (Extremely responsive!)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === ' ' || e.key === 'ArrowUp') {
        e.preventDefault();
        jumpRef.current();
      }
    };

    const handlePointerDown = (e) => {
      // Don't trigger jump if user is clicking utility buttons
      if (e.target.closest('.cancel-btn') || e.target.closest('.game-btn')) return;
      e.preventDefault();
      jumpRef.current();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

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

  // Game loop with fixed 60 FPS timestep to support high refresh rate monitors
  useEffect(() => {
    let animId;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let lastTime = performance.now();
    const fpsInterval = 1000 / 60; // Exactly 60 updates per second

    const update = (timestamp) => {
      animId = requestAnimationFrame(update);

      const currentTime = timestamp || performance.now();
      const elapsed = currentTime - lastTime;

      // Skip rendering/updating if we haven't reached the 16.67ms threshold
      if (elapsed < fpsInterval) return;

      // Adjust lastTime to keep frame rate locked precisely to 60 FPS
      lastTime = currentTime - (elapsed % fpsInterval);

      const state = stateRef.current;
      state.frame++;

      // Draw background space
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Cyber Gridlines
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.04)';
      ctx.lineWidth = 1;
      const gridSize = 40;
      const offsetX = state.gameState === 'playing' ? -(state.frame * 1.0 % gridSize) : 0;
      for (let x = offsetX; x < canvas.width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      // STATE PHYSICS
      if (state.gameState === 'start') {
        // Bobbing hover effect
        state.bird.y = 240 + Math.sin(state.frame * 0.04) * 8;
        state.bird.angle = Math.sin(state.frame * 0.04) * 0.1;
        state.bird.wingPhase = state.frame * 0.06;
      } else if (state.gameState === 'playing') {
        // Apply Gravity with terminal falling velocity (snappy original physics)
        state.bird.velocity += state.bird.gravity;
        if (state.bird.velocity > 8.0) state.bird.velocity = 8.0; // Classic cap falling speed
        state.bird.y += state.bird.velocity;

        // Angle rotation formula (tilts beautifully like original)
        let targetAngle = state.bird.velocity * 0.12;
        if (targetAngle > 0.8) targetAngle = 0.8;
        if (targetAngle < -0.5) targetAngle = -0.5;
        state.bird.angle += (targetAngle - state.bird.angle) * 0.15;

        // Wing speed corresponds to vertical movement
        state.bird.wingPhase += state.bird.velocity < 0 ? 0.35 : 0.15;

        // Spawning logic (classic spawn rate - perfect spacing!)
        if (state.frame - state.lastPipeSpawn > 105) {
          spawnPipe();
          state.lastPipeSpawn = state.frame;
        }

        // Particle Exhaust (trail)
        if (state.frame % 2 === 0) {
          state.particles.push({
            x: state.bird.x - 12,
            y: state.bird.y + (Math.random() * 6 - 3),
            radius: Math.random() * 4 + 2,
            color: `hsl(${180 + Math.random() * 60}, 95%, 65%)`, // Vibrant cyan-turquoise trail
            alpha: 0.9,
            vx: -3.0 - Math.random() * 1.0,
            vy: Math.random() * 0.8 - 0.4,
          });
        }

        // Move Pipes & Check Collisions
        state.pipes.forEach(pipe => {
          pipe.x -= 2.8; // Original fast-paced responsive scroll speed!

          const bird = state.bird;

          // Hitbox collision check (using child-friendly forgiving radii)
          const pipeXMatch = bird.x + bird.hitboxRadius > pipe.x && bird.x - bird.hitboxRadius < pipe.x + pipe.width;
          const topCollision = bird.y - bird.hitboxRadius < pipe.topHeight;
          const bottomCollision = bird.y + bird.hitboxRadius > canvas.height - pipe.bottomHeight;

          if (pipeXMatch && (topCollision || bottomCollision)) {
            triggerExplosion();
          }

          // Score trigger
          if (!pipe.passed && pipe.x + pipe.width < bird.x) {
            pipe.passed = true;
            state.score++;
            setScore(state.score);
            if (state.score > state.bestScore) {
              state.bestScore = state.score;
              setBestScore(state.score);
              localStorage.setItem('pasha_flappy_best', state.score.toString());
            }

            // Create "+1" float indicator
            state.floatingTexts.push({
              x: bird.x,
              y: bird.y - 25,
              text: '+1',
              alpha: 1.0,
              vy: -0.8,
            });
          }
        });

        // Filter offscreen pipes
        state.pipes = state.pipes.filter(pipe => pipe.x > -pipe.width);

        // Ceiling/Floor boundaries check
        if (state.bird.y + state.bird.hitboxRadius > canvas.height || state.bird.y - state.bird.hitboxRadius < 0) {
          triggerExplosion();
        }
      } else if (state.gameState === 'gameover') {
        // Fall to floor gracefully on hit
        if (state.bird.y + state.bird.radius < canvas.height) {
          state.bird.velocity += state.bird.gravity;
          state.bird.y += state.bird.velocity;
          state.bird.angle = Math.PI / 3;
        }
      }

      // RENDER TRAIL PARTICLES
      state.particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.02;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      state.particles = state.particles.filter(p => p.alpha > 0);

      // RENDER EXPLOSION SPARKS
      state.sparks.forEach(s => {
        s.x += s.vx;
        s.y += s.vy;
        s.alpha -= 0.015;

        ctx.save();
        ctx.globalAlpha = s.alpha;
        ctx.shadowBlur = 15;
        ctx.shadowColor = s.color;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      state.sparks = state.sparks.filter(s => s.alpha > 0);

      // RENDER FLOATING TEXTS
      state.floatingTexts.forEach(ft => {
        ft.y += ft.vy;
        ft.alpha -= 0.02;

        ctx.save();
        ctx.globalAlpha = ft.alpha;
        ctx.font = 'bold 24px Outfit, sans-serif';
        ctx.fillStyle = '#22C55E';
        ctx.shadowColor = 'rgba(34,197,94,0.6)';
        ctx.shadowBlur = 10;
        ctx.textAlign = 'center';
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      });
      state.floatingTexts = state.floatingTexts.filter(ft => ft.alpha > 0);

      // RENDER PIPES
      state.pipes.forEach(pipe => {
        ctx.save();
        ctx.shadowBlur = 15;
        ctx.shadowColor = 'rgba(236, 72, 153, 0.4)';
        ctx.fillStyle = '#1e1b4b';
        ctx.strokeStyle = '#EC4899';
        ctx.lineWidth = 3;

        // Top Pipe
        ctx.beginPath();
        ctx.roundRect(pipe.x, -10, pipe.width, pipe.topHeight + 10, [0, 0, 10, 10]);
        ctx.fill();
        ctx.stroke();

        // Top Pipe Cap
        ctx.fillStyle = '#EC4899';
        ctx.fillRect(pipe.x - 4, pipe.topHeight - 15, pipe.width + 8, 15);

        // Bottom Pipe
        const bottomY = canvas.height - pipe.bottomHeight;
        ctx.beginPath();
        ctx.roundRect(pipe.x, bottomY, pipe.width, pipe.bottomHeight + 10, [10, 10, 0, 0]);
        ctx.fill();
        ctx.stroke();

        // Bottom Pipe Cap
        ctx.fillRect(pipe.x - 4, bottomY, pipe.width + 8, 15);

        ctx.restore();
      });

      // RENDER BIRD (Siber Spaceship Pod)
      ctx.save();
      ctx.translate(state.bird.x, state.bird.y);
      ctx.rotate(state.bird.angle);

      // Neon Amber Glow
      ctx.shadowBlur = 20;
      ctx.shadowColor = '#F59E0B';

      // 1. Back wing
      ctx.fillStyle = '#F59E0B';
      const wingHeight = Math.sin(state.bird.wingPhase) * 15;
      ctx.beginPath();
      ctx.ellipse(-10, -wingHeight / 2, 7, 16, Math.PI / 6, 0, Math.PI * 2);
      ctx.fill();

      // 2. Spaceship Body (Capsule/Round shape)
      ctx.fillStyle = '#EAB308';
      ctx.beginPath();
      ctx.arc(0, 0, state.bird.radius, 0, Math.PI * 2);
      ctx.fill();

      // Cyan visor window
      ctx.fillStyle = '#22D3EE';
      ctx.shadowColor = '#22D3EE';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.ellipse(8, -4, 5, 9, -Math.PI / 4, 0, Math.PI * 2);
      ctx.fill();

      // 3. Front wing (golden)
      ctx.fillStyle = '#FBBF24';
      ctx.shadowColor = '#FBBF24';
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.ellipse(-4, wingHeight / 2, 6, 14, -Math.PI / 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const triggerExplosion = () => {
      const state = stateRef.current;
      state.gameState = 'gameover';
      setGameState('gameover');

      // Sparks splash
      for (let i = 0; i < 35; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 5 + 2.5;
        state.sparks.push({
          x: state.bird.x,
          y: state.bird.y,
          radius: Math.random() * 3 + 2,
          color: i % 2 === 0 ? '#F59E0B' : '#EF4444',
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1.0,
        });
      }
    };

    animId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(animId);
  }, []);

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
          <h2 style={{ fontSize: '3.5vh', margin: 0, textShadow: '0 0 10px rgba(236,72,153,0.5)', color: '#EC4899' }}>Neon Flappy Pasha</h2>
        </div>

        <div style={{ display: 'flex', gap: '4vh', justifyContent: 'center', height: '80vh', alignItems: 'center' }}>
          
          {/* CANVAS CONTAINER */}
          <div style={{ position: 'relative' }}>
            <canvas
              ref={canvasRef}
              width={520}
              height={520}
              style={{
                background: '#090d16',
                border: '3px solid #EC4899',
                borderRadius: '20px',
                boxShadow: '0 0 35px rgba(236, 72, 153, 0.25)',
                display: 'block'
              }}
            />

            {/* OVERLAYS FOR GAME MODES */}
            {gameState === 'start' && (
              <div 
                style={{
                  position: 'absolute',
                  top: 0, left: 0, right: 0, bottom: 0,
                  background: 'rgba(9, 13, 22, 0.65)',
                  borderRadius: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  fontFamily: 'Outfit, sans-serif'
                }}
              >
                <motion.div
                  animate={{ scale: [1, 1.05, 1] }}
                  transition={{ repeat: Infinity, duration: 1.5 }}
                  style={{
                    fontSize: '44px',
                    fontWeight: 'bold',
                    color: '#F59E0B',
                    textShadow: '0 0 15px rgba(245,158,11,0.5)',
                    marginBottom: '15px'
                  }}
                >
                  BAŞLA 🚀
                </motion.div>
                <p style={{ fontSize: '18px', color: '#cbd5e1', textAlign: 'center', width: '80%' }}>
                  Uçmak için <strong>Ekrana Tıklayın</strong> veya <strong>Boşluk (Space)</strong> tuşuna basın!
                </p>
              </div>
            )}

            {gameState === 'gameover' && (
              <div 
                style={{
                  position: 'absolute',
                  top: 0, left: 0, right: 0, bottom: 0,
                  background: 'rgba(9, 13, 22, 0.85)',
                  borderRadius: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'white',
                  fontFamily: 'Outfit, sans-serif'
                }}
              >
                <h3 style={{ fontSize: '38px', color: '#EF4444', marginBottom: '10px', textShadow: '0 0 15px rgba(239,68,68,0.5)' }}>Oyun Bitti! 💥</h3>
                <p style={{ fontSize: '22px', marginBottom: '25px', color: '#cbd5e1' }}>Ulaştığın Skor: <strong style={{ color: '#F59E0B' }}>{score}</strong></p>
                <button 
                  onClick={handleJump}
                  className="game-btn" 
                  style={{ background: '#EC4899', padding: '12px 30px', fontSize: '18px', borderBottomColor: '#be185d' }}
                >
                  Tekrar Uç
                </button>
              </div>
            )}
          </div>

          {/* SIDE PANEL */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5vh', minWidth: '180px', justifyContent: 'center' }}>
            <div style={{ background: 'var(--bg-sidebar)', padding: '1.5vh', borderRadius: '12px', border: '1px solid var(--dark-navy)' }}>
              <div style={{ fontSize: '1.4vh', color: '#94a3b8', fontWeight: 'bold' }}>SKOR</div>
              <div style={{ fontSize: '4.5vh', color: '#EC4899', fontWeight: '900', textShadow: '0 0 10px rgba(236,72,153,0.3)' }}>{score}</div>
            </div>

            <div style={{ background: 'var(--bg-sidebar)', padding: '1.5vh', borderRadius: '12px', border: '1px solid var(--dark-navy)' }}>
              <div style={{ fontSize: '1.4vh', color: '#94a3b8', fontWeight: 'bold' }}>EN YÜKSEK SKOR</div>
              <div style={{ fontSize: '4.5vh', color: '#10B981', fontWeight: '900', textShadow: '0 0 10px rgba(16,185,129,0.3)' }}>{bestScore}</div>
            </div>

            <div style={{ marginTop: '2vh', display: 'flex', flexDirection: 'column', gap: '1.5vh' }}>
              <button onClick={onClose} className="game-btn cancel-btn" style={{ fontSize: '1.8vh', padding: '1.2vh' }}>Geri Dön</button>
            </div>
          </div>

        </div>
      </div>
    </motion.div>
  );
}

export default FlappyPasha;
