import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, ArrowRight, Hand, Settings2 } from 'lucide-react';
import {
  CourseId,
  ExamCourse,
  getCourseCountdown,
  pickWeightedCourse,
} from '../data/exams';
import { soundEngine } from '../utils/audio';

interface DivinationViewProps {
  now: Date;
  courses: ExamCourse[];
  courseSeconds: Record<CourseId, number>;
  onAcceptCourse: (courseId: CourseId) => void;
  onOpenCourseManager: () => void;
}

interface BambooStick {
  slotX: number; // -1..1 inside cylinder mouth
  stickLen: number; // ~198..214px (1.5x cylinder height of 136px!)
  offsetY: number; // upward lift from cylinder inner floor
  vy: number;
  tilt: number;
  vtilt: number;
  isWinner: boolean;
}

interface FallenStick {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  vangle: number;
  bounces: number;
  settled: boolean;
}

export const DivinationView: React.FC<DivinationViewProps> = ({
  now,
  courses,
  courseSeconds,
  onAcceptCourse,
  onOpenCourseManager,
}) => {
  const [result, setResult] = useState<ExamCourse | null>(null);
  const [lotStage, setLotStage] = useState<'ready' | 'shaking' | 'falling' | 'landed'>('ready');
  const [shakeEnergyUi, setShakeEnergyUi] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const physRef = useRef({
    width: 360,
    height: 390,
    time: 0,
    cupX: 0,
    cupY: 0,
    cupAngle: 0,
    cupVx: 0,
    cupVy: 0,
    cupVangle: 0,
    isDragging: false,
    isAutoHolding: false,
    dragLastX: 0,
    dragLastY: 0,
    energy: 0,
    clackCooldown: 0,
    stage: 'ready' as 'ready' | 'shaking' | 'falling' | 'landed',
    winnerCourse: null as ExamCourse | null,
    sticks: [] as BambooStick[],
    fallen: {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: 0,
      vangle: 0,
      bounces: 0,
      settled: false,
    } as FallenStick,
  });

  // 16 sticks truly seated INSIDE the cylinder (cylinder height = 136px; sticks = 196..210px, protruding ~64..78px!)
  const initSticks = (): BambooStick[] => {
    const sticks: BambooStick[] = [];
    const total = 16;
    const winnerIdx = 8;
    for (let i = 0; i < total; i++) {
      const t = (i / (total - 1)) * 2 - 1;
      sticks.push({
        slotX: t * 0.66 + (Math.random() - 0.5) * 0.04,
        stickLen: 194 + (Math.sin(i * 2.1) * 0.5 + 0.5) * 14,
        offsetY: 0,
        vy: 0,
        tilt: t * 0.065 + (Math.random() - 0.5) * 0.02,
        vtilt: 0,
        isWinner: i === winnerIdx,
      });
    }
    return sticks;
  };

  const resetRitual = () => {
    setResult(null);
    setLotStage('ready');
    setShakeEnergyUi(0);
    const p = physRef.current;
    p.cupX = 0;
    p.cupY = 0;
    p.cupAngle = 0;
    p.cupVx = 0;
    p.cupVy = 0;
    p.cupVangle = 0;
    p.isDragging = false;
    p.isAutoHolding = false;
    p.energy = 0;
    p.stage = 'ready';
    p.winnerCourse = null;
    p.sticks = initSticks();
    p.fallen = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: 0,
      vangle: 0,
      bounces: 0,
      settled: false,
    };
  };

  useEffect(() => {
    if (physRef.current.sticks.length === 0) {
      physRef.current.sticks = initSticks();
    }
  }, []);

  const applyShakeImpulse = (ix: number, iy: number) => {
    const p = physRef.current;
    if (p.stage === 'falling' || p.stage === 'landed') return;
    p.stage = 'shaking';
    setLotStage('shaking');

    p.cupVx += ix * 0.22;
    p.cupVy += iy * 0.22;
    p.cupVangle += ix * 0.002 + (Math.random() - 0.5) * 0.45;

    const power = Math.min(16, Math.hypot(ix, iy) * 0.03);
    p.energy = Math.min(100, p.energy + power);
    setShakeEnergyUi(Math.round(p.energy));

    // Bounce sticks inside the hollow cylinder (never popping completely free until winner!)
    p.sticks.forEach((s) => {
      const boost = s.isWinner ? 1.35 : 0.55 + Math.random() * 0.5;
      s.vy += (75 + power * 14) * boost;
      s.vtilt += (Math.random() - 0.5) * 2.4;
    });

    if (p.clackCooldown <= 0) {
      soundEngine.playBambooClack();
      if (navigator.vibrate) navigator.vibrate(14);
      p.clackCooldown = 0.13;
    }

    if (p.energy >= 100) {
      const chosen = pickWeightedCourse(now, courseSeconds, courses);
      if (!chosen) return;
      p.winnerCourse = chosen;
      p.stage = 'falling';
      setLotStage('falling');
      p.isDragging = false;
      p.isAutoHolding = false;

      // Launch winning stick cleanly from the tilted rim mouth (never clipping through bamboo wall!)
      const cx = p.width * 0.5 + p.cupX;
      const cy = p.height * 0.62 + p.cupY;
      const rimX = cx + Math.sin(p.cupAngle) * 76 + 18;
      const rimY = cy - Math.cos(p.cupAngle) * 76 - 24;
      p.fallen = {
        active: true,
        x: rimX,
        y: rimY,
        vx: 105 + Math.random() * 26,
        vy: -155,
        angle: Math.max(0.35, p.cupAngle + 0.25),
        vangle: 2.1,
        bounces: 0,
        settled: false,
      };
      soundEngine.playBambooClack();
      window.setTimeout(() => soundEngine.playBambooClack(), 95);
    }
  };

  // Mobile physical phone shake support
  useEffect(() => {
    if (result) return;
    const onMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc) return;
      if (Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0) > 16.5) {
        applyShakeImpulse((Math.random() - 0.5) * 240, -210);
      }
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [result]);

  useEffect(() => {
    if (result) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 360;
    const H = 390;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = '100%';
    canvas.style.maxWidth = `${W}px`;
    canvas.style.height = 'auto';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    physRef.current.width = W;
    physRef.current.height = H;

    let rafId = 0;
    let lastTs = performance.now();

    const drawSingleStick = (
      x: number,
      yBottom: number,
      len: number,
      angle: number,
      isWinner: boolean,
      sealChar?: string
    ) => {
      ctx.save();
      ctx.translate(x, yBottom);
      ctx.rotate(angle);

      const w = isWinner ? 10.5 : 9;
      const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
      grad.addColorStop(0, '#E8D8B9');
      grad.addColorStop(0.55, '#F6ECD8');
      grad.addColorStop(1, '#CEBA94');

      ctx.fillStyle = grad;
      ctx.strokeStyle = '#6D583F';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -len, w, len, 3);
      ctx.fill();
      ctx.stroke();

      // Vermilion lacquer tip (朱砂签头)
      ctx.fillStyle = isWinner ? '#C04851' : '#BD565C';
      ctx.beginPath();
      ctx.roundRect(-w / 2, -len, w, 18, [3, 3, 0, 0]);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F7EFE0';
      ctx.fillRect(-w / 2 + 1, -len + 18, w - 2, 2);

      if (sealChar) {
        ctx.fillStyle = '#3B2F24';
        ctx.font = '12px "Ma Shan Zheng", "KaiTi", serif';
        ctx.textAlign = 'center';
        ctx.fillText(sealChar, 0, -len + 36);
      } else {
        ctx.strokeStyle = 'rgba(78, 63, 48, 0.34)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -len + 28);
        ctx.lineTo(0, -len + 48);
        ctx.stroke();
      }
      ctx.restore();
    };

    const render = (ts: number) => {
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      const p = physRef.current;
      p.time += dt;
      if (p.clackCooldown > 0) p.clackCooldown -= dt;

      if (p.isAutoHolding && (p.stage === 'ready' || p.stage === 'shaking')) {
        const pump = Math.sin(p.time * 17);
        if (pump > 0.7 && p.clackCooldown <= 0) {
          applyShakeImpulse((Math.random() - 0.5) * 180, -195);
        }
        p.cupAngle += (0.34 + Math.sin(p.time * 15) * 0.14 - p.cupAngle) * dt * 12;
        p.cupY += (Math.sin(p.time * 17) * 10 - p.cupY) * dt * 14;
      } else if (p.stage === 'falling' || p.stage === 'landed') {
        const targetAngle = p.stage === 'falling' ? 0.48 : 0.06;
        p.cupAngle += (targetAngle - p.cupAngle) * dt * 6;
        p.cupX += (-36 - p.cupX) * dt * 5;
        p.cupY += (0 - p.cupY) * dt * 6;
      } else if (!p.isDragging) {
        p.cupVx += -p.cupX * 65 * dt;
        p.cupVy += -p.cupY * 65 * dt;
        p.cupVangle += -p.cupAngle * 55 * dt;
        p.cupVx *= Math.pow(0.08, dt);
        p.cupVy *= Math.pow(0.08, dt);
        p.cupVangle *= Math.pow(0.06, dt);
        p.cupX += p.cupVx * dt;
        p.cupY += p.cupVy * dt;
        p.cupAngle += p.cupVangle * dt;
      }

      p.cupX = Math.max(-50, Math.min(50, p.cupX));
      p.cupY = Math.max(-28, Math.min(24, p.cupY));
      p.cupAngle = Math.max(-0.62, Math.min(0.62, p.cupAngle));

      // Update internal bamboo sticks (firmly grounded on inside floor of cylinder!)
      p.sticks.forEach((s) => {
        const winnerBias = s.isWinner ? (p.energy / 100) * 62 : (p.energy / 100) * 6;
        s.vy += (winnerBias - s.offsetY) * 44 * dt - 290 * dt * (s.offsetY > winnerBias ? 1 : 0);
        s.vy *= Math.pow(0.06, dt);
        const maxJump = s.isWinner ? 96 : 34;
        s.offsetY = Math.max(0, Math.min(maxJump, s.offsetY + s.vy * dt));

        const restTilt = s.slotX * 0.12;
        s.vtilt += (restTilt - s.tilt) * 42 * dt;
        s.vtilt *= Math.pow(0.08, dt);
        s.tilt += s.vtilt * dt;
      });

      // Fallen winning stick physics (real gravity + bounce on desk!)
      const floorY = H - 40;
      if (p.fallen.active && !p.fallen.settled) {
        p.fallen.vy += 650 * dt;
        p.fallen.x += p.fallen.vx * dt;
        p.fallen.y += p.fallen.vy * dt;
        p.fallen.angle += p.fallen.vangle * dt;

        if (p.fallen.y >= floorY) {
          p.fallen.y = floorY;
          if (Math.abs(p.fallen.vy) > 50 && p.fallen.bounces < 2) {
            p.fallen.vy = -p.fallen.vy * 0.32;
            p.fallen.vx *= 0.62;
            p.fallen.vangle *= 0.45;
            p.fallen.bounces += 1;
            soundEngine.playBambooClack();
            if (navigator.vibrate) navigator.vibrate(18);
          } else {
            p.fallen.vy = 0;
            p.fallen.vx *= 0.82;
            const flatAngle = Math.PI / 2 - 0.12;
            p.fallen.angle += (flatAngle - p.fallen.angle) * dt * 10;
            if (Math.abs(p.fallen.vx) < 8 && Math.abs(flatAngle - p.fallen.angle) < 0.05) {
              p.fallen.settled = true;
              p.stage = 'landed';
              setLotStage('landed');
              soundEngine.playGuqinChime();
              window.setTimeout(() => {
                if (physRef.current.winnerCourse) {
                  setResult(physRef.current.winnerCourse);
                }
              }, 850);
            }
          }
        }
        p.fallen.x = Math.min(W - 44, Math.max(44, p.fallen.x));
      }

      ctx.clearRect(0, 0, W, H);

      // Warm wooden tabletop
      const tableY = H - 80;
      const deskGrad = ctx.createLinearGradient(0, tableY, 0, H);
      deskGrad.addColorStop(0, '#F7F3EA');
      deskGrad.addColorStop(1, '#EAE0CF');
      ctx.fillStyle = deskGrad;
      ctx.fillRect(0, tableY, W, H - tableY);
      ctx.strokeStyle = '#DDD2BF';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, tableY);
      ctx.lineTo(W, tableY);
      ctx.stroke();

      const cx = W * 0.5 + p.cupX;
      const cy = H * 0.62 + p.cupY;

      // Ground contact shadow
      ctx.fillStyle = 'rgba(72, 58, 44, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx + p.cupAngle * 18, tableY + 28, 56, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p.cupAngle);

      // 1. Hollow dark back rim of bamboo cylinder (rim at y = -68, base at y = +68)
      ctx.fillStyle = '#4B3C2D';
      ctx.beginPath();
      ctx.ellipse(0, -68, 48, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. 16 Bamboo sticks TRULY SEATED INSIDE the cylinder with strict trapezoidal inner-wall clip (ZERO wall clipping!)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-110, -320);
      ctx.lineTo(110, -320);
      ctx.lineTo(44, -67);
      ctx.lineTo(39, 62);
      ctx.lineTo(-39, 62);
      ctx.lineTo(-44, -67);
      ctx.closePath();
      ctx.clip();
      p.sticks.forEach((s) => {
        if (s.isWinner && p.fallen.active) return;
        const sx = s.slotX * 30;
        const yBottom = 56 - s.offsetY;
        drawSingleStick(sx, yBottom, s.stickLen, s.tilt, s.isWinner);
      });
      ctx.restore();

      // 3. Front Antique Carved Bamboo Cylinder Wall (occludes the lower ~126px of all sticks inside!)
      const cylGrad = ctx.createLinearGradient(-48, 0, 48, 0);
      cylGrad.addColorStop(0, '#B59B75');
      cylGrad.addColorStop(0.28, '#E6D6B8');
      cylGrad.addColorStop(0.62, '#D7C19B');
      cylGrad.addColorStop(1, '#9E825C');

      ctx.fillStyle = cylGrad;
      ctx.strokeStyle = '#594633';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-48, -68);
      ctx.quadraticCurveTo(0, -55, 48, -68);
      ctx.lineTo(43, 68);
      ctx.quadraticCurveTo(0, 81, -43, 68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bamboo node ring (竹节)
      ctx.strokeStyle = '#755D43';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-45.5, 4);
      ctx.quadraticCurveTo(0, 15, 45.5, 4);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 248, 232, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-45, 7);
      ctx.quadraticCurveTo(0, 18, 45, 7);
      ctx.stroke();

      // Vertical grain
      ctx.strokeStyle = 'rgba(92, 72, 50, 0.16)';
      ctx.lineWidth = 1;
      [-32, -20, 22, 33].forEach((gx) => {
        ctx.beginPath();
        ctx.moveTo(gx, -58);
        ctx.lineTo(gx * 0.9, 68);
        ctx.stroke();
      });

      // Front lip highlight
      ctx.strokeStyle = '#594633';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-48, -68);
      ctx.quadraticCurveTo(0, -54, 48, -68);
      ctx.stroke();

      // Vermilion calligraphy label
      ctx.fillStyle = '#B8424A';
      ctx.strokeStyle = '#7E2930';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-14, -42, 28, 76, 4);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(246, 224, 174, 0.72)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(-11, -39, 22, 70);

      ctx.fillStyle = '#FFF9EE';
      ctx.font = '16px "Ma Shan Zheng", "KaiTi", serif';
      ctx.textAlign = 'center';
      ctx.fillText('问', 0, -16);
      ctx.fillText('卷', 0, 5);
      ctx.fillText('签', 0, 26);

      ctx.restore();

      // 4. Fallen Winning Bamboo Stick arcing out & bouncing on desk
      if (p.fallen.active) {
        const distFromFloor = Math.max(0, floorY - p.fallen.y);
        const shadowScale = Math.max(0.3, 1 - distFromFloor / 180);
        ctx.fillStyle = `rgba(60, 48, 36, ${(0.22 * shadowScale).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(p.fallen.x, floorY + 8, 44 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();

        if (p.fallen.settled) {
          const glow = ctx.createRadialGradient(p.fallen.x, p.fallen.y, 4, p.fallen.x, p.fallen.y, 68);
          glow.addColorStop(0, 'rgba(245, 212, 130, 0.48)');
          glow.addColorStop(1, 'rgba(245, 212, 130, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(p.fallen.x, p.fallen.y, 68, 0, Math.PI * 2);
          ctx.fill();
        }

        drawSingleStick(p.fallen.x, p.fallen.y, 132, p.fallen.angle, true, p.winnerCourse?.sealChar);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [result, now, courseSeconds]);

  const handleCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = physRef.current;
    if (p.stage === 'falling' || p.stage === 'landed') return;
    p.isDragging = true;
    p.dragLastX = e.clientX;
    p.dragLastY = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const p = physRef.current;
    if (!p.isDragging || p.stage === 'falling' || p.stage === 'landed') return;
    const dx = e.clientX - p.dragLastX;
    const dy = e.clientY - p.dragLastY;
    p.dragLastX = e.clientX;
    p.dragLastY = e.clientY;

    p.cupX = Math.max(-50, Math.min(50, p.cupX + dx * 0.7));
    p.cupY = Math.max(-28, Math.min(24, p.cupY + dy * 0.7));
    p.cupAngle = Math.max(-0.58, Math.min(0.58, p.cupAngle + dx * 0.013));

    if (Math.hypot(dx, dy) > 4.5) {
      applyShakeImpulse(dx * 13, dy * 13);
    }
  };

  const handleCanvasUp = () => {
    physRef.current.isDragging = false;
  };

  const resultCountdown = result ? getCourseCountdown(result, now) : null;

  return (
    <div className="page-container divination-page">
      <div className="div-page-title">
        <h2>案头摇签 · 帮我选一门</h2>
      </div>

      {courses.length === 0 ? (
        <div className="empty-courses-card" style={{ width: '100%', maxWidth: 380 }}>
          <p>竹筒里还是空的呢！先登记你的考试科目与日期，再来摇签选一门吧。</p>
          <button type="button" className="btn-ink-primary" onClick={onOpenCourseManager}>
            <Settings2 size={15} />
            去添加考试科目
          </button>
        </div>
      ) : (
        <div className="ritual-stage">
        {result ? (
          <div className="silk-lot-slip">
            <div className="lot-stick-preview">
              <span className="lot-stick-seal" style={{ backgroundColor: result.inkColor }}>
                {result.sealChar}
              </span>
              <span className="lot-stick-vertical">{result.name}</span>
            </div>

            <div className="lot-result-body">
              <span className="lot-rank-tag">落签已定 · 上吉</span>
              <p className="lot-meta">
                {result.dateLabel} 考 · 余 {Math.max(0, resultCountdown?.daysLeft || 0)} 日
              </p>
              <h3>{result.name}</h3>
              <p className="lot-verse">「{result.lotVerse}」</p>

              <div className="lot-actions">
                <button
                  type="button"
                  className="btn-ink-primary"
                  onClick={() => onAcceptCourse(result.id)}
                >
                  领签开卷
                  <ArrowRight size={16} />
                </button>
                <button type="button" className="btn-ink-ghost" onClick={resetRitual}>
                  <RotateCcw size={15} />
                  再摇一签
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="physics-lots-wrap">
            <div className="physics-lots-canvas-box">
              <canvas
                ref={canvasRef}
                className="physics-lots-canvas"
                onPointerDown={handleCanvasDown}
                onPointerMove={handleCanvasMove}
                onPointerUp={handleCanvasUp}
                onPointerCancel={handleCanvasUp}
              />
              {lotStage === 'ready' && (
                <div className="lots-drag-tip">
                  <Hand size={13} />
                  按住签筒来回摇晃，或长按下方按钮
                </div>
              )}
              {lotStage === 'falling' && (
                <div className="lots-drag-tip is-highlight">竹签落案…</div>
              )}
            </div>

            <div className="lots-energy-track" aria-hidden="true">
              <div className="lots-energy-fill" style={{ width: `${shakeEnergyUi}%` }} />
            </div>

            <button
              type="button"
              className="btn-ink-primary btn-hold-shake"
              onPointerDown={() => {
                physRef.current.isAutoHolding = true;
                applyShakeImpulse(120, -175);
              }}
              onPointerUp={() => {
                physRef.current.isAutoHolding = false;
              }}
              onPointerLeave={() => {
                physRef.current.isAutoHolding = false;
              }}
              onPointerCancel={() => {
                physRef.current.isAutoHolding = false;
              }}
              disabled={lotStage === 'falling' || lotStage === 'landed'}
            >
              {lotStage === 'falling' || lotStage === 'landed'
                ? '签已落地，展卷中…'
                : '按住摇晃签筒'}
            </button>
          </div>
        )}
      </div>
      )}
    </div>
  );
};
