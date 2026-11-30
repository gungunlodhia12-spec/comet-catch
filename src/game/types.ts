export type GameState = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

export type ItemKind = 'comet' | 'meteor';

export interface FallingItem {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  radius: number;
  speed: number;
  rotation: number;
  rotationSpeed: number;
  vertices: number[];
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Star {
  x: number;
  y: number;
  size: number;
  alpha: number;
  speed: number;
}
