import React, { useEffect, useRef, useState } from 'react';
import { Coins, Hand, Flame } from 'lucide-react';
import { soundEngine } from '../utils/audio';
import { getUserGameKey } from '../utils/userStore';

type BetKind = 'moreFront' | 'moreBack' | 'split' | 'fiveSame' | 'pure';

interface BetOption {
  id: BetKind;
  name: string;
  desc: string;
  mult: number;
}

const BET_OPTIONS: BetOption[] = [
  { id: 'moreFront', name: '四字以上', desc: '4~6 枚开元字面', mult: 3 },
  { id: 'moreBack', name: '四背以上', desc: '4~6 枚月纹背面', mult: 3 },
  { id: 'split', name: '三字三背', desc: '字背各三枚平分', mult: 3 },
  { id: 'fiveSame', name: '五同巧手', desc: '5~6 枚同面', mult: 7 },
  { id: 'pure', name: '纯浑成', desc: '六枚全同 · 头彩', mult: 18 },
];

interface CurioItem {
  id: string;
  name: string;
  emoji: string;
  cost: number;
}

const CURIOS: CurioItem[] = [
  { id: 'fan', name: '苏绣团扇', emoji: '🪭', cost: 45 },
  { id: 'sugar', name: '金丝糖画', emoji: '🍬', cost: 35 },
  { id: 'brush', name: '湖州紫毫', emoji: '🖌️', cost: 65 },
  { id: 'umbrella', name: '烟雨纸伞', emoji: '☂️', cost: 80 },
  { id: 'vase', name: '定窑白瓷', emoji: '🏺', cost: 110 },
  { id: 'jadecat', name: '青玉小狸', emoji: '🐱', cost: 150 },
];

interface CoinBody {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  flip: number;
  vflip: number;
  isFront: boolean;
  settled: boolean;
}

interface GuanpuSave {
  coins: number;
  owned: string[];
}

function loadSave(storageKey: string): GuanpuSave {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { coins: 100, owned: [] };
    const parsed = JSON.parse(raw) as Partial<GuanpuSave>;
    return {
      coins: typeof parsed.coins === 'number' ? parsed.coins : 100,
      owned: Array.isArray(parsed.owned) ? parsed.owned : [],
    };
  } catch {
    return { coins: 100, owned: [] };
  }
}

export const GuanpuGame: React.FC<{ userId: string }> = ({ userId }) => {
  const storageKey = getUserGameKey(userId, 'guanpu');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [save, setSave] = useState<GuanpuSave>(() => loadSave(storageKey));
  const [betKind, setBetKind] = useState<BetKind>('moreFront');
  const [wager, setWager] = useState<number>(10);
  const [phase, setPhase] = useState<'idle' | 'charging' | 'tossing' | 'nudge'>('idle');
  const [chargePct, setChargePct] = useState(0);
  const [streak, setStreak] = useState(0);
  const [resultBanner, setResultBanner] = useState<string>(
    '在青瓷盆上【按住蓄力】或【向上一甩】抛出六枚铜钱！'
  );

  const simRef = useRef({
    W: 420,
    H: 290,
    phase: 'idle' as 'idle' | 'charging' | 'tossing' | 'nudge',
    charge: 0,
    chargeDir: 1,
    nudgeTimer: 0,
    nudgeUsed: false,
    streak: 0,
    betKind: 'moreFront' as BetKind,
    wager: 10,
    shakeTime: 0,
    downX: 0,
    downY: 0,
    downTs: 0,
    coins: Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return {
        x: 210 + Math.cos(a) * 48,
        y: 148 + Math.sin(a) * 30,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        flip: i % 2 === 0 ? 0 : Math.PI,
        vflip: 0,
        isFront: i % 2 === 0,
        settled: true,
      } as CoinBody;
    }),
    sparks: [] as { x: number; y: number; vx: number; vy: number; alpha: number }[],
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(save));
    } catch {
      // ignore
    }
  }, [save, storageKey]);

  const checkWin = (coins: CoinBody[], kind: BetKind) => {
    const fronts = coins.filter((c) => c.isFront).length;
    const backs = 6 - fronts;
    if (kind === 'moreFront') return { won: fronts >= 4, fronts, backs };
    if (kind === 'moreBack') return { won: backs >= 4, fronts, backs };
    if (kind === 'split') return { won: fronts === 3, fronts, backs };
    if (kind === 'fiveSame') return { won: fronts >= 5 || backs >= 5, fronts, backs };
    return { won: fronts === 6 || backs === 6, fronts, backs };
  };

  const finalizeRound = () => {
    const s = simRef.current;
    const opt = BET_OPTIONS.find((o) => o.id === s.betKind) || BET_OPTIONS[0];
    const { won, fronts, backs } = checkWin(s.coins, s.betKind);

    s.phase = 'idle';
    setPhase('idle');

    if (won) {
      s.streak += 1;
      setStreak(s.streak);
      const streakBonus = s.streak >= 2 ? 1 + (s.streak - 1) * 0.25 : 1;
      const prize = Math.round(s.wager * opt.mult * streakBonus);
      setSave((prev) => ({ ...prev, coins: prev.coins + prize }));
      setResultBanner(
        s.streak >= 2
          ? `${fronts}字${backs}背 · ${s.streak}连胜暴击！赢 ${prize} 文，掌柜直拍大腿！`
          : `${fronts}字${backs}背 · 押中「${opt.name}」赢 ${prize} 文！`
      );
      soundEngine.playGuqinChime();
      if (navigator.vibrate) navigator.vibrate([22, 30, 28]);
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        s.sparks.push({
          x: 210,
          y: 148,
          vx: Math.cos(a) * (75 + Math.random() * 85),
          vy: Math.sin(a) * (55 + Math.random() * 70),
          alpha: 1,
        });
      }
    } else {
      s.streak = 0;
      setStreak(0);
      setResultBanner(`${fronts}字${backs}背 · 掌柜笑眯眯收走 ${s.wager} 文，再来甩一把！`);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 420;
    const H = 290;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = '100%';
    canvas.style.maxWidth = `${W}px`;
    canvas.style.height = 'auto';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = W * 0.5;
    const cy = H * 0.52;
    const bowlRx = 152;
    const bowlRy = 102;

    let rafId = 0;
    let lastTs = performance.now();

    const drawCoin = (c: CoinBody, highlightNudge: boolean) => {
      const cosF = Math.cos(c.flip);
      const showFront = c.settled ? c.isFront : cosF >= 0;
      const squashY = c.settled ? 0.8 : Math.max(0.16, Math.abs(cosF) * 0.85);
      const drawY = c.y - c.z;
      const r = 19;

      ctx.fillStyle = `rgba(38, 54, 48, ${Math.max(0.08, 0.28 - c.z * 0.002)})`;
      ctx.beginPath();
      ctx.ellipse(c.x + 2, c.y + 4, r * 0.95, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(c.x, drawY);
      if (highlightNudge && c.settled) {
        ctx.strokeStyle = 'rgba(192, 72, 81, 0.65)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, r + 4, (r + 4) * 0.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.scale(1, squashY);

      const cg = ctx.createRadialGradient(-5, -5, 2, 0, 0, r);
      if (showFront) {
        cg.addColorStop(0, '#F8E3A6');
        cg.addColorStop(0.55, '#D4A856');
        cg.addColorStop(1, '#926A27');
      } else {
        cg.addColorStop(0, '#DFC484');
        cg.addColorStop(0.6, '#A88443');
        cg.addColorStop(1, '#6E5221');
      }
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6C4B1B';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#D9E5DF';
      ctx.fillRect(-3.8, -3.8, 7.6, 7.6);
      ctx.strokeStyle = '#6C4B1B';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(-3.8, -3.8, 7.6, 7.6);

      if (showFront) {
        ctx.fillStyle = '#5B3D12';
        ctx.font = '700 7px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('开', 0, -10);
        ctx.fillText('元', 0, 10.4);
        ctx.fillText('通', 10, 0.4);
        ctx.fillText('宝', -10, 0.4);
      } else {
        ctx.strokeStyle = '#5B3D12';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, -9, 4.2, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
      ctx.restore();
    };

    const render = (ts: number) => {
      const dt = Math.min(0.033, (ts - lastTs) / 1000);
      lastTs = ts;
      const s = simRef.current;

      if (s.shakeTime > 0) s.shakeTime = Math.max(0, s.shakeTime - dt);

      // Oscillating wrist-power bar while charging!
      if (s.phase === 'charging') {
        s.charge += s.chargeDir * dt * 1.45;
        if (s.charge >= 1) {
          s.charge = 1;
          s.chargeDir = -1;
        } else if (s.charge <= 0.12) {
          s.charge = 0.12;
          s.chargeDir = 1;
        }
        setChargePct(Math.round(s.charge * 100));
      }

      // Nudge window countdown (3.2s to click a coin & slam the table!)
      if (s.phase === 'nudge') {
        s.nudgeTimer -= dt;
        if (s.nudgeTimer <= 0) {
          finalizeRound();
        }
      }

      // Coin physics inside bowl
      if (s.phase === 'tossing') {
        let allSettled = true;
        for (let i = 0; i < s.coins.length; i++) {
          const c = s.coins[i];
          if (c.settled) continue;
          allSettled = false;

          c.vz -= 820 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.z += c.vz * dt;
          c.flip += c.vflip * dt;

          if (c.z <= 0) {
            c.z = 0;
            if (Math.abs(c.vz) > 48) {
              c.vz = -c.vz * 0.46;
              c.vx *= 0.72;
              c.vy *= 0.72;
              c.vflip *= 0.65;
              if (Math.random() < 0.5) soundEngine.playBambooClack();
            } else {
              c.vz = 0;
              c.vx *= Math.pow(0.04, dt);
              c.vy *= Math.pow(0.04, dt);
              c.vflip *= Math.pow(0.05, dt);
              if (Math.hypot(c.vx, c.vy) < 6) {
                c.vx = 0;
                c.vy = 0;
                c.settled = true;
                c.flip = c.isFront ? 0 : Math.PI;
              }
            }
          }

          const nx = (c.x - cx) / (bowlRx - 25);
          const ny = (c.y - cy) / (bowlRy - 21);
          const dNorm = Math.hypot(nx, ny);
          if (dNorm > 1) {
            c.x = cx + (nx / dNorm) * (bowlRx - 25);
            c.y = cy + (ny / dNorm) * (bowlRy - 21);
            c.vx *= -0.58;
            c.vy *= -0.58;
          }
        }

        // Separate overlapping coins cleanly
        for (let i = 0; i < s.coins.length; i++) {
          for (let j = i + 1; j < s.coins.length; j++) {
            const a = s.coins[i];
            const b = s.coins[j];
            if (Math.abs(a.z - b.z) > 16) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            const minD = 39;
            if (d < minD && d > 0.1) {
              const push = (minD - d) * 0.45;
              const ux = dx / d;
              const uy = dy / d;
              a.x -= ux * push;
              a.y -= uy * push;
              b.x += ux * push;
              b.y += uy * push;
            }
          }
        }

        if (allSettled) {
          const { won, fronts, backs } = checkWin(s.coins, s.betKind);
          if (!won && !s.nudgeUsed) {
            // Give player a thrilling 3.5-second "Slam Table to Flip 1 Coin!" interactive rescue!
            s.phase = 'nudge';
            s.nudgeTimer = 3.5;
            setPhase('nudge');
            setResultBanner(
              `${fronts}字${backs}背，差一点！快点盆里任意一枚铜钱【拍案震翻】改命！`
            );
          } else {
            finalizeRound();
          }
        }
      }

      // =====================================================
      // DRAW SONG CELADON PORCELAIN BOWL
      // =====================================================
      ctx.save();
      if (s.shakeTime > 0) {
        const mag = (s.shakeTime / 0.25) * 7;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      ctx.clearRect(-10, -10, W + 20, H + 20);
      const matG = ctx.createLinearGradient(0, 0, 0, H);
      matG.addColorStop(0, '#F7F3E8');
      matG.addColorStop(1, '#EBE4D3');
      ctx.fillStyle = matG;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = 'rgba(46, 40, 32, 0.15)';
      ctx.beginPath();
      ctx.ellipse(cx + 4, cy + 12, bowlRx + 14, bowlRy + 10, 0, 0, Math.PI * 2);
      ctx.fill();

      const rimG = ctx.createLinearGradient(cx - bowlRx, cy - bowlRy, cx + bowlRx, cy + bowlRy);
      rimG.addColorStop(0, '#F5FBF8');
      rimG.addColorStop(0.5, '#C4DBD3');
      rimG.addColorStop(1, '#85AAA0');
      ctx.fillStyle = rimG;
      ctx.beginPath();
      ctx.ellipse(cx, cy, bowlRx + 12, bowlRy + 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6A8B82';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const innerG = ctx.createRadialGradient(cx - 28, cy - 22, 10, cx, cy, bowlRx);
      innerG.addColorStop(0, '#F4FAF7');
      innerG.addColorStop(0.65, '#D7E8E1');
      innerG.addColorStop(1, '#A3C4BA');
      ctx.fillStyle = innerG;
      ctx.beginPath();
      ctx.ellipse(cx, cy, bowlRx, bowlRy, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(72, 114, 102, 0.26)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, bowlRx - 14, bowlRy - 11, 0, 0, Math.PI * 2);
      ctx.stroke();

      const sorted = [...s.coins].sort((a, b) => a.z - b.z);
      sorted.forEach((c) => drawCoin(c, s.phase === 'nudge'));

      // Live charge gauge inside top of canvas while holding!
      if (s.phase === 'charging') {
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.beginPath();
        ctx.roundRect(W / 2 - 90, 12, 180, 24, 12);
        ctx.fill();
        ctx.fillStyle = '#E8E3D8';
        ctx.beginPath();
        ctx.roundRect(W / 2 - 78, 20, 156, 8, 4);
        ctx.fill();
        ctx.fillStyle = s.charge > 0.72 ? '#C04851' : '#3F6F62';
        ctx.beginPath();
        ctx.roundRect(W / 2 - 78, 20, 156 * s.charge, 8, 4);
        ctx.fill();
      }

      // Nudge rescue countdown bar!
      if (s.phase === 'nudge') {
        const frac = Math.max(0, s.nudgeTimer / 3.5);
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath();
        ctx.roundRect(W / 2 - 110, 10, 220, 28, 14);
        ctx.fill();
        ctx.strokeStyle = '#C04851';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#C04851';
        ctx.font = '600 12px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.fillText(`拍案改命倒计时 ${s.nudgeTimer.toFixed(1)}s · 点任一铜钱翻面！`, W / 2, 28);
        ctx.fillStyle = 'rgba(192, 72, 81, 0.25)';
        ctx.fillRect(W / 2 - 102, 34, 204 * frac, 3);
      }

      for (let i = s.sparks.length - 1; i >= 0; i--) {
        const sp = s.sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.alpha -= dt * 1.4;
        if (sp.alpha <= 0) {
          s.sparks.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(218, 165, 65, ${sp.alpha})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const launchCoins = (power: number, biasVx = 0, biasVy = 0) => {
    const s = simRef.current;
    if (save.coins < wager) {
      s.phase = 'idle';
      setPhase('idle');
      setResultBanner('铜钱不足啦，点右上角免费领 50 文盘缠！');
      return;
    }

    setSave((prev) => ({ ...prev, coins: prev.coins - wager }));
    s.betKind = betKind;
    s.wager = wager;
    s.nudgeUsed = false;
    s.phase = 'tossing';
    setPhase('tossing');
    const styleLabel = power > 0.72 ? '旋腕飞抛' : power > 0.4 ? '沉腕劲抛' : '轻巧一掷';
    setResultBanner(`${styleLabel}！六枚开元通宝入盆叮当作响……`);
    soundEngine.playToss();
    if (navigator.vibrate) navigator.vibrate(18);

    const speedMul = 0.7 + power * 0.9;
    s.coins.forEach((c, i) => {
      const a = (i / 6) * Math.PI * 2 + Math.random() * 0.7;
      c.x = 210 + Math.cos(a) * (18 + Math.random() * 34);
      c.y = 148 + Math.sin(a) * (12 + Math.random() * 22);
      c.z = 50 + power * 70 + Math.random() * 35;
      c.vx = (Math.random() - 0.5) * 240 * speedMul + biasVx;
      c.vy = (Math.random() - 0.5) * 170 * speedMul + biasVy;
      c.vz = (130 + power * 140) + Math.random() * 90;
      c.flip = Math.random() * Math.PI * 2;
      c.vflip = 14 + power * 18 + Math.random() * 10;
      c.isFront = Math.random() < 0.5;
      c.settled = false;
    });
  };

  const triggerTableSlam = (targetCoinIdx?: number) => {
    const s = simRef.current;
    if (s.phase !== 'nudge' || s.nudgeUsed) return;
    s.nudgeUsed = true;
    s.phase = 'tossing';
    s.shakeTime = 0.25;
    setPhase('tossing');
    soundEngine.playRulerTap();
    if (navigator.vibrate) navigator.vibrate([35, 30, 35]);

    const idx =
      typeof targetCoinIdx === 'number' && targetCoinIdx >= 0
        ? targetCoinIdx
        : Math.floor(Math.random() * s.coins.length);
    const target = s.coins[idx];
    target.settled = false;
    target.z = 12;
    target.vz = 230;
    target.vx = (Math.random() - 0.5) * 90;
    target.vy = (Math.random() - 0.5) * 70;
    target.vflip = 24;
    // 62% chance to flip to the opposite side when slammed!
    if (Math.random() < 0.62) {
      target.isFront = !target.isFront;
    }
    setResultBanner('啪！一掌拍案震起铜钱，看它翻不翻面！');
  };

  const toLocal = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 420,
      y: ((e.clientY - rect.top) / rect.height) * 290,
    };
  };

  const onCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    const p = toLocal(e);

    if (s.phase === 'nudge') {
      // Find closest coin tapped by the user!
      let bestIdx = 0;
      let bestD = Infinity;
      s.coins.forEach((c, i) => {
        const d = Math.hypot(p.x - c.x, p.y - c.y);
        if (d < bestD) {
          bestD = d;
          bestIdx = i;
        }
      });
      triggerTableSlam(bestIdx);
      return;
    }

    if (s.phase !== 'idle') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    s.downX = p.x;
    s.downY = p.y;
    s.downTs = performance.now();
    s.charge = 0.25;
    s.chargeDir = 1;
    s.phase = 'charging';
    setPhase('charging');
  };

  const onCanvasUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (s.phase !== 'charging') return;
    const p = toLocal(e);
    const dx = p.x - s.downX;
    const dy = p.y - s.downY;
    const swipeMag = Math.hypot(dx, dy);
    const finalPower = swipeMag > 28 ? Math.min(1, swipeMag / 140) : s.charge;
    launchCoins(finalPower, dx * 0.85, dy * 0.85);
  };

  const handleBuyCurio = (item: CurioItem) => {
    if (save.owned.includes(item.id) || save.coins < item.cost) return;
    soundEngine.playGuqinChime();
    setSave((prev) => ({
      coins: prev.coins - item.cost,
      owned: [...prev.owned, item.id],
    }));
    setResultBanner(`购得宋市珍玩「${item.name}」，已摆上博古架！`);
  };

  const handleRefill = () => {
    soundEngine.playBambooClack();
    setSave((prev) => ({ ...prev, coins: prev.coins + 50 }));
    setResultBanner('掌柜赠了 50 文盘缠，继续畅玩关扑！');
  };

  return (
    <div className="mini-game-inner">
      <div className="pp-header-row">
        <div>
          <h2>宋市关扑 · 甩钱拍案</h2>
          <p>按住蓄力或上滑甩钱入盆；差一点没中时，快点铜钱「拍案震翻」改命！</p>
        </div>
        <button type="button" className="ink-chip-btn" onClick={handleRefill}>
          <Coins size={14} />
          领 50 文
        </button>
      </div>

      <div className="guanpu-wallet-row">
        <div className="guanpu-coins-pill">
          <Coins size={15} />
          <span>
            钱袋：<strong>{save.coins}</strong> 文
          </span>
          {streak >= 2 && (
            <span className="guanpu-streak-badge">
              <Flame size={12} />
              {streak}连胜
            </span>
          )}
        </div>
        <div className="guanpu-wager-group">
          {[5, 10, 25].map((w) => (
            <button
              key={w}
              type="button"
              className={`hole-chip ${wager === w ? 'is-active' : ''}`}
              onClick={() => setWager(w)}
              disabled={phase !== 'idle'}
            >
              押 {w} 文
            </button>
          ))}
        </div>
      </div>

      {/* Tactile Interactive Porcelain Bowl */}
      <div className="pp-canvas-frame">
        <canvas
          ref={canvasRef}
          className="pp-canvas"
          onPointerDown={onCanvasDown}
          onPointerUp={onCanvasUp}
          onPointerCancel={onCanvasUp}
        />
      </div>

      <p className="guanpu-result-line">{resultBanner}</p>

      {/* Primary Action Button: Hold-to-charge OR Slam Table Rescue! */}
      {phase === 'nudge' ? (
        <button
          type="button"
          className="btn-vermilion-solid guanpu-toss-btn"
          onClick={() => triggerTableSlam()}
        >
          <Hand size={16} />
          啪！拍案震翻一枚铜钱改命！
        </button>
      ) : (
        <button
          type="button"
          className="btn-ink-primary guanpu-toss-btn"
          disabled={phase === 'tossing'}
          onPointerDown={() => {
            if (simRef.current.phase !== 'idle') return;
            simRef.current.charge = 0.25;
            simRef.current.chargeDir = 1;
            simRef.current.phase = 'charging';
            setPhase('charging');
          }}
          onPointerUp={() => {
            if (simRef.current.phase === 'charging') {
              launchCoins(simRef.current.charge);
            }
          }}
          onPointerLeave={() => {
            if (simRef.current.phase === 'charging') {
              launchCoins(simRef.current.charge);
            }
          }}
        >
          <Hand size={15} />
          {phase === 'charging'
            ? `蓄力中 ${chargePct}% · 松手甩钱！`
            : phase === 'tossing'
            ? '六钱翻飞中……'
            : `按住蓄力甩钱（押 ${wager} 文）`}
        </button>
      )}

      <div className="guanpu-bets-grid">
        {BET_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className={`guanpu-bet-card ${betKind === opt.id ? 'is-active' : ''}`}
            onClick={() => {
              soundEngine.playBambooClack();
              setBetKind(opt.id);
            }}
            disabled={phase !== 'idle'}
          >
            <div className="bet-top">
              <strong>{opt.name}</strong>
              <span>×{opt.mult}</span>
            </div>
            <small>{opt.desc}</small>
          </button>
        ))}
      </div>

      <div className="guanpu-curio-box">
        <div className="curio-title">
          市集珍玩柜 · 已藏 {save.owned.length} / {CURIOS.length} 件
        </div>
        <div className="curio-grid">
          {CURIOS.map((item) => {
            const owned = save.owned.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className={`curio-item ${owned ? 'is-owned' : ''}`}
                disabled={owned || save.coins < item.cost}
                onClick={() => handleBuyCurio(item)}
              >
                <span className="curio-emoji">{item.emoji}</span>
                <strong>{item.name}</strong>
                <span>{owned ? '已珍藏' : `${item.cost} 文`}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
