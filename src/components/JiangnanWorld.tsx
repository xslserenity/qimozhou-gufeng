import React, { useEffect, useRef, useState } from 'react';
import { CAT_POKE_WORDS } from '../data/quotes';
import { soundEngine } from '../utils/audio';

export type WeatherMode = 'rain' | 'clear';

interface JiangnanWorldProps {
  weather: WeatherMode;
  focusMode: boolean;
  planeLaunchId: number;
  idleAlertPulse: boolean;
  onClickCalendar: () => void;
  onClickLots: () => void;
  onClickPitchPot: () => void;
  onClickIncense: () => void;
  onClickWakePaper: () => void;
  onClickSoothePaper: () => void;
  onClickTreehole: () => void;
  onClickBook: () => void;
}

interface Waypoint {
  x: number;
  y: number;
}

interface Walker {
  pathIdx: number;
  progress: number;
  dir: 1 | -1;
  speed: number;
  role: 'lady' | 'scholar' | 'peddler' | 'noble';
  topColor: string;
  skirtColor: string;
  sashColor: string;
  umbrellaColor: string;
  phase: number;
  pauseTimer: number;
}

interface Boat {
  progress: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
}

interface Raindrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

interface BlossomPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  isWillowLeaf: boolean;
  pitch: number;
  vpitch: number;
  roll: number;
  vroll: number;
  swayPhase: number;
  color: string;
}

interface FloatingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  kind: 'heart' | 'sparkle' | 'text';
  text?: string;
}

interface FlyingPlane {
  t: number;
  trail: { x: number; y: number }[];
}

// Exact ZERO-CLIPPING perspective polylines traced from live screenshot!
const WALK_PATHS: Waypoint[][] = [
  // 0: Main right-bank bluestone shopfront street (strictly on pavement ABOVE the stone railing!)
  [
    { x: 0.390, y: 0.288 },
    { x: 0.390, y: 0.318 },
    { x: 0.478, y: 0.360 },
    { x: 0.575, y: 0.396 },
    { x: 0.685, y: 0.435 },
    { x: 0.805, y: 0.466 },
  ],
  // 1: Stone Arch Bridge paved deck
  [
    { x: 0.175, y: 0.366 },
    { x: 0.248, y: 0.340 },
    { x: 0.322, y: 0.330 },
    { x: 0.395, y: 0.344 },
    { x: 0.455, y: 0.366 },
  ],
  // 2: Left-bank visible bluestone lane (stops cleanly BEFORE the foreground willow tree!)
  [
    { x: 0.215, y: 0.406 },
    { x: 0.265, y: 0.458 },
  ],
];

// Open lower canal water strictly clear of arch stone and bottom sill
const CANAL_PATH: Waypoint[] = [
  { x: 0.335, y: 0.392 },
  { x: 0.445, y: 0.458 },
  { x: 0.595, y: 0.516 },
  { x: 0.765, y: 0.558 },
];

// Curated Ming-dynasty mineral pigment wardrobe pairs (江南百景图国风配色)
const WARDROBE = [
  { top: '#EFEBE0', skirt: '#6A8F85', sash: '#C98A7C', umbrella: '#C86464' }, // 月白配竹青马面裙
  { top: '#E8D8D2', skirt: '#8D6971', sash: '#D4B684', umbrella: '#D9AE6C' }, // 藕荷配绛紫
  { top: '#DCE6E2', skirt: '#536D7E', sash: '#9AB8AE', umbrella: '#5D8A7E' }, // 浅天青配黛蓝书生袍
  { top: '#D9C5A3', skirt: '#7D6854', sash: '#5E7C70', umbrella: '#C28A5B' }, // 杏褐挑担货郎装
  { top: '#F4EFE4', skirt: '#B37B78', sash: '#7FA196', umbrella: '#D48A8A' }, // 素白配海棠红裙
  { top: '#C7D6CF', skirt: '#4B635E', sash: '#D9C193', umbrella: '#6E8999' }, // 松绿配墨青长衫
];

function samplePolyline(pts: Waypoint[], t: number): { x: number; y: number; angle: number } {
  const clamped = Math.max(0, Math.min(1, t));
  const totalSegs = pts.length - 1;
  const scaled = clamped * totalSegs;
  const idx = Math.min(totalSegs - 1, Math.floor(scaled));
  const localT = scaled - idx;
  const a = pts[idx];
  const b = pts[idx + 1];
  return {
    x: a.x + (b.x - a.x) * localT,
    y: a.y + (b.y - a.y) * localT,
    angle: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

export const JiangnanWorld: React.FC<JiangnanWorldProps> = ({
  weather,
  focusMode,
  planeLaunchId,
  idleAlertPulse,
  onClickCalendar,
  onClickLots,
  onClickPitchPot,
  onClickIncense,
  onClickWakePaper,
  onClickSoothePaper,
  onClickTreehole,
  onClickBook,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const catWrapRef = useRef<HTMLDivElement | null>(null);
  const catPetImgRef = useRef<HTMLImageElement | null>(null);

  const [cursorStyle, setCursorStyle] = useState<'default' | 'pointer' | 'grab'>('default');
  const [pettingActive, setPettingActive] = useState(false);
  const [calmMeter, setCalmMeter] = useState(0);

  const propsRef = useRef({
    weather,
    focusMode,
    onClickCalendar,
    onClickLots,
    onClickPitchPot,
    onClickIncense,
    onClickWakePaper,
    onClickSoothePaper,
    onClickTreehole,
    onClickBook,
  });
  propsRef.current = {
    weather,
    focusMode,
    onClickCalendar,
    onClickLots,
    onClickPitchPot,
    onClickIncense,
    onClickWakePaper,
    onClickSoothePaper,
    onClickTreehole,
    onClickBook,
  };

  const simRef = useRef({
    width: 360,
    height: 640,
    time: 0,
    walkers: [] as Walker[],
    boats: [] as Boat[],
    raindrops: [] as Raindrop[],
    ripples: [] as Ripple[],
    petals: [] as BlossomPetal[],
    particles: [] as FloatingParticle[],
    planes: [] as FlyingPlane[],
    isPointerDown: false,
    downOnCat: false,
    downStartX: 0,
    downStartY: 0,
    lastMoveX: 0,
    lastMoveY: 0,
    pointerNX: 0.5,
    pointerNY: 0.5,
    petDragAccum: 0,
    isPetting: false,
    // Continuous 60fps articulated cat rig values
    catHappy: 0,
    catBlink: 0,
    catNextBlink: 2.5,
    catMeowOpen: 0,
    catPawLift: 0,
    catTargetPawLift: 0,
    catBounce: 0,
    catLookX: 0,
    catLookY: 0,
    catEarTwitchL: 0,
    catEarTwitchR: 0,
    catNextEarTwitch: 3.4,
    catNextPlayfulPaw: 7.5,
    happyHoldUntil: 0,
  });

  useEffect(() => {
    if (planeLaunchId > 0) {
      simRef.current.planes.push({ t: 0, trail: [] });
    }
  }, [planeLaunchId]);

  // Initialize exquisite Jiangnan townsfolk, rowing boats, rain & petals
  useEffect(() => {
    const sim = simRef.current;

    if (sim.walkers.length === 0) {
      const roles: Walker['role'][] = ['lady', 'scholar', 'peddler', 'noble', 'lady'];
      // 5 on main bustling street, 2 crossing bridge, 1 on left bank (zero roof/willow clipping!)
      const paths = [0, 0, 0, 0, 0, 1, 1, 2];
      paths.forEach((pathIdx, i) => {
        const outfit = WARDROBE[i % WARDROBE.length];
        sim.walkers.push({
          pathIdx,
          progress: (i * 0.21 + 0.08) % 1,
          dir: i % 2 === 0 ? 1 : -1,
          speed:
            pathIdx === 0
              ? 0.018 + Math.random() * 0.01
              : pathIdx === 1
              ? 0.024 + Math.random() * 0.011
              : 0.022 + Math.random() * 0.01,
          role: roles[i % roles.length],
          topColor: outfit.top,
          skirtColor: outfit.skirt,
          sashColor: outfit.sash,
          umbrellaColor: outfit.umbrella,
          phase: Math.random() * Math.PI * 2,
          pauseTimer: 0,
        });
      });
    }

    if (sim.boats.length === 0) {
      sim.boats = [
        { progress: 0.32, dir: 1, speed: 0.022, phase: 0 },
        { progress: 0.78, dir: -1, speed: 0.018, phase: 2.3 },
      ];
    }

    if (sim.raindrops.length === 0) {
      for (let i = 0; i < 68; i++) {
        sim.raindrops.push({
          x: 0.14 + Math.random() * 0.72,
          y: 0.04 + Math.random() * 0.56,
          len: 10 + Math.random() * 14,
          speed: 0.44 + Math.random() * 0.34,
        });
      }
    }

    if (sim.petals.length === 0) {
      const petalColors = ['#F8E3E5', '#FFF8F6', '#E4EEE2', '#F4D8DB'];
      for (let i = 0; i < 16; i++) {
        const isWillowLeaf = i % 3 === 0;
        sim.petals.push({
          x: 0.15 + Math.random() * 0.7,
          y: 0.04 + Math.random() * 0.55,
          vx: -0.012 - Math.random() * 0.014,
          vy: 0.016 + Math.random() * 0.014,
          size: isWillowLeaf ? 4.2 + Math.random() * 3.0 : 3.0 + Math.random() * 2.5,
          isWillowLeaf,
          pitch: Math.random() * Math.PI * 2,
          vpitch: 1.5 + Math.random() * 1.8,
          roll: Math.random() * Math.PI * 2,
          vroll: (Math.random() - 0.5) * 1.6,
          swayPhase: Math.random() * Math.PI * 2,
          color: isWillowLeaf ? '#8FAF8B' : petalColors[i % petalColors.length],
        });
      }
    }
  }, []);

  // Main 60fps Living Scene Render Loop
  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const rect = stage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(220, Math.floor(rect.width));
      const h = Math.max(360, Math.floor(rect.height));
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      simRef.current.width = w;
      simRef.current.height = h;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(stage);

    let rafId = 0;
    let lastTs = performance.now();

    /**
     * Exquisite Jiangnan Baijingtu painterly miniature townsfolk:
     * Layered Ming Aoqun / Daopao robes, swaying pleated skirt hems, wide sleeves,
     * fluttering silk sashes, hairpins/scholar caps, flower-filled peddler baskets,
     * and translucent ribbed oil-paper umbrellas (zero crude stick legs!).
     */
    const drawExquisiteWalker = (w: Walker, W: number, H: number, t: number, isRain: boolean) => {
      const pos = samplePolyline(WALK_PATHS[w.pathIdx], w.progress);
      const px = pos.x * W;
      const py = pos.y * H;

      const depthScale = Math.max(0.45, Math.min(1.42, (pos.y - 0.16) * 3.1));
      const facing = Math.cos(pos.angle) * w.dir >= 0 ? 1 : -1;
      const walkCycle = w.pauseTimer > 0 ? 0 : Math.sin(t * 6.2 + w.phase);
      const bob = w.pauseTimer > 0 ? 0 : Math.abs(walkCycle) * 1.1;
      const skirtSway = walkCycle * 1.8;

      ctx.save();
      ctx.translate(px, py - bob * depthScale);
      ctx.scale(depthScale * facing, depthScale);

      // Soft ground shadow on bluestone
      ctx.fillStyle = 'rgba(38, 44, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 1.2, 6.8, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle embroidered shoes peeking beneath flowing hem
      ctx.fillStyle = '#3E3630';
      ctx.beginPath();
      ctx.ellipse(-2.2 - walkCycle * 1.6, 0.4, 2.0, 1.0, 0, 0, Math.PI * 2);
      ctx.ellipse(2.2 + walkCycle * 1.6, 0.4, 2.0, 1.0, 0, 0, Math.PI * 2);
      ctx.fill();

      if (w.role === 'lady') {
        // Trailing silk ribbon (披帛) fluttering behind
        const ribWave = Math.sin(t * 4.5 + w.phase) * 2.2;
        ctx.strokeStyle = w.sashColor;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(-2, -15);
        ctx.quadraticCurveTo(-8.5, -10 + ribWave * 0.4, -7.5 + ribWave, -3);
        ctx.stroke();

        // Sweeping Ming pleated horse-face skirt (马面裙)
        ctx.fillStyle = w.skirtColor;
        ctx.strokeStyle = 'rgba(42, 36, 32, 0.6)';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(-3.4, -12.5);
        ctx.lineTo(3.4, -12.5);
        ctx.quadraticCurveTo(6.4 + skirtSway * 0.4, -6, 6.8 + skirtSway * 0.5, -0.5);
        ctx.quadraticCurveTo(0, 0.8, -6.8 + skirtSway * 0.5, -0.5);
        ctx.quadraticCurveTo(-6.2 + skirtSway * 0.4, -6, -3.4, -12.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Delicate skirt pleat folds
        ctx.strokeStyle = 'rgba(255, 250, 242, 0.25)';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(-1.2, -12);
        ctx.lineTo(-2.4 + skirtSway * 0.3, -0.8);
        ctx.moveTo(1.2, -12);
        ctx.lineTo(2.4 + skirtSway * 0.3, -0.8);
        ctx.stroke();

        // Ming wide-sleeve upper jacket (交领短袄)
        ctx.fillStyle = w.topColor;
        ctx.strokeStyle = 'rgba(42, 36, 32, 0.6)';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(-3.8, -18);
        ctx.lineTo(3.8, -18);
        ctx.quadraticCurveTo(6.2, -15, 5.2, -11.5);
        ctx.lineTo(-5.2, -11.5);
        ctx.quadraticCurveTo(-6.2, -15, -3.8, -18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cross-collar trim
        ctx.strokeStyle = w.skirtColor;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(-1.8, -18);
        ctx.lineTo(1.8, -13.5);
        ctx.stroke();
      } else if (w.role === 'peddler') {
        // Traditional Jiangnan flower/goods peddler tunic + trousers
        ctx.fillStyle = w.skirtColor;
        ctx.fillRect(-3.6, -9, 3.0, 9);
        ctx.fillRect(0.6, -9, 3.0, 9);

        ctx.fillStyle = w.topColor;
        ctx.strokeStyle = 'rgba(42, 36, 32, 0.65)';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.roundRect(-4.6, -18, 9.2, 10.5, 2.5);
        ctx.fill();
        ctx.stroke();

        // Sash belt
        ctx.fillStyle = w.sashColor;
        ctx.fillRect(-4.6, -11.5, 9.2, 2.0);

        // Bamboo carrying pole + two flower-filled woven baskets (挑花货郎)
        const poleSway = Math.sin(t * 6.2 + w.phase) * 1.1;
        ctx.strokeStyle = '#6D543B';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-14, -15.5 + poleSway);
        ctx.quadraticCurveTo(0, -17.5, 14, -15.5 - poleSway);
        ctx.stroke();

        // Hanging ropes & woven baskets with tiny colorful blooms
        [
          { bx: -13, by: -15.5 + poleSway },
          { bx: 13, by: -15.5 - poleSway },
        ].forEach(({ bx, by }) => {
          ctx.strokeStyle = '#856F56';
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx - 2.4, by + 5.5);
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + 2.4, by + 5.5);
          ctx.stroke();

          ctx.fillStyle = '#C8A56E';
          ctx.strokeStyle = '#735B3A';
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(bx - 3.6, by + 5.5);
          ctx.lineTo(bx + 3.6, by + 5.5);
          ctx.lineTo(bx + 2.6, by + 10);
          ctx.lineTo(bx - 2.6, by + 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Tiny colorful flower specks in basket
          ctx.fillStyle = '#E69196';
          ctx.fillRect(bx - 2.2, by + 3.8, 2.2, 1.8);
          ctx.fillStyle = '#F2CF7E';
          ctx.fillRect(bx + 0.2, by + 4.0, 2.0, 1.6);
        });
      } else {
        // Ming Scholar / Noble long flowing Daopao robe (道袍广袖)
        ctx.fillStyle = w.role === 'scholar' ? w.topColor : w.skirtColor;
        ctx.strokeStyle = 'rgba(42, 36, 32, 0.62)';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(-4.0, -18.5);
        ctx.lineTo(4.0, -18.5);
        ctx.quadraticCurveTo(6.2, -11, 5.6 + skirtSway * 0.4, -0.5);
        ctx.quadraticCurveTo(0, 0.7, -5.6 + skirtSway * 0.4, -0.5);
        ctx.quadraticCurveTo(-6.2, -11, -4.0, -18.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Broad front sleeve & waist sash
        ctx.fillStyle = w.sashColor;
        ctx.fillRect(-4.5, -12.5, 9.0, 1.9);
        ctx.strokeStyle = w.sashColor;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(1.5, -11);
        ctx.lineTo(2.0 + skirtSway * 0.3, -4);
        ctx.stroke();

        // Folding paper fan waving gracefully in clear weather
        if (!isRain && w.role === 'scholar') {
          const fanAng = Math.sin(t * 3.8 + w.phase) * 0.32;
          ctx.save();
          ctx.translate(4.8, -13.5);
          ctx.rotate(fanAng);
          ctx.fillStyle = '#FAF6EB';
          ctx.strokeStyle = '#6E6252';
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, 5.8, -1.25, -0.15);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Detailed head, face, hair bun / scholar cap / straw hat
      ctx.fillStyle = '#F6E5D6';
      ctx.strokeStyle = 'rgba(55, 45, 38, 0.5)';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.arc(0, -21.2, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (w.role === 'lady') {
        // Graceful chignon hair bun + pale jade hairpin
        ctx.fillStyle = '#2B2725';
        ctx.beginPath();
        ctx.arc(-0.4, -22.2, 2.9, Math.PI * 0.85, Math.PI * 2.15);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-1.8, -24.0, 1.7, 0, Math.PI * 2);
        ctx.fill();
        // Tiny jade pin
        ctx.strokeStyle = '#8CC2B3';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(-4.0, -24.2);
        ctx.lineTo(0.2, -23.6);
        ctx.stroke();
      } else if (w.role === 'peddler') {
        // Woven bamboo conical hat (斗笠)
        ctx.fillStyle = '#D5BE90';
        ctx.strokeStyle = '#6D5B42';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.moveTo(-7.2, -22.2);
        ctx.quadraticCurveTo(0, -27.2, 7.2, -22.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Ming scholar's soft square cap (儒巾)
        ctx.fillStyle = '#2B2F32';
        ctx.beginPath();
        ctx.roundRect(-3.0, -25.8, 6.0, 3.8, 1.2);
        ctx.fill();
      }

      // Exquisite translucent oil-paper umbrella in rain!
      if (isRain && w.role !== 'peddler') {
        ctx.strokeStyle = '#5E4936';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(2.4, -14.5);
        ctx.lineTo(2.4, -29.2);
        ctx.stroke();

        // Dome with warm translucent ink gradient
        const umbGrad = ctx.createRadialGradient(2.4, -31, 1, 2.4, -27, 15);
        umbGrad.addColorStop(0, '#FFF8EE');
        umbGrad.addColorStop(0.35, w.umbrellaColor);
        umbGrad.addColorStop(1, w.umbrellaColor);

        ctx.fillStyle = umbGrad;
        ctx.strokeStyle = 'rgba(58, 44, 34, 0.55)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-11.5, -25.8);
        ctx.quadraticCurveTo(2.4, -36.2, 16.2, -25.8);
        ctx.quadraticCurveTo(2.4, -24.2, -11.5, -25.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Fine bamboo spokes radiating from tip
        ctx.strokeStyle = 'rgba(255, 250, 240, 0.42)';
        ctx.lineWidth = 0.55;
        [-7, -2.5, 2.4, 7.2, 11.8].forEach((tx) => {
          ctx.beginPath();
          ctx.moveTo(2.4, -31.2);
          ctx.lineTo(tx, -25.6);
          ctx.stroke();
        });
      }

      ctx.restore();
    };

    const drawBoat = (b: Boat, W: number, H: number, t: number) => {
      const pos = samplePolyline(CANAL_PATH, b.progress);
      // Smoothly fade near arch bridge (progress ~0) and right window edge (progress ~1)
      const edgeFade = Math.min(1, b.progress * 6.5, (1 - b.progress) * 6.5);
      if (edgeFade <= 0.02) return;

      const bx = pos.x * W;
      const by = pos.y * H + Math.sin(t * 2.1 + b.phase) * 1.1;
      const sc = Math.max(0.58, Math.min(1.06, 0.56 + b.progress * 0.5));
      const heading = b.dir === 1 ? pos.angle : pos.angle + Math.PI;

      ctx.save();
      ctx.globalAlpha = edgeFade;
      ctx.translate(bx, by);
      ctx.rotate(heading);
      ctx.scale(sc, sc);

      ctx.strokeStyle = 'rgba(248, 253, 250, 0.46)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-22, -2);
      ctx.quadraticCurveTo(-38, -7, -50, -11);
      ctx.moveTo(-22, 2);
      ctx.quadraticCurveTo(-38, 7, -50, 11);
      ctx.stroke();

      ctx.fillStyle = 'rgba(34, 58, 52, 0.26)';
      ctx.beginPath();
      ctx.ellipse(0, 6, 26, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#5C4A3B';
      ctx.strokeStyle = '#332820';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-27, 0);
      ctx.quadraticCurveTo(0, -8, 28, 0);
      ctx.quadraticCurveTo(0, 8, -27, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#333C3D';
      ctx.beginPath();
      ctx.roundRect(-9, -6.5, 20, 13, 6);
      ctx.fill();

      const oar = Math.sin(t * 2.8 + b.phase) * 5;
      ctx.strokeStyle = '#755D45';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-16, 1);
      ctx.lineTo(-27, 8 + oar);
      ctx.stroke();

      ctx.fillStyle = '#4B5E63';
      ctx.beginPath();
      ctx.arc(-15, -2, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#C9B182';
      ctx.beginPath();
      ctx.ellipse(-15, -4, 4.8, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const renderFrame = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      const sim = simRef.current;
      const p = propsRef.current;
      sim.time += dt;
      const t = sim.time;
      const W = sim.width;
      const H = sim.height;
      const isRain = p.weather === 'rain';

      ctx.clearRect(0, 0, W, H);

      // 1. REAL FLOWING CANAL WATER & BOATS
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(W * 0.24, H * 0.24);
      ctx.lineTo(W * 0.36, H * 0.24);
      ctx.lineTo(W * 0.37, H * 0.34);
      ctx.lineTo(W * 0.56, H * 0.44);
      ctx.lineTo(W * 0.86, H * 0.52);
      ctx.lineTo(W * 0.86, H * 0.62);
      ctx.lineTo(W * 0.42, H * 0.62);
      ctx.lineTo(W * 0.24, H * 0.41);
      ctx.closePath();
      ctx.clip();

      for (let i = 0; i < 24; i++) {
        const flowPhase = (i * 0.095 + t * (0.045 + (i % 3) * 0.014)) % 1;
        const pos = samplePolyline(CANAL_PATH, flowPhase);
        const lateralOffset = ((i % 7) - 3) * (W * 0.022);
        const fx = pos.x * W + Math.cos(pos.angle + Math.PI / 2) * lateralOffset;
        const fy = pos.y * H + Math.sin(pos.angle + Math.PI / 2) * lateralOffset;
        const flen = (16 + (i % 4) * 9) * (0.55 + flowPhase * 0.7);

        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(pos.angle);
        ctx.strokeStyle = isRain
          ? 'rgba(244, 252, 248, 0.24)'
          : 'rgba(255, 253, 240, 0.36)';
        ctx.lineWidth = 1.2 + flowPhase * 0.6;
        ctx.beginPath();
        ctx.moveTo(-flen * 0.5, 0);
        ctx.quadraticCurveTo(0, Math.sin(t * 2.5 + i) * 1.6, flen * 0.5, 0);
        ctx.stroke();
        ctx.restore();
      }

      if (isRain) {
        if (sim.ripples.length < 18 && Math.random() < dt * 9) {
          const rt = 0.2 + Math.random() * 0.78;
          const rpPos = samplePolyline(CANAL_PATH, rt);
          sim.ripples.push({
            x: rpPos.x * W + (Math.random() - 0.5) * W * 0.16,
            y: rpPos.y * H + (Math.random() - 0.5) * H * 0.05,
            r: 1.5,
            maxR: 8 + Math.random() * 10,
            alpha: 0.56,
          });
        }
        for (let i = sim.ripples.length - 1; i >= 0; i--) {
          const rp = sim.ripples[i];
          rp.r += dt * 13;
          rp.alpha -= dt * 0.7;
          if (rp.alpha <= 0 || rp.r >= rp.maxR) {
            sim.ripples.splice(i, 1);
            continue;
          }
          ctx.strokeStyle = `rgba(255, 255, 255, ${rp.alpha.toFixed(2)})`;
          ctx.lineWidth = 0.95;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.34, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      sim.boats.forEach((b) => {
        b.progress += b.dir * b.speed * dt;
        if (b.progress > 1.08) b.progress = -0.04;
        if (b.progress < -0.08) b.progress = 1.04;
        drawBoat(b, W, H, t);
      });
      ctx.restore();

      // 2. EXQUISITE WALKING JIANGNAN TOWNSFOLK & WEATHER
      ctx.save();
      ctx.beginPath();
      ctx.rect(W * 0.135, H * 0.035, W * 0.73, H * 0.58);
      ctx.clip();

      sim.walkers.forEach((w) => {
        if (w.pauseTimer > 0) {
          w.pauseTimer -= dt;
          return;
        }
        w.progress += w.dir * w.speed * dt;
        if (Math.random() < dt * 0.07 && w.progress > 0.25 && w.progress < 0.75) {
          w.pauseTimer = 1.5 + Math.random() * 2.2;
        }
        if (w.progress > 1.03) {
          w.progress = 1.01;
          w.dir = -1;
        } else if (w.progress < -0.03) {
          w.progress = -0.01;
          w.dir = 1;
        }
      });

      const sortedWalkers = [...sim.walkers].sort((a, b) => {
        const ya = samplePolyline(WALK_PATHS[a.pathIdx], a.progress).y;
        const yb = samplePolyline(WALK_PATHS[b.pathIdx], b.progress).y;
        return ya - yb;
      });
      sortedWalkers.forEach((w) => drawExquisiteWalker(w, W, H, t, isRain));

      if (isRain) {
        ctx.fillStyle = 'rgba(218, 232, 229, 0.08)';
        ctx.fillRect(W * 0.135, H * 0.035, W * 0.73, H * 0.58);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 0.9;
        sim.raindrops.forEach((drop) => {
          drop.y += drop.speed * dt;
          drop.x -= drop.speed * 0.15 * dt;
          if (drop.y > 0.62 || drop.x < 0.12) {
            drop.y = 0.03;
            drop.x = 0.15 + Math.random() * 0.75;
          }
          const rx = drop.x * W;
          const ry = drop.y * H;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - drop.len * 0.18, ry + drop.len);
          ctx.stroke();
        });
      } else {
        const sunGrad = ctx.createLinearGradient(W * 0.15, H * 0.04, W * 0.72, H * 0.55);
        sunGrad.addColorStop(0, 'rgba(255, 246, 218, 0.14)');
        sunGrad.addColorStop(1, 'rgba(255, 250, 232, 0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(W * 0.135, H * 0.035, W * 0.73, H * 0.58);

        sim.petals.forEach((pt) => {
          const gust = Math.sin(t * 0.9 + pt.swayPhase) * 0.011;
          pt.x += (pt.vx + gust) * dt;
          pt.y += (pt.vy + Math.cos(t * 1.4 + pt.swayPhase) * 0.004) * dt;
          pt.pitch += pt.vpitch * dt;
          pt.roll += pt.vroll * dt;
          if (pt.y > 0.62 || pt.x < 0.12) {
            pt.y = 0.03;
            pt.x = 0.28 + Math.random() * 0.62;
          }

          const foreshorten = Math.max(0.18, Math.abs(Math.cos(pt.pitch)));
          ctx.save();
          ctx.translate(pt.x * W, pt.y * H);
          ctx.rotate(pt.roll);
          ctx.scale(1, foreshorten);
          ctx.fillStyle = pt.color;
          ctx.globalAlpha = 0.74;

          if (pt.isWillowLeaf) {
            ctx.beginPath();
            ctx.moveTo(-pt.size * 1.4, 0);
            ctx.quadraticCurveTo(0, -pt.size * 0.42, pt.size * 1.4, 0);
            ctx.quadraticCurveTo(0, pt.size * 0.42, -pt.size * 1.4, 0);
            ctx.fill();
          } else {
            const s = pt.size;
            ctx.beginPath();
            ctx.moveTo(0, s);
            ctx.bezierCurveTo(-s * 1.1, s * 0.2, -s * 0.95, -s * 0.9, -s * 0.18, -s * 0.75);
            ctx.lineTo(0, -s * 0.45);
            ctx.lineTo(s * 0.18, -s * 0.75);
            ctx.bezierCurveTo(s * 0.95, -s * 0.9, s * 1.1, s * 0.2, 0, s);
            ctx.fill();
          }
          ctx.restore();
        });
      }
      ctx.restore();

      // 3. INCENSE SMOKE & 60FPS CONTINUOUS MOTION FOR REAL PAINTED GONGBI SPRITES!
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const ix = W * 0.875;
      const iy = H * 0.665;
      ctx.moveTo(ix, iy);
      for (let s = 1; s <= 12; s++) {
        const frac = s / 12;
        const sx = ix + Math.sin(t * 1.6 - frac * 4.5) * (8 * frac);
        const sy = iy - frac * H * 0.095;
        ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();

      // (A) Continuous 60fps real painted tabby cat breathing, gentle sway, blink, poke bounce & petting!
      const nowMs = performance.now();
      const targetHappy = sim.isPetting || nowMs < sim.happyHoldUntil ? 1 : 0;
      sim.catHappy += (targetHappy - sim.catHappy) * Math.min(1, dt * 7);

      if (t >= sim.catNextBlink) {
        sim.catBlink += dt * 9.5;
        if (sim.catBlink >= Math.PI) {
          sim.catBlink = 0;
          sim.catNextBlink = t + 2.5 + Math.random() * 3.0;
        }
      }
      const blinkPulse = sim.catBlink > 0 ? Math.sin(sim.catBlink) : 0;

      if (!p.focusMode && !sim.isPetting && t >= sim.catNextPlayfulPaw) {
        sim.happyHoldUntil = nowMs + 1500;
        sim.catNextPlayfulPaw = t + 8.5 + Math.random() * 6.5;
      }

      if (sim.catBounce > 0) sim.catBounce = Math.max(0, sim.catBounce - dt * 3.4);

      if (catWrapRef.current) {
        const breathFreq = p.focusMode ? 1.45 : sim.isPetting ? 3.2 : 2.15;
        const breathAmp = p.focusMode ? 0.022 : sim.isPetting ? 0.024 : 0.018;
        const breath = Math.sin(t * breathFreq);
        const sy = 1 + breath * breathAmp;
        const sx = 1 - breath * (breathAmp * 0.45);
        const swayDeg = p.focusMode
          ? Math.sin(t * 0.7) * 0.45
          : sim.isPetting
          ? Math.sin(t * 5.2) * 2.1
          : Math.sin(t * 0.95) * 1.15;
        const bouncePx = -Math.sin(sim.catBounce * Math.PI) * 8;
        catWrapRef.current.style.transform = `translate3d(0, ${bouncePx.toFixed(2)}px, 0) rotate(${swayDeg.toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
      }

      if (catPetImgRef.current && !p.focusMode) {
        const petAlpha = Math.max(sim.catHappy, blinkPulse);
        catPetImgRef.current.style.opacity = petAlpha.toFixed(3);
      }

      // (B) Crisp natural idle eye-blink & subtle diegetic Bronze Pitch-Pot ornament on desk!
      if (!p.focusMode) {
        // Gentle natural eye-blink on protagonist's painted face (ZERO double-exposure ghosting!)
        const blinkPhase = t % 4.4;
        if (blinkPhase > 4.24) {
          const bU = Math.sin(((blinkPhase - 4.24) / 0.16) * Math.PI);
          ctx.save();
          ctx.fillStyle = `rgba(241, 217, 198, ${(bU * 0.92).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(W * 0.471, H * 0.663, W * 0.014, H * 0.0055, 0.08, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(58, 44, 38, ${(bU * 0.85).toFixed(2)})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(W * 0.459, H * 0.663);
          ctx.quadraticCurveTo(W * 0.471, H * 0.667, W * 0.483, H * 0.663);
          ctx.stroke();
          ctx.restore();
        }

        // Miniature painted Bronze Twin-Ear Pitch-Pot Ornament on desk (x: 53.5%, y: 67.5%)
        const potX = W * 0.545;
        const potY = H * 0.682;
        const ps = Math.max(0.75, Math.min(1.15, W / 410));
        ctx.save();
        ctx.translate(potX, potY);
        ctx.scale(ps, ps);

        // Desk cast shadow
        ctx.fillStyle = 'rgba(54, 42, 30, 0.28)';
        ctx.beginPath();
        ctx.ellipse(1, 13, 13, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Two tiny feathered arrows tucked inside the miniature bronze pot
        ctx.strokeStyle = '#6A5138';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-2, -14);
        ctx.lineTo(-7, -30);
        ctx.moveTo(2, -14);
        ctx.lineTo(8, -28);
        ctx.stroke();
        ctx.fillStyle = '#C85A5E';
        ctx.beginPath();
        ctx.ellipse(-7.5, -31, 2.2, 4, -0.3, 0, Math.PI * 2);
        ctx.ellipse(8.5, -29, 2.2, 4, 0.35, 0, Math.PI * 2);
        ctx.fill();

        // Bronze twin ears
        const bGrad = ctx.createLinearGradient(-10, 0, 10, 0);
        bGrad.addColorStop(0, '#4E6B64');
        bGrad.addColorStop(0.45, '#7B9B91');
        bGrad.addColorStop(1, '#3E5650');
        ctx.fillStyle = bGrad;
        ctx.strokeStyle = '#2F3D39';
        ctx.lineWidth = 1.1;
        ctx.fillRect(-11.5, -14, 4.5, 9);
        ctx.strokeRect(-11.5, -14, 4.5, 9);
        ctx.fillRect(7, -14, 4.5, 9);
        ctx.strokeRect(7, -14, 4.5, 9);

        // Bronze pot body
        ctx.beginPath();
        ctx.moveTo(-5.5, -18);
        ctx.lineTo(5.5, -18);
        ctx.lineTo(5.2, -3);
        ctx.bezierCurveTo(12, 1, 11, 11, 6, 13);
        ctx.lineTo(-6, 13);
        ctx.bezierCurveTo(-11, 11, -12, 1, -5.2, -3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Subtle antique gold band
        ctx.strokeStyle = 'rgba(235, 218, 178, 0.65)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-9, 4);
        ctx.quadraticCurveTo(0, 7, 9, 4);
        ctx.stroke();
        ctx.restore();
      }

      // (C) Subtle live brush-ink micro-shimmer on book column in focus mode (100% seamless sleeve, zero arm overlap!)
      if (p.focusMode) {
        const inkU = (t * 0.14) % 1;
        const penX = W * 0.562;
        const penY = H * (0.768 + inkU * 0.024);
        const glow = ctx.createRadialGradient(penX, penY, 1, penX, penY, 11);
        glow.addColorStop(0, 'rgba(65, 58, 48, 0.22)');
        glow.addColorStop(1, 'rgba(65, 58, 48, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(penX, penY, 11, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. TRUE 3D MULTI-FACETED SHADED ORIGAMI PAPER AIRPLANE FLYING OUT THE 2F WINDOW!
      for (let i = sim.planes.length - 1; i >= 0; i--) {
        const pl = sim.planes[i];
        pl.t += dt * 0.34;
        if (pl.t >= 1) {
          sim.planes.splice(i, 1);
          continue;
        }
        const u = pl.t;
        // Smooth soaring 3D curve: launches from unrolled scroll -> sweeps past arch bridge -> rises into distant mist!
        const p0 = { x: W * 0.21, y: H * 0.77 };
        const p1 = { x: W * 0.34, y: H * 0.48 };
        const p2 = { x: W * 0.72, y: H * 0.32 };
        const p3 = { x: W * 0.48, y: H * 0.08 };
        const inv = 1 - u;
        const px =
          inv * inv * inv * p0.x +
          3 * inv * inv * u * p1.x +
          3 * inv * u * u * p2.x +
          u * u * u * p3.x;
        const py =
          inv * inv * inv * p0.y +
          3 * inv * inv * u * p1.y +
          3 * inv * u * u * p2.y +
          u * u * u * p3.y +
          Math.sin(u * Math.PI * 5) * (4 * (1 - u));

        pl.trail.push({ x: px, y: py });
        if (pl.trail.length > 34) pl.trail.shift();

        // Soft breezy translucent air-stream ribbon behind the wings
        if (pl.trail.length > 3) {
          ctx.save();
          for (let j = 1; j < pl.trail.length; j++) {
            const frac = j / pl.trail.length;
            ctx.strokeStyle = `rgba(255, 253, 248, ${(frac * (1 - u) * 0.65).toFixed(2)})`;
            ctx.lineWidth = 2.4 * frac * (1 - u * 0.5);
            ctx.beginPath();
            ctx.moveTo(pl.trail[j - 1].x, pl.trail[j - 1].y);
            ctx.lineTo(pl.trail[j].x, pl.trail[j].y);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Heading & dynamic 3D banking roll as the paper plane turns!
        const prev = pl.trail[Math.max(0, pl.trail.length - 3)];
        const heading = Math.atan2(py - prev.y, px - prev.x);
        const bank = Math.sin(u * Math.PI * 2.2) * 0.62; // 3D wing roll!
        const sc = (1 - u * 0.7) * 1.45;
        const leftWingY = -13 * Math.cos(bank) - 3 * Math.sin(bank);
        const rightWingY = 13 * Math.cos(bank) - 3 * Math.sin(bank);
        const keelY = 5.5 * Math.cos(bank * 0.7) + 4 * Math.sin(bank);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(heading);
        ctx.scale(sc, sc);
        ctx.globalAlpha = Math.min(1, (1 - u) * 2.5);

        // Soft ambient drop shadow below plane as it leaves desk
        if (u < 0.35) {
          ctx.fillStyle = `rgba(48, 42, 34, ${((0.35 - u) * 0.55).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(-2, 16 + u * 25, 16, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Facet 1: Far/Upper Wing (bright sunlit rice paper)
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#6D685E';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-16, leftWingY);
        ctx.lineTo(-10, -1.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Facet 2: Inner Left Fold Shadow (warm paper crease)
        ctx.fillStyle = '#DDD5C4';
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-10, -1.5);
        ctx.lineTo(-11, keelY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Facet 3: Inner Right Keel Shadow (deepest shaded fold)
        ctx.fillStyle = '#C7BDA8';
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-11, keelY);
        ctx.lineTo(-9, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Facet 4: Near/Lower Wing (soft cream rice paper with faint ink brush strokes!)
        ctx.fillStyle = '#F7F3EA';
        ctx.beginPath();
        ctx.moveTo(22, 0);
        ctx.lineTo(-9, 2);
        ctx.lineTo(-16, rightWingY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Faint miniature handwritten ink lines folded on the paper wing
        ctx.strokeStyle = 'rgba(72, 66, 58, 0.32)';
        ctx.lineWidth = 0.65;
        ctx.beginPath();
        ctx.moveTo(-4, rightWingY * 0.35);
        ctx.lineTo(6, rightWingY * 0.18);
        ctx.moveTo(-9, rightWingY * 0.55);
        ctx.lineTo(1, rightWingY * 0.36);
        ctx.stroke();

        ctx.restore();
      }

      // 5. FLOATING PETTING HEARTS & MEOW BUBBLES
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        const pt = sim.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.alpha -= dt * (pt.kind === 'text' ? 0.48 : 0.85);
        if (pt.alpha <= 0) {
          sim.particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, pt.alpha));
        if (pt.kind === 'heart') {
          ctx.fillStyle = '#E07F86';
          ctx.font = '16px serif';
          ctx.textAlign = 'center';
          ctx.fillText('♥', pt.x, pt.y);
        } else if (pt.kind === 'sparkle') {
          ctx.fillStyle = '#FFF1C7';
          ctx.font = '14px serif';
          ctx.textAlign = 'center';
          ctx.fillText('✦', pt.x, pt.y);
        } else if (pt.kind === 'text' && pt.text) {
          ctx.font = '600 13px "Noto Serif SC", serif';
          const tw = ctx.measureText(pt.text).width + 18;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.strokeStyle = 'rgba(130, 120, 108, 0.4)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(pt.x - tw / 2, pt.y - 16, tw, 24, 12);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#2B2F31';
          ctx.textAlign = 'center';
          ctx.fillText(pt.text, pt.x, pt.y);
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      soundEngine.stopPurr();
    };
  }, []);

  const hitTest = (
    nx: number,
    ny: number
  ): '' | 'cat' | 'calendar' | 'lots' | 'pitchpot' | 'incense' | 'wake' | 'soothe' | 'treehole' | 'book' => {
    if (nx >= 0.72 && nx <= 0.96 && ny >= 0.67 && ny <= 0.86) return 'cat';

    if (!propsRef.current.focusMode) {
      if (nx >= 0.08 && nx <= 0.24 && ny >= 0.61 && ny <= 0.73) return 'calendar';
      if (nx >= 0.50 && nx <= 0.60 && ny >= 0.63 && ny <= 0.71) return 'pitchpot';
      if (nx >= 0.63 && nx <= 0.74 && ny >= 0.59 && ny <= 0.72) return 'lots';
      if (nx >= 0.82 && nx <= 0.94 && ny >= 0.64 && ny <= 0.72) return 'incense';
      if (nx >= 0.01 && nx <= 0.18 && ny >= 0.72 && ny <= 0.765) return 'wake';
      if (nx >= 0.01 && nx <= 0.18 && ny > 0.765 && ny <= 0.82) return 'soothe';
      if (nx >= 0.14 && nx <= 0.30 && ny >= 0.72 && ny <= 0.83) return 'treehole';
      if (nx >= 0.49 && nx <= 0.70 && ny >= 0.73 && ny <= 0.83) return 'book';
    }
    return '';
  };

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    return {
      x,
      y,
      nx: x / Math.max(1, rect.width),
      ny: y / Math.max(1, rect.height),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y, nx, ny } = getCoords(e);
    const sim = simRef.current;
    sim.isPointerDown = true;
    sim.downStartX = x;
    sim.downStartY = y;
    sim.lastMoveX = x;
    sim.lastMoveY = y;
    sim.petDragAccum = 0;

    const hit = hitTest(nx, ny);
    sim.downOnCat = hit === 'cat';
    if (sim.downOnCat) {
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y, nx, ny } = getCoords(e);
    const sim = simRef.current;
    sim.pointerNX = nx;
    sim.pointerNY = ny;
    const hit = hitTest(nx, ny);

    if (sim.isPointerDown && sim.downOnCat && hit === 'cat') {
      const dist = Math.hypot(x - sim.lastMoveX, y - sim.lastMoveY);
      sim.lastMoveX = x;
      sim.lastMoveY = y;
      sim.petDragAccum += dist;

      if (sim.petDragAccum > 10) {
        if (!sim.isPetting) {
          sim.isPetting = true;
          setPettingActive(true);
          soundEngine.startPurr();
        }
        setCalmMeter((prev) => Math.min(100, prev + dist * 0.18));
        if (Math.random() < 0.28) {
          sim.particles.push({
            x: x + (Math.random() - 0.5) * 30,
            y: y - 10,
            vx: (Math.random() - 0.5) * 18,
            vy: -32 - Math.random() * 18,
            alpha: 1,
            kind: Math.random() < 0.65 ? 'heart' : 'sparkle',
          });
        }
      }
      setCursorStyle('grab');
    } else {
      setCursorStyle(hit ? 'pointer' : 'default');
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y, nx, ny } = getCoords(e);
    const sim = simRef.current;

    if (sim.isPetting) {
      sim.isPetting = false;
      sim.happyHoldUntil = performance.now() + 1800;
      setPettingActive(false);
      soundEngine.stopPurr();
      sim.isPointerDown = false;
      sim.downOnCat = false;
      return;
    }

    const totalMove = Math.hypot(x - sim.downStartX, y - sim.downStartY);
    const hit = hitTest(nx, ny);

    if (totalMove < 16) {
      if (hit === 'cat') {
        const pokedBelly = ny > 0.76;
        soundEngine.playMeow(pokedBelly ? 'playful' : 'soft');
        if (navigator.vibrate) navigator.vibrate(18);
        sim.catBounce = 1;
        sim.catMeowOpen = 1;
        sim.catTargetPawLift = 0.95;
        sim.happyHoldUntil = performance.now() + 950;
        window.setTimeout(() => {
          if (!simRef.current.isPetting) simRef.current.catTargetPawLift = 0;
        }, 900);

        const word = pokedBelly
          ? '喵呜~ 别戳爪爪，快看书啦'
          : CAT_POKE_WORDS[Math.floor(Math.random() * CAT_POKE_WORDS.length)];
        sim.particles.push({
          x: Math.min(sim.width - 78, Math.max(78, sim.width * 0.78)),
          y: sim.height * 0.65,
          vx: 0,
          vy: -14,
          alpha: 1.35,
          kind: 'text',
          text: word,
        });
      } else if (!propsRef.current.focusMode) {
        if (hit === 'calendar') propsRef.current.onClickCalendar();
        else if (hit === 'lots') propsRef.current.onClickLots();
        else if (hit === 'pitchpot') propsRef.current.onClickPitchPot();
        else if (hit === 'incense') propsRef.current.onClickIncense();
        else if (hit === 'wake') propsRef.current.onClickWakePaper();
        else if (hit === 'soothe') propsRef.current.onClickSoothePaper();
        else if (hit === 'treehole') propsRef.current.onClickTreehole();
        else if (hit === 'book') propsRef.current.onClickBook();
      }
    }

    sim.isPointerDown = false;
    sim.downOnCat = false;
  };

  const handlePointerCancel = () => {
    const sim = simRef.current;
    if (sim.isPetting) {
      sim.isPetting = false;
      setPettingActive(false);
      soundEngine.stopPurr();
    }
    sim.isPointerDown = false;
    sim.downOnCat = false;
  };

  return (
    <div ref={stageRef} className="drama-stage-box">
      {/* Clean-plate IDLE background (razor-sharp, zero double-exposure ghosting!) */}
      <img
        src={`${import.meta.env.BASE_URL}scene-2f-idle-nocat.jpg`}
        alt="二楼江南书案"
        className="drama-photo-layer"
        draggable={false}
      />

      {/* Seamless STUDY background (100% unified painted sleeve/hand/brush, zero overlap, empty right desk for breathing cat!) */}
      <img
        src={`${import.meta.env.BASE_URL}scene-2f-study-seamless.jpg`}
        alt=""
        aria-hidden="true"
        className={`drama-photo-layer drama-study-layer ${focusMode ? 'is-studying' : ''}`}
        draggable={false}
      />

      {/* REAL PAINTED GONGBI TABBY CAT SPRITES (100% consistent art style, continuous 60fps breathing/sway/pet!) */}
      <div ref={catWrapRef} className="real-cat-rig-wrap">
        {focusMode ? (
          <img
            src={`${import.meta.env.BASE_URL}sprite-cat-sleep.png`}
            alt="案头熟睡狸花猫"
            className="drama-photo-layer"
            draggable={false}
          />
        ) : (
          <>
            <img
              src={`${import.meta.env.BASE_URL}sprite-cat-idle.png`}
              alt="案头工笔狸花猫"
              className="drama-photo-layer"
              draggable={false}
            />
            <img
              ref={catPetImgRef}
              src={`${import.meta.env.BASE_URL}sprite-cat-pet.png`}
              alt=""
              aria-hidden="true"
              className="drama-photo-layer"
              style={{ opacity: 0 }}
              draggable={false}
            />
          </>
        )}
      </div>

      {/* 60fps Living World Canvas */}
      <canvas
        ref={canvasRef}
        className="drama-fx-canvas"
        style={{ cursor: cursorStyle }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onPointerLeave={handlePointerCancel}
      />

      {/* Diegetic Desk Object Labels (Only text updated, patterns unchanged!) */}
      {!focusMode && (
        <>
          <button type="button" className="diegetic-tag tag-calendar" onClick={onClickCalendar}>
            考试ddl
          </button>

          <button type="button" className="diegetic-tag tag-pitchpot" onClick={onClickPitchPot}>
            学累了玩会儿
          </button>

          <button type="button" className="diegetic-tag tag-lots" onClick={onClickLots}>
            帮我选一门
          </button>

          <button type="button" className="diegetic-tag tag-incense" onClick={onClickIncense}>
            奏乐
          </button>

          <button
            type="button"
            className={`desk-seal-pin pin-wake-2f ${idleAlertPulse ? 'is-pulsing' : ''}`}
            onClick={onClickWakePaper}
          >
            <i>戒</i>
            <span>求骂我</span>
          </button>

          <button
            type="button"
            className="desk-seal-pin pin-soothe-2f"
            onClick={onClickSoothePaper}
          >
            <i>安</i>
            <span>我不得劲</span>
          </button>

          <button
            type="button"
            className="desk-seal-pin pin-treehole-2f"
            onClick={onClickTreehole}
          >
            <i>风</i>
            <span>纸飞机</span>
          </button>

          <div className="desk-cat-hint-2f" aria-hidden="true">
            戳 / 滑动撸猫
          </div>
        </>
      )}

      {/* Petting Stress Relief Feedback */}
      {pettingActive && (
        <div className="petting-relief-card">
          <span>呼噜呼噜… 心绪渐平</span>
          <div className="relief-bar">
            <div className="relief-fill" style={{ width: `${Math.round(calmMeter)}%` }} />
          </div>
        </div>
      )}
    </div>
  );
};
