import React, { useRef, useEffect, useCallback } from 'react';
import { GameState, Obstacle, Particle, Point, ObstacleType } from '../types';
import { 
  CANVAS_WIDTH, 
  CANVAS_HEIGHT, 
  PLAYER_SIZE, 
  COLORS, 
  OBSTACLE_MIN_WIDTH, 
  OBSTACLE_MAX_WIDTH, 
  OBSTACLE_HEIGHT, 
  PLAYER_COLOR 
} from '../constants';

interface GameCanvasProps {
  gameState: GameState;
  setGameState: (state: GameState) => void;
  onScoreUpdate: (score: number) => void;
  onGameOver: (finalScore: number) => void;
  highScore: number;
  isTrainingMode: boolean;
  allowedObstacles: ObstacleType[];
}

export const GameCanvas: React.FC<GameCanvasProps> = ({ 
  gameState, 
  setGameState, 
  onScoreUpdate, 
  onGameOver,
  highScore,
  isTrainingMode,
  allowedObstacles
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  
  // Game State Refs
  const playerPos = useRef<Point>({ x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 50 });
  const obstacles = useRef<Obstacle[]>([]);
  const particles = useRef<Particle[]>([]);
  const backgroundParticles = useRef<Particle[]>([]); // For warp speed effect
  const score = useRef<number>(0);
  const frameCount = useRef<number>(0);
  const difficultyMultiplier = useRef<number>(1);
  const mousePos = useRef<number>(CANVAS_WIDTH / 2);

  // Initialize warp particles
  useEffect(() => {
    for(let i=0; i<50; i++) {
      backgroundParticles.current.push({
        x: Math.random() * CANVAS_WIDTH,
        y: Math.random() * CANVAS_HEIGHT,
        vx: 0,
        vy: Math.random() * 2 + 1,
        life: 1,
        color: 'rgba(255,255,255,0.1)'
      });
    }
  }, []);

  const spawnObstacle = () => {
    const width = Math.random() * (OBSTACLE_MAX_WIDTH - OBSTACLE_MIN_WIDTH) + OBSTACLE_MIN_WIDTH;
    const x = Math.random() * (CANVAS_WIDTH - width);
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    
    let type = ObstacleType.NORMAL;

    if (isTrainingMode) {
      // Training Logic: Pick randomly from allowed types
      if (allowedObstacles.length > 0) {
        type = allowedObstacles[Math.floor(Math.random() * allowedObstacles.length)];
      }
    } else {
      // Arcade Logic: Progression based on score
      const rand = Math.random();
      if (score.current > 500 && rand > 0.7) type = ObstacleType.SINE;
      if (score.current > 1000 && rand > 0.8) type = ObstacleType.DIAGONAL;
      if (score.current > 1500 && rand > 0.85) type = ObstacleType.ZIGZAG;
      if (score.current > 2000 && rand > 0.9) type = ObstacleType.PULSING;
      if (score.current > 2500 && rand > 0.9) type = ObstacleType.CHASER;
    }

    // Adjust color based on danger - NEON PALETTE
    let finalColor = color;
    if (type === ObstacleType.CHASER) finalColor = '#ff003c'; // Neon Red
    else if (type === ObstacleType.SINE) finalColor = '#00f3ff'; // Neon Cyan
    else if (type === ObstacleType.DIAGONAL) finalColor = '#bc13fe'; // Neon Purple
    else if (type === ObstacleType.ZIGZAG) finalColor = '#f59e0b'; // Neon Amber/Orange
    else if (type === ObstacleType.PULSING) finalColor = '#10b981'; // Neon Green
    else finalColor = '#e2e8f0'; // Bright White/Slate for normal

    obstacles.current.push({
      x,
      y: -50,
      width,
      height: OBSTACLE_HEIGHT,
      speed: (3 + Math.random() * 2) * difficultyMultiplier.current,
      color: finalColor,
      type,
      initialX: x,
      initialWidth: width,
      timeOffset: Math.random() * 100
    });
  };

  const createExplosion = (x: number, y: number, color: string) => {
    for (let i = 0; i < 20; i++) {
      particles.current.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 10,
        vy: (Math.random() - 0.5) * 10,
        life: 1.0,
        color
      });
    }
  };

  const checkCollision = (p: Point, o: Obstacle) => {
    const hitBoxSize = PLAYER_SIZE * 0.5; // Slightly smaller hitbox for fairness
    return (
      p.x + hitBoxSize > o.x &&
      p.x - hitBoxSize < o.x + o.width &&
      p.y + hitBoxSize > o.y &&
      p.y - hitBoxSize < o.y + o.height
    );
  };

  const resetGame = () => {
    obstacles.current = [];
    particles.current = [];
    score.current = 0;
    frameCount.current = 0;
    difficultyMultiplier.current = 1;
    playerPos.current = { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 100 };
    onScoreUpdate(0);
  };

  const update = () => {
    if (gameState !== GameState.PLAYING) return;

    frameCount.current++;
    score.current++;
    
    // UI Update rate
    if (frameCount.current % 10 === 0) {
      onScoreUpdate(score.current);
    }

    // Difficulty scaling
    if (frameCount.current % 600 === 0) {
      difficultyMultiplier.current += 0.15;
    }

    // Player Movement
    const dx = mousePos.current - playerPos.current.x;
    playerPos.current.x += dx * 0.15;
    if (playerPos.current.x < PLAYER_SIZE) playerPos.current.x = PLAYER_SIZE;
    if (playerPos.current.x > CANVAS_WIDTH - PLAYER_SIZE) playerPos.current.x = CANVAS_WIDTH - PLAYER_SIZE;

    // Spawning logic
    const baseSpawnRate = Math.max(15, 50 - Math.floor(score.current / 150));
    if (frameCount.current % baseSpawnRate === 0) {
      spawnObstacle();
    }

    // Update Obstacles
    for (let i = obstacles.current.length - 1; i >= 0; i--) {
      const ob = obstacles.current[i];
      
      ob.y += ob.speed;

      // Obstacle Behaviors
      if (ob.type === ObstacleType.SINE) {
        const swing = 60 * Math.min(1.5, difficultyMultiplier.current);
        ob.x = ob.initialX + Math.sin((ob.y + ob.timeOffset) * 0.02) * swing;
      } 
      else if (ob.type === ObstacleType.DIAGONAL) {
        ob.x += Math.sin(ob.timeOffset) * 3 * difficultyMultiplier.current;
      }
      else if (ob.type === ObstacleType.ZIGZAG) {
        // Sharp, fast side-to-side
        const phase = (ob.y * 0.05) + ob.timeOffset;
        const dir = Math.sign(Math.sin(phase)); // -1 or 1
        ob.x += dir * 4 * difficultyMultiplier.current;
      }
      else if (ob.type === ObstacleType.PULSING) {
        // Breathe effect
        const pulse = Math.sin(frameCount.current * 0.15 + ob.timeOffset);
        const change = pulse * 15;
        ob.width = ob.initialWidth + change;
        // Keep centered while resizing
        ob.x = ob.initialX - (change / 2);
      }
      else if (ob.type === ObstacleType.CHASER) {
        if (ob.y < playerPos.current.y - 100) { 
          const dir = playerPos.current.x > ob.x ? 1 : -1;
          ob.x += dir * 2.0 * difficultyMultiplier.current;
        }
      }

      if (checkCollision(playerPos.current, ob)) {
        createExplosion(playerPos.current.x, playerPos.current.y, PLAYER_COLOR);
        setGameState(GameState.GAME_OVER);
        onGameOver(score.current);
      }

      if (ob.y > CANVAS_HEIGHT) {
        obstacles.current.splice(i, 1);
      }
    }

    // Update Particles
    for (let i = particles.current.length - 1; i >= 0; i--) {
      const p = particles.current[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.05;
      if (p.life <= 0) particles.current.splice(i, 1);
    }

    // Update Warp Background
    backgroundParticles.current.forEach(p => {
      p.y += p.vy * difficultyMultiplier.current * 8; 
      if (p.y > CANVAS_HEIGHT) {
        p.y = 0;
        p.x = Math.random() * CANVAS_WIDTH;
      }
    });
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    // 1. Background (Darker for Neon contrast)
    ctx.fillStyle = '#050a14'; 
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // 2. Dynamic Warp Lines (Subtle)
    ctx.fillStyle = `rgba(100, 200, 255, ${0.15 * difficultyMultiplier.current})`;
    ctx.shadowBlur = 0;
    backgroundParticles.current.forEach(p => {
      ctx.fillRect(p.x, p.y, 1, p.vy * 15 * difficultyMultiplier.current);
    });

    // 3. NEON GRID
    const isNewRecordGrid = score.current > highScore && highScore > 0;
    
    // Choose Grid Color (Pulsing)
    const time = Date.now() / 1000;
    const r = Math.floor(Math.sin(time) * 50 + 50); // 0-100 dark blue base
    const g = Math.floor(Math.sin(time + 2) * 50 + 20);
    const b = 200;
    
    ctx.strokeStyle = isNewRecordGrid ? '#fde047' : `rgba(${r}, ${g}, ${b}, 0.3)`; 
    ctx.shadowColor = isNewRecordGrid ? '#fde047' : '#00f3ff';
    ctx.shadowBlur = 15;
    ctx.lineWidth = 1;

    const gridSize = 60;
    const offsetY = (frameCount.current * (3 * difficultyMultiplier.current)) % gridSize;
    
    // Vertical Perspective Lines (Static X, Dynamic Glow)
    ctx.beginPath();
    for (let x = 0; x <= CANVAS_WIDTH; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_HEIGHT);
    }
    // Horizontal Moving Lines
    for (let y = offsetY; y <= CANVAS_HEIGHT; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
    }
    ctx.stroke();

    // Reset Glow for next items to avoid bleeding if needed, or keep for style
    ctx.shadowBlur = 0; 

    if (gameState === GameState.PLAYING || gameState === GameState.GAME_OVER) {
      // 4. Obstacles with Glow
      obstacles.current.forEach(ob => {
        ctx.shadowColor = ob.color;
        ctx.shadowBlur = 15;
        ctx.fillStyle = ob.color;
        
        if (ob.type === ObstacleType.SINE) {
          ctx.beginPath();
          ctx.roundRect(ob.x, ob.y, ob.width, ob.height, 8);
          ctx.fill();
        } 
        else if (ob.type === ObstacleType.CHASER) {
          ctx.strokeStyle = ob.color;
          ctx.lineWidth = 3;
          ctx.strokeRect(ob.x, ob.y, ob.width, ob.height);
          // Inner core
          ctx.fillStyle = '#fff';
          ctx.fillRect(ob.x + 5, ob.y + 5, ob.width - 10, ob.height - 10);
        } 
        else if (ob.type === ObstacleType.ZIGZAG) {
          // Sharp angular look
          ctx.beginPath();
          ctx.moveTo(ob.x, ob.y);
          ctx.lineTo(ob.x + ob.width, ob.y);
          ctx.lineTo(ob.x + ob.width - 10, ob.y + ob.height);
          ctx.lineTo(ob.x - 10, ob.y + ob.height);
          ctx.closePath();
          ctx.fill();
        }
        else if (ob.type === ObstacleType.PULSING) {
          // Rounded organic look
          ctx.beginPath();
          ctx.roundRect(ob.x, ob.y, ob.width, ob.height, 10);
          ctx.fill();
          // Inner pulse
          ctx.fillStyle = '#a7f3d0';
          ctx.globalAlpha = 0.5;
          ctx.beginPath();
          ctx.roundRect(ob.x + 4, ob.y + 4, Math.max(0, ob.width - 8), Math.max(0, ob.height - 8), 5);
          ctx.fill();
          ctx.globalAlpha = 1.0;
        }
        else {
          // Normal / Diagonal
          ctx.fillRect(ob.x, ob.y, ob.width, ob.height);
        }
      });

      // 5. Player
      if (gameState === GameState.PLAYING) {
        ctx.save();
        ctx.translate(playerPos.current.x, playerPos.current.y);
        
        const dx = mousePos.current - playerPos.current.x;
        const rotate = Math.max(-0.5, Math.min(0.5, dx * 0.01));
        ctx.rotate(rotate);

        ctx.beginPath();
        ctx.moveTo(0, -PLAYER_SIZE); 
        ctx.lineTo(-PLAYER_SIZE / 1.5, PLAYER_SIZE);
        ctx.lineTo(0, PLAYER_SIZE / 1.5);
        ctx.lineTo(PLAYER_SIZE / 1.5, PLAYER_SIZE);
        ctx.closePath();
        
        const glowColor = score.current > highScore && highScore > 0 ? '#fbbf24' : PLAYER_COLOR;
        ctx.fillStyle = glowColor;
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 30; // Intense player glow
        ctx.fill();
        ctx.restore();
      }

      // 6. Explosions
      particles.current.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.globalAlpha = p.life;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
      });
    }
  };

  const loop = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    update();
    draw(ctx);

    requestRef.current = requestAnimationFrame(loop);
  }, [gameState, setGameState, onGameOver, onScoreUpdate, highScore, isTrainingMode, allowedObstacles]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(loop);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [loop]);

  useEffect(() => {
    if (gameState === GameState.PLAYING) {
      resetGame();
    }
  }, [gameState]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect) {
      const x = e.clientX - rect.left;
      const scaleX = CANVAS_WIDTH / rect.width;
      mousePos.current = x * scaleX;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect && e.touches.length > 0) {
      const x = e.touches[0].clientX - rect.left;
      const scaleX = CANVAS_WIDTH / rect.width;
      mousePos.current = x * scaleX;
    }
  };

  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_WIDTH}
      height={CANVAS_HEIGHT}
      onMouseMove={handleMouseMove}
      onTouchMove={handleTouchMove}
      className="w-full max-w-4xl aspect-[4/3] bg-black rounded-lg shadow-[0_0_50px_rgba(34,211,238,0.2)] cursor-none touch-none border border-slate-800"
    />
  );
};