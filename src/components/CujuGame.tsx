import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import { soundEngine } from '../utils/audio';
import { getUserGameKey } from '../utils/userStore';

const BASE_GRAVITY = 690;
const MAX_LIVES = 3;
const KICK_ZONE_Y = 212;

type BuffKind = 'slow' | 'double' | 'wide';

interface FloatingBuff {
  x: number;
  y: number;
  vx: number;
  kind: BuffKind;
  life: number;
}

interface KickRipple {
  x: number;
  y: number;
  r: number;
  alpha: number;
  color: string;
}

interface FloatingNote {
  x: number;
  y: number;
  vy: number;
  alpha: number;
  text: string;
  color: string;
}

interface BellTarget {
  x: number;
  y: number;
  swing: number;
  swingVel: number;
  cd: number;
}

export const CujuGame: React.FC<{ userId: string }> = ({ userId }) => {
  const bestCujuKey = getUserGameKey(userId, 'cuju');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [score, setScore] = useState(0);
  const [juggles, setJuggles] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [activeBuffLabel, setActiveBuffLabel] = useState<string>('待开脚');
  const [gameOver, setGameOver] = useState(false);
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(bestCujuKey) || 0);
    } catch {
      return 0;
    }
  });

  const simRef = useRef({
    W: 420,
    H: 410,
    time: 0,
    started: false,
    over: false,
    lives: MAX_LIVES,
    x: 210,
    y: 264,
    vx: 0,
    vy: 0,
    rot: 0,
    vrot: 0,
    kickCd: 0,
    respawnWait: 0,
    wind: 0,
    fireMode: 0,
    score: 0,
    juggles: 0,
    streak: 0,
    // Targets
    hoopX: 210,
    hoopY: 132,
    hoopCd: 0,
    goldRingX: 140,
    goldRingY: 74,
    goldCd: 0,
    bells: [
      { x: 54, y: 122, swing: 0, swingVel: 0, cd: 0 },
      { x: 366, y: 122, swing: 0, swingVel: 0, cd: 0 },
    ] as BellTarget[],
    buffs: [] as FloatingBuff[],
    buffSpawnTimer: 6,
    slowLeft: 0,
    doubleLeft: 0,
    wideLeft: 0,
    downX: 0,
    downY: 0,
    downTime: 0,
    ripples: [] as KickRipple[],
    notes: [] as FloatingNote[],
    trail: [] as { x: number; y: number; alpha: number; fiery: boolean }[],
  });

  const commitBest = (val: number) => {
    setBestScore((prev) => {
      const next = Math.max(prev, val);
      try {
        localStorage.setItem(bestCujuKey, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const resetCuju = () => {
    const s = simRef.current;
    s.started = false;
    s.over = false;
    s.lives = MAX_LIVES;
    s.x = 210;
    s.y = 264;
    s.vx = 0;
    s.vy = 0;
    s.rot = 0;
    s.vrot = 0;
    s.kickCd = 0;
    s.respawnWait = 0;
    s.wind = 0;
    s.fireMode = 0;
    s.score = 0;
    s.juggles = 0;
    s.streak = 0;
    s.hoopCd = 0;
    s.goldCd = 0;
    s.buffs = [];
    s.buffSpawnTimer = 5.5;
    s.slowLeft = 0;
    s.doubleLeft = 0;
    s.wideLeft = 0;
    s.ripples = [];
    s.notes = [];
    s.trail = [];
    setScore(0);
    setJuggles(0);
    setLives(MAX_LIVES);
    setActiveBuffLabel('待开脚');
    setGameOver(false);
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

    const ballR = 24;
    const groundY = 368;

    let rafId = 0;
    let lastTs = performance.now();

    const getMultiplier = (streak: number, doubleLeft: number) => {
      const base = streak >= 15 ? 4 : streak >= 10 ? 3 : streak >= 5 ? 2 : 1;
      return doubleLeft > 0 ? base * 2 : base;
    };

    const addPts = (basePts: number, text: string, color: string, x: number, y: number) => {
      const s = simRef.current;
      const mult = getMultiplier(s.streak, s.doubleLeft);
      const gain = basePts * mult;
      s.score += gain;
      setScore(s.score);
      commitBest(s.score);
      const label = mult > 1 ? `${text} +${gain} (×${mult})` : `${text} +${gain}`;
      s.notes.push({ x, y, vy: -36, alpha: 1.35, text: label, color });
    };

    const render = (ts: number) => {
      const dt = Math.min(0.033, (ts - lastTs) / 1000);
      lastTs = ts;
      const s = simRef.current;
      s.time += dt;

      if (s.kickCd > 0) s.kickCd = Math.max(0, s.kickCd - dt);
      if (s.hoopCd > 0) s.hoopCd = Math.max(0, s.hoopCd - dt);
      if (s.goldCd > 0) s.goldCd = Math.max(0, s.goldCd - dt);
      if (s.fireMode > 0) s.fireMode = Math.max(0, s.fireMode - dt);
      if (s.slowLeft > 0) s.slowLeft = Math.max(0, s.slowLeft - dt);
      if (s.doubleLeft > 0) s.doubleLeft = Math.max(0, s.doubleLeft - dt);
      if (s.wideLeft > 0) s.wideLeft = Math.max(0, s.wideLeft - dt);

      // Progressive challenge: shifting wind & faster speed as score grows!
      const difficulty = Math.min(1, s.score / 180);
      s.wind = Math.sin(s.time * 0.55) * (25 + difficulty * 95);

      const multNow = getMultiplier(s.streak, s.doubleLeft);
      const labelNow = s.doubleLeft > 0
        ? `锦囊双倍 ${Math.ceil(s.doubleLeft)}s`
        : s.slowLeft > 0
        ? `青玉缓落 ${Math.ceil(s.slowLeft)}s`
        : s.wideLeft > 0
        ? `广袖大环 ${Math.ceil(s.wideLeft)}s`
        : multNow > 1
        ? `连击 ×${multNow}`
        : Math.abs(s.wind) > 55
        ? s.wind > 0
          ? '横风向右 →'
          : '← 横风向左'
        : s.started
        ? '盯紧落点'
        : '点球开脚';
      setActiveBuffLabel((prev) => (prev === labelNow ? prev : labelNow));

      // Moving targets speed up slightly with difficulty
      s.hoopX = W * 0.5 + Math.sin(s.time * (1.05 + difficulty * 0.55)) * 112;
      s.goldRingX = W * 0.5 + Math.cos(s.time * (1.4 + difficulty * 0.65)) * 130;
      const hoopHalfW = s.wideLeft > 0 ? 42 : 28;

      s.bells.forEach((b) => {
        if (b.cd > 0) b.cd = Math.max(0, b.cd - dt);
        const accel = -18 * b.swing - 2.6 * b.swingVel;
        b.swingVel += accel * dt;
        b.swing += b.swingVel * dt;
      });

      // Spawn buffs
      if (s.started && !s.over) {
        s.buffSpawnTimer -= dt;
        if (s.buffSpawnTimer <= 0 && s.buffs.length < 2) {
          s.buffSpawnTimer = 8 + Math.random() * 4;
          const kinds: BuffKind[] = ['slow', 'double', 'wide'];
          const kind = kinds[Math.floor(Math.random() * kinds.length)];
          const fromLeft = Math.random() < 0.5;
          s.buffs.push({
            x: fromLeft ? 20 : W - 20,
            y: 148 + Math.random() * 88,
            vx: (fromLeft ? 1 : -1) * (44 + Math.random() * 24),
            kind,
            life: 10,
          });
        }
      }

      for (let i = s.buffs.length - 1; i >= 0; i--) {
        const bf = s.buffs[i];
        bf.life -= dt;
        bf.x += bf.vx * dt;
        bf.y += Math.sin(s.time * 3 + i) * 14 * dt;
        if (bf.life <= 0 || bf.x < -25 || bf.x > W + 25) {
          s.buffs.splice(i, 1);
          continue;
        }
        if (s.started && !s.over && Math.hypot(s.x - bf.x, s.y - bf.y) < ballR + 15) {
          soundEngine.playGuqinChime();
          if (bf.kind === 'slow') {
            s.slowLeft = 6;
            addPts(8, '青玉缓落', '#2F574C', bf.x, bf.y - 12);
          } else if (bf.kind === 'double') {
            s.doubleLeft = 7.5;
            addPts(8, '锦囊双倍', '#C04851', bf.x, bf.y - 12);
          } else {
            s.wideLeft = 8;
            addPts(8, '广袖大环', '#B67B28', bf.x, bf.y - 12);
          }
          s.ripples.push({ x: bf.x, y: bf.y, r: 8, alpha: 0.9, color: '#D6A142' });
          s.buffs.splice(i, 1);
        }
      }

      // Respawn pause after dropping a ball
      if (s.respawnWait > 0 && !s.over) {
        s.respawnWait = Math.max(0, s.respawnWait - dt);
        if (s.respawnWait === 0) {
          s.x = 130 + Math.random() * 160;
          s.y = 140;
          s.vx = (Math.random() - 0.5) * 95;
          s.vy = 20;
        }
      } else if (s.started && !s.over) {
        // Real gravity + escalating speed + crosswind!
        const grav = (BASE_GRAVITY + difficulty * 195) * (s.slowLeft > 0 ? 0.66 : 1);
        s.vy += grav * dt;
        s.vx += s.wind * 0.45 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vrot * dt;

        if (Math.hypot(s.vx, s.vy) > 165 || s.fireMode > 0) {
          s.trail.push({ x: s.x, y: s.y, alpha: s.fireMode > 0 ? 0.72 : 0.32, fiery: s.fireMode > 0 });
          if (s.trail.length > 12) s.trail.shift();
        }

        // Side walls
        if (s.x < ballR + 12) {
          s.x = ballR + 12;
          s.vx = Math.abs(s.vx) * 0.84;
          s.vrot *= -0.75;
          soundEngine.playBambooClack();
        } else if (s.x > W - ballR - 12) {
          s.x = W - ballR - 12;
          s.vx = -Math.abs(s.vx) * 0.84;
          s.vrot *= -0.75;
          soundEngine.playBambooClack();
        }

        if (s.y < ballR + 12) {
          s.y = ballR + 12;
          s.vy = Math.abs(s.vy) * 0.55;
        }

        // Target 1: Fengliuyan hoop
        if (s.hoopCd <= 0 && Math.abs(s.x - s.hoopX) < hoopHalfW && Math.abs(s.y - s.hoopY) < 17) {
          s.hoopCd = 0.75;
          soundEngine.playGuqinChime();
          if (navigator.vibrate) navigator.vibrate([20, 25, 20]);
          addPts(10, '穿风流眼！', '#C04851', s.hoopX, s.hoopY - 18);
          s.ripples.push({ x: s.hoopX, y: s.hoopY, r: 16, alpha: 0.9, color: '#C04851' });
        }

        // Target 2: High Golden Ring
        if (s.goldCd <= 0 && Math.abs(s.x - s.goldRingX) < 22 && Math.abs(s.y - s.goldRingY) < 15) {
          s.goldCd = 0.9;
          soundEngine.playGuqinChime();
          if (navigator.vibrate) navigator.vibrate([25, 30, 35]);
          addPts(20, '穿云金环！', '#B67B28', s.goldRingX, s.goldRingY - 14);
          s.ripples.push({ x: s.goldRingX, y: s.goldRingY, r: 12, alpha: 0.95, color: '#D6A142' });
        }

        // Target 3: Hanging bronze bells
        s.bells.forEach((b) => {
          if (b.cd <= 0 && Math.hypot(s.x - b.x, s.y - b.y) < ballR + 14) {
            b.cd = 0.8;
            b.swingVel = s.vx > 0 ? 7.5 : -7.5;
            s.vx = -s.vx * 0.68;
            soundEngine.playGuqinChime();
            addPts(8, '振响铜铃', '#2F574C', b.x, b.y - 16);
          }
        });

        // Ground drop -> real miss! Extinguish 1 lantern and reset toss
        if (s.y >= groundY - ballR) {
          s.y = groundY - ballR;
          s.streak = 0;
          s.fireMode = 0;
          s.vx = 0;
          s.vy = 0;
          s.lives -= 1;
          setLives(s.lives);
          soundEngine.playRulerTap();
          if (navigator.vibrate) navigator.vibrate([60, 40, 60]);

          if (s.lives <= 0) {
            s.over = true;
            setGameOver(true);
          } else {
            s.respawnWait = 0.65;
            s.notes.push({
              x: s.x,
              y: groundY - 38,
              vy: -28,
              alpha: 1.35,
              text: `失球熄一灯 · 余 ${s.lives} 盏`,
              color: '#C04851',
            });
          }
        }
      } else if (!s.started) {
        s.y = 264 + Math.sin(s.time * 2.8) * 6;
        s.rot = Math.sin(s.time * 1.4) * 0.14;
      }

      // =====================================================
      // DRAW TANG-SONG COURTYARD ARENA
      // =====================================================
      ctx.clearRect(0, 0, W, H);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#F5F8F6');
      bg.addColorStop(0.68, '#FAF8F1');
      bg.addColorStop(1, '#E7E4D8');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Distant hills
      ctx.fillStyle = 'rgba(130, 158, 148, 0.2)';
      ctx.beginPath();
      ctx.moveTo(0, 260);
      ctx.quadraticCurveTo(105, 200, 210, 232);
      ctx.quadraticCurveTo(320, 192, W, 246);
      ctx.lineTo(W, groundY);
      ctx.lineTo(0, groundY);
      ctx.closePath();
      ctx.fill();

      // Lower-court Kick Zone line (起脚区 — ball must descend below this line to be kicked!)
      ctx.save();
      const ballInZone = s.y >= KICK_ZONE_Y - 12;
      ctx.fillStyle = ballInZone ? 'rgba(63, 111, 98, 0.08)' : 'rgba(63, 111, 98, 0.03)';
      ctx.fillRect(25, KICK_ZONE_Y, W - 50, groundY - KICK_ZONE_Y);
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = ballInZone ? 'rgba(63, 111, 98, 0.55)' : 'rgba(120, 136, 130, 0.32)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(25, KICK_ZONE_Y);
      ctx.lineTo(W - 25, KICK_ZONE_Y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = ballInZone ? '#2F574C' : 'rgba(110, 122, 118, 0.65)';
      ctx.font = '11px "Noto Serif SC", serif';
      ctx.textAlign = 'right';
      ctx.fillText(ballInZone ? '落入起脚区 · 可击球！' : '等球落入虚线下方再踢', W - 32, KICK_ZONE_Y - 6);
      ctx.restore();

      // Cuju pillars & beam
      ctx.fillStyle = '#B8544E';
      ctx.fillRect(18, 22, 7, groundY - 22);
      ctx.fillRect(W - 25, 22, 7, groundY - 22);
      ctx.fillStyle = '#536064';
      ctx.fillRect(10, 16, W - 20, 9);

      // Floor
      ctx.fillStyle = '#DFE1D9';
      ctx.fillRect(0, groundY, W, H - groundY);
      ctx.strokeStyle = '#C2C7BF';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(W, groundY);
      ctx.stroke();

      // Hanging bells
      s.bells.forEach((b) => {
        ctx.save();
        ctx.translate(b.x, 24);
        ctx.rotate(b.swing);
        ctx.strokeStyle = '#7A634A';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, b.y - 24 - 11);
        ctx.stroke();
        const by = b.y - 24;
        ctx.fillStyle = '#C69747';
        ctx.strokeStyle = '#6A4E1F';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-9, by + 9);
        ctx.quadraticCurveTo(-8, by - 9, 0, by - 11);
        ctx.quadraticCurveTo(8, by - 9, 9, by + 9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });

      // High Golden Ring
      ctx.save();
      ctx.strokeStyle = '#D29834';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.ellipse(s.goldRingX, s.goldRingY, 20, 9.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#9C6B1D';
      ctx.font = '10.5px "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.fillText('穿云环 +20', s.goldRingX, s.goldRingY - 14);
      ctx.restore();

      // Fengliuyan silk hoop
      ctx.save();
      ctx.strokeStyle = '#C04851';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(s.hoopX, s.hoopY, hoopHalfW, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(192, 72, 81, 0.09)';
      ctx.fill();
      ctx.fillStyle = '#9F3740';
      ctx.font = '11px "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.fillText('风流眼 +10', s.hoopX, s.hoopY - 15);
      ctx.restore();

      // Buff charms
      s.buffs.forEach((bf) => {
        ctx.save();
        ctx.translate(bf.x, bf.y);
        const col = bf.kind === 'slow' ? '#3F6F62' : bf.kind === 'double' ? '#C04851' : '#C48B2E';
        const txt = bf.kind === 'slow' ? '玉' : bf.kind === 'double' ? '倍' : '宽';
        ctx.fillStyle = 'rgba(255, 253, 248, 0.95)';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.font = '600 13px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(txt, 0, 1);
        ctx.restore();
      });

      if (s.respawnWait <= 0) {
        // Ball shadow
        const heightFrac = Math.max(0.2, Math.min(1, (s.y - 40) / (groundY - 40)));
        ctx.fillStyle = `rgba(42, 54, 48, ${0.08 + heightFrac * 0.2})`;
        ctx.beginPath();
        ctx.ellipse(s.x, groundY + 6, 12 + heightFrac * 15, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Motion trail
        for (let i = s.trail.length - 1; i >= 0; i--) {
          const tr = s.trail[i];
          tr.alpha -= dt * 2.4;
          if (tr.alpha <= 0) {
            s.trail.splice(i, 1);
            continue;
          }
          ctx.fillStyle = tr.fiery
            ? `rgba(218, 96, 62, ${tr.alpha * 0.6})`
            : `rgba(182, 134, 72, ${tr.alpha * 0.35})`;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y, 13 * (i / Math.max(1, s.trail.length)), 0, Math.PI * 2);
          ctx.fill();
        }

        // Glow ring when ball is kickable inside zone!
        if (ballInZone && s.kickCd <= 0 && !s.over) {
          ctx.strokeStyle = 'rgba(63, 111, 98, 0.42)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(s.x, s.y, ballR + 5 + Math.sin(s.time * 8) * 2, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 8-panel Leather Cuju Ball
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        const ballG = ctx.createRadialGradient(-7, -7, 3, 0, 0, ballR);
        ballG.addColorStop(0, '#FFF8E8');
        ballG.addColorStop(0.55, '#DFB57C');
        ballG.addColorStop(1, '#9E6E3C');
        ctx.fillStyle = ballG;
        ctx.beginPath();
        ctx.arc(0, 0, ballR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#6B4723';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(92, 54, 24, 0.55)';
        ctx.lineWidth = 1.2;
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * -ballR, Math.sin(a) * -ballR);
          ctx.quadraticCurveTo(
            Math.cos(a + 1.57) * 8,
            Math.sin(a + 1.57) * 8,
            Math.cos(a) * ballR,
            Math.sin(a) * ballR
          );
          ctx.stroke();
        }
        ctx.fillStyle = '#C04851';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Ripples & Notes
      for (let i = s.ripples.length - 1; i >= 0; i--) {
        const rp = s.ripples[i];
        rp.r += dt * 92;
        rp.alpha -= dt * 2.1;
        if (rp.alpha <= 0) {
          s.ripples.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = rp.color;
        ctx.globalAlpha = Math.max(0, rp.alpha);
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      for (let i = s.notes.length - 1; i >= 0; i--) {
        const nt = s.notes[i];
        nt.y += nt.vy * dt;
        nt.alpha -= dt * 0.95;
        if (nt.alpha <= 0) {
          s.notes.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, nt.alpha);
        ctx.fillStyle = nt.color;
        ctx.font = '600 14px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.fillText(nt.text, nt.x, nt.y);
        ctx.restore();
      }

      if (!s.started && !s.over) {
        ctx.fillStyle = 'rgba(42, 56, 50, 0.78)';
        ctx.font = '13.5px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.fillText('仅当球落入虚线「起脚区」才可击球 · 考验落点与节奏！', W / 2, 336);
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const toLocal = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 420,
      y: ((e.clientY - rect.top) / rect.height) * 410,
    };
  };

  const triggerKick = (px: number, py: number, isPowerSwipe: boolean, swipeDx = 0) => {
    const s = simRef.current;
    if (s.over || s.respawnWait > 0) return;

    // Must be in kick zone (or initial start tap) and respect footwork cooldown!
    if (s.started) {
      if (s.kickCd > 0) return;
      if (s.y < KICK_ZONE_Y - 14) {
        s.notes.push({
          x: px,
          y: py - 10,
          vy: -24,
          alpha: 0.9,
          text: '太高啦，等下落再踢！',
          color: '#8C9498',
        });
        return;
      }
    }

    const dist = Math.hypot(px - s.x, py - s.y);
    const maxTouch = isPowerSwipe ? 62 : 48;
    if (!s.started || dist <= maxTouch) {
      s.started = true;
      s.kickCd = 0.28;

      const offsetX = s.x - px;
      const accuracyBonus = dist < 18 ? 1 : 0;
      const powerVy = isPowerSwipe ? -590 : -475 - Math.min(45, Math.max(0, (s.y - 250) * 0.35));
      s.vy = powerVy;
      s.vx = isPowerSwipe
        ? Math.max(-310, Math.min(310, swipeDx * 2.5 + offsetX * 4.5))
        : Math.max(-290, Math.min(290, offsetX * 6.8 + (Math.random() - 0.5) * 42));
      s.vrot = s.vx * 0.048;
      s.juggles += 1;
      s.streak += 1;
      setJuggles(s.juggles);

      const mult = s.streak >= 15 ? 4 : s.streak >= 10 ? 3 : s.streak >= 5 ? 2 : 1;
      const effMult = s.doubleLeft > 0 ? mult * 2 : mult;

      if (isPowerSwipe) {
        s.fireMode = 0.75;
        const pts = 5 * effMult;
        s.score += pts;
        setScore(s.score);
        commitBest(s.score);
        soundEngine.playToss();
        if (navigator.vibrate) navigator.vibrate([18, 20, 22]);
        s.ripples.push({ x: px, y: py, r: 10, alpha: 0.95, color: '#C04851' });
        s.notes.push({
          x: s.x,
          y: s.y - 28,
          vy: -38,
          alpha: 1.3,
          text: `倒挂金钩！+${pts}`,
          color: '#C04851',
        });
      } else {
        const clutch = s.y > 316;
        const pts = (clutch ? 4 : 1 + accuracyBonus) * effMult;
        s.score += pts;
        setScore(s.score);
        commitBest(s.score);
        soundEngine.playBambooClack();
        if (navigator.vibrate) navigator.vibrate(14);
        s.ripples.push({ x: px, y: py, r: 8, alpha: 0.85, color: '#3F6F62' });
        if (clutch) {
          s.notes.push({
            x: s.x,
            y: s.y - 26,
            vy: -32,
            alpha: 1.2,
            text: `压哨险救！+${pts}`,
            color: '#2F574C',
          });
        }
      }
    }
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = toLocal(e);
    const s = simRef.current;
    s.downX = p.x;
    s.downY = p.y;
    s.downTime = performance.now();
    triggerKick(p.x, p.y, false);
  };

  const handleUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (s.over) return;
    const dt = performance.now() - s.downTime;
    const p = toLocal(e);
    const dy = s.downY - p.y;
    const dx = p.x - s.downX;
    if (dt < 260 && dy > 36) {
      s.kickCd = 0; // allow immediate flick upgrade
      triggerKick(p.x, p.y, true, dx);
    }
  };

  return (
    <div className="mini-game-inner">
      <div className="pp-header-row">
        <div>
          <h2>白打蹴鞠 · 落点试脚</h2>
          <p>等球落入下方虚线「起脚区」再精准击球！高分后起横风、重力递增</p>
        </div>
        <button type="button" className="ink-chip-btn" onClick={resetCuju}>
          <RotateCcw size={14} />
          重来
        </button>
      </div>

      <div className="pp-hud">
        <div className="pp-stat">
          <span>得分</span>
          <strong>{score}</strong>
        </div>
        <div className="pp-stat">
          <span>余灯</span>
          <strong>{'🏮'.repeat(lives) || '已熄'}</strong>
        </div>
        <div className="pp-stat">
          <span>风向 / 状态</span>
          <strong>{activeBuffLabel}</strong>
        </div>
        <div className="pp-stat">
          <span className="pp-best-label">
            <Trophy size={13} />
            最高分
          </span>
          <strong>{bestScore}</strong>
        </div>
      </div>

      <div className="pp-canvas-frame">
        <canvas
          ref={canvasRef}
          className="pp-canvas"
          onPointerDown={handleDown}
          onPointerUp={handleUp}
        />

        {gameOver && (
          <div className="pp-over-overlay">
            <div className="pp-over-card">
              <span className="lot-rank-tag">三灯皆熄</span>
              <h3>
                共得 <strong>{score}</strong> 分
              </h3>
              <p>精准连颠 {juggles} 脚 · 歇口气，继续回书案冲刺！</p>
              <button type="button" className="btn-ink-primary" onClick={resetCuju}>
                <RotateCcw size={15} />
                再来一局
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="pp-drag-hint">等球落进下半场绿区再点击（偏左向右飞、偏右向左飞），上滑出「倒挂金钩」</p>
    </div>
  );
};
