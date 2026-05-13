'use client';

import { useState, useEffect, useCallback } from 'react';

type Board = number[][];

function createEmptyBoard(): Board {
  return Array(4).fill(null).map(() => Array(4).fill(0));
}

function addRandomTile(board: Board): Board {
  const empty: [number, number][] = [];
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++)
      if (board[r][c] === 0) empty.push([r, c]);
  if (empty.length === 0) return board;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const next = board.map(row => [...row]);
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function initBoard(): Board {
  return addRandomTile(addRandomTile(createEmptyBoard()));
}

function slideRow(row: number[]): { row: number[]; score: number } {
  const tiles = row.filter(x => x !== 0);
  const merged: number[] = [];
  let score = 0;
  let i = 0;
  while (i < tiles.length) {
    if (i + 1 < tiles.length && tiles[i] === tiles[i + 1]) {
      merged.push(tiles[i] * 2);
      score += tiles[i] * 2;
      i += 2;
    } else {
      merged.push(tiles[i]);
      i++;
    }
  }
  while (merged.length < 4) merged.push(0);
  return { row: merged, score };
}

function moveLeft(board: Board): { board: Board; score: number; moved: boolean } {
  let score = 0;
  let moved = false;
  const next = board.map(row => {
    const { row: newRow, score: s } = slideRow(row);
    score += s;
    if (newRow.some((v, i) => v !== row[i])) moved = true;
    return newRow;
  });
  return { board: next, score, moved };
}

function moveRight(board: Board): { board: Board; score: number; moved: boolean } {
  const flipped = board.map(row => [...row].reverse());
  const { board: moved, score, moved: hasMoved } = moveLeft(flipped);
  return { board: moved.map(row => [...row].reverse()), score, moved: hasMoved };
}

function rotateRight(board: Board): Board {
  return board[0].map((_, c) => board.map(row => row[c]).reverse());
}

function rotateLeft(board: Board): Board {
  return board[0].map((_, c) => board.map(row => row[row.length - 1 - c]));
}

function moveUp(board: Board): { board: Board; score: number; moved: boolean } {
  const { board: moved, score, moved: hasMoved } = moveLeft(rotateRight(board));
  return { board: rotateLeft(moved), score, moved: hasMoved };
}

function moveDown(board: Board): { board: Board; score: number; moved: boolean } {
  const { board: moved, score, moved: hasMoved } = moveLeft(rotateLeft(board));
  return { board: rotateRight(moved), score, moved: hasMoved };
}

function checkWon(board: Board): boolean {
  return board.some(row => row.some(v => v === 2048));
}

function checkLost(board: Board): boolean {
  if (board.some(row => row.some(v => v === 0))) return false;
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) {
      if (c + 1 < 4 && board[r][c] === board[r][c + 1]) return false;
      if (r + 1 < 4 && board[r][c] === board[r + 1][c]) return false;
    }
  return true;
}

const TILE_BG: Record<number, string> = {
  0: '#cdc1b4',
  2: '#eee4da',
  4: '#ede0c8',
  8: '#f2b179',
  16: '#f59563',
  32: '#f67c5f',
  64: '#f65e3b',
  128: '#edcf72',
  256: '#edcc61',
  512: '#edc850',
  1024: '#edc53f',
  2048: '#edc22e',
};

const TILE_FG: Record<number, string> = {
  0: '#cdc1b4',
  2: '#776e65',
  4: '#776e65',
};

function tileStyle(value: number): React.CSSProperties {
  const bg = TILE_BG[value] ?? '#3c3a32';
  const color = TILE_FG[value] ?? '#f9f6f2';
  const fontSize = value >= 1024 ? '1.4rem' : value >= 128 ? '1.75rem' : '2rem';
  return { backgroundColor: bg, color, fontSize };
}

export default function Home() {
  const [board, setBoard] = useState<Board>(initBoard);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [won, setWon] = useState(false);
  const [lost, setLost] = useState(false);
  const [keepPlaying, setKeepPlaying] = useState(false);
  const [touchStart, setTouchStart] = useState<{ x: number; y: number } | null>(null);

  const newGame = useCallback(() => {
    setBoard(initBoard());
    setScore(0);
    setWon(false);
    setLost(false);
    setKeepPlaying(false);
  }, []);

  const move = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down') => {
      if (lost || (won && !keepPlaying)) return;
      const fn = { left: moveLeft, right: moveRight, up: moveUp, down: moveDown }[dir];
      const { board: next, score: gained, moved } = fn(board);
      if (!moved) return;
      const withTile = addRandomTile(next);
      setBoard(withTile);
      setScore(prev => {
        const total = prev + gained;
        setBest(b => Math.max(b, total));
        return total;
      });
      if (!keepPlaying && checkWon(withTile)) setWon(true);
      if (checkLost(withTile)) setLost(true);
    },
    [board, lost, won, keepPlaying],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, 'left' | 'right' | 'up' | 'down'> = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        ArrowUp: 'up',
        ArrowDown: 'down',
      };
      if (map[e.key]) {
        e.preventDefault();
        move(map[e.key]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move]);

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchStart({ x: e.touches[0].clientX, y: e.touches[0].clientY });
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!touchStart) return;
    const dx = e.changedTouches[0].clientX - touchStart.x;
    const dy = e.changedTouches[0].clientY - touchStart.y;
    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      move(dx > 0 ? 'right' : 'left');
    } else {
      move(dy > 0 ? 'down' : 'up');
    }
    setTouchStart(null);
  };

  const gameOver = lost || (won && !keepPlaying);

  return (
    <div
      style={{ minHeight: '100vh', background: '#faf8ef', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '1rem', fontFamily: '"Clear Sans", "Helvetica Neue", Arial, sans-serif' }}
    >
      {/* Header */}
      <div style={{ width: '100%', maxWidth: 480, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '3.5rem', fontWeight: 700, color: '#776e65', margin: 0, lineHeight: 1 }}>2048</h1>
          <p style={{ color: '#776e65', margin: '4px 0 0', fontSize: '0.85rem' }}>
            Dùng phím mũi tên hoặc vuốt để chơi
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <ScoreBox label="ĐIỂM" value={score} />
          <ScoreBox label="CAO NHẤT" value={best} />
        </div>
      </div>

      {/* Controls */}
      <div style={{ width: '100%', maxWidth: 480, display: 'flex', justifyContent: 'flex-end', marginBottom: '0.75rem' }}>
        <button onClick={newGame} style={btnStyle}>
          Ván mới
        </button>
      </div>

      {/* Board */}
      <div
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        style={{
          position: 'relative',
          background: '#bbada0',
          borderRadius: 8,
          padding: 8,
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 8,
          width: '100%',
          maxWidth: 480,
          boxSizing: 'border-box',
          userSelect: 'none',
          touchAction: 'none',
        }}
      >
        {board.flat().map((value, idx) => (
          <Tile key={idx} value={value} />
        ))}

        {/* Overlay */}
        {gameOver && (
          <div style={{ position: 'absolute', inset: 0, borderRadius: 8, background: 'rgba(238,228,218,0.73)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem' }}>
            <p style={{ fontSize: '2rem', fontWeight: 700, color: '#776e65' }}>
              {won ? '🎉 Bạn thắng!' : 'Game Over!'}
            </p>
            <button onClick={newGame} style={btnStyle}>Chơi lại</button>
          </div>
        )}
        {won && !lost && keepPlaying && null}
        {won && !keepPlaying && !lost && (
          <div style={{ position: 'absolute', inset: 0, borderRadius: 8, background: 'rgba(238,228,218,0.73)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem' }}>
            <p style={{ fontSize: '2rem', fontWeight: 700, color: '#776e65' }}>🎉 Bạn đạt 2048!</p>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button onClick={() => setKeepPlaying(true)} style={btnStyle}>Tiếp tục</button>
              <button onClick={newGame} style={{ ...btnStyle, background: '#8f7a66' }}>Ván mới</button>
            </div>
          </div>
        )}
      </div>

      <p style={{ marginTop: '1rem', color: '#bbada0', fontSize: '0.8rem' }}>
        Ghép các ô giống nhau để đạt <strong>2048</strong>!
      </p>
    </div>
  );
}

function Tile({ value }: { value: number }) {
  return (
    <div
      style={{
        ...tileStyle(value),
        aspectRatio: '1',
        borderRadius: 4,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        transition: 'background-color 0.1s',
      }}
    >
      {value !== 0 ? value : ''}
    </div>
  );
}

function ScoreBox({ label, value }: { label: string; value: number }) {
  return (
    <div style={{ background: '#bbada0', borderRadius: 4, padding: '6px 16px', textAlign: 'center', minWidth: 64 }}>
      <p style={{ color: '#eee4da', fontSize: '0.65rem', fontWeight: 700, margin: 0, letterSpacing: '0.05em' }}>{label}</p>
      <p style={{ color: '#fff', fontSize: '1.2rem', fontWeight: 700, margin: 0 }}>{value}</p>
    </div>
  );
}

const btnStyle: React.CSSProperties = {
  background: '#8f7a66',
  color: '#f9f6f2',
  border: 'none',
  borderRadius: 4,
  padding: '8px 16px',
  fontSize: '0.9rem',
  fontWeight: 700,
  cursor: 'pointer',
};
