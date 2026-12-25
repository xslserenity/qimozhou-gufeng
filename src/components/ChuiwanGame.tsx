import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Trophy, ArrowRight } from 'lucide-react';
import { soundEngine } from '../utils/audio';
import { getUserGameKey } from '../utils/userStore';

interface RockObstacle {
  x: number;
  y: number;
  r: number;
}

interface WaterHazard {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

interface SandTrap {
  x: number;
  y: number;
  rx: number;
  ry: number;
}

interface WoodBridge {
  x: number;
  y: number;
  w: number;
  h: number;
  angle?: number;
}

interface HoleDef {
  shortName: string;
  name: string;
  par: number;
  start: { x: number; y: number };
  cup: { x: number; y: number };
  rocks: RockObstacle[];
  ponds: WaterHazard[];
  sands: SandTrap[];
  bridges?: WoodBridge[];
}

const HOLES: HoleDef[] = [
  {
    shortName: '一·初试',
    name: '第一洞 · 曲径初试',
    par: 2,
    start: { x: 84, y: 326 },
    cup: { x: 330, y: 98 },
    rocks: [
      { x: 186, y: 218, r: 23 },
      { x: 258, y: 274, r: 20 },
    ],
    ponds: [],
    sands: [{ x: 266, y: 176, rx: 40, ry: 23 }],
  },
  {
    shortName: '二·荷塘',
    name: '第二洞 · 荷塘绕石',
    par: 3,
    start: { x: 80, y: 336 },
    cup: { x: 334, y: 88 },
    rocks: [
      { x: 142, y: 148, r: 22 },
      { x: 304, y: 216, r: 24 },
    ],
    ponds: [{ x: 210, y: 216, rx: 58, ry: 36 }],
    sands: [{ x: 148, y: 278, rx: 34, ry: 20 }],
  },
  {
    shortName: '三·翠林',
    name: '第三洞 · 翠林九曲',
    par: 3,
    start: { x: 74, y: 340 },
    cup: { x: 340, y: 84 },
    rocks: [
      { x: 160, y: 272, r: 22 },
      { x: 228, y: 162, r: 25 },
      { x: 322, y: 244, r: 21 },
    ],
    ponds: [
      { x: 132, y: 122, rx: 46, ry: 30 },
      { x: 282, y: 326, rx: 48, ry: 26 },
    ],
    sands: [{ x: 235, y: 252, rx: 36, ry: 20 }],
  },
  {
    shortName: '四·穿桥',
    name: '第四洞 · 竹坞穿桥',
    par: 3,
    start: { x: 82, y: 342 },
    cup: { x: 336, y: 78 },
    rocks: [
      { x: 130, y: 120, r: 21 },
      { x: 312, y: 294, r: 22 },
    ],
    ponds: [{ x: 210, y: 206, rx: 148, ry: 38 }],
    sands: [{ x: 228, y: 112, rx: 36, ry: 18 }],
    bridges: [{ x: 212, y: 206, w: 46, h: 92 }],
  },
  {
    shortName: '五·霜沙',
    name: '第五洞 · 霜沙孤屿',
    par: 3,
    start: { x: 210, y: 350 },
    cup: { x: 210, y: 76 },
    rocks: [
      { x: 158, y: 212, r: 22 },
      { x: 264, y: 212, r: 22 },
      { x: 210, y: 146, r: 18 },
    ],
    ponds: [],
    sands: [
      { x: 114, y: 212, rx: 48, ry: 82 },
      { x: 306, y: 212, rx: 48, ry: 82 },
    ],
  },
  {
    shortName: '六·双亭',
    name: '第六洞 · 双亭映月',
    par: 4,
    start: { x: 74, y: 344 },
    cup: { x: 82, y: 78 },
    rocks: [
      { x: 142, y: 210, r: 26 },
      { x: 220, y: 210, r: 26 },
      { x: 348, y: 156, r: 20 },
    ],
    ponds: [{ x: 82, y: 210, rx: 46, ry: 34 }],
    sands: [
      { x: 288, y: 310, rx: 46, ry: 22 },
      { x: 260, y: 98, rx: 42, ry: 20 },
    ],
  },
  {
    shortName: '七·飞渡',
    name: '第七洞 · 莲心飞渡',
    par: 3,
    start: { x: 72, y: 208 },
    cup: { x: 346, y: 208 },
    rocks: [
      { x: 210, y: 208, r: 26 },
      { x: 292, y: 120, r: 19 },
      { x: 292, y: 296, r: 19 },
    ],
    ponds: [
      { x: 210, y: 122, rx: 56, ry: 44 },
      { x: 210, y: 296, rx: 56, ry: 44 },
    ],
    sands: [{ x: 136, y: 208, rx: 28, ry: 40 }],
    bridges: [
      { x: 210, y: 112, w: 128, h: 32 },
      { x: 210, y: 304, w: 128, h: 32 },
    ],
  },
  {
    shortName: '八·云崖',
    name: '第八洞 · 云崖回廊',
    par: 4,
    start: { x: 342, y: 342 },
    cup: { x: 78, y: 80 },
    rocks: [
      { x: 250, y: 280, r: 24 },
      { x: 170, y: 230, r: 25 },
      { x: 254, y: 158, r: 24 },
      { x: 154, y: 126, r: 20 },
    ],
    ponds: [
      { x: 112, y: 320, rx: 52, ry: 32 },
      { x: 332, y: 110, rx: 44, ry: 34 },
    ],
    sands: [{ x: 212, y: 202, rx: 32, ry: 19 }],
  },
  {
    shortName: '九·金陵',
    name: '第九洞 · 金陵九转',
    par: 4,
    start: { x: 76, y: 344 },
    cup: { x: 344, y: 80 },
    rocks: [
      { x: 162, y: 288, r: 21 },
      { x: 274, y: 274, r: 23 },
      { x: 156, y: 134, r: 23 },
      { x: 288, y: 146, r: 20 },
    ],
    ponds: [{ x: 216, y: 208, rx: 94, ry: 34 }],
    sands: [
      { x: 108, y: 196, rx: 28, ry: 36 },
      { x: 330, y: 206, rx: 28, ry: 38 },
    ],
    bridges: [{ x: 216, y: 208, w: 42, h: 82 }],
  },
];

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  color: string;
  size: number;
  rot: number;
}

interface SwingEffect {
  x: number;
  y: number;
  angle: number;
  power: number; // 0..1
  progress: number; // 0..1
}

export const ChuiwanGame: React.FC<{ userId: string }> = ({ userId }) => {
  const bestChuiwanKey = getUserGameKey(userId, 'chuiwan');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [holeIdx, setHoleIdx] = useState(0);
  const [strokes, setStrokes] = useState(0);
  const [totalStrokes, setTotalStrokes] = useState(0);
  const [holeDone, setHoleDone] = useState(false);
  const [courseDone, setCourseDone] = useState(false);
  const [bestTotal, setBestTotal] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(bestChuiwanKey) || 0);
    } catch {
      return 0;
    }
  });

  const simRef = useRef({
    W: 420,
    H: 410,
    time: 0,
    holeIdx: 0,
    bx: HOLES[0].start.x,
    by: HOLES[0].start.y,
    safeX: HOLES[0].start.x,
    safeY: HOLES[0].start.y,
    vx: 0,
    vy: 0,
    sunk: false,
    sunkAnim: 0,
    isAiming: false,
    aimStartX: 0,
    aimStartY: 0,
    aimVx: 0,
    aimVy: 0,
    strokes: 0,
    totalStrokes: 0,
    shakeTime: 0,
    shakeMag: 0,
    swing: null as SwingEffect | null,
    trail: [] as { x: number; y: number; alpha: number }[],
    particles: [] as SparkParticle[],
    ripples: [] as { x: number; y: number; r: number; alpha: number; color?: string }[],
    toast: '' as string,
    toastAlpha: 0,
  });

  const loadHole = (idx: number, resetAll = false) => {
    const h = HOLES[idx];
    const s = simRef.current;
    s.holeIdx = idx;
    s.bx = h.start.x;
    s.by = h.start.y;
    s.safeX = h.start.x;
    s.safeY = h.start.y;
    s.vx = 0;
    s.vy = 0;
    s.sunk = false;
    s.sunkAnim = 0;
    s.isAiming = false;
    s.strokes = 0;
    s.swing = null;
    s.trail = [];
    s.particles = [];
    s.ripples = [];
    if (resetAll) {
      s.totalStrokes = 0;
      setTotalStrokes(0);
      setCourseDone(false);
    }
    setHoleIdx(idx);
    setStrokes(0);
    setHoleDone(false);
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

    const pad = 22;
    const ballR = 13.5;
    const cupR = 19.5;

    let rafId = 0;
    let lastTs = performance.now();

    const isOnBridge = (x: number, y: number, bridges?: WoodBridge[]) => {
      if (!bridges) return false;
      for (const b of bridges) {
        if (Math.abs(x - b.x) <= b.w * 0.5 && Math.abs(y - b.y) <= b.h * 0.5) {
          return true;
        }
      }
      return false;
    };

    // Draw authentic Jiangnan Baijingtu sculptural Taihu rock (瘦皱漏透太湖石)
    const drawTaihuRock = (rk: RockObstacle) => {
      const seed = (rk.x * 13 + rk.y * 7) % 100;
      const pts = 11;
      ctx.save();
      ctx.translate(rk.x, rk.y);

      // Soft cast shadow on grass
      ctx.fillStyle = 'rgba(42, 62, 52, 0.22)';
      ctx.beginPath();
      ctx.ellipse(4, 6, rk.r * 1.06, rk.r * 0.88, 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Craggy organic scholar-rock contour
      const buildRockPath = (scale: number) => {
        ctx.beginPath();
        for (let i = 0; i < pts; i++) {
          const a = (i / pts) * Math.PI * 2;
          const jitter =
            0.84 +
            0.22 * Math.sin(a * 3 + seed) +
            0.12 * Math.cos(a * 5 - seed * 0.7);
          const rad = rk.r * scale * Math.min(1.06, Math.max(0.76, jitter));
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad * 0.94;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      };

      const g = ctx.createRadialGradient(-rk.r * 0.35, -rk.r * 0.38, 2, 0, 0, rk.r * 1.15);
      g.addColorStop(0, '#E7E9E4');
      g.addColorStop(0.45, '#B2BEB9');
      g.addColorStop(0.82, '#7D8E8A');
      g.addColorStop(1, '#586865');
      buildRockPath(1);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = '#4B5B58';
      ctx.lineWidth = 1.6;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Inner ink-wash facets (皴法石纹)
      ctx.strokeStyle = 'rgba(62, 78, 74, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-rk.r * 0.42, -rk.r * 0.12);
      ctx.quadraticCurveTo(-rk.r * 0.08, -rk.r * 0.35, rk.r * 0.38, -rk.r * 0.16);
      ctx.moveTo(-rk.r * 0.3, rk.r * 0.34);
      ctx.quadraticCurveTo(rk.r * 0.06, rk.r * 0.1, rk.r * 0.42, rk.r * 0.28);
      ctx.stroke();

      // Iconic Taihu hollowed-out stone holes (漏透洞眼)
      ctx.fillStyle = '#4E635C';
      ctx.beginPath();
      ctx.ellipse(-rk.r * 0.18, rk.r * 0.06, rk.r * 0.18, rk.r * 0.13, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#C9DDD0';
      ctx.beginPath();
      ctx.ellipse(-rk.r * 0.17, rk.r * 0.07, rk.r * 0.1, rk.r * 0.07, -0.3, 0, Math.PI * 2);
      ctx.fill();

      // Celadon moss speckles at the rock base (石苔点染)
      ctx.fillStyle = 'rgba(84, 134, 102, 0.72)';
      for (let m = 0; m < 4; m++) {
        const ma = 0.7 + m * 0.65 + (seed % 3) * 0.2;
        ctx.beginPath();
        ctx.ellipse(
          Math.cos(ma) * rk.r * 0.68,
          Math.sin(ma) * rk.r * 0.62,
          3.4,
          2.1,
          ma,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
    };

    // Draw Jiangnan Baijingtu Zen sand bunker (枯山水纹沙坑)
    const drawZenSand = (sand: SandTrap) => {
      ctx.save();
      ctx.translate(sand.x, sand.y);

      // Stone curbing outer ring
      ctx.beginPath();
      ctx.ellipse(0, 0, sand.rx + 3.5, sand.ry + 3.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#C7C1B2';
      ctx.fill();

      // Sunken warm ochre sand gradient
      const sg = ctx.createRadialGradient(-sand.rx * 0.2, -sand.ry * 0.2, 4, 0, 0, Math.max(sand.rx, sand.ry));
      sg.addColorStop(0, '#F8EFDA');
      sg.addColorStop(0.7, '#EBDABA');
      sg.addColorStop(1, '#D7C29C');
      ctx.beginPath();
      ctx.ellipse(0, 0, sand.rx, sand.ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.clip();

      // Raked Zen garden grooves (枯山水涟漪纹)
      ctx.strokeStyle = 'rgba(176, 148, 104, 0.42)';
      ctx.lineWidth = 1.2;
      for (let f = 0.25; f <= 0.85; f += 0.2) {
        ctx.beginPath();
        ctx.ellipse(0, 0, sand.rx * f, sand.ry * f, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Subtle top inner shadow for depth
      ctx.strokeStyle = 'rgba(128, 106, 74, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(1, 2, sand.rx, sand.ry, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    // Draw Jiangnan Baijingtu Lotus Pond with swimming koi & layered blossoms (锦鲤荷塘)
    const drawLotusPond = (pond: WaterHazard, t: number) => {
      ctx.save();
      ctx.translate(pond.x, pond.y);

      // Bluestone pond embankment
      ctx.beginPath();
      ctx.ellipse(0, 0, pond.rx + 4.5, pond.ry + 4.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#B7C0B9';
      ctx.fill();
      ctx.strokeStyle = '#7E8D86';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Mineral jade water body
      const pg = ctx.createRadialGradient(-pond.rx * 0.25, -pond.ry * 0.25, 4, 0, 0, Math.max(pond.rx, pond.ry));
      pg.addColorStop(0, '#AEE0DC');
      pg.addColorStop(0.55, '#7BB9B5');
      pg.addColorStop(1, '#589695');
      ctx.beginPath();
      ctx.ellipse(0, 0, pond.rx, pond.ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = pg;
      ctx.fill();
      ctx.clip();

      // Gentle animated water ripples
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.lineWidth = 1.1;
      const rip = (t * 0.45) % 1;
      ctx.beginPath();
      ctx.ellipse(pond.rx * 0.2, -pond.ry * 0.1, 6 + rip * 18, 4 + rip * 11, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Tiny swimming red-white Koi fish (游弋锦鲤)
      const koiAngle = t * 0.7 + pond.x * 0.02;
      const kx = Math.cos(koiAngle) * pond.rx * 0.42;
      const ky = Math.sin(koiAngle) * pond.ry * 0.4;
      const kDir = Math.atan2(
        Math.cos(koiAngle) * pond.ry * 0.4,
        -Math.sin(koiAngle) * pond.rx * 0.42
      );
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(kDir);
      ctx.fillStyle = '#E06447';
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.2, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF5EE';
      ctx.beginPath();
      ctx.arc(1.5, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();
      // Wagging tail
      const wag = Math.sin(t * 11) * 2.2;
      ctx.fillStyle = 'rgba(232, 108, 76, 0.85)';
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(-10, -2.5 + wag);
      ctx.lineTo(-10, 2.5 + wag);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Detailed notched lily pads (荷叶)
      const pads = [
        { ox: -pond.rx * 0.42, oy: -pond.ry * 0.18, r: 10.5, notch: 0.4 },
        { ox: pond.rx * 0.38, oy: pond.ry * 0.24, r: 9.5, notch: 2.3 },
        { ox: -pond.rx * 0.12, oy: pond.ry * 0.34, r: 8, notch: -0.9 },
      ];
      pads.forEach((p, idx) => {
        const bob = Math.sin(t * 1.8 + idx) * 0.8;
        ctx.save();
        ctx.translate(p.ox, p.oy + bob);
        ctx.fillStyle = '#538E6B';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, p.r, p.notch + 0.35, p.notch + Math.PI * 2 - 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(182, 224, 194, 0.55)';
        ctx.lineWidth = 0.8;
        for (let v = 0; v < 5; v++) {
          const va = p.notch + 0.7 + v * 1.05;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(va) * p.r * 0.82, Math.sin(va) * p.r * 0.82);
          ctx.stroke();
        }
        ctx.restore();
      });

      // Multi-petal pink lotus blossom (粉荷绽放)
      const lx = -pond.rx * 0.36;
      const ly = -pond.ry * 0.16 + Math.sin(t * 1.8) * 0.8;
      ctx.save();
      ctx.translate(lx, ly);
      for (let p = 0; p < 6; p++) {
        ctx.save();
        ctx.rotate((p / 6) * Math.PI * 2 + 0.2);
        ctx.fillStyle = p % 2 === 0 ? '#F7C2C9' : '#EE96A4';
        ctx.beginPath();
        ctx.ellipse(4.2, 0, 4.6, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#F6D365';
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    };

    // Draw Song-dynasty wooden garden bridge (九曲木桥)
    const drawWoodBridge = (b: WoodBridge) => {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.fillStyle = 'rgba(40, 56, 52, 0.22)';
      ctx.fillRect(-b.w / 2 + 3, -b.h / 2 + 4, b.w, b.h);

      const bg = ctx.createLinearGradient(-b.w / 2, 0, b.w / 2, 0);
      bg.addColorStop(0, '#B5895C');
      bg.addColorStop(0.5, '#CFA374');
      bg.addColorStop(1, '#A97C50');
      ctx.fillStyle = bg;
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);

      // Planks
      ctx.strokeStyle = 'rgba(94, 62, 34, 0.45)';
      ctx.lineWidth = 1;
      const vertical = b.h > b.w;
      if (vertical) {
        for (let py = -b.h / 2 + 8; py < b.h / 2; py += 9) {
          ctx.beginPath();
          ctx.moveTo(-b.w / 2, py);
          ctx.lineTo(b.w / 2, py);
          ctx.stroke();
        }
        // Vermilion lacquer railings along sides
        ctx.fillStyle = '#A8443E';
        ctx.fillRect(-b.w / 2 - 2, -b.h / 2, 4, b.h);
        ctx.fillRect(b.w / 2 - 2, -b.h / 2, 4, b.h);
      } else {
        for (let px = -b.w / 2 + 8; px < b.w / 2; px += 9) {
          ctx.beginPath();
          ctx.moveTo(px, -b.h / 2);
          ctx.lineTo(px, b.h / 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#A8443E';
        ctx.fillRect(-b.w / 2, -b.h / 2 - 2, b.w, 4);
        ctx.fillRect(-b.w / 2, b.h / 2 - 2, b.w, 4);
      }
      ctx.restore();
    };

    // Draw Song-dynasty wooden mallet & Hanfu sleeve swinging at the ball (执棒挥杆特效)
    const drawMalletAndSwing = (
      x: number,
      y: number,
      aimAngle: number,
      pullRatio: number,
      swing: SwingEffect | null
    ) => {
      if (swing) {
        // Active swing-through animation with golden ink arc!
        const p = swing.progress;
        const ease = 1 - Math.pow(1 - p, 3);
        const startOffset = -(0.55 + swing.power * 0.75);
        const endOffset = 0.85 + swing.power * 0.35;
        const curOff = startOffset + (endOffset - startOffset) * ease;

        ctx.save();
        ctx.translate(swing.x, swing.y);
        ctx.rotate(swing.angle);

        // Sweeping golden-ink motion arc (挥杆残影光弧)
        if (p < 0.85) {
          const arcAlpha = Math.max(0, (1 - p / 0.85) * 0.75);
          ctx.strokeStyle = `rgba(218, 165, 68, ${arcAlpha})`;
          ctx.lineWidth = 10 * (1 - p * 0.5);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(-6, 18, 28, -Math.PI * 0.85, -Math.PI * 0.85 + Math.PI * 0.95 * ease);
          ctx.stroke();

          ctx.strokeStyle = `rgba(47, 87, 76, ${arcAlpha * 0.65})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(-6, 18, 34, -Math.PI * 0.8, -Math.PI * 0.8 + Math.PI * 0.9 * ease);
          ctx.stroke();
        }

        // Swinging Song mallet & celadon Hanfu sleeve
        ctx.globalAlpha = Math.max(0, 1 - Math.max(0, p - 0.55) * 2.2);
        ctx.translate(-12 + curOff * 22, 16);
        ctx.rotate(curOff * 1.15);
        // Rosewood curved Chuiwan mallet (杓棒)
        ctx.strokeStyle = '#6A4428';
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 26);
        ctx.lineTo(0, -14);
        ctx.stroke();
        // Curved club head
        ctx.fillStyle = '#8B5A34';
        ctx.strokeStyle = '#4B2E18';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-3, -20, 13, 7, 3);
        ctx.fill();
        ctx.stroke();
        // Flowing celadon Hanfu sleeve gripping handle
        ctx.fillStyle = '#CFE4DA';
        ctx.strokeStyle = '#5D8174';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-8, 18);
        ctx.quadraticCurveTo(-14, 34, -4, 42);
        ctx.lineTo(10, 36);
        ctx.quadraticCurveTo(6, 22, 2, 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        return;
      }

      // Backswing preview while aiming!
      if (pullRatio > 0.04) {
        const backDist = 14 + pullRatio * 26;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(aimAngle);
        ctx.translate(-backDist, 14);
        ctx.rotate(-0.22 - pullRatio * 0.55);

        // Mallet shaft
        ctx.strokeStyle = '#6A4428';
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 24);
        ctx.lineTo(0, -14);
        ctx.stroke();
        // Mallet head
        ctx.fillStyle = '#9B653A';
        ctx.strokeStyle = '#4B2E18';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-3, -20, 13, 7, 3);
        ctx.fill();
        ctx.stroke();
        // Hanfu sleeve
        ctx.fillStyle = '#D5E8DF';
        ctx.strokeStyle = '#5D8174';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-7, 16);
        ctx.quadraticCurveTo(-13, 32, -3, 39);
        ctx.lineTo(10, 34);
        ctx.quadraticCurveTo(6, 21, 2, 15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    };

    const render = (ts: number) => {
      const dt = Math.min(0.033, (ts - lastTs) / 1000);
      lastTs = ts;
      const s = simRef.current;
      const hole = HOLES[s.holeIdx];
      s.time += dt;
      if (s.toastAlpha > 0) s.toastAlpha = Math.max(0, s.toastAlpha - dt * 0.7);
      if (s.shakeTime > 0) s.shakeTime = Math.max(0, s.shakeTime - dt);

      if (s.swing) {
        s.swing.progress += dt * 3.6;
        if (s.swing.progress >= 1) s.swing = null;
      }

      // Physics update
      if (!s.sunk) {
        const speed = Math.hypot(s.vx, s.vy);
        if (speed > 1.5) {
          s.bx += s.vx * dt;
          s.by += s.vy * dt;

          // Record silky motion trail
          if (speed > 55) {
            s.trail.push({ x: s.bx, y: s.by, alpha: Math.min(0.55, speed / 520) });
            if (s.trail.length > 18) s.trail.shift();
          }

          // Sand trap check (with sand dust spray!)
          let inSand = false;
          for (const sand of hole.sands) {
            const dx = (s.bx - sand.x) / sand.rx;
            const dy = (s.by - sand.y) / sand.ry;
            if (dx * dx + dy * dy <= 1) inSand = true;
          }
          if (inSand && speed > 45 && Math.random() < 0.45) {
            s.particles.push({
              x: s.bx + (Math.random() - 0.5) * 6,
              y: s.by + (Math.random() - 0.5) * 6,
              vx: -s.vx * 0.12 + (Math.random() - 0.5) * 24,
              vy: -s.vy * 0.12 + (Math.random() - 0.5) * 24,
              alpha: 0.85,
              color: '#D9BE8F',
              size: 2.3,
              rot: Math.random() * 3,
            });
          }
          const drag = inSand ? Math.pow(0.045, dt) : Math.pow(0.24, dt);
          s.vx *= drag;
          s.vy *= drag;

          // Garden wall bounces
          if (s.bx < pad + ballR) {
            s.bx = pad + ballR;
            s.vx = Math.abs(s.vx) * 0.78;
            soundEngine.playBambooClack();
          } else if (s.bx > W - pad - ballR) {
            s.bx = W - pad - ballR;
            s.vx = -Math.abs(s.vx) * 0.78;
            soundEngine.playBambooClack();
          }
          if (s.by < pad + ballR) {
            s.by = pad + ballR;
            s.vy = Math.abs(s.vy) * 0.78;
            soundEngine.playBambooClack();
          } else if (s.by > H - pad - ballR) {
            s.by = H - pad - ballR;
            s.vy = -Math.abs(s.vy) * 0.78;
            soundEngine.playBambooClack();
          }

          // Taihu rock elastic bounce + stone spark!
          for (const rk of hole.rocks) {
            const dx = s.bx - rk.x;
            const dy = s.by - rk.y;
            const dist = Math.hypot(dx, dy);
            const minD = ballR + rk.r;
            if (dist < minD && dist > 0.01) {
              const nx = dx / dist;
              const ny = dy / dist;
              s.bx = rk.x + nx * minD;
              s.by = rk.y + ny * minD;
              const dot = s.vx * nx + s.vy * ny;
              if (dot < 0) {
                s.vx = (s.vx - 2 * dot * nx) * 0.82;
                s.vy = (s.vy - 2 * dot * ny) * 0.82;
                soundEngine.playRulerTap();
                for (let k = 0; k < 6; k++) {
                  s.particles.push({
                    x: rk.x + nx * rk.r,
                    y: rk.y + ny * rk.r,
                    vx: nx * 45 + (Math.random() - 0.5) * 65,
                    vy: ny * 45 + (Math.random() - 0.5) * 65,
                    alpha: 0.9,
                    color: '#E5D9BE',
                    size: 2.2,
                    rot: Math.random() * 3,
                  });
                }
              }
            }
          }

          // Lotus pond check (safe if rolling across a wooden bridge!)
          if (!isOnBridge(s.bx, s.by, hole.bridges)) {
            for (const pond of hole.ponds) {
              const dx = (s.bx - pond.x) / (pond.rx - 4);
              const dy = (s.by - pond.y) / (pond.ry - 4);
              if (dx * dx + dy * dy <= 1) {
                s.ripples.push({ x: s.bx, y: s.by, r: 4, alpha: 0.95, color: 'rgba(255,255,255,0.85)' });
                s.ripples.push({ x: s.bx, y: s.by, r: 10, alpha: 0.7, color: 'rgba(182,235,230,0.8)' });
                s.bx = s.safeX;
                s.by = s.safeY;
                s.vx = 0;
                s.vy = 0;
                s.trail = [];
                s.strokes += 1;
                s.totalStrokes += 1;
                setStrokes(s.strokes);
                setTotalStrokes(s.totalStrokes);
                s.toast = '落入莲池 · 罚一杆';
                s.toastAlpha = 1.4;
                soundEngine.playBambooClack();
                break;
              }
            }
          }

          // Cup capture check!
          const cupDist = Math.hypot(s.bx - hole.cup.x, s.by - hole.cup.y);
          if (cupDist < cupR - 1 && Math.hypot(s.vx, s.vy) < 350) {
            s.sunk = true;
            s.vx = 0;
            s.vy = 0;
            soundEngine.playGuqinChime();
            if (navigator.vibrate) navigator.vibrate([25, 35, 30]);
            for (let k = 0; k < 14; k++) {
              const a = (k / 14) * Math.PI * 2;
              s.particles.push({
                x: hole.cup.x,
                y: hole.cup.y,
                vx: Math.cos(a) * (45 + Math.random() * 55),
                vy: Math.sin(a) * (45 + Math.random() * 55),
                alpha: 1,
                color: k % 2 === 0 ? '#D8A24A' : '#C04851',
                size: 3,
                rot: a,
              });
            }

            const finalTotal = s.totalStrokes;
            if (s.holeIdx === HOLES.length - 1) {
              setBestTotal((prev) => {
                const next = prev === 0 ? finalTotal : Math.min(prev, finalTotal);
                try {
                  localStorage.setItem(bestChuiwanKey, String(next));
                } catch {
                  // ignore
                }
                return next;
              });
              window.setTimeout(() => setCourseDone(true), 600);
            } else {
              window.setTimeout(() => setHoleDone(true), 520);
            }
          }
        } else {
          s.vx = 0;
          s.vy = 0;
        }
      } else {
        s.bx += (hole.cup.x - s.bx) * dt * 12;
        s.by += (hole.cup.y - s.by) * dt * 12;
        s.sunkAnim = Math.min(1, s.sunkAnim + dt * 3);
      }

      // =====================================================
      // DRAW JIANGNAN BAIJINGTU GARDEN COURSE
      // =====================================================
      ctx.save();
      if (s.shakeTime > 0) {
        const mag = s.shakeMag * (s.shakeTime / 0.16);
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      ctx.clearRect(-10, -10, W + 20, H + 20);

      // White plaster Huizhou courtyard wall frame (粉墙黛瓦围廊)
      ctx.fillStyle = '#F2EFE6';
      ctx.fillRect(0, 0, W, H);
      // Dark tile border rim
      ctx.strokeStyle = '#5C696C';
      ctx.lineWidth = 6;
      ctx.strokeRect(11, 11, W - 22, H - 22);
      ctx.strokeStyle = '#8F9B9C';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(16, 16, W - 32, H - 32);

      // Mineral-celadon gongbi grass lawn
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(pad, pad, W - pad * 2, H - pad * 2, 10);
      const lawnG = ctx.createLinearGradient(0, pad, W, H - pad);
      lawnG.addColorStop(0, '#DCECE0');
      lawnG.addColorStop(0.5, '#D1E5D7');
      lawnG.addColorStop(1, '#C5DEC9');
      ctx.fillStyle = lawnG;
      ctx.fill();
      ctx.clip();

      // Subtle diagonal ink-wash lawn texture stripes
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      for (let gx = -H; gx < W + H; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, pad);
        ctx.lineTo(gx + 18, pad);
        ctx.lineTo(gx - 80 + 18, H - pad);
        ctx.lineTo(gx - 80, H - pad);
        ctx.closePath();
        ctx.fill();
      }

      // 1. Zen Sand Bunkers
      hole.sands.forEach(drawZenSand);

      // 2. Koi & Lotus Ponds
      hole.ponds.forEach((pond) => drawLotusPond(pond, s.time));

      // 3. Wooden Garden Bridges (over ponds!)
      hole.bridges?.forEach(drawWoodBridge);

      // 4. Sculptural Taihu Rocks
      hole.rocks.forEach(drawTaihuRock);

      // 5. Cup (球窝) & fluttering crimson silk banner flag (红旌旗)
      ctx.save();
      ctx.beginPath();
      ctx.arc(hole.cup.x, hole.cup.y, cupR + 2.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(72, 108, 88, 0.32)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(hole.cup.x, hole.cup.y, cupR, 0, Math.PI * 2);
      ctx.fillStyle = '#25332E';
      ctx.fill();
      ctx.strokeStyle = '#EDE8D8';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      const flagWave = Math.sin(s.time * 4.2) * 3.5;
      ctx.strokeStyle = '#6A533E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hole.cup.x, hole.cup.y);
      ctx.lineTo(hole.cup.x, hole.cup.y - 46);
      ctx.stroke();
      ctx.fillStyle = '#C04851';
      ctx.beginPath();
      ctx.moveTo(hole.cup.x, hole.cup.y - 46);
      ctx.quadraticCurveTo(
        hole.cup.x + 14,
        hole.cup.y - 44 + flagWave,
        hole.cup.x + 28,
        hole.cup.y - 38 + flagWave * 0.6
      );
      ctx.lineTo(hole.cup.x, hole.cup.y - 31);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FCEBD2';
      ctx.font = '9px "Noto Serif SC", serif';
      ctx.fillText('窝', hole.cup.x + 5, hole.cup.y - 36);
      ctx.restore();

      // 6. Ball Motion Ink Trail
      for (let i = s.trail.length - 1; i >= 0; i--) {
        const tr = s.trail[i];
        tr.alpha -= dt * 1.4;
        if (tr.alpha <= 0) {
          s.trail.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(214, 174, 98, ${tr.alpha * 0.55})`;
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, 4.5 * (i / Math.max(1, s.trail.length)), 0, Math.PI * 2);
        ctx.fill();
      }

      // 7. Mobile-Friendly High-Visibility Aiming Guide + First Wall Bounce Preview + Power % Badge!
      const aimSpeed = Math.hypot(s.aimVx, s.aimVy);
      const aimAngle = Math.atan2(s.aimVy, s.aimVx);
      const pullRatio = Math.min(1, aimSpeed / 560);

      if (s.isAiming && aimSpeed > 32) {
        ctx.save();
        let px = s.bx;
        let py = s.by;
        let pvx = s.aimVx / aimSpeed;
        let pvy = s.aimVy / aimSpeed;
        const stepDist = 14 + pullRatio * 9;
        for (let i = 1; i <= 11; i++) {
          px += pvx * stepDist;
          py += pvy * stepDist;
          if (px < pad + ballR) {
            px = pad + ballR + (pad + ballR - px);
            pvx = Math.abs(pvx);
          } else if (px > W - pad - ballR) {
            px = W - pad - ballR - (px - (W - pad - ballR));
            pvx = -Math.abs(pvx);
          }
          if (py < pad + ballR) {
            py = pad + ballR + (pad + ballR - py);
            pvy = Math.abs(pvy);
          } else if (py > H - pad - ballR) {
            py = H - pad - ballR - (py - (H - pad - ballR));
            pvy = -Math.abs(pvy);
          }
          ctx.fillStyle = pullRatio > 0.75 ? '#C04851' : '#244A40';
          ctx.globalAlpha = Math.max(0.18, 0.92 - i * 0.065);
          ctx.beginPath();
          ctx.arc(px, py, 4.2 - i * 0.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Bold outer power ring around the ball
        ctx.globalAlpha = 0.82;
        ctx.strokeStyle = pullRatio > 0.75 ? '#C04851' : '#2F574C';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(s.bx, s.by, ballR + 8 + pullRatio * 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pullRatio);
        ctx.stroke();

        // Crisp Power Percentage Pill at top center (never hidden by thumb!)
        ctx.globalAlpha = 0.96;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.roundRect(W / 2 - 58, 28, 116, 26, 13);
        ctx.fill();
        ctx.strokeStyle = pullRatio > 0.75 ? '#C04851' : '#3F6F62';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = pullRatio > 0.75 ? '#C04851' : '#244A40';
        ctx.font = '600 12.5px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`挥杆力度 ${Math.round(pullRatio * 100)}%`, W / 2, 41.5);
        ctx.restore();
      } else if (!s.sunk && Math.hypot(s.vx, s.vy) < 4) {
        // Gentle breathing visibility halo around stationary ball so it's impossible to miss on phone!
        const pulse = 1 + Math.sin(s.time * 4) * 0.14;
        ctx.save();
        ctx.strokeStyle = 'rgba(192, 72, 81, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.bx, s.by, (ballR + 5.5) * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 8. Large High-Contrast Ivory-Cinnabar Chuiwan Ball (清晰大号彩丸)
      const scale = s.sunk ? Math.max(0.2, 1 - s.sunkAnim * 0.75) : 1;
      ctx.save();
      ctx.translate(s.bx, s.by);
      ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(26, 42, 34, 0.34)';
      ctx.beginPath();
      ctx.ellipse(3, 4.5, ballR, ballR * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      const ballG = ctx.createRadialGradient(-4, -4, 1.5, 0, 0, ballR);
      ballG.addColorStop(0, '#FFFFFF');
      ballG.addColorStop(0.58, '#FFF0CF');
      ballG.addColorStop(1, '#C99754');
      ctx.fillStyle = ballG;
      ctx.beginPath();
      ctx.arc(0, 0, ballR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5D3C1D';
      ctx.lineWidth = 2;
      ctx.stroke();
      // High-contrast cinnabar center ring so ball pops cleanly on small screens!
      ctx.fillStyle = '#C04851';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(192, 72, 81, 0.7)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, ballR * 0.62, 0.25, 2.6);
      ctx.stroke();
      ctx.restore();

      // 9. Animated Song Mallet & Hanfu Sleeve Swing FX!
      drawMalletAndSwing(s.bx, s.by, aimAngle, s.isAiming ? pullRatio : 0, s.swing);

      // 10. Shockwave ripples & grass/gold impact sparks
      for (let i = s.ripples.length - 1; i >= 0; i--) {
        const rp = s.ripples[i];
        rp.r += dt * 52;
        rp.alpha -= dt * 1.3;
        if (rp.alpha <= 0) {
          s.ripples.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = rp.color || `rgba(214, 168, 78, ${rp.alpha})`;
        ctx.globalAlpha = Math.max(0, rp.alpha);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      for (let i = s.particles.length - 1; i >= 0; i--) {
        const pt = s.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.2, dt);
        pt.vy *= Math.pow(0.2, dt);
        pt.alpha -= dt * 1.7;
        if (pt.alpha <= 0) {
          s.particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.alpha);
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.fillRect(-pt.size, -pt.size * 0.45, pt.size * 2, pt.size * 0.9);
        ctx.restore();
      }

      // Corner overhanging maple & willow boughs (园林花木点缀)
      const boughSway = Math.sin(s.time * 1.6) * 2.5;
      const drawCornerTree = (cx: number, cy: number, leafColor: string) => {
        ctx.save();
        ctx.translate(cx + boughSway * 0.4, cy);
        ctx.fillStyle = leafColor;
        [
          [0, 0, 14],
          [12, 6, 11],
          [-6, 13, 10],
          [16, -6, 9],
        ].forEach(([ox, oy, r]) => {
          ctx.beginPath();
          ctx.arc(ox, oy, r, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      };
      drawCornerTree(pad + 6, pad + 6, 'rgba(186, 88, 76, 0.34)');
      drawCornerTree(W - pad - 8, H - pad - 8, 'rgba(72, 128, 96, 0.32)');

      ctx.restore(); // end lawn clip

      // Floating toast banner
      if (s.toastAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, s.toastAlpha);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.beginPath();
        ctx.roundRect(W / 2 - 76, 32, 152, 30, 15);
        ctx.fill();
        ctx.strokeStyle = '#D9D3C4';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#C04851';
        ctx.font = '600 13px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.fillText(s.toast, W / 2, 52);
        ctx.restore();
      }

      ctx.restore(); // end shake transform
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
    if (s.sunk || Math.hypot(s.vx, s.vy) > 4) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toLocal(e);
    s.isAiming = true;
    s.aimStartX = p.x;
    s.aimStartY = p.y;
    s.aimVx = 0;
    s.aimVy = 0;
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (!s.isAiming) return;
    const p = toLocal(e);
    const dx = s.aimStartX - p.x;
    const dy = s.aimStartY - p.y;
    const mag = Math.min(150, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    s.aimVx = Math.cos(ang) * mag * 3.85;
    s.aimVy = Math.sin(ang) * mag * 3.85;
  };

  const onUp = () => {
    const s = simRef.current;
    if (!s.isAiming) return;
    s.isAiming = false;
    const speed = Math.hypot(s.aimVx, s.aimVy);
    if (speed < 28) return;

    const power = Math.min(1, speed / 560);
    const angle = Math.atan2(s.aimVy, s.aimVx);

    s.safeX = s.bx;
    s.safeY = s.by;
    s.vx = s.aimVx;
    s.vy = s.aimVy;
    s.strokes += 1;
    s.totalStrokes += 1;
    setStrokes(s.strokes);
    setTotalStrokes(s.totalStrokes);

    // Trigger realistic mallet swing-through, shockwave, grass blades & micro-shake!
    s.swing = { x: s.bx, y: s.by, angle, power, progress: 0 };
    s.ripples.push({ x: s.bx, y: s.by, r: 6, alpha: 0.75 });
    if (power > 0.45) {
      s.shakeTime = 0.16;
      s.shakeMag = 2.5 + power * 4.5;
    }
    const burst = 6 + Math.round(power * 9);
    for (let k = 0; k < burst; k++) {
      const spread = angle + (Math.random() - 0.5) * 1.1;
      const spd = 40 + Math.random() * (90 + power * 90);
      s.particles.push({
        x: s.bx,
        y: s.by,
        vx: Math.cos(spread) * spd,
        vy: Math.sin(spread) * spd,
        alpha: 0.95,
        color: k % 3 === 0 ? '#DFB054' : '#5E9B76',
        size: 2.2 + Math.random() * 1.8,
        rot: spread,
      });
    }

    soundEngine.playBambooClack();
    if (navigator.vibrate) navigator.vibrate(power > 0.65 ? 25 : 14);
  };

  const curHole = HOLES[holeIdx];

  return (
    <div className="mini-game-inner">
      <div className="pp-header-row">
        <div>
          <h2>宋韵捶丸 · {curHole.name}</h2>
          <p>九洞江南园林高尔夫：借太湖石反弹，过九曲木桥，挥杆进窝</p>
        </div>
        <button type="button" className="ink-chip-btn" onClick={() => loadHole(holeIdx)}>
          <RotateCcw size={14} />
          重打本洞
        </button>
      </div>

      {/* Quick 9-Hole Selector Strip */}
      <div className="hole-selector-strip" aria-label="选择捶丸关卡">
        {HOLES.map((h, idx) => (
          <button
            key={h.shortName}
            type="button"
            className={`hole-chip ${idx === holeIdx ? 'is-active' : ''}`}
            onClick={() => {
              soundEngine.playBambooClack();
              loadHole(idx);
            }}
          >
            {h.shortName}
          </button>
        ))}
      </div>

      <div className="pp-hud">
        <div className="pp-stat">
          <span>当前洞</span>
          <strong>
            {holeIdx + 1} / {HOLES.length}
          </strong>
        </div>
        <div className="pp-stat">
          <span>本洞杆数</span>
          <strong>
            {strokes}（标 {curHole.par}）
          </strong>
        </div>
        <div className="pp-stat">
          <span>累计总杆</span>
          <strong>{totalStrokes}</strong>
        </div>
        <div className="pp-stat">
          <span className="pp-best-label">
            <Trophy size={13} />
            九洞最佳
          </span>
          <strong>{bestTotal > 0 ? `${bestTotal} 杆` : '—'}</strong>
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

        {holeDone && !courseDone && (
          <div className="pp-over-overlay">
            <div className="pp-over-card">
              <span className="lot-rank-tag">
                {strokes === 1 ? '一杆入窝！' : strokes <= curHole.par ? '妙手达标' : '稳健入窝'}
              </span>
              <h3>
                本洞 <strong>{strokes}</strong> 杆
              </h3>
              <button
                type="button"
                className="btn-ink-primary"
                onClick={() => loadHole(holeIdx + 1)}
              >
                前往下一洞
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}

        {courseDone && (
          <div className="pp-over-overlay">
            <div className="pp-over-card">
              <span className="lot-rank-tag">九洞全毕</span>
              <h3>
                共 <strong>{totalStrokes}</strong> 杆
              </h3>
              <p>
                {totalStrokes <= 26
                  ? '杆法清逸，堪称江南捶丸国手！'
                  : '在九重园林里舒展过筋骨，回书案继续冲吧。'}
              </p>
              <button type="button" className="btn-ink-primary" onClick={() => loadHole(0, true)}>
                <RotateCcw size={15} />
                重游九洞
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="pp-drag-hint">
        在画布任意空白处按住后拉即可瞄准（无需戳球、不挡视线），轻放可取消
      </p>
    </div>
  );
};
