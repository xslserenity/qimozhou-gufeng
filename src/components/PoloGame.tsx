import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import { soundEngine } from '../utils/audio';
import { getUserGameKey } from '../utils/userStore';

const MATCH_SECONDS = 60;

interface HoofDust {
  x: number;
  y: number;
  r: number;
  alpha: number;
  color: string;
}

interface SwingArc {
  x: number;
  y: number;
  angle: number;
  alpha: number;
  color: string;
}

export const PoloGame: React.FC<{ userId: string }> = ({ userId }) => {
  const bestPoloKey = getUserGameKey(userId, 'polo');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playerGoals, setPlayerGoals] = useState(0);
  const [rivalGoals, setRivalGoals] = useState(0);
  const [timeLeft, setTimeLeft] = useState(MATCH_SECONDS);
  const [matchOver, setMatchOver] = useState(false);
  const [wins, setWins] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(bestPoloKey) || 0);
    } catch {
      return 0;
    }
  });

  const simRef = useRef({
    W: 420,
    H: 410,
    time: 0,
    timeLeft: MATCH_SECONDS,
    over: false,
    pauseBanner: 0,
    bannerText: '',
    bannerColor: '#2F574C',
    playerGoals: 0,
    rivalGoals: 0,
    // Player rider (Cyan Hanfu on dappled white Tang steed)
    px: 210,
    py: 318,
    pvx: 0,
    pvy: 0,
    pAngle: -Math.PI / 2,
    targetX: 210,
    targetY: 318,
    joyOriginX: 0,
    joyOriginY: 0,
    joyCurrX: 0,
    joyCurrY: 0,
    pointerActive: false,
    pDashCd: 0,
    pSwingCd: 0,
    pBoostLeft: 0,
    // AI Rival rider (Crimson robe on chestnut steed)
    rx: 210,
    ry: 92,
    rvx: 0,
    rvy: 0,
    rAngle: Math.PI / 2,
    rSwingCd: 0,
    // Vermilion wooden polo ball (朱漆木球)
    bx: 210,
    by: 205,
    bvx: 0,
    bvy: 0,
    // Golden speed tally pickup (彩筹)
    tokenActive: false,
    tokenX: 210,
    tokenY: 205,
    tokenTimer: 7,
    // Visual FX
    dust: [] as HoofDust[],
    arcs: [] as SwingArc[],
    trail: [] as { x: number; y: number; alpha: number }[],
  });

  const resetPositions = () => {
    const s = simRef.current;
    s.px = 210;
    s.py = 318;
    s.pvx = 0;
    s.pvy = 0;
    s.pAngle = -Math.PI / 2;
    s.rx = 210;
    s.ry = 92;
    s.rvx = 0;
    s.rvy = 0;
    s.rAngle = Math.PI / 2;
    s.bx = 210;
    s.by = 205;
    s.bvx = (Math.random() - 0.5) * 40;
    s.bvy = 0;
    s.trail = [];
  };

  const resetMatch = () => {
    const s = simRef.current;
    s.over = false;
    s.timeLeft = MATCH_SECONDS;
    s.playerGoals = 0;
    s.rivalGoals = 0;
    s.pauseBanner = 0;
    s.pBoostLeft = 0;
    s.tokenActive = false;
    s.tokenTimer = 6;
    s.dust = [];
    s.arcs = [];
    resetPositions();
    setPlayerGoals(0);
    setRivalGoals(0);
    setTimeLeft(MATCH_SECONDS);
    setMatchOver(false);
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

    const padX = 20;
    const padY = 26;
    const goalHalfW = 68;
    const ballR = 13.5;

    let rafId = 0;
    let lastTs = performance.now();

    const finishMatch = () => {
      const s = simRef.current;
      if (s.over) return;
      s.over = true;
      setMatchOver(true);
      if (s.playerGoals > s.rivalGoals) {
        soundEngine.playGuqinChime();
        setWins((prev) => {
          const next = prev + 1;
          try {
            localStorage.setItem(bestPoloKey, String(next));
          } catch {
            // ignore
          }
          return next;
        });
      }
    };

    const drawTangRider = (
      x: number,
      y: number,
      angle: number,
      speed: number,
      isPlayer: boolean,
      t: number,
      boosted: boolean
    ) => {
      const stride = Math.sin(t * (9 + speed * 0.04)) * Math.min(1, speed / 90);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(1.42, 1.42);

      // Boost golden aura
      if (boosted) {
        ctx.strokeStyle = 'rgba(218, 165, 65, 0.65)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Horse ground shadow
      ctx.fillStyle = 'rgba(34, 52, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(-1, 3, 17, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Galloping legs
      ctx.strokeStyle = isPlayer ? '#8E8B82' : '#583322';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(8, -5);
      ctx.lineTo(13 + stride * 5, -7);
      ctx.moveTo(8, 5);
      ctx.lineTo(13 - stride * 5, 7);
      ctx.moveTo(-9, -5);
      ctx.lineTo(-14 - stride * 5, -7);
      ctx.moveTo(-9, 5);
      ctx.lineTo(-14 + stride * 5, 7);
      ctx.stroke();

      // Horse body (Dappled white vs Tang chestnut)
      ctx.fillStyle = isPlayer ? '#F4F1EA' : '#965436';
      ctx.strokeStyle = isPlayer ? '#857F73' : '#522A18';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 7.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Horse neck & head
      ctx.beginPath();
      ctx.ellipse(13, 0, 6.5, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Flowing tail
      ctx.strokeStyle = isPlayer ? '#B7B1A5' : '#3C1E12';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.quadraticCurveTo(-19, stride * 4, -22, -stride * 3);
      ctx.stroke();

      // Saddle & Tang rider robe (Celadon vs Crimson)
      ctx.fillStyle = isPlayer ? '#3F6F62' : '#B8444B';
      ctx.strokeStyle = '#2A3330';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(-1, 0, 7.5, 8.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rider's dark hair bun & Tang ribbon
      ctx.fillStyle = '#2B2B2D';
      ctx.beginPath();
      ctx.arc(-1, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isPlayer ? '#D8EFE5' : '#FADBD8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-5, -2);
      ctx.quadraticCurveTo(-11, -5 + stride * 3, -15, -3);
      ctx.stroke();

      // Crescent Polo Mallet (月杖) held on right side
      ctx.strokeStyle = '#6C4728';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(2, 6);
      ctx.lineTo(14, 15);
      ctx.stroke();
      ctx.strokeStyle = '#D29B3E';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(16, 15, 4, -0.5, 1.8);
      ctx.stroke();

      ctx.restore();
    };

    const render = (ts: number) => {
      const dt = Math.min(0.033, (ts - lastTs) / 1000);
      lastTs = ts;
      const s = simRef.current;
      s.time += dt;

      if (s.pDashCd > 0) s.pDashCd = Math.max(0, s.pDashCd - dt);
      if (s.pSwingCd > 0) s.pSwingCd = Math.max(0, s.pSwingCd - dt);
      if (s.rSwingCd > 0) s.rSwingCd = Math.max(0, s.rSwingCd - dt);
      if (s.pBoostLeft > 0) s.pBoostLeft = Math.max(0, s.pBoostLeft - dt);

      if (!s.over) {
        if (s.pauseBanner > 0) {
          s.pauseBanner = Math.max(0, s.pauseBanner - dt);
          if (s.pauseBanner === 0) resetPositions();
        } else {
          // Match countdown
          s.timeLeft = Math.max(0, s.timeLeft - dt);
          const secCeil = Math.ceil(s.timeLeft);
          setTimeLeft((prev) => (prev === secCeil ? prev : secCeil));
          if (s.timeLeft <= 0) finishMatch();

          // Spawn golden speed tally (彩筹)
          if (!s.tokenActive) {
            s.tokenTimer -= dt;
            if (s.tokenTimer <= 0) {
              s.tokenActive = true;
              s.tokenX = 76 + Math.random() * (W - 152);
              s.tokenY = 120 + Math.random() * (H - 240);
            }
          }

          // Thumb-friendly Virtual Joystick steering (finger never covers horse or ball!)
          const maxPSpd = s.pBoostLeft > 0 ? 310 : 245;
          if (s.pointerActive) {
            const jdx = s.joyCurrX - s.joyOriginX;
            const jdy = s.joyCurrY - s.joyOriginY;
            const jdist = Math.hypot(jdx, jdy);
            if (jdist > 6) {
              const throttle = Math.min(1, jdist / 42);
              const desiredVx = (jdx / jdist) * maxPSpd * throttle;
              const desiredVy = (jdy / jdist) * maxPSpd * throttle;
              s.pvx += (desiredVx - s.pvx) * Math.min(1, dt * 12);
              s.pvy += (desiredVy - s.pvy) * Math.min(1, dt * 12);
            } else {
              s.pvx *= Math.pow(0.06, dt);
              s.pvy *= Math.pow(0.06, dt);
            }
          } else {
            s.pvx *= Math.pow(0.08, dt);
            s.pvy *= Math.pow(0.08, dt);
          }

          s.px = Math.max(padX + 24, Math.min(W - padX - 24, s.px + s.pvx * dt));
          s.py = Math.max(padY + 24, Math.min(H - padY - 24, s.py + s.pvy * dt));
          const pSpd = Math.hypot(s.pvx, s.pvy);
          if (pSpd > 14) s.pAngle = Math.atan2(s.pvy, s.pvx);

          // Hoof dust particles
          if (pSpd > 90 && Math.random() < 0.35) {
            s.dust.push({
              x: s.px - Math.cos(s.pAngle) * 18,
              y: s.py - Math.sin(s.pAngle) * 18,
              r: 3.5 + Math.random() * 2.5,
              alpha: 0.45,
              color: '#B5C5B2',
            });
          }

          // Collect speed tally
          if (s.tokenActive && Math.hypot(s.px - s.tokenX, s.py - s.tokenY) < 34) {
            s.tokenActive = false;
            s.tokenTimer = 11;
            s.pBoostLeft = 5.5;
            soundEngine.playGuqinChime();
          }

          // Smart AI rival rider
          const aiGoalX = s.by < s.ry ? s.bx : s.bx + (s.bx < W / 2 ? 26 : -26);
          const aiGoalY = Math.max(padY + 24, s.by - 24);
          const adx = aiGoalX - s.rx;
          const ady = aiGoalY - s.ry;
          const adist = Math.hypot(adx, ady);
          const aiMaxSpd = 165;
          if (adist > 4) {
            s.rvx += ((adx / adist) * aiMaxSpd - s.rvx) * Math.min(1, dt * 6);
            s.rvy += ((ady / adist) * aiMaxSpd - s.rvy) * Math.min(1, dt * 6);
          }
          s.rx = Math.max(padX + 24, Math.min(W - padX - 24, s.rx + s.rvx * dt));
          s.ry = Math.max(padY + 24, Math.min(H - padY - 24, s.ry + s.rvy * dt));
          const rSpd = Math.hypot(s.rvx, s.rvy);
          if (rSpd > 12) s.rAngle = Math.atan2(s.rvy, s.rvx);

          // Generous crisp crescent-mallet strike when player rides close to the big ball!
          const dPB = Math.hypot(s.bx - s.px, s.by - s.py);
          if (dPB < 44 && s.pSwingCd <= 0) {
            s.pSwingCd = 0.24;
            const aimX = W * 0.5 - s.bx;
            const aimY = padY - s.by;
            const toBallX = s.bx - s.px;
            const toBallY = s.by - s.py;
            const strikeVx = toBallX * 8.5 + s.pvx * 1.2 + aimX * 0.35;
            const strikeVy = toBallY * 8.5 + s.pvy * 1.2 + aimY * 0.35;
            const mag = Math.max(1, Math.hypot(strikeVx, strikeVy));
            const power = Math.min(470, Math.max(275, pSpd * 1.6 + 195));
            s.bvx = (strikeVx / mag) * power;
            s.bvy = (strikeVy / mag) * power;
            s.arcs.push({
              x: s.bx,
              y: s.by,
              angle: Math.atan2(s.bvy, s.bvx),
              alpha: 0.95,
              color: '#D69F3E',
            });
            soundEngine.playBambooClack();
            if (navigator.vibrate) navigator.vibrate(15);
          }

          // AI Rival mallet strike!
          const dRB = Math.hypot(s.bx - s.rx, s.by - s.ry);
          if (dRB < 41 && s.rSwingCd <= 0) {
            s.rSwingCd = 0.42;
            const tx = W * 0.5 + (Math.random() - 0.5) * 68 - s.bx;
            const ty = H - padY - s.by;
            const mag = Math.max(1, Math.hypot(tx, ty));
            s.bvx = (tx / mag) * 290;
            s.bvy = (ty / mag) * 290;
            s.arcs.push({
              x: s.bx,
              y: s.by,
              angle: Math.atan2(s.bvy, s.bvx),
              alpha: 0.85,
              color: '#C04851',
            });
            soundEngine.playRulerTap();
          }

          // Ball movement & friction
          s.bx += s.bvx * dt;
          s.by += s.bvy * dt;
          s.bvx *= Math.pow(0.42, dt);
          s.bvy *= Math.pow(0.42, dt);

          if (Math.hypot(s.bvx, s.bvy) > 95) {
            s.trail.push({ x: s.bx, y: s.by, alpha: 0.55 });
            if (s.trail.length > 14) s.trail.shift();
          }

          // Side wall bounces
          if (s.bx < padX + ballR) {
            s.bx = padX + ballR;
            s.bvx = Math.abs(s.bvx) * 0.82;
            soundEngine.playBambooClack();
          } else if (s.bx > W - padX - ballR) {
            s.bx = W - padX - ballR;
            s.bvx = -Math.abs(s.bvx) * 0.82;
            soundEngine.playBambooClack();
          }

          // Top & Bottom walls + Goal Gate detection!
          const inGoalX = Math.abs(s.bx - W * 0.5) <= goalHalfW - 4;
          if (s.by < padY + ballR) {
            if (inGoalX) {
              // Player scored in top gate!
              s.playerGoals += 1;
              setPlayerGoals(s.playerGoals);
              s.pauseBanner = 1.35;
              s.bannerText = '青骑破门 · 夺一筹！';
              s.bannerColor = '#2F574C';
              soundEngine.playGuqinChime();
              if (navigator.vibrate) navigator.vibrate([25, 30, 35]);
              if (s.playerGoals >= 5) finishMatch();
            } else {
              s.by = padY + ballR;
              s.bvy = Math.abs(s.bvy) * 0.82;
              soundEngine.playBambooClack();
            }
          } else if (s.by > H - padY - ballR) {
            if (inGoalX) {
              // Rival scored in bottom gate!
              s.rivalGoals += 1;
              setRivalGoals(s.rivalGoals);
              s.pauseBanner = 1.35;
              s.bannerText = '红骑破门 · 稳住再攻';
              s.bannerColor = '#C04851';
              soundEngine.playRulerTap();
              if (s.rivalGoals >= 5) finishMatch();
            } else {
              s.by = H - padY - ballR;
              s.bvy = -Math.abs(s.bvy) * 0.82;
              soundEngine.playBambooClack();
            }
          }
        }
      }

      // =====================================================
      // DRAW TANG-DYNASTY POLO FIELD (唐风击鞠球场)
      // =====================================================
      ctx.clearRect(0, 0, W, H);

      // Stone border courtyard trim
      ctx.fillStyle = '#EFECE2';
      ctx.fillRect(0, 0, W, H);

      // Lush celadon polo field grass
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(padX, padY, W - padX * 2, H - padY * 2, 12);
      const grassG = ctx.createLinearGradient(0, padY, 0, H - padY);
      grassG.addColorStop(0, '#CFE4D4');
      grassG.addColorStop(0.5, '#DCECE0');
      grassG.addColorStop(1, '#CCE2D1');
      ctx.fillStyle = grassG;
      ctx.fill();
      ctx.clip();

      // Horizontal field mowing bands
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      for (let gy = padY; gy < H - padY; gy += 44) {
        ctx.fillRect(padX, gy, W - padX * 2, 22);
      }

      // Traditional white chalk field lines & center circle
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(padX, H / 2);
      ctx.lineTo(W - padX, H / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Courtyard rail border
      ctx.strokeStyle = '#9AA99E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(padX, padY, W - padX * 2, H - padY * 2, 12);
      ctx.stroke();

      // Carved Vermilion Wooden Goal Gates (北门敌阵 / 南门本阵)
      const drawGoalGate = (yPos: number, isTop: boolean) => {
        ctx.save();
        ctx.fillStyle = isTop ? 'rgba(192, 72, 81, 0.14)' : 'rgba(63, 111, 98, 0.14)';
        ctx.fillRect(W / 2 - goalHalfW, isTop ? yPos - 14 : yPos, goalHalfW * 2, 14);
        ctx.strokeStyle = isTop ? '#C04851' : '#3F6F62';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(W / 2 - goalHalfW, isTop ? yPos - 14 : yPos, goalHalfW * 2, 14);
        // Gate pillars
        ctx.fillStyle = '#8F3132';
        ctx.fillRect(W / 2 - goalHalfW - 4, yPos - 6, 8, 12);
        ctx.fillRect(W / 2 + goalHalfW - 4, yPos - 6, 8, 12);
        ctx.fillStyle = isTop ? '#A1373F' : '#2F574C';
        ctx.font = '10.5px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.fillText(isTop ? '敌阵球门' : '己方球门', W / 2, isTop ? yPos - 3 : yPos + 11);
        ctx.restore();
      };
      drawGoalGate(padY, true);
      drawGoalGate(H - padY, false);

      // Speed tally pickup (彩筹)
      if (s.tokenActive) {
        const pulse = 1 + Math.sin(s.time * 5) * 0.1;
        ctx.save();
        ctx.translate(s.tokenX, s.tokenY);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = 'rgba(255, 250, 232, 0.94)';
        ctx.strokeStyle = '#C88D2E';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#A66F1B';
        ctx.font = '600 12px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('疾', 0, 1);
        ctx.restore();
      }

      // Hoof dust
      for (let i = s.dust.length - 1; i >= 0; i--) {
        const d = s.dust[i];
        d.r += dt * 10;
        d.alpha -= dt * 1.1;
        if (d.alpha <= 0) {
          s.dust.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(176, 190, 174, ${d.alpha})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ball trail
      for (let i = s.trail.length - 1; i >= 0; i--) {
        const tr = s.trail[i];
        tr.alpha -= dt * 2.2;
        if (tr.alpha <= 0) {
          s.trail.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(192, 72, 81, ${tr.alpha * 0.42})`;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, 6 * (i / Math.max(1, s.trail.length)), 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Vermilion Painted Wooden Polo Ball (朱漆木球)
      ctx.save();
      ctx.translate(s.bx, s.by);
      ctx.fillStyle = 'rgba(30, 44, 36, 0.25)';
      ctx.beginPath();
      ctx.ellipse(2, 3, ballR, ballR * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
      const bg = ctx.createRadialGradient(-2.5, -2.5, 1, 0, 0, ballR);
      bg.addColorStop(0, '#F59A8B');
      bg.addColorStop(0.55, '#C9444B');
      bg.addColorStop(1, '#7D1E25');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(0, 0, ballR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F7DFAA';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      // Draw Riders
      drawTangRider(s.rx, s.ry, s.rAngle, Math.hypot(s.rvx, s.rvy), false, s.time, false);
      drawTangRider(
        s.px,
        s.py,
        s.pAngle,
        Math.hypot(s.pvx, s.pvy),
        true,
        s.time,
        s.pBoostLeft > 0
      );

      // Crescent Mallet Strike Arcs!
      for (let i = s.arcs.length - 1; i >= 0; i--) {
        const a = s.arcs[i];
        a.alpha -= dt * 3.4;
        if (a.alpha <= 0) {
          s.arcs.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.angle);
        ctx.globalAlpha = Math.max(0, a.alpha);
        ctx.strokeStyle = a.color;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 22, -0.95, 0.95);
        ctx.stroke();
        ctx.restore();
      }

      // Virtual Joystick Visual Ring while touching (mobile thumb clarity!)
      if (s.pointerActive && !s.over) {
        const jdx = s.joyCurrX - s.joyOriginX;
        const jdy = s.joyCurrY - s.joyOriginY;
        const jdist = Math.hypot(jdx, jdy);
        const clamped = Math.min(34, jdist);
        const kx = jdist > 1 ? s.joyOriginX + (jdx / jdist) * clamped : s.joyOriginX;
        const ky = jdist > 1 ? s.joyOriginY + (jdy / jdist) * clamped : s.joyOriginY;

        ctx.save();
        ctx.strokeStyle = 'rgba(47, 87, 76, 0.38)';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.joyOriginX, s.joyOriginY, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(47, 87, 76, 0.65)';
        ctx.beginPath();
        ctx.arc(kx, ky, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Goal announcement banner
      if (s.pauseBanner > 0 && !s.over) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.beginPath();
        ctx.roundRect(W / 2 - 92, H / 2 - 20, 184, 40, 20);
        ctx.fill();
        ctx.strokeStyle = '#DDD7C8';
        ctx.stroke();
        ctx.fillStyle = s.bannerColor;
        ctx.font = '600 15px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.bannerText, W / 2, H / 2 + 1);
        ctx.restore();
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

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (s.over) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toLocal(e);
    s.pointerActive = true;
    s.joyOriginX = p.x;
    s.joyOriginY = p.y;
    s.joyCurrX = p.x;
    s.joyCurrY = p.y;
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (!s.pointerActive) return;
    const p = toLocal(e);
    s.joyCurrX = p.x;
    s.joyCurrY = p.y;
  };

  const onUp = () => {
    simRef.current.pointerActive = false;
  };

  return (
    <div className="mini-game-inner">
      <div className="pp-header-row">
        <div>
          <h2>唐风马球 · 击鞠争筹</h2>
          <p>策马挥月杖攻破上方红门，先入 5 球或时限内胜出，拾「疾」字彩筹加速</p>
        </div>
        <button type="button" className="ink-chip-btn" onClick={resetMatch}>
          <RotateCcw size={14} />
          重赛
        </button>
      </div>

      <div className="pp-hud">
        <div className="pp-stat">
          <span>青骑（我）</span>
          <strong>{playerGoals}</strong>
        </div>
        <div className="pp-stat">
          <span>红骑（敌）</span>
          <strong>{rivalGoals}</strong>
        </div>
        <div className="pp-stat">
          <span>余时</span>
          <strong>{timeLeft} 秒</strong>
        </div>
        <div className="pp-stat">
          <span className="pp-best-label">
            <Trophy size={13} />
            累计胜场
          </span>
          <strong>{wins} 胜</strong>
        </div>
      </div>

      <div className="pp-canvas-frame">
        <canvas
          ref={canvasRef}
          className="pp-canvas"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        />

        {matchOver && (
          <div className="pp-over-overlay">
            <div className="pp-over-card">
              <span className="lot-rank-tag">
                {playerGoals > rivalGoals
                  ? '击鞠大捷'
                  : playerGoals === rivalGoals
                  ? '旗鼓相当'
                  : '惜败一筹'}
              </span>
              <h3>
                <strong>{playerGoals}</strong> : {rivalGoals}
              </h3>
              <p>
                {playerGoals > rivalGoals
                  ? '策马如风、杖法凌厉，不负长安少年意气！'
                  : '再策马冲锋一局，把筹码赢回来！'}
              </p>
              <button type="button" className="btn-ink-primary" onClick={resetMatch}>
                <RotateCcw size={15} />
                再战一局
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="pp-drag-hint">按住画布任意处滑动摇杆即可策马冲刺（手指不挡人），靠近大球自动挥杖爆射</p>
    </div>
  );
};
