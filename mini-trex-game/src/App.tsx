import React, { useState, useEffect, useCallback, useRef } from 'react';
import './Game.css';

interface GameObject {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Obstacle extends GameObject {
  type: 'cactus' | 'bird';
}

const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameLoopRef = useRef<number>();
  
  const [gameState, setGameState] = useState<'waiting' | 'running' | 'gameOver'>('waiting');
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    return parseInt(localStorage.getItem('trexHighScore') || '0');
  });

  const trexRef = useRef({
    x: 50,
    y: 150,
    width: 44,
    height: 47,
    velocityY: 0,
    isJumping: false,
    isDucking: false,
    animationFrame: 0
  });

  const gameRef = useRef({
    speed: 6,
    obstacles: [] as Obstacle[],
    lastObstacleX: 0
  });

  const [canvasSize, setCanvasSize] = useState({ width: window.innerWidth, height: window.innerHeight });

  useEffect(() => {
    const handleResize = () => {
      setCanvasSize({ width: window.innerWidth, height: window.innerHeight });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const CANVAS_WIDTH = canvasSize.width;
  const CANVAS_HEIGHT = canvasSize.height;
  const GROUND_HEIGHT = CANVAS_HEIGHT - 180;
  const GRAVITY = 0.8;
  const JUMP_FORCE = -15;

  const loadSVG = useCallback((path: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = path;
    });
  }, []);

  const [images, setImages] = useState<{[key: string]: HTMLImageElement}>({});

  useEffect(() => {
    const loadImages = async () => {
      const imagePromises = {
        trexDefault: loadSVG('/T-Rex/Property 1=Default.svg'),
        trexRun1: loadSVG('/T-Rex/Property 1=Variant1.svg'),
        trexRun2: loadSVG('/T-Rex/Property 1=Variant2.svg'),
        trexDuck1: loadSVG('/T-Rex/Property 1=Variant6.svg'),
        trexDuck2: loadSVG('/T-Rex/Property 1=Variant7.svg'),
        cactus1: loadSVG('/Catus/Cactus01.svg'),
        cactus2: loadSVG('/Catus/Cactus02.svg'),
        cactus3: loadSVG('/Catus/Cactus03.svg'),
        cactus4: loadSVG('/Catus/Cactus04.svg'),
        cactus5: loadSVG('/Catus/Cactus05.svg'),
        cactus6: loadSVG('/Catus/Cactus06.svg'),
        cactus7: loadSVG('/Catus/Cactus07.svg'),
        cactus8: loadSVG('/Catus/Cactus08.svg'),
        bird1: loadSVG('/Bird/Property 1=Default.svg'),
        bird2: loadSVG('/Bird/Property 1=Variant2.svg'),
      };

      try {
        const loadedImages = await Promise.all(Object.entries(imagePromises).map(
          async ([key, promise]) => [key, await promise]
        ));
        setImages(Object.fromEntries(loadedImages));
      } catch (error) {
        console.error('Failed to load images:', error);
      }
    };

    loadImages();
  }, [loadSVG]);

  const resetGame = useCallback(() => {
    trexRef.current = {
      x: 50,
      y: GROUND_HEIGHT,
      width: 44,
      height: 47,
      velocityY: 0,
      isJumping: false,
      isDucking: false,
      animationFrame: 0
    };
    
    gameRef.current = {
      speed: 6,
      obstacles: [],
      lastObstacleX: 0
    };
    
    setScore(0);
  }, []);

  const jump = useCallback(() => {
    if (!trexRef.current.isJumping && gameState === 'running') {
      trexRef.current.velocityY = JUMP_FORCE;
      trexRef.current.isJumping = true;
    }
  }, [gameState]);

  const duck = useCallback((isDucking: boolean) => {
    if (gameState === 'running') {
      trexRef.current.isDucking = isDucking;
      trexRef.current.height = isDucking ? 25 : 47;
    }
  }, [gameState]);

  const startGame = useCallback(() => {
    resetGame();
    setGameState('running');
  }, [resetGame]);

  const endGame = useCallback(() => {
    setGameState('gameOver');
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('trexHighScore', score.toString());
    }
  }, [score, highScore]);

  const spawnObstacle = useCallback(() => {
    const { obstacles, lastObstacleX } = gameRef.current;
    
    if (CANVAS_WIDTH - lastObstacleX > Math.random() * 300 + 300) {
      const obstacleType = Math.random() > 0.6 ? 'bird' : 'cactus';
      const obstacle: Obstacle = {
        type: obstacleType,
        x: CANVAS_WIDTH,
        y: obstacleType === 'bird' ? GROUND_HEIGHT - 60 : GROUND_HEIGHT - 40,
        width: obstacleType === 'bird' ? 42 : 30,
        height: obstacleType === 'bird' ? 36 : 45
      };
      
      obstacles.push(obstacle);
      gameRef.current.lastObstacleX = CANVAS_WIDTH;
    }
  }, []);

  const checkCollision = useCallback((rect1: GameObject, rect2: GameObject): boolean => {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
  }, []);

  const updateGame = useCallback(() => {
    if (gameState !== 'running') return;

    const trex = trexRef.current;
    const game = gameRef.current;

    trex.velocityY += GRAVITY;
    trex.y += trex.velocityY;

    if (trex.y >= GROUND_HEIGHT) {
      trex.y = GROUND_HEIGHT;
      trex.velocityY = 0;
      trex.isJumping = false;
    }

    trex.animationFrame = (trex.animationFrame + 1) % 20;

    game.obstacles.forEach((obstacle, index) => {
      obstacle.x -= game.speed;
      
      if (obstacle.x + obstacle.width < 0) {
        game.obstacles.splice(index, 1);
        setScore(prev => prev + 1);
      }

      if (checkCollision(trex, obstacle)) {
        endGame();
      }
    });

    spawnObstacle();

    if (score > 0 && score % 100 === 0) {
      game.speed += 0.5;
    }

    if (game.obstacles.length === 0) {
      game.lastObstacleX = 0;
    }
  }, [gameState, score, checkCollision, spawnObstacle, endGame]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.fillStyle = '#f7f7f7';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.strokeStyle = '#535353';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_HEIGHT + 47);
    ctx.lineTo(CANVAS_WIDTH, GROUND_HEIGHT + 47);
    ctx.stroke();

    const trex = trexRef.current;
    let trexImage = images.trexDefault;

    if (trex.isDucking) {
      trexImage = trex.animationFrame < 10 ? images.trexDuck1 : images.trexDuck2;
    } else if (trex.isJumping) {
      trexImage = images.trexDefault;
    } else if (gameState === 'running') {
      trexImage = trex.animationFrame < 10 ? images.trexRun1 : images.trexRun2;
    }

    if (trexImage) {
      ctx.drawImage(trexImage, trex.x, trex.y, trex.width, trex.height);
    }

    gameRef.current.obstacles.forEach((obstacle, index) => {
      let obstacleImage;
      if (obstacle.type === 'cactus') {
        const cactusImages = ['cactus1', 'cactus2', 'cactus3', 'cactus4', 'cactus5', 'cactus6', 'cactus7', 'cactus8'];
        const randomCactus = cactusImages[Math.floor(Math.random() * cactusImages.length)];
        obstacleImage = images[randomCactus];
      } else {
        obstacleImage = index % 2 === 0 ? images.bird1 : images.bird2;
      }

      if (obstacleImage) {
        ctx.drawImage(obstacleImage, obstacle.x, obstacle.y, obstacle.width, obstacle.height);
      }
    });

    ctx.fillStyle = '#535353';
    ctx.font = '20px Arial';
    ctx.fillText(`Score: ${score}`, CANVAS_WIDTH - 150, 30);
    ctx.fillText(`Hi: ${highScore}`, CANVAS_WIDTH - 150, 55);

    if (gameState === 'waiting') {
      ctx.fillStyle = '#535353';
      ctx.font = '24px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('Press SPACE to Start', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
      ctx.fillText('SPACE: Jump | ↓: Duck', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 30);
      ctx.textAlign = 'left';
    } else if (gameState === 'gameOver') {
      ctx.fillStyle = '#535353';
      ctx.font = '24px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('Game Over!', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);
      ctx.fillText('Press SPACE to Restart', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 10);
      ctx.textAlign = 'left';
    }
  }, [gameState, score, highScore, images]);

  const gameLoop = useCallback(() => {
    updateGame();
    draw();
    gameLoopRef.current = requestAnimationFrame(gameLoop);
  }, [updateGame, draw]);

  useEffect(() => {
    gameLoopRef.current = requestAnimationFrame(gameLoop);
    return () => {
      if (gameLoopRef.current) {
        cancelAnimationFrame(gameLoopRef.current);
      }
    };
  }, [gameLoop]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (gameState === 'waiting' || gameState === 'gameOver') {
          startGame();
        } else if (gameState === 'running') {
          jump();
        }
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        duck(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowDown') {
        e.preventDefault();
        duck(false);
      }
    };

    const handleTouch = (e: TouchEvent) => {
      e.preventDefault();
      if (gameState === 'waiting' || gameState === 'gameOver') {
        startGame();
      } else if (gameState === 'running') {
        jump();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('touchstart', handleTouch);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('touchstart', handleTouch);
    };
  }, [gameState, startGame, jump, duck]);

  return (
    <div className="game-container">
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="game-canvas"
      />
      <div className="mobile-controls">
        <button 
          className="control-button jump-button"
          onTouchStart={(e) => {
            e.preventDefault();
            if (gameState === 'waiting' || gameState === 'gameOver') {
              startGame();
            } else if (gameState === 'running') {
              jump();
            }
          }}
          onClick={(e) => {
            e.preventDefault();
            if (gameState === 'waiting' || gameState === 'gameOver') {
              startGame();
            } else if (gameState === 'running') {
              jump();
            }
          }}
        >
          ⬆️ JUMP
        </button>
        <button 
          className="control-button duck-button"
          onTouchStart={(e) => {
            e.preventDefault();
            duck(true);
          }}
          onTouchEnd={(e) => {
            e.preventDefault();
            duck(false);
          }}
          onMouseDown={(e) => {
            e.preventDefault();
            duck(true);
          }}
          onMouseUp={(e) => {
            e.preventDefault();
            duck(false);
          }}
          onMouseLeave={(e) => {
            e.preventDefault();
            duck(false);
          }}
        >
          ⬇️ DUCK
        </button>
      </div>
    </div>
  );
};

export default App;