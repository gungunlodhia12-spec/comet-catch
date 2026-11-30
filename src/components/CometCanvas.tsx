import React, { useEffect, useRef } from 'react';
import { soundManager } from '../audio/soundEffects';
import type { FallingItem, FloatingPopup, GameState, Particle, Star } from '../game/types';

interface CometCanvasProps {
  gameState: GameState;
  runId: number;
  touchMoveDir: -1 | 0 | 1;
  onScoreChange: (score: number) => void;
  onShieldsChange: (shields: number) => void;
  onGameOver: (finalScore: number) => void;
}

const LOGICAL_HEIGHT = 600;
const INITIAL_SHIELDS = 3;

function createMeteorVertices(): number[] {
  const count = 7;
  const vertices: number[] = [];
  for (let i = 0; i < count; i++) {
    vertices.push(0.76 + Math.random() * 0.36);
  }
  return vertices;
}

function createInitialStars(width: number): Star[] {
  const stars: Star[] = [];
  for (let i = 0; i < 42; i++) {
    stars.push({
      x: Math.random() * width,
      y: Math.random() * LOGICAL_HEIGHT,
      size: Math.random() < 0.7 ? 1.5 : 2.2,
      alpha: 0.18 + Math.random() * 0.42,
      speed: 10 + Math.random() * 18,
    });
  }
  return stars;
}

export const CometCanvas: React.FC<CometCanvasProps> = ({
  gameState,
  runId,
  touchMoveDir,
  onScoreChange,
  onShieldsChange,
  onGameOver,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const gameStateRef = useRef<GameState>(gameState);
  const touchMoveDirRef = useRef<-1 | 0 | 1>(touchMoveDir);
  const callbacksRef = useRef({ onScoreChange, onShieldsChange, onGameOver });

  gameStateRef.current = gameState;
  touchMoveDirRef.current = touchMoveDir;
  callbacksRef.current = { onScoreChange, onShieldsChange, onGameOver };

  const engineRef = useRef({
    logicalWidth: 800,
    paddleX: 400,
    paddleWidth: 112,
    paddleFlash: 0,
    paddleFlashColor: '#F59E0B',
    shakeTimer: 0,
    score: 0,
    shields: INITIAL_SHIELDS,
    streak: 0,
    spawnTimer: 0.35,
    nextId: 1,
    lastCometX: 400,
    items: [] as FallingItem[],
    particles: [] as Particle[],
    popups: [] as FloatingPopup[],
    stars: createInitialStars(800),
    keys: new Set<string>(),
    pointerActive: false,
    pointerId: null as number | null,
    pointerTargetX: null as number | null,
    reducedMotion: false,
  });

  // Reset engine state cleanly when a new run starts
  useEffect(() => {
    const engine = engineRef.current;
    engine.score = 0;
    engine.shields = INITIAL_SHIELDS;
    engine.streak = 0;
    engine.spawnTimer = 0.25;
    engine.items = [];
    engine.particles = [];
    engine.popups = [];
    engine.paddleFlash = 0;
    engine.shakeTimer = 0;
    engine.paddleX = engine.logicalWidth / 2;
    engine.lastCometX = engine.logicalWidth / 2;
  }, [runId]);

  // Track keyboard inputs
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === 'a' ||
        e.key === 'A' ||
        e.key === 'd' ||
        e.key === 'D'
      ) {
        engineRef.current.keys.add(e.key);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      engineRef.current.keys.delete(e.key);
    };

    const handleBlur = () => {
      engineRef.current.keys.clear();
      engineRef.current.pointerActive = false;
      engineRef.current.pointerId = null;
      engineRef.current.pointerTargetX = null;
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  // Main ResizeObserver + requestAnimationFrame loop
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    engineRef.current.reducedMotion = motionQuery.matches;
    const handleMotionChange = (e: MediaQueryListEvent) => {
      engineRef.current.reducedMotion = e.matches;
    };
    motionQuery.addEventListener('change', handleMotionChange);

    let cssWidth = 800;
    let cssHeight = 600;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      cssWidth = rect.width;
      cssHeight = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);

      const aspect = cssWidth / cssHeight;
      const prevWidth = engineRef.current.logicalWidth;
      const nextWidth = Math.max(360, Math.min(960, Math.round(LOGICAL_HEIGHT * aspect)));

      engineRef.current.logicalWidth = nextWidth;
      engineRef.current.paddleWidth = Math.max(88, Math.min(130, Math.round(nextWidth * 0.16)));

      if (prevWidth > 0 && prevWidth !== nextWidth) {
        const ratio = engineRef.current.paddleX / prevWidth;
        engineRef.current.paddleX = ratio * nextWidth;
        engineRef.current.stars = createInitialStars(nextWidth);
      }
    };

    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);

    let rafId = 0;
    let lastTime = performance.now();

    const spawnBurst = (x: number, y: number, color: string, count: number) => {
      const engine = engineRef.current;
      if (engine.reducedMotion) return;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 70 + Math.random() * 170;
        engine.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 30,
          life: 0,
          maxLife: 0.35 + Math.random() * 0.2,
          size: 2.5 + Math.random() * 2.5,
          color,
        });
      }
    };

    const spawnItem = () => {
      const engine = engineRef.current;
      const margin = 30;
      const minX = margin;
      const maxX = engine.logicalWidth - margin;

      // Meteor ratio smoothly ramps from 22% to 38% as score grows
      const difficulty = Math.min(1, engine.score / 45);
      const meteorChance = 0.22 + difficulty * 0.16;
      const kind = Math.random() < meteorChance ? 'meteor' : 'comet';

      const baseSpeed = 190 + difficulty * 210 + Math.random() * 45;
      const radius = kind === 'comet' ? 14 : 16 + Math.random() * 3;

      let x = minX + Math.random() * Math.max(10, maxX - minX);
      if (kind === 'comet') {
        // Keep consecutive comets reasonably reachable across wide screens
        const maxReach = Math.max(260, engine.logicalWidth * 0.72);
        const clampedMin = Math.max(minX, engine.lastCometX - maxReach);
        const clampedMax = Math.min(maxX, engine.lastCometX + maxReach);
        x = clampedMin + Math.random() * Math.max(10, clampedMax - clampedMin);
        engine.lastCometX = x;
      }

      engine.items.push({
        id: engine.nextId++,
        kind,
        x,
        y: -radius - 10,
        radius,
        speed: kind === 'meteor' ? baseSpeed * 1.06 : baseSpeed,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 3.2,
        vertices: kind === 'meteor' ? createMeteorVertices() : [],
      });
    };

    const applyDamage = (x: number, y: number, label: string) => {
      const engine = engineRef.current;
      engine.shields = Math.max(0, engine.shields - 1);
      engine.streak = 0;
      engine.paddleFlash = 0.28;
      engine.paddleFlashColor = '#EF4444';
      if (!engine.reducedMotion) {
        engine.shakeTimer = 0.2;
      }
      engine.popups.push({
        x: Math.max(48, Math.min(engine.logicalWidth - 48, x)),
        y,
        text: label,
        color: '#F87171',
        life: 0,
        maxLife: 0.75,
      });
      callbacksRef.current.onShieldsChange(engine.shields);

      if (engine.shields <= 0) {
        soundManager.playGameOver();
        callbacksRef.current.onGameOver(engine.score);
      } else {
        soundManager.playDamage();
      }
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const engine = engineRef.current;
      const state = gameStateRef.current;
      const w = engine.logicalWidth;
      const h = LOGICAL_HEIGHT;
      const paddleY = h - 46;
      const paddleHeight = 16;
      const halfPaddle = engine.paddleWidth / 2;
      const minPaddleX = halfPaddle + 10;
      const maxPaddleX = w - halfPaddle - 10;

      // Gentle starfield drift
      const starDrift = engine.reducedMotion ? 0 : state === 'PLAYING' ? 1 : 0.35;
      for (const star of engine.stars) {
        star.y += star.speed * starDrift * dt;
        if (star.y > h + 4) {
          star.y = -4;
          star.x = Math.random() * w;
        }
      }

      if (state === 'PLAYING') {
        // Movement from keyboard or touch buttons
        let moveDir = touchMoveDirRef.current;
        if (engine.keys.has('ArrowLeft') || engine.keys.has('a') || engine.keys.has('A')) {
          moveDir = -1;
        } else if (engine.keys.has('ArrowRight') || engine.keys.has('d') || engine.keys.has('D')) {
          moveDir = 1;
        }

        if (moveDir !== 0) {
          const paddleSpeed = Math.max(580, w * 0.85);
          engine.paddleX += moveDir * paddleSpeed * dt;
          engine.pointerTargetX = null;
        } else if (engine.pointerActive && engine.pointerTargetX !== null) {
          // Smooth responsive follow toward finger/pointer
          const diff = engine.pointerTargetX - engine.paddleX;
          engine.paddleX += diff * Math.min(1, dt * 26);
        }

        engine.paddleX = Math.max(minPaddleX, Math.min(maxPaddleX, engine.paddleX));

        // Spawn pacing
        engine.spawnTimer -= dt;
        if (engine.spawnTimer <= 0) {
          spawnItem();
          const difficulty = Math.min(1, engine.score / 45);
          const interval = 1.02 - difficulty * 0.5 + (Math.random() - 0.5) * 0.14;
          engine.spawnTimer = Math.max(0.42, interval);
        }

        // Update falling items & check collisions
        const paddleLeft = engine.paddleX - halfPaddle;
        const paddleRight = engine.paddleX + halfPaddle;
        const paddleTop = paddleY;
        const paddleBottom = paddleY + paddleHeight;

        const surviving: FallingItem[] = [];
        for (const item of engine.items) {
          item.y += item.speed * dt;
          item.rotation += item.rotationSpeed * dt;

          // Circle-rectangle collision test
          const closestX = Math.max(paddleLeft, Math.min(item.x, paddleRight));
          const closestY = Math.max(paddleTop, Math.min(item.y, paddleBottom));
          const dx = item.x - closestX;
          const dy = item.y - closestY;
          const hitPaddle = dx * dx + dy * dy <= item.radius * item.radius;

          if (hitPaddle) {
            if (item.kind === 'comet') {
              engine.score += 1;
              engine.streak += 1;
              engine.paddleFlash = 0.2;
              engine.paddleFlashColor = '#FBBF24';
              spawnBurst(item.x, paddleTop, '#FBBF24', 10);
              engine.popups.push({
                x: item.x,
                y: paddleTop - 12,
                text: '+1',
                color: '#FBBF24',
                life: 0,
                maxLife: 0.65,
              });
              soundManager.playCatch(engine.streak);
              callbacksRef.current.onScoreChange(engine.score);
            } else {
              spawnBurst(item.x, paddleTop, '#F87171', 14);
              applyDamage(item.x, paddleTop - 14, '-1 Shield');
              if (engine.shields <= 0) {
                // Stop processing further items once game ends
                break;
              }
            }
            continue;
          }

          if (item.y - item.radius > h + 8) {
            if (item.kind === 'comet') {
              spawnBurst(item.x, h - 6, '#F59E0B', 6);
              applyDamage(item.x, h - 28, 'Missed!');
              if (engine.shields <= 0) {
                break;
              }
            }
            continue;
          }

          surviving.push(item);
        }
        engine.items = surviving;
      }

      // Decay flashes, shake, particles, and popups even right after game over
      if (engine.paddleFlash > 0) engine.paddleFlash = Math.max(0, engine.paddleFlash - dt);
      if (engine.shakeTimer > 0) engine.shakeTimer = Math.max(0, engine.shakeTimer - dt);

      engine.particles = engine.particles.filter((p) => {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        return p.life < p.maxLife;
      });

      engine.popups = engine.popups.filter((pop) => {
        pop.life += dt;
        pop.y -= 38 * dt;
        return pop.life < pop.maxLife;
      });

      // Render frame
      ctx.save();
      ctx.scale(canvas.width / w, canvas.height / h);

      // Subtle impact screen shake
      if (engine.shakeTimer > 0 && !engine.reducedMotion) {
        const mag = (engine.shakeTimer / 0.2) * 5;
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      // Arena sky background
      ctx.fillStyle = '#0D1526';
      ctx.fillRect(0, 0, w, h);

      // Subtle vertical observatory gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, 'rgba(15, 23, 42, 0.45)');
      bgGrad.addColorStop(1, 'rgba(11, 17, 32, 0.92)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle horizontal altitude grid lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      for (let gy = 120; gy < h; gy += 120) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Catch lane baseline indicator
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.beginPath();
      ctx.moveTo(16, paddleY + paddleHeight / 2);
      ctx.lineTo(w - 16, paddleY + paddleHeight / 2);
      ctx.stroke();

      // Stars
      for (const star of engine.stars) {
        ctx.fillStyle = `rgba(226, 232, 240, ${star.alpha.toFixed(2)})`;
        ctx.fillRect(star.x, star.y, star.size, star.size);
      }

      // Draw falling items
      for (const item of engine.items) {
        if (item.kind === 'comet') {
          // Tail
          const tailGrad = ctx.createLinearGradient(item.x, item.y, item.x, item.y - 46);
          tailGrad.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
          tailGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
          ctx.fillStyle = tailGrad;
          ctx.beginPath();
          ctx.moveTo(item.x - item.radius * 0.72, item.y);
          ctx.lineTo(item.x, item.y - 46);
          ctx.lineTo(item.x + item.radius * 0.72, item.y);
          ctx.closePath();
          ctx.fill();

          // Outer glow
          ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
          ctx.beginPath();
          ctx.arc(item.x, item.y, item.radius + 5, 0, Math.PI * 2);
          ctx.fill();

          // Core
          const coreGrad = ctx.createRadialGradient(
            item.x - 3,
            item.y - 3,
            2,
            item.x,
            item.y,
            item.radius
          );
          coreGrad.addColorStop(0, '#FEF3C7');
          coreGrad.addColorStop(0.55, '#FBBF24');
          coreGrad.addColorStop(1, '#D97706');
          ctx.fillStyle = coreGrad;
          ctx.beginPath();
          ctx.arc(item.x, item.y, item.radius, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Jagged crimson meteoroid with warning cross
          ctx.save();
          ctx.translate(item.x, item.y);
          ctx.rotate(item.rotation);

          ctx.fillStyle = '#7F1D1D';
          ctx.strokeStyle = '#F87171';
          ctx.lineWidth = 2;
          ctx.beginPath();
          const count = item.vertices.length;
          for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count;
            const r = item.radius * item.vertices[i];
            const vx = Math.cos(angle) * r;
            const vy = Math.sin(angle) * r;
            if (i === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Distinct hazard X glyph (non-hue-only differentiation)
          ctx.strokeStyle = '#FCA5A5';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-5, -5);
          ctx.lineTo(5, 5);
          ctx.moveTo(5, -5);
          ctx.lineTo(-5, 5);
          ctx.stroke();

          ctx.restore();
        }
      }

      // Draw particles
      for (const p of engine.particles) {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      // Draw Collector Paddle
      const pLeft = engine.paddleX - halfPaddle;
      const radius = 8;

      // Subtle paddle shadow/glow
      ctx.fillStyle =
        engine.paddleFlash > 0
          ? engine.paddleFlashColor === '#EF4444'
            ? 'rgba(239, 68, 68, 0.28)'
            : 'rgba(251, 191, 36, 0.3)'
          : 'rgba(245, 158, 11, 0.14)';
      ctx.beginPath();
      ctx.roundRect(pLeft - 3, paddleY - 3, engine.paddleWidth + 6, paddleHeight + 6, radius + 2);
      ctx.fill();

      // Chassis body
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(pLeft, paddleY, engine.paddleWidth, paddleHeight, radius);
      ctx.fill();
      ctx.stroke();

      // Top magnetic collector strip
      ctx.fillStyle = engine.paddleFlash > 0 ? engine.paddleFlashColor : '#F59E0B';
      ctx.beginPath();
      ctx.roundRect(pLeft + 4, paddleY + 2, engine.paddleWidth - 8, 5, 3);
      ctx.fill();

      // Draw floating score/damage popups
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (const pop of engine.popups) {
        const alpha = Math.max(0, 1 - pop.life / pop.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  const updatePointerX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relX = (clientX - rect.left) / rect.width;
    engineRef.current.pointerTargetX = relX * engineRef.current.logicalWidth;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current !== 'PLAYING') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    engineRef.current.pointerActive = true;
    engineRef.current.pointerId = e.pointerId;
    updatePointerX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!engineRef.current.pointerActive || engineRef.current.pointerId !== e.pointerId) return;
    updatePointerX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (engineRef.current.pointerId === e.pointerId) {
      engineRef.current.pointerActive = false;
      engineRef.current.pointerId = null;
      engineRef.current.pointerTargetX = null;
    }
  };

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden rounded-xl border border-slate-700/60 bg-[#0D1526]">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="block w-full h-full touch-none select-none cursor-ew-resize"
        aria-label="Comet Catch game arena"
      />
    </div>
  );
};
