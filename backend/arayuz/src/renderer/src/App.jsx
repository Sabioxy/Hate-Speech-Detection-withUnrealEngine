import React, { useState, useEffect, useRef, Suspense } from 'react'
import { motion, AnimatePresence } from 'framer-motion';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis } from 'recharts';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial, Sphere, PerspectiveCamera, TorusKnot, MeshTransmissionMaterial, Sparkles } from '@react-three/drei';

const landingContainerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.2, delayChildren: 0.1 }
  }
};

const landingItemVariants = {
  hidden: { opacity: 0, y: 20, filter: 'blur(12px)' },
  show: {
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: 1.5, ease: [0.16, 1, 0.3, 1] }
  }
};
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import MiniGame from './components/MiniGame';
import GameSelector from './components/GameSelector';
import CyberSnake from './components/CyberSnake';
import CyberMemory from './components/CyberMemory';
import FlappyPasha from './components/FlappyPasha';

// --- SES EFEKTLERİ YARDIMCISI (OTOMATİK BOŞLUK KIRPMA ÖZELLİKLİ) ---
const soundCache = {};
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
const globalGain = audioCtx.createGain();
globalGain.gain.value = 0.05;
globalGain.connect(audioCtx.destination);

const playSound = async (fileName) => {
  try {
    // Tarayıcı ses motorunu aktif et (ilk etkileşim için)
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }

    // Eğer ses zaten analiz edildiyse hafızadan çal
    if (soundCache[fileName]) {
      const { buffer, offset } = soundCache[fileName];
      const source = audioCtx.createBufferSource();
      source.buffer = buffer;
      source.connect(globalGain);
      source.start(0, offset);
      return;
    }

    // Yeni sesi yükle ve analiz et
    const response = await fetch(fileName);
    const arrayBuffer = await response.arrayBuffer();
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);

    // Dalga formunu tara ve ilk sesli anı bul (Sessizlik eşiği: 0.01)
    const channelData = audioBuffer.getChannelData(0);
    let startOffset = 0;
    const threshold = 0.01;
    for (let i = 0; i < channelData.length; i++) {
      if (Math.abs(channelData[i]) > threshold) {
        startOffset = i / audioBuffer.sampleRate;
        break;
      }
    }

    // Analiz sonucunu kaydet
    soundCache[fileName] = { buffer: audioBuffer, offset: startOffset };

    // Çal
    const source = audioCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(globalGain);
    source.start(0, startOffset);
  } catch (err) {
    // Hata durumunda veya tarayıcı kısıtlamasında klasik yönteme dön
    console.log("Smart sound play error, falling back:", err);
    const audio = new Audio(fileName);
    audio.volume = 0.25;
    audio.play().catch(() => { });
  }
};

function CyberParticles({ count = 4000, scrollProgressRef, isJumpingRef }) {
  const points = useRef();
  const groupRef = useRef();

  const particles = React.useMemo(() => {
    const temp = [];
    for (let i = 0; i < count; i++) {
      const x = THREE.MathUtils.randFloatSpread(40);
      const y = THREE.MathUtils.randFloatSpread(40);
      const z = THREE.MathUtils.randFloatSpread(40);
      temp.push(x, y, z);
    }
    return new Float32Array(temp);
  }, [count]);

  useFrame((state) => {
    if (groupRef.current) {
      const sp = scrollProgressRef.current;

      // PAGE 1 BASE (Progress ~ 0) - Always present but subtle
      let baseOpacity = 0;
      if (sp < 0.3) {
        baseOpacity = 0.35 * (1 - sp / 0.3); // Increased from 0.22 to 0.35
      }

      // PAGE 2 DUST (Progress ~ 0.5) - Comes from Right
      let targetX2 = 25;
      let opacity2 = 0;
      if (sp > 0.1 && sp < 0.9 && !isJumpingRef?.current) {
        const t = Math.max(0, 1 - Math.abs(sp - 0.5) * 4);
        targetX2 = THREE.MathUtils.lerp(15, 0, t);
        opacity2 = t * 0.4;
      }

      // PAGE 3 DUST (Progress ~ 1.0) - Comes from Left
      let targetX3 = -25;
      let opacity3 = 0;
      if (sp > 0.7) {
        const t = (sp - 0.7) / 0.3;
        targetX3 = THREE.MathUtils.lerp(-15, 0, t);
        opacity3 = t * 0.4;
      }

      // Final Blending
      let activeX = 0;
      let activeOpacity = Math.max(0.28, baseOpacity); // Increased from 0.18 to 0.28

      if (sp > 0.2 && sp <= 0.75) {
        activeX = targetX2;
        activeOpacity = Math.max(activeOpacity, opacity2);
      } else if (sp > 0.75) {
        activeX = targetX3;
        activeOpacity = Math.max(activeOpacity, opacity3);
      }

      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, activeX, 0.05);
      if (points.current.material) {
        points.current.material.opacity = THREE.MathUtils.lerp(points.current.material.opacity, activeOpacity, 0.05);
      }

      points.current.rotation.y += 0.001;
      points.current.rotation.x += 0.0005;
    }
  });

  return (
    <group ref={groupRef}>
      <points ref={points}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={particles.length / 3}
            array={particles}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.08}
          color="#22c55e"
          transparent
          opacity={0}
          sizeAttenuation
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}

// 3D MASCOT BILESENI (SHAPE-SHIFTING MULTI-MODEL)
function PashaMascot3D({ scrollProgressRef, isJumpingRef }) {
  const groupRef = useRef();
  const smoothProgress = useRef(0);

  // Model Refs
  const model1Ref = useRef();
  const model2Ref = useRef();
  const model3Ref = useRef();
  const distortRef = useRef();

  useFrame((state, delta) => {
    if (groupRef.current) {
      const time = state.clock.getElapsedTime();
      // Interpolate the scroll progress for much smoother movement
      // Changed from 0.05 to 0.012 to make the morphing animation slower and more cinematic
      smoothProgress.current = THREE.MathUtils.lerp(smoothProgress.current, scrollProgressRef.current, 0.012);
      const sp = smoothProgress.current;

      // 1. POSITIONING (Smooth drift)
      const targetX = -3.5 * Math.cos(sp * Math.PI * 2);
      const targetY = Math.sin(time * 0.8) * 0.4;
      const targetZ = Math.sin(sp * Math.PI) * 1.5;

      const smoothing = 0.04;
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, targetX, smoothing);
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetY, smoothing);
      groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z || 0, targetZ, smoothing);

      // 2. WEIGHT CALCULATIONS (Which model is active?)
      let w1, w2, w3;
      if (isJumpingRef?.current) {
        w1 = Math.max(0, 1 - sp);
        w2 = 0;
        w3 = Math.max(0, sp);
      } else {
        w1 = Math.max(0, 1 - Math.abs(sp - 0) * 2.5);
        w2 = Math.max(0, 1 - Math.abs(sp - 0.5) * 2.5);
        w3 = Math.max(0, 1 - Math.abs(sp - 1.0) * 2.5);
      }

      // 3. SPIN BURST EFFECT (Rapid rotation during transitions)
      const transitionIntensity = Math.max(0, 1 - (w1 + w2 + w3));
      groupRef.current.rotation.y += delta * 0.5 + (transitionIntensity * delta * 15);
      groupRef.current.rotation.z += delta * 0.2 + (transitionIntensity * delta * 8);

      // 4. APPLY WEIGHTS TO SCALES AND OPACITIES
      if (model1Ref.current) {
        model1Ref.current.scale.setScalar(THREE.MathUtils.lerp(0.001, 1.2, w1));
        model1Ref.current.visible = w1 > 0.01;
      }
      if (model2Ref.current) {
        model2Ref.current.scale.setScalar(THREE.MathUtils.lerp(0.001, 1.2, w2));
        model2Ref.current.visible = w2 > 0.01;
      }
      if (model3Ref.current) {
        model3Ref.current.scale.setScalar(THREE.MathUtils.lerp(0.001, 1.2, w3));
        model3Ref.current.visible = w3 > 0.01;
        if (distortRef.current) {
          distortRef.current.distort = 0.4 + Math.sin(time * 3) * 0.2;
        }
      }
    }
  });

  return (
    <group ref={groupRef}>
      {/* MODEL 1: "The Core" (Eski Saturn Modeli - Yesil Tonlari) */}
      <group ref={model1Ref}>
        <mesh>
          <sphereGeometry args={[0.55, 32, 32]} />
          <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={1.5} toneMapped={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.85, 64, 64]} />
          <MeshTransmissionMaterial backside samples={4} thickness={0.5} chromaticAberration={0.05} distortion={0.2} color="#ecfdf5" resolution={1024} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2, 0.04, 32, 100]} />
          <meshPhysicalMaterial color="#0a0410" metalness={0.9} roughness={0.1} clearcoat={1} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.94, 0.015, 16, 100]} />
          <meshBasicMaterial color="#22c55e" toneMapped={false} />
        </mesh>
        <mesh rotation={[0, Math.PI / 4, Math.PI / 2]}>
          <torusGeometry args={[2.4, 0.015, 16, 100]} />
          <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={1.5} toneMapped={false} transparent opacity={0.4} />
        </mesh>
        <mesh rotation={[Math.PI / 3, 0, 0]}>
          <torusGeometry args={[1.6, 0.005, 16, 100]} />
          <meshBasicMaterial color="#4ade80" transparent opacity={0.6} />
        </mesh>
      </group>

      {/* MODEL 2: "The Transparent Nexus" (Maksimum Şeffaflık) */}
      <group ref={model2Ref}>
        {/* Completely transparent glass shell with slightly higher presence */}
        <mesh>
          <octahedronGeometry args={[0.9, 0]} />
          <MeshTransmissionMaterial backside samples={4} thickness={0.6} chromaticAberration={0.2} distortion={0.05} color="#fdf4ff" transmission={0.8} opacity={0.7} transparent resolution={1024} />
        </mesh>

        {/* Glowing inner core that shines through the glass */}
        <mesh>
          <octahedronGeometry args={[0.35, 0]} />
          <meshStandardMaterial color="#f472b6" emissive="#d8b4fe" emissiveIntensity={1.8} toneMapped={false} />
        </mesh>

        {/* Subtle inner skeleton */}
        <mesh>
          <octahedronGeometry args={[0.88, 0]} />
          <meshBasicMaterial color="#f3e8ff" wireframe transparent opacity={0.4} toneMapped={false} />
        </mesh>

        {/* Orbit 1 - Pink */}
        <mesh rotation={[Math.PI / 2, Math.PI / 4, 0]}>
          <torusGeometry args={[1.3, 0.008, 16, 100]} />
          <meshBasicMaterial color="#f472b6" transparent opacity={0.7} toneMapped={false} />
        </mesh>

        {/* Orbit 2 - Purple */}
        <mesh rotation={[0, Math.PI / 3, Math.PI / 6]}>
          <torusGeometry args={[1.6, 0.008, 16, 100]} />
          <meshBasicMaterial color="#c084fc" transparent opacity={0.7} toneMapped={false} />
        </mesh>

        {/* Orbit 3 - Green */}
        <mesh rotation={[Math.PI / 4, 0, Math.PI / 2]}>
          <torusGeometry args={[1.9, 0.008, 16, 100]} />
          <meshBasicMaterial color="#34d399" transparent opacity={0.6} toneMapped={false} />
        </mesh>
      </group>

      {/* MODEL 3: "The Nebula" (Kristal Icosahedron - Mor/Yesil) */}
      <group ref={model3Ref}>
        <mesh>
          <icosahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#a855f7" emissive="#a855f7" emissiveIntensity={0.35} wireframe />
        </mesh>
        <mesh>
          <icosahedronGeometry args={[0.7, 0]} />
          <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.25} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.5, 0.02, 16, 100]} />
          <meshBasicMaterial color="#a855f7" transparent opacity={0.35} />
        </mesh>
        <mesh rotation={[Math.PI / 2.5, Math.PI / 4, 0]}>
          <torusGeometry args={[1.7, 0.01, 16, 100]} />
          <meshBasicMaterial color="#4ade80" transparent opacity={0.35} />
        </mesh>
      </group>

      <pointLight position={[0, 0, 0]} intensity={2} distance={6} color="#ffffff" />
    </group>
  );
}


// --- NEW: CYBER REVEAL EFFECT (Glitchy materialization then subtle pulsing glitches) ---
function ScrambleText({ text, delay = 0, duration = 0.6 }) {
  const [visibleChars, setVisibleChars] = useState(0);
  const [flicker, setFlicker] = useState(false);
  const [glitchIdx, setGlitchIdx] = useState(-1);

  useEffect(() => {
    let current = 0;
    const total = text.length;
    const stepTime = (duration * 1000) / total;

    // INITIAL REVEAL
    const startTimer = setTimeout(() => {
      const interval = setInterval(() => {
        current++;
        setVisibleChars(current);
        setFlicker(true);
        setTimeout(() => setFlicker(false), 50);

        if (current >= total) {
          clearInterval(interval);
          startGlitchLoop();
        }
      }, stepTime);
      return () => clearInterval(interval);
    }, delay * 1000);

    const startGlitchLoop = () => {
      const nextGlitch = () => {
        const nextDelay = 3000 + Math.random() * 3000;
        setTimeout(() => {
          setFlicker(true);
          setGlitchIdx(Math.floor(Math.random() * text.length));
          setTimeout(() => {
            setFlicker(false);
            setGlitchIdx(-1);
            nextGlitch();
          }, 150);
        }, nextDelay);
      };
      nextGlitch();
    };

    return () => clearTimeout(startTimer);
  }, [text, delay, duration]);

  // WRAP WORDS TO PREVENT BREAKING
  const words = text.split(' ');
  let charCounter = 0;

  return (
    <span className={`cyber-reveal ${flicker ? 'glitch-flicker' : ''}`}>
      {words.map((word, wordIdx) => {
        const wordChars = word.split('');
        const wordElement = (
          <span key={wordIdx} style={{ whiteSpace: 'nowrap', display: 'inline-block' }}>
            {wordChars.map((char, i) => {
              const globalIdx = charCounter + i;
              return (
                <span
                  key={globalIdx}
                  style={{
                    opacity: globalIdx < visibleChars ? 1 : 0,
                    transition: 'opacity 0.2s ease-out',
                    display: 'inline-block',
                    paddingBottom: '0.15em',
                    marginBottom: '-0.15em',
                    transform: (globalIdx === glitchIdx || (globalIdx === visibleChars - 1 && visibleChars < text.length)) && flicker
                      ? `translate(${Math.random() * 4 - 2}px, ${Math.random() * 2 - 1}px)`
                      : 'none',
                    color: globalIdx === glitchIdx ? 'var(--primary-green)' : 'inherit',
                    filter: globalIdx === glitchIdx ? 'brightness(1.5) blur(0.5px)' : 'none'
                  }}
                >
                  {char}
                </span>
              );
            })}
            {wordIdx < words.length - 1 && <span style={{ display: 'inline-block' }}>&nbsp;</span>}
          </span>
        );
        charCounter += word.length + 1;
        return wordElement;
      })}
    </span>
  );
}

// --- NEW: HUD OVERLAY ---
function HUDOverlay() {
  return (
    <div className="hud-overlay">
      <div className="hud-corner tl" />
      <div className="hud-corner tr" />
      <div className="hud-corner bl" />
      <div className="hud-corner br" />
      <div className="hud-scanner" />
      <div className="hud-status-bar">
        <span><span className="fui-label">SYS</span> <ScrambleText text="ONLINE" delay={2} duration={1} /></span>
        <span><span className="fui-label">MEM</span> <ScrambleText text="STABLE" delay={2.5} duration={1} /></span>
        <span><span className="fui-label">AI</span> <ScrambleText text="BERT_V2_ACTIVE" delay={3} duration={1} /></span>
      </div>
    </div>
  );
}

// --- NEW: DOT NAVIGATION ---
function DotNavigation({ activeSection, onDotClick }) {
  return (
    <div className="dot-nav">
      {[0, 1, 2].map(i => (
        <div
          key={i}
          className={`dot-nav-item ${activeSection === i ? 'active' : ''}`}
          onClick={() => onDotClick(i)}
          title={`Bölüm ${i + 1}`}
        />
      ))}
    </div>
  );
}

// --- NEW: 3D FLOATING HUD ELEMENTS ---
function FloatingHUD() {
  const group = useRef();
  useFrame((state) => {
    if (group.current) {
      group.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.5) * 0.2;
      group.current.position.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.1;
    }
  });

  return (
    <group ref={group}>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -2]}>
        <torusGeometry args={[4, 0.01, 16, 100]} />
        <meshBasicMaterial color="#22c55e" transparent opacity={0.1} />
      </mesh>
      <group position={[0, 0, 2]}>
        <mesh position={[-3, 2, 0]}>
          <boxGeometry args={[0.5, 0.02, 0.02]} />
          <meshBasicMaterial color="#22c55e" transparent opacity={0.3} />
        </mesh>
        <mesh position={[-3.24, 1.76, 0]} rotation={[0, 0, Math.PI / 2]}>
          <boxGeometry args={[0.5, 0.02, 0.02]} />
          <meshBasicMaterial color="#22c55e" transparent opacity={0.3} />
        </mesh>
      </group>
    </group>
  );
}


// --- MATRIX ARKA PLAN BİLEŞENİ ---
function MatrixBackground({ paused = false }) {
  const canvasRef = useRef(null);
  const pausedRef = useRef(paused);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const characters = "01ABCDEFGHIJKLMNOPQRSTUVWXYZｦｱｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ";
    const fontSize = 14;
    const columns = Math.floor(width / fontSize);
    // Başlangıçta hepsinin aynı anda akmaması için rastgele pozisyonlar veriyoruz
    const drops = new Array(columns).fill(0).map(() => Math.random() * (height / fontSize));

    const draw = () => {
      // Çok şeffaf siyah temizleme (iz bırakması için) - 0.015 -> 0.05 (Daha hızlı temizleme, daha az karmaşa)
      ctx.fillStyle = "rgba(0, 0, 0, 0.05)";
      ctx.fillRect(0, 0, width, height);

      // Hafif şeffaf yeşil karakterler
      ctx.font = fontSize + "px monospace";

      for (let i = 0; i < drops.length; i++) {
        const text = characters.charAt(Math.floor(Math.random() * characters.length));

        // Parlak kafa karakteri (Bright Head) - 0.8 -> 0.3 (Daha az parlak)
        ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
        ctx.fillText(text, i * fontSize, drops[i] * fontSize);

        // Takip eden normal yeşil karakterler - 0.95 -> 0.35 (Daha az belirgin)
        ctx.fillStyle = "rgba(34, 197, 94, 0.35)";
        ctx.fillText(text, i * fontSize, (drops[i] - 1) * fontSize);

        if (drops[i] * fontSize > height && Math.random() > 0.975) {
          drops[i] = 0;
        }
        drops[i]++;
      }
    };

    let animationId;
    let lastTime = 0;
    const renderLoop = (time) => {
      if (!pausedRef.current) {
        if (time - lastTime >= 33) {
          draw();
          lastTime = time;
        }
      }
      animationId = requestAnimationFrame(renderLoop);
    };
    animationId = requestAnimationFrame(renderLoop);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      const newColumns = Math.floor(width / fontSize);
      if (newColumns !== drops.length) {
        drops.length = newColumns;
        drops.fill(1);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return <canvas ref={canvasRef} className="matrix-canvas" />;
}

// --- NEW: CUSTOM CYBER CURSOR ---
function CustomCursor({ userRole, selectedAiModel, handleModelChange }) {
  const cursorRef = useRef(null);
  const coordsRef = useRef({ x: null, y: null });
  const [isHovering, setIsHovering] = useState(false);
  const [isMouseDown, setIsMouseDown] = useState(false);

  useEffect(() => {
    let animationFrameId;
    let targetX = -100;
    let targetY = -100;

    const updatePosition = () => {
      if (cursorRef.current) {
        cursorRef.current.style.left = `${targetX}px`;
        cursorRef.current.style.top = `${targetY}px`;
      }
      if (coordsRef.current.x && coordsRef.current.y) {
        coordsRef.current.x.textContent = targetX;
        coordsRef.current.y.textContent = targetY;
      }
    };

    const handleMouseMove = (e) => {
      targetX = Math.round(e.clientX);
      targetY = Math.round(e.clientY);
      if (!animationFrameId) {
        animationFrameId = requestAnimationFrame(() => {
          updatePosition();
          animationFrameId = null;
        });
      }
    };

    const handleMouseOver = (e) => {
      const clickable = e.target.closest('button, a, .win-btn, .sugg-card-v2, .chat-item, .stat-card, .model-btn');
      setIsHovering(!!clickable);
    };

    const handleMouseDown = () => setIsMouseDown(true);
    const handleMouseUp = () => setIsMouseDown(false);

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mouseover', handleMouseOver);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseover', handleMouseOver);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <>
      <div
        ref={cursorRef}
        className={`custom-cursor ${isHovering ? 'hovering' : ''} ${isMouseDown ? 'active' : ''}`}
        style={{ left: '-100px', top: '-100px' }}
      >
        <div className="cursor-dot" />
        <div className="cursor-ring" />
        <div className="cursor-frame" />
        <div className="cursor-scanner" />
      </div>

      <div className={`cursor-hud-fixed ${isHovering ? 'hovering' : ''}`}>
        {userRole === 'parent' && (
          <div className="hud-model-selector animate-fade-in">
            <div className="model-selector-toggle">
              <button
                className={`model-btn ${selectedAiModel === 'groq' ? 'active' : ''}`}
                onClick={() => handleModelChange('groq')}
              >
                GROQ
              </button>
              <button
                className={`model-btn ${selectedAiModel === 'gemini' ? 'active' : ''}`}
                onClick={() => handleModelChange('gemini')}
              >
                GEMINI
              </button>
              <div className={`model-selection-glow ${selectedAiModel}`} />
            </div>
          </div>
        )}

        <div className="cursor-coords">
          <span className="hud-label">LOC_X</span>
          <span className="hud-value" ref={el => coordsRef.current.x = el}>0</span>
          <span className="hud-label">LOC_Y</span>
          <span className="hud-value" ref={el => coordsRef.current.y = el}>0</span>
        </div>
        <div className="cursor-tag">
          <div className="tag-pulse" />
          <span>{isHovering ? 'TARGET_LOCKED' : 'SYS_STABLE'}</span>
        </div>
      </div>
    </>
  );
}

// --- NEW: MOUSE FOLLOW GLOW (Landing Page Only) ---
function MouseFollowGlow() {
  const glowRef = useRef(null);

  useEffect(() => {
    let animationFrameId;
    let targetX = -1000;
    let targetY = -1000;

    const updatePosition = () => {
      if (glowRef.current) {
        glowRef.current.style.left = `${targetX}px`;
        glowRef.current.style.top = `${targetY}px`;
      }
    };

    const handleMouseMove = (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!animationFrameId) {
        animationFrameId = requestAnimationFrame(() => {
          updatePosition();
          animationFrameId = null;
        });
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div
      ref={glowRef}
      className="mouse-follow-glow"
      style={{ left: '-1000px', top: '-1000px' }}
    />
  );
}

function App() {
  const pageVariants = {
    initial: { opacity: 0, y: 15 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -15 },
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] }
  };

  const [chats, setChats] = useState([])
  const [activeChatId, setActiveChatId] = useState(null)
  const [messages, setMessages] = useState([])
  const [isLaunching, setIsLaunching] = useState(false)
  const chatWindowRef = useRef(null)
  const landingRef = useRef(null)
  const scrollProgressRef = useRef(0)
  const isJumpingRef = useRef(false)
  const jumpTimeoutRef = useRef(null)
  const [activeSection, setActiveSection] = useState(0)
  const lastScrolledChatId = useRef(null);
  const initialLoadChatIdRef = useRef(null);
  const loadedMessagesChatIdRef = useRef(null);

  const [activeLoginOverlay, setActiveLoginOverlay] = useState(null);

  const [showAnalysis, setShowAnalysis] = useState(false);
  const [userRole, setUserRole] = useState(null);

  // GİRİŞ: Tanıtım videosu sayfası
  const [showIntroVideo, setShowIntroVideo] = useState(false);
  const [pinTarget, setPinTarget] = useState(null);

  // ŞİFRE (PIN) STATE'LERİ
  const [pinMode, setPinMode] = useState(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // YENİ: GERÇEK VERİ HAFIZASI
  const [stats, setStats] = useState({ total: 0, hate: 0, clean: 0, chartData: [], emotionData: [] });
  const [hateSpeechChats, setHateSpeechChats] = useState([]);
  const [showHateSpeechModal, setShowHateSpeechModal] = useState(false);
  const [targetHateMessageIdx, setTargetHateMessageIdx] = useState(null);
  const [selectedAiModel, setSelectedAiModel] = useState('groq');

  const [activeGame, setActiveGame] = useState(null); // null, 'selector', 'tetris', 'shooter'
  const [handledGameMessages, setHandledGameMessages] = useState(new Set());

  useEffect(() => {
    window.electron.ipcRenderer.invoke('get-ai-model').then(model => {
      if (model) setSelectedAiModel(model);
    });
  }, []);

  const handleModelChange = (model) => {
    setSelectedAiModel(model);
    window.electron.ipcRenderer.send('set-ai-model', model);
    playSound('buton-sesi.mp3');
  };

  // --- SES EFEKTLERİ VE GLOBAL ETKİLEŞİMLER ---
  useEffect(() => {
    const handleGlobalClick = (e) => {
      const target = e.target.closest('button, .win-btn, .sugg-card-v2, .chat-item, .stat-card');
      if (target) {
        if (target.classList.contains('delete-btn') || target.closest('.delete-btn')) {
          playSound('delete-button.mp3');
        } else {
          playSound('buton-sesi.mp3');
        }
      }
    };

    let lastHoveredElement = null;
    const handleGlobalMouseOver = (e) => {
      const target = e.target.closest('button, .win-btn, .sugg-card-v2, .chat-item, .stat-card');
      if (target && target !== lastHoveredElement) {
        playSound('hover-effect.mp3');
      }
      lastHoveredElement = target;
    };

    document.addEventListener('click', handleGlobalClick);
    document.addEventListener('mouseover', handleGlobalMouseOver);
    return () => {
      document.removeEventListener('click', handleGlobalClick);
      document.removeEventListener('mouseover', handleGlobalMouseOver);
    };
  }, []);

  // --- ESCAPE TUŞU İLE NAVİGASYON ---
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        // Eğer pin giriş modundaysak esc pencereyi kapatsın
        if (pinMode) {
          setPinMode(null);
          setPinInput('');
          setPinError('');
          return;
        }
        // Eğer nefret söylemi modalı açıksa esc onu kapatsın
        if (showHateSpeechModal) {
          setShowHateSpeechModal(false);
          return;
        }
        // Eğer tanıtım videosu açıksa esc onu kapatsın
        if (showIntroVideo) {
          setShowIntroVideo(false);
          return;
        }

        // Eğer oyun menüsü veya bir oyun açıksa, esc hiçbir şey yapmasın
        if (activeGame) {
          return;
        }

        if (!userRole) return;

        if (messages.length > 0 || showAnalysis) {
          // Sohbet açıksa veya analizdeyse yeni sohbet (hoşgeldin ekranı) aç
          handleNewChat();
        } else {
          // Zaten mesaj yoksa (yeni sohbet ekranındaysak) landing sayfasına dön
          handleLogout();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [userRole, messages.length, showAnalysis, pinMode, showHateSpeechModal, showIntroVideo, activeGame]);

  useEffect(() => { if (userRole) loadChats(); }, [userRole]);

  useEffect(() => {
    let interval;
    if (activeChatId) {
      initialLoadChatIdRef.current = activeChatId;
      window.electron.ipcRenderer.send('set-active-chat', activeChatId);
      fetchMessages(activeChatId)
      interval = setInterval(() => { fetchMessages(activeChatId); loadChats(); }, 500)
    }
    return () => clearInterval(interval)
  }, [activeChatId])

  useEffect(() => {
    if (targetHateMessageIdx === 'first-hate' && messages.length > 0) {
      const idx = messages.findIndex(msg => {
        if (msg.role !== 'assistant') return false;
        const parts = msg.content.split('|||');
        return parts.length >= 3 && parts[2].trim().toLowerCase() === 'evet';
      });
      if (idx !== -1) {
        setTimeout(() => {
          const msgElements = chatWindowRef.current.querySelectorAll('.message-row');
          if (msgElements[idx]) {
            msgElements[idx].scrollIntoView({ behavior: 'smooth', block: 'center' });
            msgElements[idx].classList.add('highlight-hate');
            setTimeout(() => msgElements[idx].classList.remove('highlight-hate'), 4000);
          }
        }, 300);
      }
      setTargetHateMessageIdx(null);
    } else if (chatWindowRef.current) {
      const container = chatWindowRef.current;
      // Kullanıcı en alta yakın mı? (150px tolerans)
      const isAtBottom = container.scrollHeight - container.scrollTop <= container.clientHeight + 150;

      // Eğer bu sohbet için henüz ilk kaydırma yapılmadıysa VEYA kullanıcı zaten en aşağıdaysa kaydır
      if (lastScrolledChatId.current !== activeChatId || isAtBottom) {
        // DOM'un güncellenmesi için küçük bir gecikme (özellikle mesajlar yeni yüklendiğinde gerekebilir)
        container.scrollTop = container.scrollHeight;

        // Eğer mesajlar yüklendiyse, bu sohbet için "ilk kaydırma yapıldı" olarak işaretle
        if (messages.length > 0) {
          lastScrolledChatId.current = activeChatId;
        }
      }
    }
  }, [messages, targetHateMessageIdx, activeChatId]);

  useEffect(() => {
    if (messages.length > 0 && loadedMessagesChatIdRef.current === activeChatId) {
      const latestIndex = messages.length - 1;
      const latestMsg = messages[latestIndex];
      const messageKey = `${activeChatId}_${latestIndex}`;

      if (latestMsg.role === 'assistant' && !handledGameMessages.has(messageKey)) {
        if (latestMsg.content.includes('|||')) {
          const parts = latestMsg.content.split('|||');
          if (parts.length >= 6) {
            const gameTrigger = parts[4].trim();
            if (gameTrigger === 'True') {
              setHandledGameMessages(prev => new Set(prev).add(messageKey));
              window.electron.ipcRenderer.invoke('close-avatar');
              setActiveGame('selector');
            }
          }
        }
      }
    }
  }, [messages, handledGameMessages, activeChatId]);

  // YENİ: ANALİZ PANELİ AÇILINCA GERÇEK VERİLERİ ÇEK
  useEffect(() => {
    if (showAnalysis) {
      window.electron.ipcRenderer.invoke('get-analysis-stats').then(data => {
        if (data) setStats(data);
      });
    }
  }, [showAnalysis]);

  const loadChats = async () => {
    const result = await window.electron.ipcRenderer.invoke('get-chats', userRole);
    setChats(prev => {
      const next = result || [];
      if (prev.length !== next.length) return next;
      if (JSON.stringify(prev) !== JSON.stringify(next)) return next;
      return prev;
    });
  };

  const handleDeleteChat = async (id, e) => {
    e.stopPropagation();
    playSound('delete-button.mp3');
    if (userRole === 'child') {
      await window.electron.ipcRenderer.invoke('hide-chat', id);
    } else {
      await window.electron.ipcRenderer.invoke('delete-chat-permanent', id);
    }
    if (activeChatId === id) setActiveChatId(null);
    loadChats();
  };

  const handleHateCardClick = async () => {
    const data = await window.electron.ipcRenderer.invoke('get-hate-speech-chats');
    setHateSpeechChats(data || []);
    setShowHateSpeechModal(true);
  };

  const navigateToHateSpeech = (chatId) => {
    setActiveChatId(chatId);
    setShowAnalysis(false);
    setShowHateSpeechModal(false);
    setTargetHateMessageIdx('first-hate');
  };

  const fetchMessages = async (chatId) => {
    const msgs = await window.electron.ipcRenderer.invoke('get-messages', chatId)
    if (initialLoadChatIdRef.current === chatId) {
      initialLoadChatIdRef.current = null;
      if (msgs && msgs.length > 0) {
        const latestIndex = msgs.length - 1;
        const latestMsg = msgs[latestIndex];
        const messageKey = `${chatId}_${latestIndex}`;
        if (latestMsg.role === 'assistant' && latestMsg.content.includes('|||')) {
          const parts = latestMsg.content.split('|||');
          if (parts.length >= 6 && parts[4].trim() === 'True') {
            setHandledGameMessages(prev => new Set(prev).add(messageKey));
          }
        }
      }
    }
    loadedMessagesChatIdRef.current = chatId;
    setMessages(prev => {
      if (!msgs) return [];
      if (prev.length !== msgs.length) return msgs;
      if (JSON.stringify(prev) !== JSON.stringify(msgs)) return msgs;
      return prev;
    });
  }

  const handleNewChat = async () => {
    setShowAnalysis(false);
    if (chats.length > 0 && chats[0].title === "Yeni Sohbet") {
      setActiveChatId(chats[0].id)
      return
    }
    const newId = await window.electron.ipcRenderer.invoke('create-chat')
    setActiveChatId(newId)
    loadedMessagesChatIdRef.current = newId;
    setMessages([])
    loadChats()
  }

  const handleLaunch = () => {
    playSound('pasa-ile-konus.mp3');
    window.electron.ipcRenderer.send('launch-pasa', activeChatId)
    setIsLaunching(true)
    setTimeout(() => setIsLaunching(false), 15000)
  }

  const handleLandingScroll = () => {
    if (landingRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = landingRef.current;
      const totalScrollable = scrollHeight - clientHeight;
      const progress = totalScrollable > 0 ? scrollTop / totalScrollable : 0;
      scrollProgressRef.current = progress;
      const newSection = Math.round(progress * 2);
      setActiveSection(prev => prev !== newSection ? newSection : prev);
    }
  };

  const handleSuggestionClick = async (text) => {
    playSound('pasa-ile-konus.mp3');
    let targetId = activeChatId;
    if (!targetId) {
      targetId = await window.electron.ipcRenderer.invoke('create-chat');
      setActiveChatId(targetId);
    }
    loadedMessagesChatIdRef.current = targetId;
    setMessages([{ role: 'user', content: text }]);
    window.electron.ipcRenderer.send('set-active-chat', targetId);
    window.electron.ipcRenderer.send('send-text-input', text);
    window.electron.ipcRenderer.send('launch-pasa', targetId);
    setIsLaunching(true);
    setTimeout(() => setIsLaunching(false), 14000);
    loadChats();
  };

  // --- ŞİFRE İŞLEMLERİ ---
  const handleGateClick = async (target) => {
    setPinTarget(target);
    setPinInput('');
    setPinError('');
    const existingPin = await window.electron.ipcRenderer.invoke('check-pin');
    if (existingPin) {
      setPinMode('verify');
    } else {
      setPinMode('setup');
    }
  };

  const handlePinSubmit = async () => {
    if (pinInput.length < 4) {
      setPinError("Şifre en az 4 haneli olmalı!"); return;
    }

    if (pinMode === 'setup' || pinMode === 'change') {
      await window.electron.ipcRenderer.invoke('save-pin', String(pinInput).trim());
      playSound('sifre-basarili.mp3');
      setPinError(''); setPinInput('');
      if (pinMode === 'setup') {
        if (pinTarget === 'introVideo') setShowIntroVideo(true);
        else setUserRole('parent');
      } else {
        alert("Şifre başarıyla değiştirildi!");
      }
      setPinMode(null);
    } else if (pinMode === 'verify') {
      const existingPin = await window.electron.ipcRenderer.invoke('check-pin');
      if (String(pinInput).trim() === String(existingPin).trim()) {
        playSound('sifre-basarili.mp3');
        setPinError(''); setPinInput(''); setPinMode(null);
        if (pinTarget === 'introVideo') setShowIntroVideo(true);
        else setUserRole('parent');
      } else {
        playSound('sifre-yanlis.mp3');
        setPinError("Hatalı şifre! Lütfen tekrar deneyin.");
        setPinInput('');
      }
    }
  };

  const handleLogout = () => {
    playSound('cikis-yap.mp3');
    setUserRole(null);
    setShowAnalysis(false);
    setActiveChatId(null);
    setPinMode(null);
    setPinInput('');
    setPinError('');
    setPinTarget(null);
    scrollProgressRef.current = 0;
    setActiveSection(0);
  };

  const renderAssistantMessage = (content) => {
    if (content.includes('|||')) {
      const parts = content.split('|||');
      let emotion, risk, hate, model, text;
      if (parts.length >= 6) {
        emotion = parts[0].trim();
        risk = parts[1].trim();
        hate = parts[2].trim();
        model = parts[3].trim();
        text = parts.slice(5).join('|||').trim();
      }
      else if (parts.length === 5) {
        emotion = parts[0].trim();
        risk = parts[1].trim();
        hate = parts[2].trim();
        model = parts[3].trim();
        text = parts.slice(4).join('|||').trim();
      }
      else if (parts.length === 4) {
        emotion = parts[0].trim();
        risk = parts[1].trim();
        hate = parts[2].trim();
        text = parts[3].trim();
      }
      else if (parts.length === 3) {
        emotion = parts[0].trim();
        risk = parts[1].trim();
        hate = "Bilinmiyor";
        text = parts.slice(2).join('|||').trim();
      }

      if (emotion) {
        return (
          <>
            <div className="meta-badges">
              <span className="badge badge-emotion">🎭 Duygu: {emotion}</span>
              <span className={`badge badge-risk ${risk}`}>🛡️ Risk: {risk}</span>
              {hate !== "Bilinmiyor" && (<span className={`badge badge-hate ${hate === 'Evet' ? 'tehlike' : ''}`}>🚨 Kötü Söz: {hate}</span>)}
              {model && <span className="badge badge-model">🧠 Beyin: {model}</span>}
            </div>
            <div>{text}</div>
          </>
        )
      }
    }
    return <div>{content.replace(/Nötr|Yok/gi, '').trim()}</div>
  }

  // ========================================================
  // RENDER LOGIC
  // ========================================================
  return (
    <>
      {/* PERSISTENT 3D BACKGROUND (Never unmounts to prevent shader re-compilation lag) */}
      <div
        className="persistent-3d-bg"
        style={{
          position: 'fixed', inset: 0, zIndex: -1, pointerEvents: 'none',
          visibility: !userRole ? 'visible' : 'hidden',
          opacity: !userRole ? 1 : 0,
          transition: 'opacity 0.6s ease-in-out'
        }}
      >
        <MatrixBackground paused={!!userRole} />
        <div className="fixed-mascot-container">
          <Canvas dpr={[1, 2]} frameloop={!userRole ? "always" : "never"}>
            <PerspectiveCamera makeDefault position={[0, 0, 8]} fov={40} />
            <ambientLight intensity={0.2} />
            <pointLight position={[10, 10, 10]} intensity={0.8} color="#ffffff" />
            <pointLight position={[-10, -10, -10]} intensity={1.2} color="#22c55e" />
            <spotLight position={[0, 5, 5]} intensity={1.5} angle={0.4} penumbra={1} castShadow color="#a855f7" />
            <Suspense fallback={null}>
              <CyberParticles count={2500} scrollProgressRef={scrollProgressRef} isJumpingRef={isJumpingRef} />
              <PashaMascot3D scrollProgressRef={scrollProgressRef} isJumpingRef={isJumpingRef} />
              <FloatingHUD />
              <EffectComposer disableNormalPass>
                <Bloom luminanceThreshold={0.5} mipmapBlur intensity={0.25} />
                <Vignette eskil={false} offset={0.1} darkness={1.1} />
              </EffectComposer>
            </Suspense>
          </Canvas>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {!userRole ? (
          <motion.div
            key="landing"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            style={{ width: '100%', height: '100%' }}
          >
            <div className="landing-container" ref={landingRef} onScroll={handleLandingScroll}>
              <MouseFollowGlow />
              <HUDOverlay />
              <DotNavigation
                activeSection={activeSection}
                onDotClick={(idx) => {
                  if (landingRef.current) {
                    if (Math.abs(activeSection - idx) > 1) {
                      isJumpingRef.current = true;
                      if (jumpTimeoutRef.current) clearTimeout(jumpTimeoutRef.current);
                      jumpTimeoutRef.current = setTimeout(() => {
                        isJumpingRef.current = false;
                      }, 1000);
                    }
                    const target = idx * window.innerHeight;
                    landingRef.current.scrollTo({ top: target, behavior: 'smooth' });
                  }
                }}
              />

              {/* CUSTOM ELECTRON TITLEBAR */}
              <div className="titlebar-drag-region">
                <div className="window-controls">
                  <div className="win-btn win-btn-close" onClick={() => window.electron.ipcRenderer.send('window-close')} title="Kapat"></div>
                </div>
              </div>

              {/* SECTION 1: THE VISION */}
              <section className="landing-section">
                <motion.div
                  className="minimal-landing-content"
                >
                  <motion.div className="logo-hero-container" onClick={() => setUserRole('child')} style={{ cursor: 'pointer' }}>
                    <div className="tech-ring outer"></div>
                    <div className="tech-ring inner"></div>
                    <div className="circuit-line v" style={{ top: '-20px', left: '50%' }}></div>
                    <div className="circuit-line h" style={{ bottom: '-20px', width: '160px', left: 'calc(50% - 80px)' }}></div>

                    <div className="logo-cyber-frame">
                      <div className="corner tl"></div>
                      <div className="corner tr"></div>
                      <div className="corner bl"></div>
                      <div className="corner br"></div>
                      <div className="scan-line"></div>
                      <div className="logo-hero-tag top-left">SYS_ID: PASHA_CORE_v2.0</div>
                      <div className="logo-hero-tag top-right">ENCRYPTION: AES_256</div>
                      <div className="logo-hero-tag bottom-left">LINK: SECURE</div>
                      <div className="logo-hero-tag bottom-right">STATUS: NEURAL_LINK_ACTIVE</div>
                    </div>
                    <img src="pasha_logo.png" className="landing-logo" alt="Pasha Logo" />
                  </motion.div>
                  <motion.h1 className="landing-title-3d">
                    <ScrambleText text="Zekanın Yeni Formu" delay={0.1} />
                  </motion.h1>
                  <motion.p className="landing-subtitle-3d">
                    <ScrambleText text="Pasha AI, senin hayal dünyanı anlayan ve seninle birlikte büyüyen yeni nesil bir siber arkadaştır." delay={0.2} duration={1.2} />
                  </motion.p>
                  <motion.button className="landing-btn-3d" onClick={() => setUserRole('child')}>
                    <ScrambleText text="Bağlantı Kur" delay={0.4} duration={0.6} />
                  </motion.button>
                </motion.div>
                <div className="scroll-indicator">
                  <div className="scroll-icon"></div>
                  <span><ScrambleText text="Keşfet" delay={1.5} duration={1} /></span>
                </div>
              </section>

              {/* SECTION 2: PARENTAL CONTROL */}
              <section className="landing-section">
                <motion.div
                  variants={landingContainerVariants}
                  initial="hidden"
                  whileInView="show"
                  viewport={{ once: false, amount: 0.3 }}
                  className="minimal-landing-content"
                >
                  <motion.h1 variants={landingItemVariants} className="landing-title-3d">
                    <ScrambleText text="Güven, Şeffaflıkla Başlar" delay={0.1} />
                  </motion.h1>
                  <motion.p variants={landingItemVariants} className="landing-subtitle-3d">
                    <ScrambleText text="Ebeveyn paneli ile çocuğunuzun dijital gelişimini takip edin, BERT tabanlı analiz raporlarını anlık inceleyin." delay={0.2} duration={1.2} />
                  </motion.p>
                  <motion.button variants={landingItemVariants} className="landing-btn-3d" onClick={() => handleGateClick('parent')}>
                    <ScrambleText text="Analiz Paneli" delay={0.4} duration={1} />
                  </motion.button>
                </motion.div>
                <div className="scroll-indicator">
                  <div className="scroll-icon"></div>
                </div>
              </section>

              {/* SECTION 3: IMMERSIVE VIDEO */}
              <section className="landing-section">
                <motion.div
                  variants={landingContainerVariants}
                  initial="hidden"
                  whileInView="show"
                  viewport={{ once: false, amount: 0.3 }}
                  className="minimal-landing-content"
                >
                  <motion.h1 variants={landingItemVariants} className="landing-title-3d">
                    <ScrambleText text="Vizyonu Keşfedin" delay={0.1} />
                  </motion.h1>
                  <motion.p variants={landingItemVariants} className="landing-subtitle-3d">
                    <ScrambleText text="Yapay zeka devriminin çocuk gelişimindeki rolünü ve siber geleceğimizi kısa filmimizde izleyelim." delay={0.2} duration={1.2} />
                  </motion.p>
                  <motion.div variants={landingItemVariants} className="video-frame-3d video-placeholder" onClick={() => handleGateClick('introVideo')}>
                    <div className="play-button-overlay">
                      <div className="play-icon"></div>
                    </div>
                    <img src="pasha_logo.png" alt="Video Kapak" className="video-poster-placeholder" />
                  </motion.div>
                  <motion.button variants={landingItemVariants} className="landing-btn-3d" onClick={() => handleGateClick('introVideo')}>
                    <span style={{ display: 'inline-block', paddingBottom: '0.1em' }}><ScrambleText text="Videoyu İzle" delay={0.4} duration={1} /></span>
                  </motion.button>
                </motion.div>
              </section>
              {pinMode && (
                <div className="pin-overlay">
                  <div className="pin-modal">
                    <h2>{pinMode === 'setup' ? 'Ebeveyn Şifresi' : 'Ebeveyn Girişi'}</h2>
                    <p>{pinMode === 'setup' ? 'Sistemi ilk kez kullanıyorsunuz. Lütfen bir şifre belirleyin.' : 'Lütfen giriş yapmak için şifrenizi girin.'}</p>
                    <input
                      type="password"
                      placeholder="••••"
                      maxLength={8}
                      value={pinInput}
                      autoFocus
                      onChange={(e) => { setPinInput(e.target.value); setPinError(''); }}
                      onKeyDown={(e) => e.key === 'Enter' && handlePinSubmit()}
                    />
                    {pinError && <div className="pin-error">{pinError}</div>}
                    <div className="pin-buttons">
                      <button className="pin-btn cancel" onClick={() => { setPinMode(null); setPinInput(''); setPinError(''); }}>Vazgeç</button>
                      <button className="pin-btn confirm" onClick={handlePinSubmit}>Doğrula</button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* INTRO VIDEO OVERLAY */}
            <AnimatePresence>
              {showIntroVideo && (
                <motion.div
                  key="intro-video"
                  initial={{ opacity: 0, scale: 1.1 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.1 }}
                  className="intro-video-wrapper"
                  style={{ position: 'fixed', inset: 0, zIndex: 20000 }}
                >
                  <div className="titlebar-drag-region">
                    <div className="window-controls">
                      <div className="win-btn win-btn-close" onClick={() => setShowIntroVideo(false)} title="Kapat"></div>
                    </div>
                  </div>

                  <div className="intro-video-page">
                    <button className="intro-video-back" onClick={() => setShowIntroVideo(false)}>
                      ← Geri Dön
                    </button>

                    <h1 className="intro-video-title">Pasha AI: Geleceğin Vizyonu</h1>
                    <p className="intro-video-subtitle">Yapay zeka ve çocuk gelişiminin siber sentezi.</p>

                    <div className="video-container">
                      <video className="promo-video" controls autoPlay>
                        <source src="proje_sunum.mp4" type="video/mp4" />
                        Tarayıcınız video etiketini desteklemiyor.
                      </video>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

        ) : (
          <motion.div
            key="app"
            variants={pageVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="app-container"
          >

            {pinMode && (
              <div className="pin-overlay">
                <div className="pin-modal">
                  <h2>{pinMode === 'setup' ? 'Ebeveyn Şifresi Oluştur' : pinMode === 'change' ? 'Yeni Şifre Belirle' : 'Ebeveyn Girişi'}</h2>
                  <p>{pinMode === 'setup' ? 'Sisteme ilk kez ebeveyn olarak giriyorsunuz. Lütfen güvenli bir şifre belirleyin.' : pinMode === 'change' ? 'Lütfen yeni ebeveyn şifrenizi girin.' : 'Lütfen ebeveyn şifrenizi girin.'}</p>
                  <input
                    type="password"
                    placeholder="****"
                    value={pinInput}
                    autoFocus
                    onChange={(e) => { setPinInput(e.target.value); setPinError(''); }}
                    onKeyDown={(e) => e.key === 'Enter' && handlePinSubmit()}
                  />
                  {pinError && <div className="pin-error">{pinError}</div>}
                  <div className="pin-buttons">
                    <button className="pin-btn cancel" onClick={() => { setPinMode(null); setPinInput(''); setPinError(''); }}>İptal</button>
                    <button className="pin-btn confirm" onClick={handlePinSubmit}>Onayla</button>
                  </div>
                </div>
              </div>
            )}

            {showHateSpeechModal && (
              <div className="pin-overlay">
                <div className="pin-modal hate-modal animate-fade-in">
                  <div className="hate-modal-header">
                    <h2>🚨 Nefret Söylemi Tespiti</h2>
                    <p>Yapay zeka modelimiz tarafından çocuk için sakıncalı olabilecek ifadeler tespit edildi.</p>
                  </div>
                  <div className="hate-chat-list">
                    {hateSpeechChats.length === 0 ? (
                      <div className="empty-hate">
                        <p>Şu an için tespit edilen bir durum yok. 🎉</p>
                      </div>
                    ) : (
                      hateSpeechChats.map(chat => (
                        <div key={chat.id} className="hate-chat-item" onClick={() => navigateToHateSpeech(chat.id)}>
                          <div className="hate-chat-info">
                            <div className="hate-chat-icon">💬</div>
                            <div className="hate-chat-title">{chat.title}</div>
                          </div>
                          <div className="hate-chat-meta">
                            {chat.hate_count > 1 && <span className="hate-count-badge">{chat.hate_count} mesaj</span>}
                            <span className="go-arrow">→</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="hate-modal-footer">
                    <button className="hate-close-btn" onClick={() => setShowHateSpeechModal(false)}>Kapat</button>
                  </div>
                </div>
              </div>
            )}


            <div className="titlebar-drag-region">
              <div className="window-controls">
                <div className="win-btn win-btn-min" onClick={() => window.electron.ipcRenderer.send('window-minimize')} title="Küçült"></div>
                <div className="win-btn win-btn-max" onClick={() => window.electron.ipcRenderer.send('window-maximize')} title="Tam Ekran"></div>
                <div className="win-btn win-btn-close" onClick={() => window.electron.ipcRenderer.send('window-close')} title="Kapat"></div>
              </div>
            </div>

            <div className="sidebar animate-fade-in">
              {/* LOGO ENTEGRASYONU - SOL MENÜ */}
              <div className="sidebar-logo-container">
                <img src="pasha_logo.png" alt="PashaAI" className="sidebar-logo" />
              </div>

              <button className="new-chat-btn" style={userRole === 'parent' ? { marginBottom: '12px' } : {}} onClick={handleNewChat}>Yeni Sohbet Aç</button>

              <button className="new-chat-btn btn-games" style={{ marginBottom: '12px' }} onClick={() => { window.electron.ipcRenderer.invoke('close-avatar'); setActiveGame('selector'); }}>
                <ScrambleText text="Oyunlar" delay={0.1} />
              </button>

              {userRole === 'parent' && (
                <button className="new-chat-btn" style={{ marginTop: '0', backgroundColor: '#064e3b', borderBottomColor: '#065f46' }} onClick={() => setShowAnalysis(true)}>
                  📊 <ScrambleText text="Analiz Paneli" delay={0.1} />
                </button>
              )}

              <div className="chat-list-title">Geçmiş Maceralar</div>
              <div className="chat-list-scroll">
                {chats.map(chat => (
                  <div key={chat.id} className={`chat-item ${activeChatId === chat.id && !showAnalysis ? 'active' : ''} ${chat.is_hidden === 1 && userRole === 'parent' ? 'is-hidden' : ''}`} onClick={() => { setActiveChatId(chat.id); setShowAnalysis(false); playSound('panel-sohbet.mp3'); }}>
                    <div className="chat-item-title">
                      {chat.is_hidden === 1 && userRole === 'parent' && <span className="hidden-icon">❌</span>}
                      {chat.title}
                    </div>
                    <button className="delete-btn" onClick={(e) => handleDeleteChat(chat.id, e)} title={userRole === 'child' ? "Sohbeti Gizle" : "Kalıcı Olarak Sil"}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                  </div>
                ))}
              </div>

              <div className="sidebar-footer">
                {userRole === 'parent' && (
                  <button className="new-chat-btn btn-change-password" style={{ marginBottom: '10px' }} onClick={() => setPinMode('change')}>
                    ⚙️ Şifre Değiştir
                  </button>
                )}
                <button className="new-chat-btn btn-logout" onClick={handleLogout}>
                  Çıkış Yap
                </button>
              </div>
            </div>

            <div className={`main-content ${(messages.length > 0 || showAnalysis) ? 'chat-active' : ''}`}>
              {!showAnalysis && (
                <AnimatePresence mode="wait">
                  {(messages.length === 0 || (isLaunching && messages.length === 1)) ? (
                    <motion.div
                      key="welcome"
                      variants={pageVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      className="welcome-screen-v2"
                    >
                      <div className="welcome-panel">
                        <div className="welcome-panel-top">
                          <div className="welcome-title" style={{ fontSize: '34px' }}>Ne Öğrenmek İstersin?</div>
                        </div>

                        <AnimatePresence mode="wait">
                          {!isLaunching ? (
                            <motion.div
                              key="suggestions"
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -10 }}
                              transition={{ duration: 0.3 }}
                              style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '48px', alignItems: 'flex-end' }}
                            >
                              <div className="suggestion-grid">
                                <div className="sugg-card-v2" onClick={() => handleSuggestionClick("Gelecek hakkında neler söylemek istersin?")}>
                                  <span className="sugg-icon">🤖</span>
                                  <span className="sugg-text">Geleceği Keşfet!</span>
                                </div>
                                <div className="sugg-card-v2" onClick={() => handleSuggestionClick("Bilimin sınırları hakkında neler söylemek istersin?")}>
                                  <span className="sugg-icon">🌌</span>
                                  <span className="sugg-text">Bilimin Sınırları!</span>
                                </div>
                                <div className="sugg-card-v2" onClick={() => handleSuggestionClick("Yapay zeka hakkında neler söylemek istersin?")}>
                                  <span className="sugg-icon">💻</span>
                                  <span className="sugg-text">Yazılım ve Teknoloji!</span>
                                </div>
                                <div className="sugg-card-v2" onClick={() => handleSuggestionClick("Felsefe hakkında neler söylemek istersin?")}>
                                  <span className="sugg-icon">🧠</span>
                                  <span className="sugg-text">Felsefi Derinlik!</span>
                                </div>
                              </div>

                              <div className="welcome-panel-bottom">
                                <button className="main-action-btn" onClick={handleLaunch} disabled={isLaunching}>
                                  <span className="text">Paşa ile Konuş</span>
                                </button>
                              </div>
                            </motion.div>
                          ) : (
                            <motion.div
                              key="launching"
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -10 }}
                              transition={{ duration: 0.3 }}
                              style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}
                            >
                              <h2 className="loading-title" style={{ fontSize: '28px', textAlign: 'right', marginBottom: '24px' }}>Sistemler Ateşleniyor</h2>
                              <div className="loading-bar-container" style={{ marginLeft: 'auto' }}>
                                <div className="loading-bar-fill"></div>
                              </div>
                              <p className="loading-subtitle" style={{ textAlign: 'right', marginTop: '20px' }}>Yapay zeka nöronları ve Pasha'nın hafızası yükleniyor</p>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="chat"
                      variants={pageVariants}
                      initial="initial"
                      animate="animate"
                      exit="exit"
                      style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}
                    >
                      <div className="chat-window" ref={chatWindowRef}>
                        {messages.map((msg, idx) => (
                          <div key={idx} className={`message-row ${msg.role}`}>
                            <div className="message-bubble">{msg.role === 'assistant' ? renderAssistantMessage(msg.content) : msg.content}</div>
                          </div>
                        ))}
                      </div>
                      <div className="control-bar">
                        <button className="talk-btn" onClick={handleLaunch} disabled={isLaunching}>{isLaunching ? "Bekle Lütfen..." : "Bağlantıyı Yeniden Kur!"}</button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              )}

              {/* LOADING OVERLAY */}
              <AnimatePresence>
                {isLaunching && messages.length > 1 && (
                  <motion.div
                    key="loading"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="loading-screen"
                    style={{ position: 'absolute', inset: 0, zIndex: 15 }}
                  >
                    <h2 className="loading-title">Sistemler Ateşleniyor</h2>
                    <div className="loading-bar-container">
                      <div className="loading-bar-fill"></div>
                    </div>
                    <p className="loading-subtitle">Yapay zeka nöronları ve Pasha'nın hafızası yükleniyor</p>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ANALYSIS OVERLAY */}
              <AnimatePresence>
                {showAnalysis && (
                  <motion.div
                    key="analysis"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="analysis-wrapper"
                    style={{ position: 'absolute', inset: 0, zIndex: 20 }}
                  >
                    <div className="analysis-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <h1 className="analysis-title">Analiz Merkezi</h1>
                        <p className="analysis-subtitle">BERT modelinin tüm sohbetler üzerinden sunduğu anlık veriler.</p>
                      </div>

                      <div className="model-selector-container">
                        <div className="model-selector-label">Yapay Zeka Beyni</div>
                        <div className="model-selector-toggle">
                          <button
                            className={`model-btn ${selectedAiModel === 'groq' ? 'active' : ''}`}
                            onClick={() => handleModelChange('groq')}
                          >
                            Groq (Llama 3)
                          </button>
                          <button
                            className={`model-btn ${selectedAiModel === 'gemini' ? 'active' : ''}`}
                            onClick={() => handleModelChange('gemini')}
                          >
                            Gemini 2.0 Flash
                          </button>
                          <div className={`model-selection-glow ${selectedAiModel}`} />
                        </div>
                      </div>
                    </div>

                    <div className="stats-row">
                      <div className="stat-card">
                        <div className="stat-icon">💬</div>
                        <div className="stat-info">
                          <h3>Çözümlenen Mesaj</h3>
                          <p className="stat-value">{stats.total}</p>
                        </div>
                      </div>
                      <div className="stat-card warning" onClick={handleHateCardClick} style={{ cursor: 'pointer' }} title="Detayları gör">
                        <div className="stat-icon">🚨</div>
                        <div className="stat-info">
                          <h3>Nefret Söylemi</h3>
                          <p className="stat-value">{stats.hate}</p>
                        </div>
                      </div>
                      <div className="stat-card success">
                        <div className="stat-icon">🎯</div>
                        <div className="stat-info">
                          <h3>Sistem Güvenliği</h3>
                          <p className="stat-value">Aktif</p>
                        </div>
                      </div>
                    </div>

                    <div className="charts-row">
                      <div className="chart-container">
                        <h3 className="chart-title">Mesaj Dağılımı</h3>
                        <ResponsiveContainer width="100%" height={280}>
                          <PieChart>
                            <Pie
                              data={[{ name: 'Temiz Mesaj', value: stats.clean }, { name: 'Nefret Söylemi', value: stats.hate }]}
                              innerRadius="65%"
                              outerRadius="85%"
                              paddingAngle={5}
                              dataKey="value"
                            >
                              <Cell fill="#16A34A" />
                              <Cell fill="#DC2626" />
                            </Pie>
                            <Tooltip />
                            <Legend />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="chart-container">
                        <h3 className="chart-title">Genel Duygu Analizi</h3>
                        <ResponsiveContainer width="100%" height={280}>
                          <RadarChart cx="50%" cy="50%" outerRadius="80%" data={stats.emotionData}>
                            <PolarGrid stroke="#334155" />
                            <PolarAngleAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                            <PolarRadiusAxis angle={30} domain={[0, 'auto']} tick={false} axisLine={false} />
                            <Radar
                              name="Duygu Yoğunluğu"
                              dataKey="value"
                              stroke="#3B82F6"
                              fill="#3B82F6"
                              fillOpacity={0.6}
                            />
                            <Tooltip contentStyle={{ backgroundColor: '#1e0a3c', border: '1px solid #3b185f', borderRadius: '8px', color: '#fff' }} />
                          </RadarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {activeGame === 'selector' && <GameSelector onClose={() => setActiveGame(null)} onSelectGame={(game) => setActiveGame(game)} />}
        {activeGame === 'tetris' && <MiniGame onClose={() => setActiveGame('selector')} />}
        {activeGame === 'snake' && <CyberSnake onClose={() => setActiveGame('selector')} />}
        {activeGame === 'memory' && <CyberMemory onClose={() => setActiveGame('selector')} />}
        {activeGame === 'flappy' && <FlappyPasha onClose={() => setActiveGame('selector')} />}
      </AnimatePresence>
      <CustomCursor
        userRole={userRole}
        selectedAiModel={selectedAiModel}
        handleModelChange={handleModelChange}
      />
    </>
  );
}

export default App



