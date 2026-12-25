import React, { useEffect, useRef, useState } from 'react';
import { Coins, Sparkles } from 'lucide-react';
import { soundEngine } from '../utils/audio';
import { getUserGameKey } from '../utils/userStore';

type BetKind = 'split' | 'moreFront' | 'moreBack' | 'fiveSame' | 'pure';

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
  z: number; // height above porcelain bowl floor
  vx: number;
  vy: number;
  vz: number;
  flip: number; // rotation phase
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
  const [tossing, setTossing] = useState(false);
  const [resultBanner, setResultBanner] = useState<string>('择一彩头，轻抛六枚开元通宝入瓷盆');

  const simRef = useRef({
    W: 420,
    H: 270,
    tossing: false,
    resolved: true,
    betKind: 'moreFront' as BetKind,
    wager: 10,
    coins: Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return {
        x: 210 + Math.cos(a) * 44,
        y: 138 + Math.sin(a) * 28,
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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 420;
    const H = 270;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = '100%';
    canvas.style.maxWidth = `${W}px`;
    canvas.style.height = 'auto';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = W * 0.5;
    const cy = H * 0.53;
    const bowlRx = 148;
    const bowlRy = 96;

    let rafId = 0;
    let lastTs = performance.now();

    const evaluateRound = () => {
      const s = simRef.current;
      const fronts = s.coins.filter((c) => c.isFront).length;
      const backs = 6 - fronts;
      const opt = BET_OPTIONS.find((o) => o.id === s.betKind) || BET_OPTIONS[0];

      let won = false;
      if (s.betKind === 'moreFront') won = fronts >= 4;
      else if (s.betKind === 'moreBack') won = backs >= 4;
      else if (s.betKind === 'split') won = fronts === 3;
      else if (s.betKind === 'fiveSame') won = fronts >= 5 || backs >= 5;
      else if (s.betKind === 'pure') won = fronts === 6 || backs === 6;

      if (won) {
        const prize = s.wager * opt.mult;
        setSave((prev) => ({ ...prev, coins: prev.coins + prize }));
        setResultBanner(`${fronts} 字 ${backs} 背 · 押中「${opt.name}」赢 ${prize} 文！`);
        soundEngine.playGuqinChime();
        if (navigator.vibrate) navigator.vibrate([22, 30, 28]);
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          s.sparks.push({
            x: cx,
            y: cy,
            vx: Math.cos(a) * (70 + Math.random() * 80),
            vy: Math.sin(a) * (50 + Math.random() * 65),
            alpha: 1,
          });
        }
      } else {
        setResultBanner(`${fronts} 字 ${backs} 背 · 差一点就中「${opt.name}」，再来一把！`);
      }
      setTossing(false);
    };

    const drawCoin = (c: CoinBody) => {
      const cosF = Math.cos(c.flip);
      const showFront = c.settled ? c.isFront : cosF >= 0;
      const squashY = c.settled ? 0.78 : Math.max(0.16, Math.abs(cosF) * 0.85);
      const drawY = c.y - c.z;
      const r = 17.5;

      // Ground shadow inside bowl
      ctx.fillStyle = `rgba(38, 54, 48, ${Math.max(0.08, 0.28 - c.z * 0.002)})`;
      ctx.beginPath();
      ctx.ellipse(c.x + 2, c.y + 4, r * 0.95, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(c.x, drawY);
      ctx.scale(1, squashY);

      // Antique bronze Kaiyuan Tongbao coin body
      const cg = ctx.createRadialGradient(-5, -5, 2, 0, 0, r);
      if (showFront) {
        cg.addColorStop(0, '#F5DC9B');
        cg.addColorStop(0.55, '#CFA353');
        cg.addColorStop(1, '#8F6828');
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

      // Inner coin rim
      ctx.strokeStyle = 'rgba(255, 244, 210, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, r - 3.2, 0, Math.PI * 2);
      ctx.stroke();

      // Square hole in center (方孔铜钱)
      ctx.fillStyle = '#D9E5DF';
      ctx.fillRect(-3.6, -3.6, 7.2, 7.2);
      ctx.strokeStyle = '#6C4B1B';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(-3.6, -3.6, 7.2, 7.2);

      // Front calligraphy ('开 元 通 宝') vs Back crescent mark ('月纹')
      if (showFront) {
        ctx.fillStyle = '#5B3D12';
        ctx.font = '700 6.5px "Noto Serif SC", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('开', 0, -9.2);
        ctx.fillText('元', 0, 9.6);
        ctx.fillText('通', 9.2, 0.4);
        ctx.fillText('宝', -9.2, 0.4);
      } else {
        ctx.strokeStyle = '#5B3D12';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -8.5, 3.8, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
      ctx.restore();
    };

    const render = (ts: number) => {
      const dt = Math.min(0.033, (ts - lastTs) / 1000);
      lastTs = ts;
      const s = simRef.current;

      // Coin physics inside porcelain bowl
      if (s.tossing) {
        let allSettled = true;
        for (let i = 0; i < s.coins.length; i++) {
          const c = s.coins[i];
          if (c.settled) continue;
          allSettled = false;

          c.vz -= 780 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.z += c.vz * dt;
          c.flip += c.vflip * dt;

          // Floor bounce inside celadon bowl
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

          // Elliptical porcelain bowl rim collision
          const nx = (c.x - cx) / (bowlRx - 24);
          const ny = (c.y - cy) / (bowlRy - 20);
          const dNorm = Math.hypot(nx, ny);
          if (dNorm > 1) {
            c.x = cx + (nx / dNorm) * (bowlRx - 24);
            c.y = cy + (ny / dNorm) * (bowlRy - 20);
            c.vx *= -0.58;
            c.vy *= -0.58;
          }
        }

        // Gentle coin-to-coin separation so settled coins stay readable!
        for (let i = 0; i < s.coins.length; i++) {
          for (let j = i + 1; j < s.coins.length; j++) {
            const a = s.coins[i];
            const b = s.coins[j];
            if (Math.abs(a.z - b.z) > 16) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            const minD = 36;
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

        if (allSettled && !s.resolved) {
          s.tossing = false;
          s.resolved = true;
          evaluateRound();
        }
      }

      // =====================================================
      // DRAW SONG-DYNASTY MARKET STALL & CELADON BOWL (青瓷关扑盆)
      // =====================================================
      ctx.clearRect(0, 0, W, H);

      // Warm Song market cloth table
      const matG = ctx.createLinearGradient(0, 0, 0, H);
      matG.addColorStop(0, '#F7F3E8');
      matG.addColorStop(1, '#EBE4D3');
      ctx.fillStyle = matG;
      ctx.fillRect(0, 0, W, H);

      // Subtle woven bamboo stall border lines
      ctx.strokeStyle = 'rgba(155, 134, 102, 0.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(10, 10, W - 20, H - 20);

      // Porcelain bowl cast shadow
      ctx.fillStyle = 'rgba(46, 40, 32, 0.15)';
      ctx.beginPath();
      ctx.ellipse(cx + 4, cy + 12, bowlRx + 14, bowlRy + 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Celadon Porcelain Outer Rim (龙泉青瓷厚胎碗沿)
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

      // Inner glazed celadon basin
      const innerG = ctx.createRadialGradient(cx - 28, cy - 22, 10, cx, cy, bowlRx);
      innerG.addColorStop(0, '#F4FAF7');
      innerG.addColorStop(0.65, '#D7E8E1');
      innerG.addColorStop(1, '#A3C4BA');
      ctx.fillStyle = innerG;
      ctx.beginPath();
      ctx.ellipse(cx, cy, bowlRx, bowlRy, 0, 0, Math.PI * 2);
      ctx.fill();

      // Delicate blue-and-white inner lotus ring motif (青花内纹)
      ctx.strokeStyle = 'rgba(72, 114, 102, 0.26)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, bowlRx - 14, bowlRy - 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(72, 114, 102, 0.16)';
      ctx.font = '24px "Ma Shan Zheng", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('吉', cx, cy + 2);

      // Draw 6 coins sorted by height (low -> high)
      const sorted = [...s.coins].sort((a, b) => a.z - b.z);
      sorted.forEach(drawCoin);

      // Win sparks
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

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleToss = () => {
    const s = simRef.current;
    if (s.tossing) return;
    if (save.coins < wager) {
      setResultBanner('铜钱不足啦，点右上角免费领一袋盘缠吧！');
      return;
    }

    setSave((prev) => ({ ...prev, coins: prev.coins - wager }));
    s.betKind = betKind;
    s.wager = wager;
    s.tossing = true;
    s.resolved = false;
    setTossing(true);
    setResultBanner('六枚开元通宝入瓷盆，叮当作响……');
    soundEngine.playToss();

    s.coins.forEach((c, i) => {
      const a = (i / 6) * Math.PI * 2 + Math.random() * 0.7;
      c.x = 210 + Math.cos(a) * (18 + Math.random() * 35);
      c.y = 142 + Math.sin(a) * (12 + Math.random() * 22);
      c.z = 55 + Math.random() * 55;
      c.vx = (Math.random() - 0.5) * 230;
      c.vy = (Math.random() - 0.5) * 165;
      c.vz = 140 + Math.random() * 140;
      c.flip = Math.random() * Math.PI * 2;
      c.vflip = 16 + Math.random() * 14;
      c.isFront = Math.random() < 0.5;
      c.settled = false;
    });
  };

  const handleBuyCurio = (item: CurioItem) => {
    if (save.owned.includes(item.id) || save.coins < item.cost) return;
    soundEngine.playGuqinChime();
    setSave((prev) => ({
      coins: prev.coins - item.cost,
      owned: [...prev.owned, item.id],
    }));
    setResultBanner(`购得宋市珍玩「${item.name}」，已摆上书房博古架！`);
  };

  const handleRefill = () => {
    soundEngine.playBambooClack();
    setSave((prev) => ({ ...prev, coins: prev.coins + 50 }));
    setResultBanner('掌柜赠了 50 文盘缠，继续畅玩关扑吧！');
  };

  return (
    <div className="mini-game-inner">
      <div className="pp-header-row">
        <div>
          <h2>宋市关扑 · 瓦舍掷钱</h2>
          <p>《江南百景图》经典宋市雅戏：掷六枚开元通宝，赢铜钱换珍玩</p>
        </div>
        <button type="button" className="ink-chip-btn" onClick={handleRefill}>
          <Coins size={14} />
          领 50 文
        </button>
      </div>

      {/* Coins & Banner Bar */}
      <div className="guanpu-wallet-row">
        <div className="guanpu-coins-pill">
          <Coins size={15} />
          <span>钱袋：<strong>{save.coins}</strong> 文</span>
        </div>
        <div className="guanpu-wager-group">
          {[5, 10, 25].map((w) => (
            <button
              key={w}
              type="button"
              className={`hole-chip ${wager === w ? 'is-active' : ''}`}
              onClick={() => setWager(w)}
              disabled={tossing}
            >
              下注 {w} 文
            </button>
          ))}
        </div>
      </div>

      {/* Porcelain Bowl 60fps Coin Canvas */}
      <div className="pp-canvas-frame">
        <canvas ref={canvasRef} className="pp-canvas" onClick={handleToss} />
      </div>

      <p className="guanpu-result-line">{resultBanner}</p>

      {/* Authentic Song Bet Options */}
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
            disabled={tossing}
          >
            <div className="bet-top">
              <strong>{opt.name}</strong>
              <span>×{opt.mult}</span>
            </div>
            <small>{opt.desc}</small>
          </button>
        ))}
      </div>

      <button
        type="button"
        className="btn-ink-primary guanpu-toss-btn"
        onClick={handleToss}
        disabled={tossing}
      >
        <Sparkles size={15} />
        {tossing ? '铜钱翻飞中……' : `抛掷六钱（押 ${wager} 文）`}
      </button>

      {/* Jiangnan Curio Collectibles Shelf (市集珍玩柜) */}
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
