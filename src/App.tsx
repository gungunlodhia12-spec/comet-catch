import React, { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, Play, Shield, Volume2, VolumeX } from 'lucide-react';
import { soundManager } from './audio/soundEffects';
import { CometCanvas } from './components/CometCanvas';
import type { GameState } from './game/types';

const BEST_SCORE_KEY = 'comet_catch_best_score_v1';
const MAX_SHIELDS = 3;

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [runId, setRunId] = useState<number>(1);
  const [score, setScore] = useState<number>(0);
  const [shields, setShields] = useState<number>(MAX_SHIELDS);
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(BEST_SCORE_KEY);
      return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
    } catch {
      return 0;
    }
  });
  const [isNewBest, setIsNewBest] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(false);
  const [touchMoveDir, setTouchMoveDir] = useState<-1 | 0 | 1>(0);

  const startFreshRun = useCallback(() => {
    setScore(0);
    setShields(MAX_SHIELDS);
    setIsNewBest(false);
    setTouchMoveDir(0);
    setRunId((id) => id + 1);
    setGameState('PLAYING');
    soundManager.playStart();
  }, []);

  const handleStart = useCallback(() => {
    if (gameState === 'PLAYING') return;
    startFreshRun();
  }, [gameState, startFreshRun]);

  const handleRestart = useCallback(() => {
    startFreshRun();
  }, [startFreshRun]);

  const handleScoreChange = useCallback(
    (nextScore: number) => {
      setScore(nextScore);
      if (nextScore > bestScore) {
        setBestScore(nextScore);
        setIsNewBest(true);
        try {
          localStorage.setItem(BEST_SCORE_KEY, String(nextScore));
        } catch {
          // Ignore storage restrictions
        }
      }
    },
    [bestScore]
  );

  const handleGameOver = useCallback(
    (finalScore: number) => {
      setTouchMoveDir(0);
      setGameState('GAME_OVER');
      if (finalScore > bestScore) {
        setBestScore(finalScore);
        setIsNewBest(true);
        try {
          localStorage.setItem(BEST_SCORE_KEY, String(finalScore));
        } catch {
          // Ignore storage restrictions
        }
      }
    },
    [bestScore]
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundManager.setMuted(next);
      return next;
    });
  }, []);

  // Keyboard shortcuts for Start / Restart when not actively playing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (gameState !== 'PLAYING' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startFreshRun();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, startFreshRun]);

  return (
    <div className="h-dvh w-full flex flex-col bg-[#0B1120] text-[#F8FAFC] overflow-hidden select-none">
      {/* Top HUD Bar */}
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-3 pb-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 shrink-0">
        <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0">
          Comet Catch
        </h1>

        {/* Score, Best, Shields as clean unboxed tabular telemetry */}
        <div className="order-3 sm:order-none w-full sm:w-auto flex items-center justify-between sm:justify-center gap-4 sm:gap-6 text-sm pt-1 sm:pt-0 border-t border-slate-800/80 sm:border-t-0">
          <div className="flex items-baseline gap-1.5 whitespace-nowrap shrink-0">
            <span className="text-slate-400 text-xs sm:text-sm font-medium">Score</span>
            <span className="font-mono tabular-nums text-base sm:text-lg font-bold text-amber-400">
              {score}
            </span>
          </div>

          <span className="h-4 w-px bg-slate-700/80" aria-hidden="true" />

          <div className="flex items-baseline gap-1.5 whitespace-nowrap shrink-0">
            <span className="text-slate-400 text-xs sm:text-sm font-medium">Best</span>
            <span className="font-mono tabular-nums text-base sm:text-lg font-bold text-slate-200">
              {bestScore}
            </span>
          </div>

          <span className="h-4 w-px bg-slate-700/80" aria-hidden="true" />

          <div
            className="flex items-center gap-1.5 whitespace-nowrap shrink-0"
            aria-label={`Shields remaining: ${shields} of ${MAX_SHIELDS}`}
          >
            <div className="flex items-center gap-1">
              {Array.from({ length: MAX_SHIELDS }).map((_, idx) => {
                const active = idx < shields;
                return (
                  <Shield
                    key={idx}
                    className={`w-4 h-4 transition-colors duration-150 ${
                      active ? 'text-amber-400 fill-amber-400/25' : 'text-slate-700'
                    }`}
                    aria-hidden="true"
                  />
                );
              })}
            </div>
            <span className="font-mono tabular-nums text-xs sm:text-sm font-semibold text-slate-300">
              {shields}/{MAX_SHIELDS}
            </span>
          </div>
        </div>

        {/* Action Controls: Start, Restart, and Sound Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleStart}
            disabled={gameState === 'PLAYING'}
            className="inline-flex items-center justify-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 bg-amber-500 text-slate-950 hover:bg-amber-400 active:bg-amber-600 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            <span>Start</span>
          </button>

          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex items-center justify-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-4 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 bg-slate-800 text-slate-100 border border-slate-700 hover:bg-slate-700 active:bg-slate-600 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Restart</span>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            title={muted ? 'Unmute sound' : 'Mute sound'}
            className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-lg text-slate-300 bg-slate-800/80 border border-slate-700/80 hover:bg-slate-700 hover:text-slate-100 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 cursor-pointer shrink-0"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Playfield Arena */}
      <main className="w-full max-w-5xl mx-auto px-4 sm:px-6 pb-3 sm:pb-5 flex-1 min-h-0 flex flex-col gap-3">
        <div className="relative flex-1 min-h-0 w-full">
          <CometCanvas
            gameState={gameState}
            runId={runId}
            touchMoveDir={touchMoveDir}
            onScoreChange={handleScoreChange}
            onShieldsChange={setShields}
            onGameOver={handleGameOver}
          />

          {/* Title / Start Overlay */}
          {gameState === 'TITLE_MENU' && (
            <div className="absolute inset-0 flex items-center justify-center p-4 bg-[#0B1120]/80 backdrop-blur-[3px] rounded-xl">
              <div className="w-full max-w-md bg-[#131D31] border border-slate-700/70 rounded-xl p-6 sm:p-8 text-center shadow-2xl">
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
                  Catch the Falling Comets
                </h2>
                <p className="mt-2.5 text-sm sm:text-base text-slate-300 leading-relaxed">
                  Slide your collector paddle across the bottom lane before comets escape into the dark.
                </p>

                <div className="mt-5 pt-5 border-t border-slate-700/60 space-y-2.5 text-left text-sm text-slate-200">
                  <div className="flex items-center gap-3">
                    <span className="w-3.5 h-3.5 rounded-full bg-amber-400 shrink-0 shadow-[0_0_8px_rgba(251,191,36,0.7)]" aria-hidden="true" />
                    <span>
                      <strong className="font-semibold text-amber-300">Score +1</strong> when you catch a golden comet
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="w-3.5 h-3.5 rotate-45 bg-red-700 border border-red-400 shrink-0" aria-hidden="true" />
                    <span>
                      <strong className="font-semibold text-red-300">Lose 1 shield</strong> if you hit a crimson meteor or miss a comet
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                    <span>
                      Game ends when all <strong className="font-semibold text-slate-100">3 shields</strong> break
                    </span>
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={handleStart}
                    className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-semibold text-base transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>Start Game</span>
                  </button>
                  <p className="text-xs text-slate-400">
                    Laptop: Arrow keys or A / D · Mobile: Drag arena or tap arrows
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Game Over Overlay */}
          {gameState === 'GAME_OVER' && (
            <div className="absolute inset-0 flex items-center justify-center p-4 bg-[#0B1120]/82 backdrop-blur-[3px] rounded-xl">
              <div className="w-full max-w-sm bg-[#131D31] border border-slate-700/70 rounded-xl p-6 sm:p-8 text-center shadow-2xl">
                <p className="text-xs font-medium text-red-400 tracking-wide">All shields depleted</p>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
                  Game Over
                </h2>

                <div className="mt-5 pt-5 border-t border-slate-700/60 grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-xs text-slate-400 font-medium">Final Score</div>
                    <div className="mt-1 font-mono tabular-nums text-3xl font-bold text-amber-400">
                      {score}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-400 font-medium">
                      Best {isNewBest ? '· New' : ''}
                    </div>
                    <div className="mt-1 font-mono tabular-nums text-3xl font-bold text-slate-100">
                      {bestScore}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRestart}
                  className="mt-6 w-full h-12 inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-semibold text-base transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Play Again</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Dedicated Mobile Touch Controls (also works via direct canvas drag) */}
        <div className="grid grid-cols-2 gap-3 md:hidden shrink-0">
          <button
            type="button"
            aria-label="Move Left"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setTouchMoveDir(-1);
            }}
            onPointerUp={() => setTouchMoveDir(0)}
            onPointerCancel={() => setTouchMoveDir(0)}
            onLostPointerCapture={() => setTouchMoveDir(0)}
            className={`h-14 rounded-xl border border-slate-700/80 flex items-center justify-center gap-2 font-semibold text-base transition-colors duration-100 touch-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              touchMoveDir === -1
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-[#131D31] text-slate-100 active:bg-slate-800'
            }`}
          >
            <ChevronLeft className="w-6 h-6" aria-hidden="true" />
            <span>Left</span>
          </button>

          <button
            type="button"
            aria-label="Move Right"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setTouchMoveDir(1);
            }}
            onPointerUp={() => setTouchMoveDir(0)}
            onPointerCancel={() => setTouchMoveDir(0)}
            onLostPointerCapture={() => setTouchMoveDir(0)}
            className={`h-14 rounded-xl border border-slate-700/80 flex items-center justify-center gap-2 font-semibold text-base transition-colors duration-100 touch-none select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              touchMoveDir === 1
                ? 'bg-amber-500 text-slate-950 border-amber-400'
                : 'bg-[#131D31] text-slate-100 active:bg-slate-800'
            }`}
          >
            <span>Right</span>
            <ChevronRight className="w-6 h-6" aria-hidden="true" />
          </button>
        </div>

        {/* Quiet desktop control reminder */}
        <footer className="hidden md:flex items-center justify-between text-xs text-slate-400 shrink-0">
          <span>Controls: Arrow Keys or A / D to slide · Drag inside arena with mouse or touch</span>
          <span>Space or Enter to start / restart</span>
        </footer>
      </main>
    </div>
  );
}
