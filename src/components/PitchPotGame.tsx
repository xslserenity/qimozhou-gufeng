import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trophy, Wind } from 'lucide-react';
import { soundEngine } from '../utils/audio';
import { getUserGameKey } from '../utils/userStore';

const ARROWS_PER_ROUND = 6;
const GRAVITY = 490;

interface StuckArrow {
  x: number;
  y: number;
  angle: number;
  zone: 'mouth' | 'leftEar' | 'rightEar' | 'ground';
}

interface FloatingCallout {
  x: number;
  y: number;
  vy: number;
  alpha: number;
  text: string;
  color: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
}

export const PitchPotGame: React.FC<{ userId: string }> = ({ userId }) => {
  const bestScoreKey = getUserGameKey(userId, 'pitchpot');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(bestScoreKey) || 0);
    } catch {
      return 0;
    }
  });
  const [arrowsLeft, setArrowsLeft] = useState(ARROWS_PER_ROUND);
  const [streak, setStreak] = useState(0);
  const [windVal, setWindVal] = useState(0);
  const [roundOver, setRoundOver] = useState(false);

  const gameRef = useRef({
    W: 420,
    H: 410,
    time: 0,
    score: 0,
    streak: 0,
    arrowsLeft: ARROWS_PER_ROUND,
    wind: 0, // horizontal acceleration px/s^2 (-85 .. +85)
    potX: 318, // varies slightly per round for replayability
    potY: 318,
    // Wind-borne golden silk ring target (穿环加分!)
    ringX: 206,
    ringY: 162,
    ringR: 22,
    ringHitThisArrow: false,
    // Slingshot aim state
    isAiming: false,
    aimStartX: 0,
    aimStartY: 0,
    aimCurrX: 0,
    aimCurrY: 0,
    launchVx: 0,
    launchVy: 0,
    // Flying arrow state
    flying: false,
    ax: 76,
    ay: 268,
    avx: 0,
    avy: 0,
    bouncedRim: false,
    stuck: [] as StuckArrow[],
    callouts: [] as FloatingCallout[],
    sparks: [] as Spark[],
  });

  const rollWind = () => {
    const w = Math.round((Math.random() * 2 - 1) * 70);
    gameRef.current.wind = w;
    setWindVal(w);
  };

  const resetGame = () => {
    const g = gameRef.current;
    g.score = 0;
    g.streak = 0;
    g.arrowsLeft = ARROWS_PER_ROUND;
    g.potX = 295 + Math.random() * 52;
    g.ringX = 182 + Math.random() * 54;
    g.ringY = 136 + Math.random() * 52;
    g.ringHitThisArrow = false;
    g.flying = false;
    g.isAiming = false;
    g.bouncedRim = false;
    g.stuck = [];
    g.callouts = [];
    g.sparks = [];
    setScore(0);
    setStreak(0);
    setArrowsLeft(ARROWS_PER_ROUND);
    setRoundOver(false);
    rollWind();
  };

  useEffect(() => {
    rollWind();
  }, []);

  const addScore = (pts: number, label: string, color: string, x: number, y: number, hit: boolean) => {
    const g = gameRef.current;
    if (hit) {
      g.streak += 1;
      const bonus = g.streak >= 2 ? (g.streak - 1) * 5 : 0;
      const total = pts + bonus;
      g.score += total;
      setScore(g.score);
      setStreak(g.streak);
      setBestScore((prev) => {
        const next = Math.max(prev, g.score);
        try {
          localStorage.setItem(bestScoreKey, String(next));
        } catch {
          // ignore
        }
        return next;
      });
      const fullText = bonus > 0 ? `${label} +${total} (连中×${g.streak})` : `${label} +${total}`;
      g.callouts.push({ x, y: y - 24, vy: -34, alpha: 1.35, text: fullText, color });
      soundEngine.playGuqinChime();
      if (navigator.vibrate) navigator.vibrate([20, 30, 25]);
    } else {
      g.streak = 0;
      setStreak(0);
      g.callouts.push({ x, y: y - 16, vy: -26, alpha: 1.15, text: label, color });
    }

    g.arrowsLeft -= 1;
    setArrowsLeft(g.arrowsLeft);
    if (g.arrowsLeft <= 0) {
      window.setTimeout(() => setRoundOver(true), 650);
    } else {
      // Shift wind gently after every shot for authentic skill fun!
      rollWind();
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 420;
    const H = 410;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = '100%';
    canvas.style.maxWidth = `${W}px`;
    canvas.style.height = 'auto';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    gameRef.current.W = W;
    gameRef.current.H = H;

    const launchOrigin = { x: 74, y: 266 };
    const groundY = 362;

    let rafId = 0;
    let lastTs = performance.now();

    const drawFeatheredArrow = (x: number, y: number, angle: number, length = 54) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      // Bamboo shaft (箭杆)
      ctx.strokeStyle = '#6A5138';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-length, 0);
      ctx.lineTo(0, 0);
      ctx.stroke();

      // Blunt weighted bronze tip (投壶箭端)
      ctx.fillStyle = '#4B5B57';
      ctx.beginPath();
      ctx.ellipse(1, 0, 4.5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // White & vermilion tail fletching feathers (箭羽)
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#B84A52';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(-length + 2, 0);
      ctx.lineTo(-length - 10, -5.5);
      ctx.lineTo(-length + 10, -4.5);
      ctx.lineTo(-length + 14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-length + 2, 0);
      ctx.lineTo(-length - 10, 5.5);
      ctx.lineTo(-length + 10, 4.5);
      ctx.lineTo(-length + 14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    };

    const drawBronzePotBack = (px: number, py: number) => {
      // Pot dimensions: mouth centered at (px, py - 86), width = 30px
      // Left ear at (px - 26, py - 68), Right ear at (px + 26, py - 68)
      ctx.save();
      ctx.translate(px, py);

      // Ground shadow
      ctx.fillStyle = 'rgba(54, 52, 46, 0.16)';
      ctx.beginPath();
      ctx.ellipse(0, 44, 42, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dark hollow interior of main mouth & two side ears (drawn BEHIND stuck arrows!)
      ctx.fillStyle = '#2A3532';
      ctx.beginPath();
      ctx.ellipse(0, -86, 15, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-25, -68, 6.5, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(25, -68, 6.5, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const drawBronzePotFront = (px: number, py: number) => {
      ctx.save();
      ctx.translate(px, py);

      const bronzeGrad = ctx.createLinearGradient(-32, 0, 32, 0);
      bronzeGrad.addColorStop(0, '#4E6B64');
      bronzeGrad.addColorStop(0.35, '#789A90');
      bronzeGrad.addColorStop(0.68, '#5C7C73');
      bronzeGrad.addColorStop(1, '#3D544E');

      // Left & Right tubular bronze ears (贯耳)
      ctx.fillStyle = bronzeGrad;
      ctx.strokeStyle = '#334440';
      ctx.lineWidth = 1.6;
      [-25, 25].forEach((ex) => {
        ctx.beginPath();
        ctx.roundRect(ex - 6.5, -68, 13, 30, 3);
        ctx.fill();
        ctx.stroke();
        // Ear attachment bands
        ctx.fillStyle = '#3D524C';
        ctx.fillRect(ex < 0 ? ex + 6 : ex - 12, -59, 6, 4);
        ctx.fillRect(ex < 0 ? ex + 6 : ex - 12, -46, 6, 4);
        ctx.fillStyle = bronzeGrad;
      });

      // Slender cylindrical neck + round belly + pedestal base (青铜投壶器型)
      ctx.beginPath();
      ctx.moveTo(-15, -86);
      ctx.quadraticCurveTo(0, -81, 15, -86);
      ctx.lineTo(14, -26);
      ctx.bezierCurveTo(34, -14, 34, 24, 18, 36);
      ctx.lineTo(22, 44);
      ctx.quadraticCurveTo(0, 49, -22, 44);
      ctx.lineTo(-18, 36);
      ctx.bezierCurveTo(-34, 24, -34, -14, -14, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Traditional antique cloud-scroll inlay bands (云雷纹饰带)
      ctx.strokeStyle = 'rgba(232, 218, 184, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-14, -38);
      ctx.quadraticCurveTo(0, -34, 14, -38);
      ctx.moveTo(-27, 4);
      ctx.quadraticCurveTo(0, 12, 27, 4);
      ctx.moveTo(-26, 12);
      ctx.quadraticCurveTo(0, 20, 26, 12);
      ctx.stroke();

      // Subtle bronze highlight sheen
      ctx.strokeStyle = 'rgba(255, 252, 240, 0.35)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-6, -78);
      ctx.lineTo(-6, -32);
      ctx.stroke();

      // Crisp mouth rim lip
      ctx.strokeStyle = '#334440';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-15, -86);
      ctx.quadraticCurveTo(0, -80, 15, -86);
      ctx.stroke();

      ctx.restore();
    };

    const render = (ts: number) => {
      const dt = Math.min(0.033, (ts - lastTs) / 1000);
      lastTs = ts;
      const g = gameRef.current;
      g.time += dt;

      const ringYNow = g.ringY + Math.sin(g.time * 1.9) * 18;

      // Physics step for flying arrow
      if (g.flying) {
        const prevX = g.ax;
        const prevY = g.ay;
        g.avx += g.wind * dt;
        g.avy += GRAVITY * dt;
        g.ax += g.avx * dt;
        g.ay += g.avy * dt;

        // Bonus Golden Silk Ring check (凌空穿环 +15!)
        if (!g.ringHitThisArrow) {
          const dRing = Math.hypot(g.ax - g.ringX, g.ay - ringYNow);
          if (dRing <= g.ringR + 4) {
            g.ringHitThisArrow = true;
            g.score += 15;
            setScore(g.score);
            soundEngine.playGuqinChime();
            g.callouts.push({
              x: g.ringX,
              y: ringYNow - 18,
              vy: -32,
              alpha: 1.3,
              text: '穿环妙箭 +15',
              color: '#B67B28',
            });
            for (let k = 0; k < 10; k++) {
              const a = (k / 10) * Math.PI * 2;
              g.sparks.push({
                x: g.ringX + Math.cos(a) * g.ringR,
                y: ringYNow + Math.sin(a) * g.ringR,
                vx: Math.cos(a) * 65,
                vy: Math.sin(a) * 65,
                alpha: 1,
              });
            }
          }
        }

        const mouthY = g.potY - 86;
        const earY = g.potY - 68;
        const angle = Math.atan2(g.avy, g.avx);

        // Check descending entry into Main Mouth (x: potX ± 13)
        if (g.avy > 0 && prevY <= mouthY && g.ay >= mouthY) {
          const tCross = (mouthY - prevY) / Math.max(0.01, g.ay - prevY);
          const hitX = prevX + (g.ax - prevX) * tCross;
          const dx = Math.abs(hitX - g.potX);

          if (dx <= 13.5) {
            g.flying = false;
            g.stuck.push({
              x: hitX,
              y: mouthY + 12,
              angle: angle * 0.45 + Math.PI * 0.25,
              zone: 'mouth',
            });
            addScore(
              g.bouncedRim ? 15 : 10,
              g.bouncedRim ? '骁箭反弹入壶！' : '满堂彩 · 中口',
              '#2F574C',
              g.potX,
              mouthY,
              true
            );
          } else if (dx <= 19.5 && !g.bouncedRim) {
            // Realistic Bronze Rim Clank & Bounce!
            g.bouncedRim = true;
            g.ay = mouthY - 2;
            g.avy = -Math.abs(g.avy) * 0.44;
            g.avx = (hitX < g.potX ? -1 : 1) * (40 + Math.random() * 45) + g.avx * 0.25;
            soundEngine.playRulerTap();
            for (let k = 0; k < 6; k++) {
              g.sparks.push({
                x: hitX,
                y: mouthY,
                vx: (Math.random() - 0.5) * 110,
                vy: -40 - Math.random() * 80,
                alpha: 1,
              });
            }
          }
        }

        // Check descending entry into Left or Right Bronze Ears (贯耳 +25!)
        if (g.flying && g.avy > 0 && prevY <= earY && g.ay >= earY) {
          const tCross = (earY - prevY) / Math.max(0.01, g.ay - prevY);
          const hitX = prevX + (g.ax - prevX) * tCross;
          const dLeft = Math.abs(hitX - (g.potX - 25));
          const dRight = Math.abs(hitX - (g.potX + 25));

          if (dLeft <= 7.5 || dRight <= 7.5) {
            const isLeft = dLeft <= 7.5;
            g.flying = false;
            g.stuck.push({
              x: isLeft ? g.potX - 25 : g.potX + 25,
              y: earY + 10,
              angle: Math.PI * 0.48 + (isLeft ? -0.1 : 0.1),
              zone: isLeft ? 'leftEar' : 'rightEar',
            });
            addScore(25, '贯耳绝技！', '#C04851', g.potX, earY - 12, true);
          }
        }

        // Check side collision with bronze pot body
        if (
          g.flying &&
          g.ay > mouthY + 4 &&
          g.ay < g.potY + 42 &&
          Math.abs(g.ax - g.potX) < 20
        ) {
          g.avx = -Math.abs(g.avx) * 0.35;
          g.avy *= 0.6;
          soundEngine.playRulerTap();
        }

        // Ground miss or out-of-bounds
        if (g.flying && (g.ay >= groundY || g.ax > W + 30 || g.ax < -30)) {
          g.flying = false;
          if (g.ay >= groundY && g.ax > 20 && g.ax < W - 20) {
            g.stuck.push({ x: g.ax, y: groundY, angle: Math.min(0.6, angle), zone: 'ground' });
          }
          soundEngine.playBambooClack();
          addScore(0, '差之毫厘', '#8C9498', Math.min(W - 60, Math.max(60, g.ax)), groundY - 12, false);
        }
      }

      // =====================================================
      // DRAW JIANGNAN BAIJINGTU COURTYARD ARENA
      // =====================================================
      ctx.clearRect(0, 0, W, H);

      // Soft warm misty ink-paper sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
      skyGrad.addColorStop(0, '#F3F7F4');
      skyGrad.addColorStop(0.55, '#FAF8F2');
      skyGrad.addColorStop(1, '#EFECE2');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, groundY);

      // Distant misty Jiangnan mountain silhouettes (远山淡墨)
      ctx.fillStyle = 'rgba(136, 165, 155, 0.22)';
      ctx.beginPath();
      ctx.moveTo(0, 178);
      ctx.quadraticCurveTo(68, 122, 148, 156);
      ctx.quadraticCurveTo(232, 108, 316, 146);
      ctx.quadraticCurveTo(372, 124, W, 150);
      ctx.lineTo(W, groundY - 36);
      ctx.lineTo(0, groundY - 36);
      ctx.closePath();
      ctx.fill();

      // Whitewashed courtyard garden wall with dark grey Huizhou tiles (粉墙黛瓦)
      const wallTop = 212;
      ctx.fillStyle = '#F7F4EC';
      ctx.fillRect(0, wallTop, W, groundY - 36 - wallTop);
      // Dark tile coping along garden wall
      ctx.fillStyle = '#536064';
      ctx.fillRect(0, wallTop - 9, W, 10);
      ctx.fillStyle = '#3B4548';
      ctx.fillRect(0, wallTop + 1, W, 3);
      for (let tx = 0; tx < W; tx += 14) {
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(tx, wallTop - 8, 6, 8);
      }

      // Lush swaying ink-painted bamboo grove behind wall (青竹摇曳)
      const windSway = Math.sin(g.time * 1.8) * (4 + Math.abs(g.wind) * 0.09) + g.wind * 0.12;
      const drawBamboo = (bx: number, h: number, scale: number) => {
        ctx.save();
        ctx.strokeStyle = 'rgba(72, 114, 98, 0.55)';
        ctx.lineWidth = 2.6 * scale;
        ctx.beginPath();
        ctx.moveTo(bx, wallTop - 6);
        ctx.quadraticCurveTo(bx + windSway * 0.4, wallTop - h * 0.5, bx + windSway, wallTop - h);
        ctx.stroke();
        // Painted bamboo leaf clusters
        ctx.fillStyle = 'rgba(78, 124, 104, 0.58)';
        for (let k = 1; k <= 4; k++) {
          const frac = k * 0.22;
          const lx = bx + windSway * frac * frac;
          const ly = wallTop - h * frac;
          const dir = k % 2 === 0 ? 1 : -1;
          for (let j = -1; j <= 1; j++) {
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(dir * (0.45 + j * 0.28) + windSway * 0.012);
            ctx.beginPath();
            ctx.ellipse(dir * 10 * scale, 0, 11 * scale, 2.3 * scale, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
        ctx.restore();
      };
      drawBamboo(44, 152, 0.95);
      drawBamboo(64, 126, 0.8);
      drawBamboo(354, 160, 1.0);
      drawBamboo(378, 134, 0.84);

      // Upturned Jiangnan roof eaves in top corners
      ctx.fillStyle = '#4B585B';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(106, 0);
      ctx.quadraticCurveTo(72, 34, 0, 44);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(W, 0);
      ctx.lineTo(W - 106, 0);
      ctx.quadraticCurveTo(W - 72, 34, W, 44);
      ctx.closePath();
      ctx.fill();

      // Bluestone courtyard floor with tiled perspective lines (青石板庭院)
      const floorGrad = ctx.createLinearGradient(0, groundY - 40, 0, H);
      floorGrad.addColorStop(0, '#E7E6DF');
      floorGrad.addColorStop(1, '#D4D6CE');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, groundY - 38, W, H - (groundY - 38));
      ctx.strokeStyle = 'rgba(130, 138, 132, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, groundY - 38);
      ctx.lineTo(W, groundY - 38);
      ctx.moveTo(0, groundY - 12);
      ctx.lineTo(W, groundY - 12);
      ctx.moveTo(0, groundY + 18);
      ctx.lineTo(W, groundY + 18);
      for (let gx = 40; gx < W; gx += 68) {
        ctx.moveTo(gx, groundY - 38);
        ctx.lineTo(gx - 18, H);
      }
      ctx.stroke();

      // Swaying Red Palace Lantern & Wind Silk Ribbon at top-center (风向灯笼飘带)
      const poleX = W * 0.5;
      const poleY = 24;
      const lanternTilt = (g.wind / 85) * 0.24 + Math.sin(g.time * 2.4) * 0.04;
      ctx.save();
      ctx.translate(poleX, 0);
      ctx.rotate(lanternTilt);
      ctx.strokeStyle = '#6E5B48';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, poleY);
      ctx.stroke();
      // Lantern body
      const lGrad = ctx.createRadialGradient(-3, poleY + 10, 2, 0, poleY + 12, 15);
      lGrad.addColorStop(0, '#F6B27A');
      lGrad.addColorStop(0.55, '#D14B46');
      lGrad.addColorStop(1, '#8D2824');
      ctx.fillStyle = lGrad;
      ctx.beginPath();
      ctx.ellipse(0, poleY + 12, 12, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4A3828';
      ctx.fillRect(-6, poleY + 1, 12, 3);
      ctx.fillRect(-5, poleY + 21, 10, 3);
      // Tassel
      ctx.strokeStyle = '#C04851';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, poleY + 24);
      ctx.quadraticCurveTo(g.wind * 0.14, poleY + 34, g.wind * 0.22, poleY + 42);
      ctx.stroke();
      ctx.restore();

      // Wind silk ribbon showing exact wind direction & magnitude
      const windDir = g.wind === 0 ? 1 : Math.sign(g.wind);
      const windLen = 16 + Math.abs(g.wind) * 0.48;
      const flutter = Math.sin(g.time * (4.2 + Math.abs(g.wind) * 0.08)) * 4;
      ctx.strokeStyle = '#C04851';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(poleX + 14, poleY + 12);
      ctx.quadraticCurveTo(
        poleX + 14 + windDir * windLen * 0.5,
        poleY + 12 + flutter,
        poleX + 14 + windDir * windLen,
        poleY + 12 - flutter * 0.7
      );
      ctx.stroke();

      // Interactive Floating Golden Jade Ring Target (凌空悬环 · 穿环 +15)
      ctx.save();
      ctx.strokeStyle = g.ringHitThisArrow ? 'rgba(182, 123, 40, 0.25)' : 'rgba(192, 72, 81, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(g.ringX, 0);
      ctx.lineTo(g.ringX, ringYNow - g.ringR);
      ctx.stroke();

      ctx.strokeStyle = g.ringHitThisArrow ? 'rgba(218, 165, 65, 0.35)' : '#D09432';
      ctx.lineWidth = g.ringHitThisArrow ? 2 : 3.6;
      ctx.beginPath();
      ctx.ellipse(g.ringX, ringYNow, 8.5, g.ringR, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (!g.ringHitThisArrow) {
        ctx.fillStyle = 'rgba(214, 163, 68, 0.13)';
        ctx.fill();
        ctx.fillStyle = '#9D691E';
        ctx.font = '10.5px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.fillText('穿环+15', g.ringX, ringYNow - g.ringR - 6);
      }
      ctx.restore();

      // Target Bronze Pitch-Pot (Back mouth -> Stuck arrows -> Front bronze body!)
      drawBronzePotBack(g.potX, g.potY);
      g.stuck.forEach((sa) => {
        if (sa.zone !== 'ground') {
          drawFeatheredArrow(sa.x, sa.y, sa.angle, 48);
        }
      });
      drawBronzePotFront(g.potX, g.potY);

      // Ground-missed arrows
      g.stuck.forEach((sa) => {
        if (sa.zone === 'ground') {
          drawFeatheredArrow(sa.x, sa.y, sa.angle, 46);
        }
      });

      // Subtle throwing stand marker on left
      ctx.fillStyle = 'rgba(63, 111, 98, 0.12)';
      ctx.beginPath();
      ctx.arc(launchOrigin.x, launchOrigin.y, 26, 0, Math.PI * 2);
      ctx.fill();

      // Aiming Arrow & Short Skill Preview Arc (first 32% of trajectory!)
      if (!g.flying && g.arrowsLeft > 0) {
        const aimAngle = g.isAiming
          ? Math.atan2(g.launchVy, g.launchVx)
          : -0.78;
        drawFeatheredArrow(launchOrigin.x + 14, launchOrigin.y, aimAngle, 52);

        if (g.isAiming && Math.hypot(g.launchVx, g.launchVy) > 90) {
          ctx.save();
          ctx.fillStyle = 'rgba(63, 111, 98, 0.55)';
          for (let step = 1; step <= 9; step++) {
            const st = step * 0.055;
            const px = launchOrigin.x + g.launchVx * st + 0.5 * g.wind * st * st;
            const py = launchOrigin.y + g.launchVy * st + 0.5 * GRAVITY * st * st;
            ctx.globalAlpha = Math.max(0.1, 0.75 - step * 0.07);
            ctx.beginPath();
            ctx.arc(px, py, 2.6 - step * 0.14, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Active Flying Arrow
      if (g.flying) {
        drawFeatheredArrow(g.ax, g.ay, Math.atan2(g.avy, g.avx), 54);
      }

      // Rim collision sparks
      for (let i = g.sparks.length - 1; i >= 0; i--) {
        const sp = g.sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 260 * dt;
        sp.alpha -= dt * 2.4;
        if (sp.alpha <= 0) {
          g.sparks.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(245, 206, 118, ${sp.alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Floating calligraphy score callouts
      for (let i = g.callouts.length - 1; i >= 0; i--) {
        const co = g.callouts[i];
        co.y += co.vy * dt;
        co.alpha -= dt * 0.78;
        if (co.alpha <= 0) {
          g.callouts.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, co.alpha);
        ctx.font = '600 18px "Ma Shan Zheng", "KaiTi", serif';
        ctx.fillStyle = co.color;
        ctx.textAlign = 'center';
        ctx.fillText(co.text, co.x, co.y);
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const getCanvasPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = gameRef.current.W / Math.max(1, rect.width);
    const scaleY = gameRef.current.H / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    if (g.flying || g.arrowsLeft <= 0) return;
    const pt = getCanvasPt(e);
    g.isAiming = true;
    g.aimStartX = pt.x;
    g.aimStartY = pt.y;
    g.aimCurrX = pt.x;
    g.aimCurrY = pt.y;
    g.launchVx = 0;
    g.launchVy = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    if (!g.isAiming) return;
    const pt = getCanvasPt(e);
    g.aimCurrX = pt.x;
    g.aimCurrY = pt.y;
    // Pull-back slingshot vector: pulling left-down aims right-up!
    const rawVx = (g.aimStartX - pt.x) * 4.2;
    const rawVy = (g.aimStartY - pt.y) * 4.4;
    const mag = Math.hypot(rawVx, rawVy);
    const maxSpeed = 620;
    const scale = mag > maxSpeed ? maxSpeed / mag : 1;
    g.launchVx = Math.max(40, rawVx * scale);
    g.launchVy = Math.min(-60, rawVy * scale);
  };

  const handleUp = () => {
    const g = gameRef.current;
    if (!g.isAiming) return;
    g.isAiming = false;
    if (Math.hypot(g.launchVx, g.launchVy) < 95) return;

    g.flying = true;
    g.bouncedRim = false;
    g.ringHitThisArrow = false;
    g.ax = 74;
    g.ay = 266;
    g.avx = g.launchVx;
    g.avy = g.launchVy;
    soundEngine.playToss();
  };

  const windText =
    Math.abs(windVal) < 12
      ? '庭院静风'
      : windVal > 0
      ? `顺风 → ${(windVal / 25).toFixed(1)}`
      : `逆风 ← ${(Math.abs(windVal) / 25).toFixed(1)}`;

  return (
    <div className="mini-game-inner">
      <div className="pp-header-row">
        <div>
          <h2>庭院投壶 · 歇息雅戏</h2>
          <p>中口 +10，贯耳 +25，壶沿反弹 +15，凌空穿金环 +15</p>
        </div>
        <button type="button" className="ink-chip-btn" onClick={resetGame}>
          <RotateCcw size={14} />
          重开一局
        </button>
      </div>

      {/* Crisp Score & Wind HUD */}
      <div className="pp-hud">
        <div className="pp-stat">
          <span>本局得分</span>
          <strong>{score}</strong>
        </div>
        <div className="pp-stat">
          <span>余矢</span>
          <strong>
            {arrowsLeft} / {ARROWS_PER_ROUND}
          </strong>
        </div>
        <div className="pp-stat">
          <span className="pp-wind-label">
            <Wind size={13} />
            {windText}
          </span>
          <strong>{streak >= 2 ? `连中 ×${streak}` : '蓄力拉箭'}</strong>
        </div>
        <div className="pp-stat">
          <span className="pp-best-label">
            <Trophy size={13} />
            最高
          </span>
          <strong>{bestScore}</strong>
        </div>
      </div>

      {/* 60fps Interactive Courtyard Canvas */}
      <div className="pp-canvas-frame">
        <canvas
          ref={canvasRef}
          className="pp-canvas"
          onPointerDown={handleDown}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          onPointerCancel={handleUp}
        />

        {roundOver && (
          <div className="pp-over-overlay">
            <div className="pp-over-card">
              <span className="lot-rank-tag">一局已毕</span>
              <h3>
                共得 <strong>{score}</strong> 分
              </h3>
              <p>
                {score >= 60
                  ? '箭无虚发，颇有古风雅士之气度！'
                  : score >= 25
                  ? '手感渐入佳境，歇口气再回书案吧。'
                  : '顺逆风颇有讲究，不妨再试一局！'}
              </p>
              <button type="button" className="btn-ink-primary" onClick={resetGame}>
                <RotateCcw size={15} />
                再来一局
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="pp-drag-hint">按住画布向左下方拉弓蓄力，松手掷箭（注意观察上方红飘带风向）</p>
    </div>
  );
};
