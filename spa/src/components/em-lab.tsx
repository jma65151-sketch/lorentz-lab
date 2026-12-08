import { useEffect, useRef, useState } from "react";

type Vec = { x: number; y: number };

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  q: number;
  m: number;
  trail: Vec[];
};

type Field = { Ex: number; Ey: number; Bz: number };

const WORLD = { w: 16, h: 10 };
const MAX_PARTICLES = 64;
const PHYS_DT = 1 / 180;

const PRESETS: { id: string; name: string; hint: string; field: Field; vx: number; vy: number; q: number }[] = [
  {
    id: "cyclo",
    name: "回旋",
    hint: "纯磁场，匀速圆周",
    field: { Ex: 0, Ey: 0, Bz: 1.2 },
    vx: 0,
    vy: 2.4,
    q: 1,
  },
  {
    id: "drift",
    name: "E×B 漂移",
    hint: "电荷正负都沿同一方向漂",
    field: { Ex: 0, Ey: 1.1, Bz: 1.4 },
    vx: 0.4,
    vy: 0,
    q: 1,
  },
  {
    id: "accel",
    name: "直线加速",
    hint: "纯电场，抛物加速",
    field: { Ex: 1.6, Ey: 0, Bz: 0 },
    vx: 0,
    vy: 0.2,
    q: 1,
  },
  {
    id: "helix",
    name: "摆线",
    hint: "电场垂直磁场，摆线轨道",
    field: { Ex: 1.2, Ey: 0, Bz: 1.5 },
    vx: 0,
    vy: 0,
    q: 1,
  },
];

function boris(p: Particle, f: Field, dt: number) {
  const qm = p.q / p.m;
  const tz = qm * f.Bz * dt * 0.5;
  const ax = qm * f.Ex * dt * 0.5;
  const ay = qm * f.Ey * dt * 0.5;
  const v1x = p.vx + ax;
  const v1y = p.vy + ay;
  const v2x = v1x + v1y * tz;
  const v2y = v1y - v1x * tz;
  const s = (2 * tz) / (1 + tz * tz);
  const v3x = v1x + v2y * s;
  const v3y = v1y - v2x * s;
  p.vx = v3x + ax;
  p.vy = v3y + ay;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

function reflect(p: Particle) {
  const hx = WORLD.w / 2;
  const hy = WORLD.h / 2;
  if (p.x > hx) {
    p.x = hx;
    p.vx = -Math.abs(p.vx);
  } else if (p.x < -hx) {
    p.x = -hx;
    p.vx = Math.abs(p.vx);
  }
  if (p.y > hy) {
    p.y = hy;
    p.vy = -Math.abs(p.vy);
  } else if (p.y < -hy) {
    p.y = -hy;
    p.vy = Math.abs(p.vy);
  }
}

function spawn(
  fieldHint: { vx: number; vy: number; q: number; m: number },
  jitter = 0,
): Particle {
  return {
    x: (Math.random() - 0.5) * jitter,
    y: (Math.random() - 0.5) * jitter,
    vx: fieldHint.vx + (Math.random() - 0.5) * jitter * 0.15,
    vy: fieldHint.vy + (Math.random() - 0.5) * jitter * 0.15,
    q: fieldHint.q,
    m: fieldHint.m,
    trail: [],
  };
}

export function EmLab() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const particles = useRef<Particle[]>([]);
  const running = useRef(true);
  const fieldRef = useRef<Field>({ Ex: 0, Ey: 0, Bz: 1.2 });
  const speedRef = useRef(1);
  const trailLen = useRef(90);
  const showField = useRef(true);
  const spawnRef = useRef({ vx: 0, vy: 2.4, q: 1, m: 1 });

  const [paused, setPaused] = useState(false);
  const [count, setCount] = useState(0);
  const [field, setField] = useState<Field>({ Ex: 0, Ey: 0, Bz: 1.2 });
  const [speed, setSpeed] = useState(1);
  const [trail, setTrail] = useState(90);
  const [arrows, setArrows] = useState(true);
  const [qSign, setQSign] = useState<1 | -1>(1);
  const [mass, setMass] = useState(1);
  const [vx0, setVx0] = useState(0);
  const [vy0, setVy0] = useState(2.4);
  const [preset, setPreset] = useState("cyclo");
  const [stats, setStats] = useState({ ke: 0, omega: 0, r: 0, vdx: 0, vdy: 0 });

  useEffect(() => {
    fieldRef.current = field;
  }, [field]);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);
  useEffect(() => {
    trailLen.current = trail;
  }, [trail]);
  useEffect(() => {
    showField.current = arrows;
  }, [arrows]);
  useEffect(() => {
    spawnRef.current = { vx: vx0, vy: vy0, q: qSign, m: mass };
  }, [vx0, vy0, qSign, mass]);

  function syncCount() {
    setCount(particles.current.length);
  }

  function launch(n: number, jitter: number) {
    const s = spawnRef.current;
    for (let i = 0; i < n && particles.current.length < MAX_PARTICLES; i++) {
      particles.current.push(spawn(s, jitter));
    }
    syncCount();
  }

  function clearAll() {
    particles.current = [];
    syncCount();
  }

  function applyPreset(id: string) {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    setPreset(id);
    setField(p.field);
    setVx0(p.vx);
    setVy0(p.vy);
    setQSign(p.q > 0 ? 1 : -1);
    setMass(1);
    fieldRef.current = p.field;
    spawnRef.current = { vx: p.vx, vy: p.vy, q: p.q, m: 1 };
    particles.current = [];
    launchPair(p);
  }

  function launchPair(p: (typeof PRESETS)[number]) {
    particles.current = [
      spawn({ vx: p.vx, vy: p.vy, q: 1, m: 1 }, 0),
      spawn({ vx: p.vx, vy: p.vy, q: -1, m: 1 }, 0.15),
    ];
    syncCount();
  }

  useEffect(() => {
    launchPair(PRESETS[0]!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let acc = 0;
    let last = performance.now();
    let statTick = 0;

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const project = () => {
      const pad = 28;
      const w = canvas.width;
      const h = canvas.height;
      const sx = (w - pad * 2) / WORLD.w;
      const sy = (h - pad * 2) / WORLD.h;
      const s = Math.min(sx, sy);
      const ox = w / 2;
      const oy = h / 2;
      return {
        X: (x: number) => ox + x * s,
        Y: (y: number) => oy - y * s,
        s,
        ox,
        oy,
      };
    };

    const frame = (now: number) => {
      const raw = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (running.current) acc += raw * speedRef.current;
      const f = fieldRef.current;
      let steps = 0;
      while (acc >= PHYS_DT && steps < 8) {
        acc -= PHYS_DT;
        steps++;
        const maxTrail = trailLen.current;
        for (const p of particles.current) {
          boris(p, f, PHYS_DT);
          reflect(p);
          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > maxTrail) p.trail.splice(0, p.trail.length - maxTrail);
        }
      }

      const { X, Y, s } = project();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const g = ctx.createRadialGradient(
        canvas.width * 0.5,
        canvas.height * 0.45,
        40,
        canvas.width * 0.5,
        canvas.height * 0.5,
        canvas.width * 0.7,
      );
      g.addColorStop(0, "#121a24");
      g.addColorStop(1, "#07090e");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = "rgba(36,48,64,0.7)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = -WORLD.w / 2; x <= WORLD.w / 2; x += 1) {
        ctx.moveTo(X(x), Y(-WORLD.h / 2));
        ctx.lineTo(X(x), Y(WORLD.h / 2));
      }
      for (let y = -WORLD.h / 2; y <= WORLD.h / 2; y += 1) {
        ctx.moveTo(X(-WORLD.w / 2), Y(y));
        ctx.lineTo(X(WORLD.w / 2), Y(y));
      }
      ctx.stroke();

      ctx.strokeStyle = "rgba(139,151,168,0.45)";
      ctx.beginPath();
      ctx.moveTo(X(-WORLD.w / 2), Y(0));
      ctx.lineTo(X(WORLD.w / 2), Y(0));
      ctx.moveTo(X(0), Y(-WORLD.h / 2));
      ctx.lineTo(X(0), Y(WORLD.h / 2));
      ctx.stroke();

      if (showField.current) {
        const eMag = Math.hypot(f.Ex, f.Ey);
        if (eMag > 0.02) {
          const step = 2;
          for (let x = -WORLD.w / 2 + 1; x < WORLD.w / 2; x += step) {
            for (let y = -WORLD.h / 2 + 1; y < WORLD.h / 2; y += step) {
              const len = Math.min(0.7, 0.18 + eMag * 0.22);
              const ux = f.Ex / eMag;
              const uy = f.Ey / eMag;
              drawArrow(ctx, X(x), Y(y), X(x + ux * len), Y(y + uy * len), "rgba(240,180,41,0.55)");
            }
          }
        }
      }

      for (const p of particles.current) {
        const pos = p.q >= 0;
        const color = pos ? "#f0b429" : "#7aa2ff";
        if (p.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(X(p.trail[0]!.x), Y(p.trail[0]!.y));
          for (let i = 1; i < p.trail.length; i++) {
            ctx.lineTo(X(p.trail[i]!.x), Y(p.trail[i]!.y));
          }
          ctx.strokeStyle = pos ? "rgba(240,180,41,0.55)" : "rgba(122,162,255,0.55)";
          ctx.lineWidth = Math.max(1.2, s * 0.045);
          ctx.stroke();
        }
        const r = Math.max(3.5, s * 0.11);
        ctx.beginPath();
        ctx.arc(X(p.x), Y(p.y), r * 2.2, 0, Math.PI * 2);
        ctx.fillStyle = pos ? "rgba(240,180,41,0.18)" : "rgba(122,162,255,0.18)";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(X(p.x), Y(p.y), r, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.fillStyle = "#07090e";
        ctx.font = `${Math.max(9, r * 1.15)}px IBM Plex Mono, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(pos ? "+" : "−", X(p.x), Y(p.y) + 0.5);
      }

      statTick++;
      if (statTick % 12 === 0) {
        let ke = 0;
        const sample = particles.current[0];
        for (const p of particles.current) ke += 0.5 * p.m * (p.vx * p.vx + p.vy * p.vy);
        const b = f.Bz;
        const omega = sample && Math.abs(b) > 1e-4 ? Math.abs(sample.q * b) / sample.m : 0;
        const v = sample ? Math.hypot(sample.vx, sample.vy) : 0;
        const radius = omega > 1e-4 && sample ? (sample.m * v) / Math.abs(sample.q * b) : 0;
        const vdx = Math.abs(b) > 1e-4 ? f.Ey / b : 0;
        const vdy = Math.abs(b) > 1e-4 ? -f.Ex / b : 0;
        setStats({ ke, omega, r: radius, vdx, vdy });
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  function onCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dprX = canvas.width / rect.width;
    const px = (e.clientX - rect.left) * dprX;
    const py = (e.clientY - rect.top) * (canvas.height / rect.height);
    const pad = 28;
    const s = Math.min((canvas.width - pad * 2) / WORLD.w, (canvas.height - pad * 2) / WORLD.h);
    const x = (px - canvas.width / 2) / s;
    const y = -(py - canvas.height / 2) / s;
    if (particles.current.length >= MAX_PARTICLES) return;
    const s0 = spawnRef.current;
    particles.current.push({
      x,
      y,
      vx: s0.vx,
      vy: s0.vy,
      q: s0.q,
      m: s0.m,
      trail: [],
    });
    syncCount();
  }

  const bLabel = field.Bz > 0.02 ? "⊗ 指向屏内" : field.Bz < -0.02 ? "⊙ 指向屏外" : "B ≈ 0";

  return (
    <div className="flex h-dvh min-h-0 flex-col bg-bg text-fg">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <p className="font-mono text-[11px] tracking-[0.18em] text-primary uppercase">Lorentz lab</p>
          <h1 className="text-lg font-medium tracking-tight">带电粒子 · 电磁场</h1>
        </div>
        <p className="font-mono text-xs text-muted">
          m a = q ( E + v × B )
        </p>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="relative min-h-[280px]" ref={wrapRef}>
          <canvas
            ref={canvasRef}
            className="absolute inset-0 h-full w-full touch-none"
            onClick={onCanvasClick}
          />
          <div className="pointer-events-none absolute top-3 left-3 rounded-lg border border-border bg-surface/80 px-3 py-2 font-mono text-[11px] text-muted backdrop-blur">
            <div>
              Bz {field.Bz.toFixed(2)} · {bLabel}
            </div>
            <div>
              E ({field.Ex.toFixed(2)}, {field.Ey.toFixed(2)})
            </div>
            <div className="text-fg">点击画面按当前初速投放粒子</div>
          </div>
          <div className="pointer-events-none absolute right-3 bottom-3 flex gap-3 font-mono text-[11px]">
            <span className="text-accent">● 正电</span>
            <span className="text-neg">● 负电</span>
            <span className="text-muted">箭头 = E</span>
          </div>
        </div>

        <aside className="flex max-h-[52vh] flex-col gap-4 overflow-y-auto border-t border-border bg-surface p-4 lg:max-h-none lg:border-t-0 lg:border-l">
          <div className="grid grid-cols-2 gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`rounded-lg border px-2 py-2 text-left ${
                  preset === p.id
                    ? "border-primary bg-surface-2 text-fg"
                    : "border-border bg-bg text-muted hover:text-fg"
                }`}
              >
                <div className="text-sm text-fg">{p.name}</div>
                <div className="text-[11px] leading-snug">{p.hint}</div>
              </button>
            ))}
          </div>

          <Slider label="Ex" value={field.Ex} min={-3} max={3} step={0.05} onChange={(Ex) => setField({ ...field, Ex })} />
          <Slider label="Ey" value={field.Ey} min={-3} max={3} step={0.05} onChange={(Ey) => setField({ ...field, Ey })} />
          <Slider label="Bz" value={field.Bz} min={-3} max={3} step={0.05} onChange={(Bz) => setField({ ...field, Bz })} />
          <Slider label="初速 vx" value={vx0} min={-4} max={4} step={0.05} onChange={setVx0} />
          <Slider label="初速 vy" value={vy0} min={-4} max={4} step={0.05} onChange={setVy0} />
          <Slider label="质量 m" value={mass} min={0.4} max={3} step={0.1} onChange={setMass} />
          <Slider label="模拟倍速" value={speed} min={0.25} max={3} step={0.05} onChange={setSpeed} />
          <Slider label="尾迹" value={trail} min={8} max={220} step={2} onChange={setTrail} />

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setQSign(1)}
              className={`min-h-11 flex-1 rounded-lg border text-sm ${qSign > 0 ? "border-accent bg-surface-2 text-accent" : "border-border text-muted"}`}
            >
              投放 +q
            </button>
            <button
              type="button"
              onClick={() => setQSign(-1)}
              className={`min-h-11 flex-1 rounded-lg border text-sm ${qSign < 0 ? "border-neg bg-surface-2 text-neg" : "border-border text-muted"}`}
            >
              投放 −q
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="min-h-11 rounded-lg bg-primary px-3 text-sm font-medium text-bg"
              onClick={() => launch(1, 0)}
            >
              发射一颗
            </button>
            <button
              type="button"
              className="min-h-11 rounded-lg border border-border bg-surface-2 px-3 text-sm"
              onClick={() => launch(6, 1.2)}
            >
              散射一组
            </button>
            <button
              type="button"
              className="min-h-11 rounded-lg border border-border px-3 text-sm"
              onClick={() => {
                running.current = !running.current;
                setPaused(!running.current);
              }}
            >
              {paused ? "继续" : "暂停"}
            </button>
            <button type="button" className="min-h-11 rounded-lg border border-border px-3 text-sm text-danger" onClick={clearAll}>
              清空
            </button>
          </div>

          <label className="flex min-h-11 items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={arrows} onChange={(e) => setArrows(e.target.checked)} />
            显示电场箭头
          </label>

          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-border pt-3 font-mono text-[11px] text-muted">
            <dt>粒子</dt>
            <dd className="text-right text-fg">{count}</dd>
            <dt>总动能</dt>
            <dd className="text-right text-fg">{stats.ke.toFixed(2)}</dd>
            <dt>回旋 ω</dt>
            <dd className="text-right text-fg">{stats.omega.toFixed(2)}</dd>
            <dt>特征半径</dt>
            <dd className="text-right text-fg">{stats.r.toFixed(2)}</dd>
            <dt>漂移 v_E×B</dt>
            <dd className="text-right text-fg">
              ({stats.vdx.toFixed(2)}, {stats.vdy.toFixed(2)})
            </dd>
          </dl>
          <p className="text-[11px] leading-relaxed text-muted">
            单位已无量纲化：ω = |q|B/m，漂移速度 v = E×B / B²，与电荷符号无关。边界为弹性反射。
          </p>
        </aside>
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <div className="mb-1 flex justify-between font-mono text-[11px] text-muted">
        <span>{label}</span>
        <span className="text-fg">{value.toFixed(2)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-8 w-full"
      />
    </label>
  );
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
) {
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const head = 6;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(ang - 0.45), y2 - head * Math.sin(ang - 0.45));
  ctx.lineTo(x2 - head * Math.cos(ang + 0.45), y2 - head * Math.sin(ang + 0.45));
  ctx.closePath();
  ctx.fill();
}
