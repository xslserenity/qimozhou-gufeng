import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import { soundEngine } from '../utils/audio';
import { getUserGameKey } from '../utils/userStore';

interface TierDef {
  name: string;
  emoji: string;
  r: number;
  bg: string;
  ring: string;
  pts: number;
}

const TIERS: TierDef[] = [
  { name: '青梅', emoji: '🫒', r: 15, bg: '#CFE4D2', ring: '#5C8D6B', pts: 2 },
  { name: '桂花糕', emoji: '🥮', r: 19, bg: '#F9E6BA', ring: '#C7943E', pts: 4 },
  { name: '玉佩', emoji: '🟢', r: 24, bg: '#C6E3DF', ring: '#3F7D75', pts: 8 },
  { name: '粉荷', emoji: '🪷', r: 29, bg: '#FADCE1', ring: '#C86475', pts: 16 },
  { name: '团扇', emoji: '🪭', r: 35, bg: '#F5E4C8', ring: '#AE763A', pts: 32 },
  { name: '纸伞', emoji: '☂️', r: 42, bg: '#E4D9EE', ring: '#795B96', pts: 64 },
  { name: '青花瓷', emoji: '🏺', r: 49, bg: '#D2E2F0', ring: '#3B658C', pts: 128 },
  { name: '锦鲤', emoji: '🎏', r: 56, bg: '#FCE1D5', ring: '#C45343', pts: 256 },
  { name: '大狸猫', emoji: '🐱', r: 64, bg: '#F7E5C4', ring: '#8C5B2B', pts: 512 },
];

interface MergeBody {
  id: number;
  tier: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  scaleAnim: number;
  dangerTime: number;
}

interface PopSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  color: string;
  r: number;
}

interface PopText {
  x: number;
  y: number;
  vy: number;
  alpha: number;
  text: string;
  color: string;
}

export const JiangnanMergeGame: React.FC<{ userId: string }> = ({ userId }) => {
  const bestKey = getUserGameKey(userId, 'merge');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(bestKey) || 0);
    } catch {
      return 0;
    }
  });
  const [nextTier, setNextTier] = useState<number>(0);
  const [maxTierHit, setMaxTierHit] = useState<number>(0);
  const [gameOver, setGameOver] = useState(false);

  const simRef = useRef({
    W: 400,
    H: 430,
    left: 26,
    right: 374,
    topLine: 86,
    bottom: 406,
    idSeq: 1,
    aimX: 200,
    curTier: 0,
    nextTier: 1,
    dropCd: 0,
    score: 0,
    over: false,
    bodies: [] as MergeBody[],
    sparks: [] as PopSpark[],
    texts: [] as PopText[],
  });

  const rollDropTier = () => {
    const r = Math.random();
    if (r < 0.34) return 0;
    if (r < 0.62) return 1;
    if (r < 0.84) return 2;
    return 3;
  };

  const resetGame = () => {
    const s = simRef.current;
    s.bodies = [];
    s.sparks = [];
    s.texts = [];
    s.score = 0;
    s.over = false;
    s.dropCd = 0;
    s.aimX = 200;
    s.curTier = 0;
    s.nextTier = rollDropTier();
    setScore(0);
    setNextTier(s.nextTier);
    setMaxTierHit(0);
    setGameOver(false);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 400;
    const H = 430;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = '100%';
    canvas.style.maxWidth = `${W}px`;
    canvas.style.height = 'auto';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let lastTs = performance.now();

    const drawItemCircle = (
      x: number,
      y: number,
      tierIdx: number,
      rot: number,
      scale = 1,
      alpha = 1
    ) => {
      const def = TIERS[tierIdx];
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.rotate(rot);

      // Soft lacquer drop shadow
      ctx.fillStyle = 'rgba(42, 48, 44, 0.14)';
      ctx.beginPath();
      ctx.arc(2, 3, def.r, 0, Math.PI * 2);
      ctx.fill();

      // Gongbi mineral wash medallion
      const g = ctx.createRadialGradient(-def.r * 0.3, -def.r * 0.3, 2, 0, 0, def.r);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.55, def.bg);
      g.addColorStop(1, def.ring);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, def.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.ring;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Inner silk ring
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, def.r - 3.5, 0, Math.PI * 2);
      ctx.stroke();

      // Crisp icon & miniature label for larger tiers
      ctx.font = `${Math.round(def.r * 0.96)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.emoji, 0, def.r >= 34 ? -3 : 1);

      if (def.r >= 34) {
        ctx.fillStyle = 'rgba(38, 44, 42, 0.85)';
        ctx.font = `600 ${def.r >= 52 ? 11.5 : 10}px "Noto Serif SC", serif`;
        ctx.fillText(def.name, 0, def.r * 0.54);
      }

      ctx.restore();
    };

    const render = (ts: number) => {
      const dt = Math.min(0.025, (ts - lastTs) / 1000);
      lastTs = ts;
      const s = simRef.current;

      if (s.dropCd > 0) s.dropCd = Math.max(0, s.dropCd - dt);

      // Physics sub-steps for crisp, stable Suika stacking & merging!
      if (!s.over) {
        const subSteps = 4;
        const subDt = dt / subSteps;

        for (let step = 0; step < subSteps; step++) {
          for (const b of s.bodies) {
            b.vy += 760 * subDt;
            b.x += b.vx * subDt;
            b.y += b.vy * subDt;
            b.rot += b.vrot * subDt;
            b.vx *= Math.pow(0.65, subDt);
            b.vrot *= Math.pow(0.45, subDt);
            if (b.scaleAnim < 1) b.scaleAnim = Math.min(1, b.scaleAnim + subDt * 6);

            const r = TIERS[b.tier].r;
            if (b.x < s.left + r) {
              b.x = s.left + r;
              b.vx = Math.abs(b.vx) * 0.35;
            } else if (b.x > s.right - r) {
              b.x = s.right - r;
              b.vx = -Math.abs(b.vx) * 0.35;
            }
            if (b.y > s.bottom - r) {
              b.y = s.bottom - r;
              if (Math.abs(b.vy) > 45) b.vy = -b.vy * 0.24;
              else b.vy = 0;
              b.vrot += b.vx * 0.004;
            }
          }

          // Circle-circle collisions & same-tier merging!
          const toRemove = new Set<number>();
          const toAdd: MergeBody[] = [];

          for (let i = 0; i < s.bodies.length; i++) {
            const a = s.bodies[i];
            if (toRemove.has(a.id)) continue;
            const ra = TIERS[a.tier].r;

            for (let j = i + 1; j < s.bodies.length; j++) {
              const b = s.bodies[j];
              if (toRemove.has(b.id)) continue;
              const rb = TIERS[b.tier].r;

              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const dist = Math.hypot(dx, dy);
              const minD = ra + rb;

              if (dist < minD) {
                // Same tier -> MERGE!!
                if (a.tier === b.tier && a.tier < TIERS.length - 1) {
                  toRemove.add(a.id);
                  toRemove.add(b.id);
                  const nextT = a.tier + 1;
                  const mx = (a.x + b.x) * 0.5;
                  const my = (a.y + b.y) * 0.5;
                  toAdd.push({
                    id: ++s.idSeq,
                    tier: nextT,
                    x: mx,
                    y: my,
                    vx: (a.vx + b.vx) * 0.25,
                    vy: -70,
                    rot: 0,
                    vrot: (Math.random() - 0.5) * 1.2,
                    scaleAnim: 0.45,
                    dangerTime: 0,
                  });

                  const gain = TIERS[nextT].pts;
                  s.score += gain;
                  setScore(s.score);
                  setMaxTierHit((prev) => Math.max(prev, nextT));
                  setBestScore((prev) => {
                    const next = Math.max(prev, s.score);
                    try {
                      localStorage.setItem(bestKey, String(next));
                    } catch {
                      // ignore
                    }
                    return next;
                  });

                  soundEngine.playGuqinChime();
                  if (navigator.vibrate) navigator.vibrate(nextT >= 5 ? [20, 20, 28] : 14);
                  s.texts.push({
                    x: mx,
                    y: my - 10,
                    vy: -36,
                    alpha: 1.25,
                    text: `${TIERS[nextT].name} +${gain}`,
                    color: TIERS[nextT].ring,
                  });
                  for (let k = 0; k < 10; k++) {
                    const ang = (k / 10) * Math.PI * 2;
                    s.sparks.push({
                      x: mx,
                      y: my,
                      vx: Math.cos(ang) * (55 + Math.random() * 55),
                      vy: Math.sin(ang) * (55 + Math.random() * 55),
                      alpha: 1,
                      color: TIERS[nextT].ring,
                      r: 2.8,
                    });
                  }
                  break;
                }

                // Elastic separation
                const safeDist = Math.max(0.01, dist);
                const nx = dx / safeDist;
                const ny = dy / safeDist;
                const overlap = (minD - safeDist) * 0.52;
                a.x -= nx * overlap;
                a.y -= ny * overlap;
                b.x += nx * overlap;
                b.y += ny * overlap;

                const rvx = b.vx - a.vx;
                const rvy = b.vy - a.vy;
                const velAlong = rvx * nx + rvy * ny;
                if (velAlong < 0) {
                  const imp = -velAlong * 0.58;
                  a.vx -= imp * nx;
                  a.vy -= imp * ny;
                  b.vx += imp * nx;
                  b.vy += imp * ny;
                  const spin = (rvx * -ny + rvy * nx) * 0.008;
                  a.vrot += spin;
                  b.vrot -= spin;
                }
              }
            }
          }

          if (toRemove.size > 0) {
            s.bodies = s.bodies.filter((b) => !toRemove.has(b.id));
            s.bodies.push(...toAdd);
          }
        }

        // Check overflow line (if any settled item stays above red danger line for 1.8s -> Game Over)
        for (const b of s.bodies) {
          const r = TIERS[b.tier].r;
          if (b.y - r < s.topLine && Math.abs(b.vy) < 40) {
            b.dangerTime += dt;
            if (b.dangerTime > 1.8) {
              s.over = true;
              setGameOver(true);
              soundEngine.playRulerTap();
              break;
            }
          } else {
            b.dangerTime = Math.max(0, b.dangerTime - dt * 2);
          }
        }
      }

      // =====================================================
      // DRAW JIANGNAN WOODEN LACQUER BOX (江南百宝木匣)
      // =====================================================
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#F7F5EE';
      ctx.fillRect(0, 0, W, H);

      // Wooden container inner backdrop
      const boxG = ctx.createLinearGradient(0, s.topLine, 0, s.bottom);
      boxG.addColorStop(0, '#FCFBF7');
      boxG.addColorStop(1, '#EFECE1');
      ctx.fillStyle = boxG;
      ctx.fillRect(s.left, s.topLine, s.right - s.left, s.bottom - s.topLine);

      // Danger overflow line
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = 'rgba(192, 72, 81, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(s.left, s.topLine);
      ctx.lineTo(s.right, s.topLine);
      ctx.stroke();
      ctx.restore();

      // Wooden box U-frame walls
      ctx.strokeStyle = '#8B6848';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(s.left - 2, s.topLine - 8);
      ctx.lineTo(s.left - 2, s.bottom + 2);
      ctx.lineTo(s.right + 2, s.bottom + 2);
      ctx.lineTo(s.right + 2, s.topLine - 8);
      ctx.stroke();

      // Current aim dropper preview & vertical guide line
      if (!s.over && s.dropCd <= 0) {
        const curR = TIERS[s.curTier].r;
        const clampedX = Math.max(s.left + curR + 2, Math.min(s.right - curR - 2, s.aimX));
        ctx.save();
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = 'rgba(63, 111, 98, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(clampedX, 46 + curR);
        ctx.lineTo(clampedX, s.bottom);
        ctx.stroke();
        ctx.restore();
        drawItemCircle(clampedX, 44, s.curTier, 0, 1, 0.96);
      }

      // Draw all stacked physics items
      for (const b of s.bodies) {
        drawItemCircle(b.x, b.y, b.tier, b.rot, b.scaleAnim, 1);
      }

      // Merge sparks & callout text
      for (let i = s.sparks.length - 1; i >= 0; i--) {
        const sp = s.sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.alpha -= dt * 1.9;
        if (sp.alpha <= 0) {
          s.sparks.splice(i, 1);
          continue;
        }
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = Math.max(0, sp.alpha);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      for (let i = s.texts.length - 1; i >= 0; i--) {
        const tx = s.texts[i];
        tx.y += tx.vy * dt;
        tx.alpha -= dt * 1.1;
        if (tx.alpha <= 0) {
          s.texts.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, tx.alpha);
        ctx.fillStyle = tx.color;
        ctx.font = '600 13.5px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.fillText(tx.text, tx.x, tx.y);
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [bestKey]);

  const toLocalX = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return ((e.clientX - rect.left) / rect.width) * 400;
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (s.over) return;
    s.aimX = toLocalX(e);
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (s.over) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    s.aimX = toLocalX(e);
  };

  const handleUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (s.over || s.dropCd > 0) return;
    const x = toLocalX(e);
    const curR = TIERS[s.curTier].r;
    const dropX = Math.max(s.left + curR + 2, Math.min(s.right - curR - 2, x));

    s.bodies.push({
      id: ++s.idSeq,
      tier: s.curTier,
      x: dropX,
      y: 44,
      vx: (Math.random() - 0.5) * 10,
      vy: 20,
      rot: 0,
      vrot: 0,
      scaleAnim: 1,
      dangerTime: 0,
    });

    s.curTier = s.nextTier;
    s.nextTier = rollDropTier();
    s.dropCd = 0.36;
    setNextTier(s.nextTier);
    soundEngine.playBambooClack();
  };

  return (
    <div className="mini-game-inner">
      <div className="pp-header-row">
        <div>
          <h2>雅物合成 · 合成大狸猫</h2>
          <p>单手滑动松手落物：两两相同合成进阶，一路合出终极大狸猫！</p>
        </div>
        <button type="button" className="ink-chip-btn" onClick={resetGame}>
          <RotateCcw size={14} />
          重来
        </button>
      </div>

      <div className="pp-hud">
        <div className="pp-stat">
          <span>当前得分</span>
          <strong>{score}</strong>
        </div>
        <div className="pp-stat">
          <span>下个雅物</span>
          <strong>
            {TIERS[nextTier].emoji} {TIERS[nextTier].name}
          </strong>
        </div>
        <div className="pp-stat">
          <span>已合出</span>
          <strong>{TIERS[maxTierHit].name}</strong>
        </div>
        <div className="pp-stat">
          <span className="pp-best-label">
            <Trophy size={13} />
            最高分
          </span>
          <strong>{bestScore}</strong>
        </div>
      </div>

      {/* Evolution Legend Strip */}
      <div className="merge-legend-strip">
        {TIERS.map((t, idx) => (
          <span key={t.name} className={`merge-legend-item ${idx <= maxTierHit ? 'is-unlocked' : ''}`}>
            {t.emoji}
          </span>
        ))}
      </div>

      <div className="pp-canvas-frame">
        <canvas
          ref={canvasRef}
          className="pp-canvas"
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
        />

        {gameOver && (
          <div className="pp-over-overlay">
            <div className="pp-over-card">
              <span className="lot-rank-tag">木匣满溢</span>
              <h3>
                共得 <strong>{score}</strong> 分
              </h3>
              <p>最高合出「{TIERS[maxTierHit].emoji} {TIERS[maxTierHit].name}」，歇够了就回书案吧！</p>
              <button type="button" className="btn-ink-primary" onClick={resetGame}>
                <RotateCcw size={15} />
                再来一局
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="pp-drag-hint">左右滑动选好落点，松手落下；两个相同雅物相碰自动合大</p>
    </div>
  );
};
