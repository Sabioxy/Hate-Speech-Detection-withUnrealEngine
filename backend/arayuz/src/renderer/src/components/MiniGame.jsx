import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';

// --- TETRIS SABİTLERİ ---
const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 40; // İç çözünürlük: 400x800

const COLORS = [
  'transparent',
  '#3B82F6', // I
  '#F97316', // L
  '#EAB308', // O
  '#22C55E', // S
  '#A855F7', // T
  '#EF4444', // Z
  '#0EA5E9', // J
];

const SHAPES = [
  [],
  [[1, 1, 1, 1]], // I
  [[2, 0, 0], [2, 2, 2]], // L
  [[3, 3], [3, 3]], // O
  [[0, 4, 4], [4, 4, 0]], // S
  [[0, 5, 0], [5, 5, 5]], // T
  [[6, 6, 0], [0, 6, 6]], // Z
  [[0, 0, 7], [7, 7, 7]]  // J
];

const NextPiecePreview = ({ matrix, colorId }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', alignItems: 'center', justifyContent: 'center', height: '40px' }}>
      {matrix.map((row, y) => (
        <div key={y} style={{ display: 'flex', gap: '2px' }}>
          {row.map((cell, x) => (
            <div key={x} style={{
              width: '14px', height: '14px',
              backgroundColor: cell ? COLORS[colorId] : 'transparent',
              boxShadow: cell ? `0 0 5px ${COLORS[colorId]}` : 'none',
              border: cell ? '1px solid rgba(0,0,0,0.5)' : 'none',
              borderRadius: '2px'
            }} />
          ))}
        </div>
      ))}
    </div>
  );
};

function MiniGame({ onClose }) {
  const canvasRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [nextQueue, setNextQueue] = useState([]); // UI için state

  const board = useRef(Array.from({ length: ROWS }, () => Array(COLS).fill(0)));
  const piece = useRef(null);
  const nextPiecesRef = useRef([]); // Mantık için ref
  const dropCounter = useRef(0);
  const dropInterval = useRef(600);
  const lastTime = useRef(0);
  const scoreRef = useRef(0);
  const reqRef = useRef(null);

  const generatePiece = useCallback(() => {
    const typeId = Math.floor(Math.random() * 7) + 1;
    const matrix = SHAPES[typeId];
    return {
      matrix,
      pos: { x: Math.floor(COLS / 2) - Math.floor(matrix[0].length / 2), y: 0 },
      colorId: typeId
    };
  }, []);

  // Oyun başlangıcında kuyruğu doldur
  if (nextPiecesRef.current.length === 0) {
    nextPiecesRef.current = [generatePiece(), generatePiece(), generatePiece()];
  }

  const getNextPiece = useCallback(() => {
    const next = nextPiecesRef.current.shift();
    nextPiecesRef.current.push(generatePiece());
    setNextQueue([...nextPiecesRef.current]); // UI güncelle
    return next;
  }, [generatePiece]);

  const collide = useCallback((b, p) => {
    for (let y = 0; y < p.matrix.length; y++) {
      for (let x = 0; x < p.matrix[y].length; x++) {
        if (
          p.matrix[y][x] !== 0 &&
          (b[y + p.pos.y] && b[y + p.pos.y][x + p.pos.x]) !== 0
        ) {
          return true;
        }
      }
    }
    return false;
  }, []);

  const merge = useCallback(() => {
    piece.current.matrix.forEach((row, y) => {
      row.forEach((value, x) => {
        if (value !== 0) {
          board.current[y + piece.current.pos.y][x + piece.current.pos.x] = piece.current.colorId;
        }
      });
    });
  }, []);

  const rotate = (matrix) => {
    return matrix[0].map((val, index) => matrix.map(row => row[index]).reverse());
  };

  const playerRotate = useCallback(() => {
    const p = piece.current;
    const pos = p.pos.x;
    let offset = 1;
    const prevMatrix = p.matrix;
    p.matrix = rotate(p.matrix);

    while (collide(board.current, p)) {
      p.pos.x += offset;
      offset = -(offset + (offset > 0 ? 1 : -1));
      if (offset > p.matrix[0].length) {
        p.matrix = prevMatrix;
        p.pos.x = pos;
        return;
      }
    }
  }, [collide]);

  const playerDrop = useCallback(() => {
    piece.current.pos.y++;
    if (collide(board.current, piece.current)) {
      piece.current.pos.y--;
      merge();
      sweep();
      piece.current = getNextPiece();
      
      if (collide(board.current, piece.current)) {
        setGameOver(true);
        setIsPlaying(false);
      }
    }
    dropCounter.current = 0;
  }, [collide, merge, getNextPiece]);

  const playerMove = useCallback((dir) => {
    piece.current.pos.x += dir;
    if (collide(board.current, piece.current)) {
      piece.current.pos.x -= dir;
    }
  }, [collide]);

  const sweep = useCallback(() => {
    let rowCount = 1;
    let linesCleared = 0;

    outer: for (let y = ROWS - 1; y >= 0; y--) {
      for (let x = 0; x < COLS; x++) {
        if (board.current[y][x] === 0) {
          continue outer;
        }
      }
      const row = board.current.splice(y, 1)[0].fill(0);
      board.current.unshift(row);
      y++;
      linesCleared++;
      
      scoreRef.current += rowCount * 10;
      rowCount *= 2;
    }

    if (linesCleared > 0) {
      setScore(scoreRef.current);
      dropInterval.current = Math.max(150, 600 - Math.floor(scoreRef.current / 50) * 20);
    }
  }, []);

  // Tuş Kontrolleri
  useEffect(() => {
    const handleKeyDown = (e) => {
      // ESC İPTALİ
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (!isPlaying || gameOver || isPaused) return;

      if (e.key === 'ArrowLeft' || e.key === 'a') playerMove(-1);
      else if (e.key === 'ArrowRight' || e.key === 'd') playerMove(1);
      else if (e.key === 'ArrowDown' || e.key === 's') playerDrop();
      else if (e.key === 'ArrowUp' || e.key === 'w') playerRotate();
      else if (e.key === ' ') {
        while (!collide(board.current, piece.current)) {
          piece.current.pos.y++;
        }
        piece.current.pos.y--;
        playerDrop();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaying, gameOver, isPaused, playerMove, playerDrop, playerRotate, collide]);

  useEffect(() => {
    if (!isPlaying || gameOver || isPaused) return;
    if (!piece.current) {
      piece.current = getNextPiece();
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    canvas.width = COLS * BLOCK_SIZE;
    canvas.height = ROWS * BLOCK_SIZE;

    const drawMatrix = (matrix, offset) => {
      matrix.forEach((row, y) => {
        row.forEach((value, x) => {
          if (value !== 0) {
            ctx.fillStyle = COLORS[value];
            ctx.shadowBlur = 10;
            ctx.shadowColor = COLORS[value];
            ctx.fillRect((x + offset.x) * BLOCK_SIZE, (y + offset.y) * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
            
            ctx.shadowBlur = 0;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
            ctx.fillRect((x + offset.x) * BLOCK_SIZE + 2, (y + offset.y) * BLOCK_SIZE + 2, BLOCK_SIZE - 4, BLOCK_SIZE - 4);
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.strokeRect((x + offset.x) * BLOCK_SIZE, (y + offset.y) * BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
          }
        });
      });
    };

    const draw = () => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = 'rgba(34, 197, 94, 0.05)';
      for(let i=0; i<COLS; i++){
        for(let j=0; j<ROWS; j++){
           ctx.strokeRect(i*BLOCK_SIZE, j*BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
        }
      }

      drawMatrix(board.current, { x: 0, y: 0 });
      if (piece.current) {
        drawMatrix(piece.current.matrix, piece.current.pos);
      }
    };

    const update = (time = 0) => {
      const deltaTime = time - lastTime.current;
      if (deltaTime > dropInterval.current) {
        playerDrop();
        lastTime.current = time;
      }
      draw();
      reqRef.current = requestAnimationFrame(update);
    };

    lastTime.current = performance.now();
    reqRef.current = requestAnimationFrame(update);

    return () => cancelAnimationFrame(reqRef.current);
  }, [isPlaying, gameOver, isPaused, playerDrop, getNextPiece]);

  const resetGame = () => {
    board.current = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    nextPiecesRef.current = [generatePiece(), generatePiece(), generatePiece()];
    piece.current = getNextPiece();
    scoreRef.current = 0;
    setScore(0);
    setGameOver(false);
    setIsPlaying(true);
    dropInterval.current = 600;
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
          <h2 style={{ fontSize: '3.5vh', margin: 0, textShadow: '0 0 10px rgba(34,197,94,0.5)' }}>Blok Oyunu</h2>
        </div>
        
        <div style={{ display: 'flex', gap: '4vh', justifyContent: 'center', height: '80vh' }}>
          
          {/* OYUN ALANI */}
          <div className="canvas-wrapper" style={{ height: '100%', aspectRatio: '10 / 20', width: 'auto', flexShrink: 0, border: '3px solid var(--primary-green)', boxShadow: '0 0 30px rgba(34,197,94,0.3)', position: 'relative' }}>
            <canvas ref={canvasRef} className="mini-game-canvas" style={{ width: '100%', height: '100%', display: 'block' }}></canvas>
            
            {gameOver && (
              <div className="game-status-overlay" style={{ background: 'rgba(15, 23, 42, 0.9)' }}>
                <h3 className="game-over-text" style={{ fontSize: '4.5vh' }}>Oyun Bitti</h3>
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
              <div style={{ fontSize: '5vh', color: 'var(--primary-green)', fontWeight: '900', textShadow: '0 0 10px rgba(34,197,94,0.3)' }}>{score}</div>
            </div>

            {/* SONRAKİ BLOKLAR */}
            <div style={{ background: 'var(--bg-sidebar)', padding: '2vh', borderRadius: '12px', border: '1px solid var(--dark-navy)' }}>
              <div style={{ fontSize: '1.8vh', color: '#94a3b8', fontWeight: 'bold', marginBottom: '1.5vh', textAlign: 'center' }}>SONRAKİ</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2vh', alignItems: 'center' }}>
                {nextQueue.map((p, idx) => (
                  <NextPiecePreview key={idx} matrix={p.matrix} colorId={p.colorId} />
                ))}
              </div>
            </div>

            <div style={{ background: 'var(--bg-sidebar)', padding: '2vh', borderRadius: '12px', border: '1px solid var(--dark-navy)' }}>
              <div style={{ fontSize: '1.8vh', color: '#94a3b8', fontWeight: 'bold', marginBottom: '1vh' }}>KONTROLLER</div>
              <div style={{ fontSize: '1.5vh', color: '#cbd5e1', lineHeight: '2' }}>
                <div><strong>←/A</strong> Sola Kaydır</div>
                <div><strong>→/D</strong> Sağa Kaydır</div>
                <div><strong>↑/W</strong> Döndür</div>
                <div><strong>↓/S</strong> Aşağı İndir</div>
                <div><strong>Boşluk</strong> Anında Düşür</div>
              </div>
            </div>

            <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '1.5vh' }}>
              <button 
                onClick={() => setIsPaused(!isPaused)} 
                className="game-btn" 
                style={{ background: isPaused ? 'var(--primary-green)' : '#475569', color: 'white', fontSize: '2vh', padding: '1.5vh' }}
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

export default MiniGame;
