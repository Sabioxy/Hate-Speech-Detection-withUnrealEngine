import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';

const COLS = 20;
const ROWS = 20;
const BLOCK_SIZE = 40; // İç çözünürlük 800x800

function CyberSnake({ onClose }) {
  const canvasRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const reqRef = useRef(null);
  const lastTime = useRef(0);
  const moveInterval = useRef(150); // ms per move
  const timeAccumulator = useRef(0);

  const stateRef = useRef({
    snake: [{ x: 10, y: 10 }, { x: 10, y: 11 }, { x: 10, y: 12 }],
    dir: { x: 0, y: -1 }, // moving up
    nextDir: { x: 0, y: -1 },
    food: { x: 5, y: 5 },
    particles: [],
    score: 0
  });

  const spawnFood = useCallback((snake) => {
    let newFood;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * COLS),
        y: Math.floor(Math.random() * ROWS)
      };
      // Check collision with snake
      const isOnSnake = snake.some(s => s.x === newFood.x && s.y === newFood.y);
      if (!isOnSnake) break;
    }
    return newFood;
  }, []);

  const createExplosion = (x, y, color) => {
    for (let i = 0; i < 20; i++) {
      stateRef.current.particles.push({
        x: x * BLOCK_SIZE + BLOCK_SIZE / 2,
        y: y * BLOCK_SIZE + BLOCK_SIZE / 2,
        vx: (Math.random() - 0.5) * 10,
        vy: (Math.random() - 0.5) * 10,
        life: 1,
        color
      });
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      // ESC İPTALİ
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (!isPlaying || gameOver || isPaused) return;
      const { dir, nextDir } = stateRef.current;

      if ((e.key === 'ArrowLeft' || e.key === 'a') && dir.x === 0) {
        stateRef.current.nextDir = { x: -1, y: 0 };
      } else if ((e.key === 'ArrowRight' || e.key === 'd') && dir.x === 0) {
        stateRef.current.nextDir = { x: 1, y: 0 };
      } else if ((e.key === 'ArrowUp' || e.key === 'w') && dir.y === 0) {
        stateRef.current.nextDir = { x: 0, y: -1 };
      } else if ((e.key === 'ArrowDown' || e.key === 's') && dir.y === 0) {
        stateRef.current.nextDir = { x: 0, y: 1 };
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaying, gameOver, isPaused]);

  useEffect(() => {
    if (!isPlaying || gameOver || isPaused) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    canvas.width = COLS * BLOCK_SIZE;
    canvas.height = ROWS * BLOCK_SIZE;

    const update = (time) => {
      const state = stateRef.current;
      const deltaTime = time - lastTime.current;
      lastTime.current = time;

      timeAccumulator.current += deltaTime;

      if (timeAccumulator.current > moveInterval.current) {
        timeAccumulator.current -= moveInterval.current;

        // Apply direction change
        state.dir = state.nextDir;

        const head = state.snake[0];
        const newHead = {
          x: head.x + state.dir.x,
          y: head.y + state.dir.y
        };

        // Wall collision
        if (newHead.x < 0 || newHead.x >= COLS || newHead.y < 0 || newHead.y >= ROWS) {
          createExplosion(head.x, head.y, '#EF4444');
          setGameOver(true);
          setIsPlaying(false);
          return;
        }

        // Self collision
        if (state.snake.some(s => s.x === newHead.x && s.y === newHead.y)) {
          createExplosion(newHead.x, newHead.y, '#EF4444');
          setGameOver(true);
          setIsPlaying(false);
          return;
        }

        state.snake.unshift(newHead);

        // Food collision
        if (newHead.x === state.food.x && newHead.y === state.food.y) {
          createExplosion(state.food.x, state.food.y, '#3B82F6');
          state.score += 10;
          setScore(state.score);
          state.food = spawnFood(state.snake);
          // Speed up slightly
          moveInterval.current = Math.max(50, 150 - Math.floor(state.score / 50) * 10);
        } else {
          state.snake.pop();
        }
      }

      // Update particles
      state.particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.05;
      });
      state.particles = state.particles.filter(p => p.life > 0);

      draw();
      reqRef.current = requestAnimationFrame(update);
    };

    const draw = () => {
      const state = stateRef.current;
      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Grid
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.05)';
      for(let i=0; i<COLS; i++){
        for(let j=0; j<ROWS; j++){
           ctx.strokeRect(i*BLOCK_SIZE, j*BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
        }
      }

      // Draw Food
      ctx.fillStyle = '#3B82F6'; // Mavi neon yem
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#3B82F6';
      ctx.beginPath();
      ctx.arc(state.food.x * BLOCK_SIZE + BLOCK_SIZE/2, state.food.y * BLOCK_SIZE + BLOCK_SIZE/2, BLOCK_SIZE/2.5, 0, Math.PI*2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Draw Snake
      state.snake.forEach((segment, idx) => {
        const isHead = idx === 0;
        ctx.fillStyle = isHead ? '#F97316' : '#22C55E'; // Turuncu kafa, yeşil gövde
        ctx.shadowBlur = isHead ? 15 : 10;
        ctx.shadowColor = isHead ? '#F97316' : '#22C55E';
        
        ctx.fillRect(segment.x * BLOCK_SIZE + 2, segment.y * BLOCK_SIZE + 2, BLOCK_SIZE - 4, BLOCK_SIZE - 4);
        ctx.shadowBlur = 0;
        
        // İç detay
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.fillRect(segment.x * BLOCK_SIZE + 6, segment.y * BLOCK_SIZE + 6, BLOCK_SIZE - 12, BLOCK_SIZE - 12);
      });

      // Draw Particles
      state.particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1.0;
    };

    lastTime.current = performance.now();
    reqRef.current = requestAnimationFrame(update);
    return () => cancelAnimationFrame(reqRef.current);
  }, [isPlaying, gameOver, isPaused, spawnFood]);

  const resetGame = () => {
    stateRef.current = {
      snake: [{ x: 10, y: 10 }, { x: 10, y: 11 }, { x: 10, y: 12 }],
      dir: { x: 0, y: -1 },
      nextDir: { x: 0, y: -1 },
      food: spawnFood([{ x: 10, y: 10 }, { x: 10, y: 11 }, { x: 10, y: 12 }]),
      particles: [],
      score: 0
    };
    setScore(0);
    setGameOver(false);
    setIsPlaying(true);
    moveInterval.current = 150;
    timeAccumulator.current = 0;
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="mini-game-overlay"
    >
      <div className="mini-game-container" style={{ width: 'auto', height: '94vh', padding: '2vh 4vh' }}>
        <div className="mini-game-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '15px', marginBottom: '2vh' }}>
          <img src="pasha_logo.png" alt="Logo" style={{ height: '4vh', filter: 'brightness(0) invert(1)', dropShadow: '0 0 10px rgba(255,255,255,0.5)' }} />
          <h2 style={{ fontSize: '3.5vh', margin: 0, textShadow: '0 0 10px rgba(59,130,246,0.5)', color: 'var(--primary-orange)' }}>Siber Yılan</h2>
        </div>
        
        <div style={{ display: 'flex', gap: '4vh', justifyContent: 'center', height: '80vh' }}>
          
          {/* OYUN ALANI */}
          <div className="canvas-wrapper" style={{ height: '100%', aspectRatio: '1 / 1', width: 'auto', flexShrink: 0, border: '3px solid var(--primary-orange)', boxShadow: '0 0 30px rgba(249,115,22,0.3)', position: 'relative' }}>
            <canvas ref={canvasRef} className="mini-game-canvas" style={{ width: '100%', height: '100%', display: 'block' }}></canvas>
            
            {gameOver && (
              <div className="game-status-overlay" style={{ background: 'rgba(15, 23, 42, 0.9)' }}>
                <h3 className="game-over-text" style={{ fontSize: '4.5vh' }}>Yılan Çarptı!</h3>
                <p style={{ margin: '1vh 0', fontSize: '2.5vh' }}>Skorun: {score}</p>
                <button onClick={resetGame} className="game-btn retry-btn" style={{ marginTop: '2vh', fontSize: '2vh', padding: '1.5vh 3vh' }}>Tekrar Oyna</button>
              </div>
            )}
            
            {isPaused && !gameOver && (
              <div className="game-status-overlay">
                <h3 style={{ color: '#EAB308', fontSize: '4vh', textShadow: '0 0 10px rgba(234,179,8,0.5)' }}>DURAKLATILDI</h3>
              </div>
            )}
          </div>

          {/* SAĞ PANEL */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2vh', minWidth: '220px', justifyContent: 'center' }}>
            <div style={{ background: 'var(--bg-sidebar)', padding: '2vh', borderRadius: '12px', border: '1px solid var(--dark-navy)' }}>
              <div style={{ fontSize: '1.8vh', color: '#94a3b8', fontWeight: 'bold' }}>SKOR</div>
              <div style={{ fontSize: '5vh', color: 'var(--primary-orange)', fontWeight: '900', textShadow: '0 0 10px rgba(249,115,22,0.3)' }}>{score}</div>
            </div>

            <div style={{ background: 'var(--bg-sidebar)', padding: '2vh', borderRadius: '12px', border: '1px solid var(--dark-navy)' }}>
              <div style={{ fontSize: '1.8vh', color: '#94a3b8', fontWeight: 'bold', marginBottom: '1.5vh' }}>KONTROLLER</div>
              <div style={{ fontSize: '1.6vh', color: '#cbd5e1', lineHeight: '2' }}>
                <div><strong>←/A</strong> Sola Dön</div>
                <div><strong>→/D</strong> Sağa Dön</div>
                <div><strong>↑/W</strong> Yukarı Dön</div>
                <div><strong>↓/S</strong> Aşağı Dön</div>
              </div>
            </div>

            <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '1.5vh' }}>
              <button 
                onClick={() => setIsPaused(!isPaused)} 
                className="game-btn" 
                style={{ background: isPaused ? 'var(--primary-orange)' : '#475569', color: 'white', fontSize: '2vh', padding: '1.5vh' }}
              >
                {isPaused ? '▶ Devam Et' : '⏸ Duraklat'}
              </button>
              <button onClick={onClose} className="game-btn cancel-btn" style={{ fontSize: '2vh', padding: '1.5vh' }}>Geri Dön</button>
            </div>
          </div>

        </div>
      </div>
    </motion.div>
  );
}

export default CyberSnake;
