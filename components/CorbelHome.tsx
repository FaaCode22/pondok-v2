"use client";

/**
 * CorbelHome — beranda pondok memakai bahasa visual Corbel
 * (tile berwarna, gauge, bar ber-lens, heatmap, donut) dengan data nyata
 * yang disiapkan server di lib/corbel-data.js.
 * Render di dalam CorbelShell (sudah membawa token .cb).
 */

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { ArrowRight, ArrowUp, Check, Clock, Download, Info } from "lucide-react";
import { Count, Land } from "@/components/ui/corbel-sales-dashboard";

export interface CorbelKpi {
  id: string;
  tone: "sky" | "mint" | "lemon" | "coral";
  label: string;
  tip: string;
  value: number;
  format: "num" | "rp" | "rpK";
  delta: number;
  more: string;
  href: string;
  meta: string;
}

export interface CorbelHomeData {
  peran: string;
  storeName: string;
  sub: string;
  judul: string;
  liveLabel: string;
  liveValue: number;
  liveFormat?: "num" | "rp";
  labelPeriode: string;
  scopeLabel: string;
  kpis: CorbelKpi[];
  chart: {
    judul: string;
    sub: string;
    labels: string[];
    cur: number[];
    prev: number[];
    satuan: string;
    satuanK?: string;
    forecastMulai?: number | null;
    isKelas?: boolean;
  };
  heat: { hariLabel: string[]; grid: number[][]; judul?: string };
  donut: {
    judul: string;
    total: number;
    delta: number;
    satuan?: string;
    parts: { label: string; value: number }[];
  };
  gauge: {
    judul: string;
    skor: number;
    skorDelta: number;
    catatanJudul: string;
    catatan: string;
    aksiLabel: string;
    aksiHref: string;
  };
  daftar: { id: string; judul: string; sub: string; kanan?: string }[];
  daftarJudul: string;
  eksporLabel: string;
}

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
const BACK: [number, number, number, number] = [0.22, 1, 0.36, 1];
const GAP = 1.4;
const DASH = "\u2014"; // em dash "—"
const MINUS = "\u2212"; // tanda minus "−"

const rp = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;
const rpK = (n: number) => (Math.abs(n) >= 1_000_000 ? `Rp${(n / 1_000_000).toFixed(1).replace(".", ",")}jt` : rp(n));
const num = (n: number) => Math.round(n).toLocaleString("id-ID");
const fmtKpi = (f: CorbelKpi["format"]) => (f === "rp" ? rp : f === "rpK" ? rpK : num);

function InfoDot({ text }: { text: string }) {
  return (
    <span className="cb-faint inline-grid place-items-center rounded-full" tabIndex={0} role="note" aria-label={text} title={text}>
      <Info size={14} aria-hidden="true" />
    </span>
  );
}

function RiseTitle({ text }: { text: string }) {
  const words = text.split(" ");
  let n = 0;
  return (
    <h1 aria-label={text} className="cb-home-title whitespace-nowrap text-[28px] font-semibold leading-[1.04] tracking-[-0.025em] lg:text-[clamp(28px,2.4vw,38px)]">
      {words.map((w, wi) => (
        <span key={`${text}-${wi}`} aria-hidden="true">
          <span className="inline-block overflow-hidden pb-[.08em] align-top -mb-[.08em]">
            {[...w].map((c, ci) => {
              const d = n++ * 0.02;
              return (
                <motion.span key={ci} className="inline-block" initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 0.8, ease: EXPO, delay: d }}>
                  {c}
                </motion.span>
              );
            })}
          </span>
          {wi < words.length - 1 ? " " : null}
        </span>
      ))}
    </h1>
  );
}

function Odometer({ value }: { value: number }) {
  const s = num(value);
  return (
    <span className="inline-flex h-[1.3em] overflow-hidden leading-[1.3]" aria-hidden="true">
      {[...s].map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={s.length - i} className="inline-block h-[1.3em] w-[.6em] overflow-hidden text-center">
            <motion.span className="flex flex-col" initial={false} animate={{ y: `${-Number(ch) * 1.3}em` }} transition={{ duration: 0.9, ease: EXPO }}>
              {"0123456789".split("").map((d) => <span key={d} className="h-[1.3em]">{d}</span>)}
            </motion.span>
          </span>
        ) : (
          <span key={`s${s.length - i}`}>{ch}</span>
        ),
      )}
    </span>
  );
}

function Delta({ v }: { v: number }) {
  const down = v < 0;
  return (
    <span className={`cb-delta ${down ? "is-down" : ""}`}>
      <ArrowUp size={12} strokeWidth={2.4} aria-hidden="true" />
      <span className="sr-only">{down ? "turun " : "naik "}</span>
      {`${Math.abs(v * 100).toFixed(1).replace(".", ",")}%`}
    </span>
  );
}

const fillY = (v: number, max: number) => (1 - Math.min(1, v / Math.max(1, max))) * 100;

function MiniSpark({ values, delay }: { values: number[]; delay: number }) {
  const id = useId().replace(/:/g, "");
  const pts = values.length ? values : [0, 0, 0, 0];
  const lo = Math.min(...pts) * 0.9;
  const hi = Math.max(...pts, lo + 1);
  const xy = pts.map((v, i) => [4 + i * (76 / Math.max(1, pts.length - 1)), 34 - ((v - lo) / (hi - lo)) * 28] as const);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const end = xy[xy.length - 1] ?? [80, 20];
  return (
    <svg viewBox="0 0 84 40" className="h-10 w-[84px] overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}g`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--cb-c1)", stopOpacity: 0.28 }} />
          <stop offset="1" style={{ stopColor: "var(--cb-c1)", stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      <motion.path d={`${line} L80 40 L4 40 Z`} fill={`url(#${id}g)`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: delay + 0.6 }} />
      <motion.path d={line} fill="none" stroke="var(--cb-c1)" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.3, ease: IN_OUT, delay }} />
      <motion.circle cx={end[0]} cy={end[1]} r={3.2} fill="var(--cb-surface)" stroke="var(--cb-c1)" strokeWidth={2.2} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ duration: 0.5, ease: BACK, delay: delay + 1.15 }} />
    </svg>
  );
}

function MiniBars({ values, delay }: { values: number[]; delay: number }) {
  const max = Math.max(...values, 1);
  return (
    <span className="flex h-[42px] items-stretch gap-[5px]" aria-hidden="true">
      {values.map((v, i) => (
        <span key={i} className="cb-well relative w-[13px] overflow-hidden rounded-[5px]">
          <motion.span
            className="absolute inset-0 rounded-[5px]"
            style={{ background: i === values.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)" }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(v * 0.92, max)}%` }}
            transition={{ duration: 1, ease: EXPO, delay: delay + i * 0.08 }}
          />
        </span>
      ))}
    </span>
  );
}

function KpiTile({ i, kpi, spark, bars }: { i: number; kpi: CorbelKpi; spark: number[]; bars: number[] }) {
  const format = fmtKpi(kpi.format);
  return (
    <motion.article
      className={`cb-tile cb-${kpi.tone} grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:gap-2 max-sm:p-3.5`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.27 + i * 0.08 }}
      whileHover={{ y: -3, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } }}
    >
      <h2 className="cb-muted flex items-center gap-1.5 text-[12.5px] font-semibold">{kpi.label} <InfoDot text={kpi.tip} /></h2>
      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-2">
          <p className="whitespace-nowrap text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[22px]">
            <Count value={kpi.value} format={format} duration={1.3} delay={0.45} />
          </p>
          <p className="cb-faint flex flex-wrap items-center gap-1.5 text-[12.5px]"><Delta v={kpi.delta} /><span className="max-sm:hidden">{kpi.meta}</span></p>
        </div>
        <div className="flex h-11 w-[84px] flex-none items-end justify-end max-sm:hidden" aria-hidden="true">
          {i % 2 === 0 ? <MiniBars values={bars} delay={0.45} /> : <MiniSpark values={spark} delay={0.45} />}
        </div>
      </div>
      <Link href={kpi.href} className="cb-muted inline-flex w-full items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-left text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current max-sm:text-xs">
        {kpi.more} <ArrowRight size={13} aria-hidden="true" />
      </Link>
    </motion.article>
  );
}

const TICKS = 31;
const GAUGE_ARC = "M30 125 A90 90 0 0 1 210 125";
const r2f = (n: number) => Math.round(n * 100) / 100;
const TICK_LINES = Array.from({ length: TICKS }, (_, i) => {
  const a = Math.PI - (i / (TICKS - 1)) * Math.PI;
  const r1 = 104, r2 = i % 5 === 0 ? 113 : 109;
  return { x1: r2f(120 + r1 * Math.cos(a)), y1: r2f(125 - r1 * Math.sin(a)), x2: r2f(120 + r2 * Math.cos(a)), y2: r2f(125 - r2 * Math.sin(a)) };
});

function Gauge({ skor, skorDelta, judul }: { skor: number; skorDelta: number; judul: string }) {
  const id = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const v = useMotionValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (reduce) { v.set(skor); return; }
    const c = animate(v, skor, { duration: 1.7, delay: first.current ? 0.45 : 0, ease: IN_OUT });
    first.current = false;
    return () => c.stop();
  }, [skor, reduce, v]);
  const len = useTransform(v, (x) => x / 100);
  const kx = useTransform(v, (x) => 120 + 90 * Math.cos(Math.PI - (x / 100) * Math.PI));
  const ky = useTransform(v, (x) => 125 - 90 * Math.sin(Math.PI - (x / 100) * Math.PI));
  const txt = useTransform(v, (x) => String(Math.round(x)));
  const [lit, setLit] = useState(-1);
  useMotionValueEvent(v, "change", (x) => {
    const n = x > 0.5 ? Math.round((x / 100) * (TICKS - 1)) : -1;
    setLit((p) => (p === n ? p : n));
  });
  return (
    <div className="relative mx-auto mt-0.5 w-full max-w-[290px]">
      <svg viewBox="0 0 240 136" className="block h-auto w-full overflow-visible" role="img" aria-label={`${judul} ${skor} dari 100`}>
        <defs>
          <linearGradient id={`${id}g`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" style={{ stopColor: "var(--cb-c2)" }} />
            <stop offset=".55" style={{ stopColor: "var(--cb-c1)" }} />
            <stop offset="1" style={{ stopColor: "var(--cb-c4)" }} />
          </linearGradient>
        </defs>
        <g>
          {TICK_LINES.map((t, i) => (
            <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke="var(--cb-primary)" strokeWidth={2} strokeLinecap="round" style={{ opacity: i <= lit ? 0.85 : 0.14, transition: "opacity .25s" }} />
          ))}
        </g>
        <path d={GAUGE_ARC} fill="none" stroke="var(--cb-well)" strokeWidth={16} strokeLinecap="round" />
        <motion.path d={GAUGE_ARC} fill="none" stroke={`url(#${id}g)`} strokeWidth={16} strokeLinecap="round" style={{ pathLength: len }} />
        <motion.circle r={10} cx={kx} cy={ky} fill="var(--cb-surface)" stroke="var(--cb-primary)" strokeWidth={3} />
        <motion.circle r={4} cx={kx} cy={ky} fill="var(--cb-primary)" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 grid justify-items-center gap-0.5">
        <p className="flex items-center gap-1.5">
          <motion.b className="text-[34px] font-semibold leading-none tracking-[-0.035em]">{txt}</motion.b>
          <span className={`cb-delta ${skorDelta < 0 ? "is-down" : ""}`}><ArrowUp size={12} strokeWidth={2.4} aria-hidden="true" />{skorDelta >= 0 ? "+" : MINUS}{Math.abs(skorDelta)}</span>
        </p>
        <small className="cb-faint text-xs">dari 100 poin</small>
      </div>
    </div>
  );
}

function axisNice(values: number[]) {
  const top = Math.max(...values, 1) * 1.04;
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000];
  const step = steps.find((s) => s * 4 >= top) ?? 500000;
  return step * 4;
}

// Jaring pengaman: bila server mengirim labels kosong, buat label harian
// sesuai "N hari" di judul (default 7) supaya sumbu tetap utuh.
function labelHariCadangan(judul: string) {
  const m = judul.match(/(\d+)\s*hari/i);
  const jumlah = m ? Math.min(90, Number(m[1])) : 7;
  const fmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });
  const kini = new Date();
  return Array.from({ length: jumlah }, (_, i) => {
    const d = new Date(kini);
    d.setDate(kini.getDate() - (jumlah - 1 - i));
    return fmt.format(d);
  });
}

function ChartBars({ data }: { data: CorbelHomeData }) {
  const { chart } = data;
  const labels = useMemo(
    () => (chart.labels.length ? chart.labels : labelHariCadangan(chart.judul)),
    [chart.labels, chart.judul],
  );
  const n = labels.length;
  const cur = chart.cur.length === n ? chart.cur : labels.map((_, i) => chart.cur[i] ?? 0);
  const prev = chart.prev.length === n ? chart.prev : labels.map((_, i) => chart.prev[i] ?? 0);
  // Banyak kolom (mis. 30 hari): tampilkan ±10 label saja, dihitung dari kanan (hari ini selalu tampil).
  const langkahLabel = Math.max(1, Math.ceil(n / 10));
  const tampilLabel = (i: number) => n <= 12 || (n - 1 - i) % langkahLabel === 0;
  const [shown, setShown] = useState(Math.max(0, n - 1));
  const [pinned, setPinned] = useState(Math.max(0, n - 1));
  const [entered, setEntered] = useState(false);
  const colsRef = useRef<HTMLDivElement>(null);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const reduce = useReducedMotion();
  useEffect(() => { const t = window.setTimeout(() => setEntered(true), reduce ? 0 : 1200); return () => window.clearTimeout(t); }, [reduce]);
  useEffect(() => { setShown(Math.max(0, n - 1)); setPinned(Math.max(0, n - 1)); }, [n]);

  const max = axisNice([...cur, ...prev]);
  const isFc = (i: number) => chart.forecastMulai != null && i >= chart.forecastMulai;
  const v = cur[shown] ?? 0;
  const total = cur.reduce((a, b) => a + b, 0);
  const fmtVal = chart.satuan === "rp" ? rp : num;
  const fmtAxis = chart.satuan === "rp" ? (x: number) => (x < 1000 ? `${Math.round(x)}` : rpK(x)) : num;
  const nearest = (x: number) => {
    const box = colsRef.current?.getBoundingClientRect();
    if (!box || !box.width) return shown;
    return Math.max(0, Math.min(n - 1, Math.floor(((x - box.left) / box.width) * n)));
  };
  const glide = entered ? { duration: 0.55, ease: EXPO } : { duration: 0.7, ease: EXPO, delay: 1.2 };
  const H = 238;
  // Tooltip dijepit di dalam plot: tidak pernah melewati tepi kanan/kiri panel.
  const [plotW, setPlotW] = useState(0);
  useEffect(() => {
    const el = colsRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => { if (e) setPlotW(e.contentRect.width); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const TIP_W = 148;
  const colW = plotW > 0 && n > 0 ? plotW / n : 0;
  const tipCenter = shown * colW + colW / 2;
  const tipLeft = plotW > 0 ? Math.max(0, Math.min(Math.max(0, plotW - TIP_W), tipCenter - TIP_W / 2)) : 0;

  return (
    <>
      <header className="mb-3.5 flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">{chart.judul} <InfoDot text={chart.sub} /></h2>
        <span className="cb-faint text-[12.5px] max-sm:order-3 max-sm:w-full">{fmtVal(total)} total</span>
      </header>
      <div className="relative pb-7">
        <div className="relative h-[238px] max-sm:h-[210px]">
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="relative h-0 pl-11 max-sm:pl-[38px]">
                <motion.i className="block origin-left border-t border-dashed border-[var(--cb-line-2)]" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.1, ease: EXPO, delay: 0.55 + i * 0.06 }} />
                <span className="cb-faint absolute left-0 -top-2 w-9 text-right text-[11px] max-sm:w-8">
                  <Count value={max * (1 - i / 4)} format={(x) => (x < 0.5 ? "0" : fmtAxis(x))} duration={0.9} />
                </span>
              </div>
            ))}
          </div>
          <div
            ref={colsRef}
            role="group"
            aria-label={`${chart.judul}. Gunakan tombol panah untuk membaca tiap titik.`}
            className="absolute inset-y-0 left-11 right-0 grid max-sm:left-[38px]"
            style={{ gridTemplateColumns: `repeat(${n}, minmax(0,1fr))` }}
            onPointerMove={(e) => { if (e.pointerType === "mouse") { const i = nearest(e.clientX); if (i !== shown) setShown(i); } }}
            onPointerLeave={(e) => { if (e.pointerType === "mouse") setShown(pinned); }}
            onClick={(e) => { const i = nearest(e.clientX); setPinned(i); setShown(i); }}
          >
            <motion.div
              className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex justify-center"
              style={{ width: `${100 / n}%` }}
              initial={{ x: "0%", opacity: 0 }}
              animate={{ x: `${shown * 100}%`, opacity: 1 }}
              transition={{ x: glide, opacity: { duration: 0.3, delay: entered ? 0 : 1.1 } }}
              aria-hidden="true"
            >
              <span className="relative h-full w-[min(30px,66%)] overflow-hidden rounded-full">
                <motion.span
                  className={`cb-lens absolute inset-0 rounded-full ${isFc(shown) ? "is-fc" : ""}`}
                  initial={{ y: "100%" }}
                  animate={{ y: `${fillY(v, max)}%` }}
                  transition={entered ? { duration: 0.6, ease: EXPO } : { duration: 0.8, ease: EXPO, delay: 1.2 }}
                />
              </span>
            </motion.div>
            {labels.map((m, i) => (
              <button
                key={`${m}-${i}`}
                ref={(el) => { btns.current[i] = el; }}
                type="button"
                tabIndex={i === pinned ? 0 : -1}
                aria-label={`${m}: ${fmtVal(cur[i] ?? 0)}${isFc(i) ? " (berjalan)" : ""}`}
                onFocus={() => setShown(i)}
                onBlur={() => setShown(pinned)}
                onKeyDown={(e) => {
                  const nx = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
                  if (nx < 0 || nx > n - 1) return;
                  e.preventDefault();
                  setPinned(nx); setShown(nx);
                  btns.current[nx]?.focus();
                }}
                className="group relative flex h-full justify-center rounded-[10px] focus-visible:outline-offset-[-2px]"
              >
                <span className="relative h-full w-[min(30px,66%)] overflow-hidden rounded-full">
                  <motion.span
                    className={`absolute inset-0 rounded-full ${isFc(i) ? "cb-hatch-fc" : "cb-hatch"}`}
                    initial={{ y: "100%" }}
                    animate={{ y: `${fillY(cur[i] ?? 0, max)}%` }}
                    transition={{ duration: entered ? 0.77 : 1.1, ease: EXPO, delay: (entered ? 0.05 : 0.55) + i * (entered ? 0.02 : 0.04) }}
                  />
                </span>
                <motion.span
                  className={`absolute -bottom-[25px] whitespace-nowrap text-[11px] transition-colors ${i === shown ? "font-semibold" : "cb-faint"} ${tampilLabel(i) ? "" : "invisible"} ${n > 8 ? "max-sm:hidden" : ""}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.5 + i * 0.03 }}
                >
                  {m}
                </motion.span>
              </button>
            ))}
            <motion.div
              className="cb-tip pointer-events-none absolute top-0 z-[3] rounded-xl px-3 py-2.5 text-xs"
              style={{ width: Math.max(148, Math.min(TIP_W, plotW)) }}
              initial={{ x: tipLeft, y: Math.max(-10, H * (fillY(v, max) / 100) - 110), opacity: 0, scale: 0.9 }}
              animate={{ x: tipLeft, y: Math.max(-10, H * (fillY(v, max) / 100) - 110), opacity: 1, scale: 1 }}
              transition={{ x: glide, y: glide, opacity: { duration: 0.4, delay: entered ? 0 : 1.6 }, scale: { duration: 0.5, ease: BACK, delay: entered ? 0 : 1.6 } }}
              aria-hidden="true"
            >
                <p className="mb-[7px] flex items-center justify-between gap-2 font-semibold">
                  <span>{labels[shown]}</span>
                  {isFc(shown) && <em className="rounded-[5px] bg-[rgba(142,195,234,.25)] px-1.5 py-px text-[11px] not-italic">Berjalan</em>}
                </p>
                <dl className="m-0 flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2"><dt className="min-w-0 truncate opacity-70">{chart.judul}</dt><dd className="m-0 flex-none font-semibold"><Count value={v} format={fmtVal} duration={0.6} /></dd></div>
                  {prev.some((x) => x > 0) && (
                    <div className="flex items-baseline justify-between gap-2"><dt className="min-w-0 truncate opacity-70">Periode lalu</dt><dd className="m-0 flex-none font-semibold">{fmtVal(prev[shown] ?? 0)}</dd></div>
                  )}
                </dl>
            </motion.div>
          </div>
        </div>
        <p className="sr-only" aria-live="polite">{labels[shown]}: {fmtVal(v)}.</p>
      </div>
    </>
  );
}

function Heatmap({ data }: { data: CorbelHomeData }) {
  const { hariLabel, grid } = data.heat;
  const max = Math.max(...grid.flat(), 1);
  const level = (v: number) => (v <= 0 ? 0 : Math.max(1, Math.ceil((v / max) * 4)));
  const [hot, setHot] = useState<{ r: number; c: number; x: number; y: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => { first.current = false; }, []);
  const labelsBaris = ["00\u201308", "08\u201312", "12\u201316", "16\u201324"];
  const show = (r: number, c: number, el: HTMLElement) => {
    const card = cardRef.current?.getBoundingClientRect();
    const rc = el.getBoundingClientRect();
    if (!card) return;
    setHot({ r, c, x: rc.left - card.left + rc.width / 2, y: rc.top - card.top });
  };
  return (
    <div ref={cardRef} className="relative">
      <header className="mb-3.5 flex min-h-8 items-center gap-2.5">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">{data.heat.judul || "Aktivitas menurut waktu"} <InfoDot text="Jumlah transaksi 7 hari terakhir menurut hari dan paruh hari (WIB)." /></h2>
        <div className="cb-faint ml-auto flex items-center gap-1 text-[11px]" aria-hidden="true">
          <span className="mx-[3px]">0</span>
          {[0, 1, 2, 3, 4].map((l) => <i key={l} className="h-3.5 w-3.5 rounded" style={{ background: `var(--cb-heat-${l})` }} />)}
          <span className="mx-[3px]">{max}</span>
        </div>
      </header>
      <div className="cb-heat-grid" role="img" aria-label="Peta aktivitas transaksi 7 hari terakhir" onPointerLeave={() => setHot(null)}>
        <span />
        {hariLabel.map((d, i) => <span key={`${d}-${i}`} className="cb-faint text-center text-[11px]">{d}</span>)}
        {grid.map((row, r) => (
          <div key={r} className="contents">
            <span className="cb-faint whitespace-nowrap text-[11px]">{labelsBaris[r]}</span>
            {row.map((v, c) => {
              const dist = Math.hypot(r - 1.5, c - 3);
              return (
                <span key={c} className="cb-heat-cell" onPointerEnter={(e) => show(r, c, e.currentTarget)}>
                  <motion.i
                    className="block h-full rounded-[7px]"
                    style={{ background: `var(--cb-heat-${level(v)})`, boxShadow: hot && hot.r === r && hot.c === c ? "0 0 0 2px var(--cb-surface), 0 0 0 3.5px var(--cb-primary)" : undefined, transition: "background-color .35s, box-shadow .2s" }}
                    initial={first.current ? { scale: 0.3, opacity: 0 } : { scale: 0.55, opacity: 0.4 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={first.current ? { duration: 0.7, ease: BACK, delay: 0.6 + (r * 7 + c) * 0.027 } : { duration: 0.6, ease: BACK, delay: 0.1 + dist * 0.06 }}
                  />
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <AnimatePresence>
        {hot && (
          <motion.div
            className="cb-tip pointer-events-none absolute left-0 top-0 z-[3] grid gap-px whitespace-nowrap rounded-[10px] px-[11px] py-[7px] text-xs"
            initial={{ opacity: 0, scale: 0.94, x: hot.x, y: hot.y - 52 }}
            animate={{ opacity: 1, scale: 1, x: hot.x, y: hot.y - 52 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ x: { duration: 0.35, ease: [0.22, 1, 0.36, 1] }, y: { duration: 0.35, ease: [0.22, 1, 0.36, 1] }, default: { duration: 0.25, ease: BACK } }}
            style={{ translateX: "-50%" }}
            aria-hidden="true"
          >
            <b className="font-semibold">{num(grid[hot.r]?.[hot.c] ?? 0)} transaksi</b>
            <span className="opacity-70">{hariLabel[hot.c]}, {labelsBaris[hot.r]} WIB</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DonutPanel({ data }: { data: CorbelHomeData }) {
  const d = data.donut;
  const parts = d.parts.length ? d.parts : [{ label: "Belum ada data", value: 0 }];
  const total = d.total > 0 ? d.total : parts.reduce((s, p) => s + p.value, 0) || 1;
  const [focus, setFocus] = useState(-1);
  const first = useRef(true);
  useEffect(() => { first.current = false; }, []);
  let acc = 0;
  const segs = parts.map((p) => { const s = { start: acc, len: (p.value / total) * 100 }; acc += s.len; return s; });
  const big = parts.reduce((b, p, j) => (p.value > (parts[b]?.value ?? 0) ? j : b), 0);
  const k = focus < 0 ? big : focus;
  const p = parts[k];
  const fmt = d.satuan === "rp" ? rp : num;
  // Warna ruas: token pastel Corbel (terang di kedua tema), track terang saat gelap.
  const ringColors = ["#7dd3a8", "#f2c94c", "#f2994a", "#7fb8e8", "#c9a7eb"];
  return (
    <Land i={4} className="cb-pane cb-donut-panel cb-span-5 col-span-12 min-w-0 p-5 max-sm:p-4" label={d.judul}>
      <header className="mb-3.5 flex min-h-8 items-center gap-2">
        <h2 className="flex min-w-0 items-center gap-1.5 text-[15px] font-semibold leading-tight">
          <span className="min-w-0 truncate">{d.judul}</span>
          <InfoDot text="Komposisi periode ini. Arahkan kursor ke ruas atau legenda untuk menyorot bagian." />
        </h2>
      </header>
      <div className="cb-donut-body">
        <div className="cb-donut-ring">
          <svg viewBox="0 0 160 160" className="block h-full w-full overflow-visible" role="img" aria-label={`${d.judul} berdasarkan bagian`}>
            <circle cx="80" cy="80" r="62" fill="none" stroke="var(--cb-well)" strokeWidth={20} />
            {segs.map((s, i) => (
              <motion.circle
                key={i}
                cx="80" cy="80" r="62" fill="none" strokeWidth={20}
                stroke={ringColors[i % ringColors.length]}
                className="cursor-pointer"
                onPointerEnter={() => setFocus(i)}
                onPointerLeave={() => setFocus(-1)}
                initial={{ pathLength: 0, rotate: -90 }}
                animate={{ pathLength: Math.max(0, s.len - GAP) / 100, rotate: -90 + (s.start + GAP / 2) * 3.6, opacity: focus < 0 || focus === i ? 1 : 0.32, scale: focus === i ? 1.06 : 1 }}
                transition={{ pathLength: { duration: first.current ? 1.1 : 0.9, ease: IN_OUT, delay: first.current ? 0.7 + i * 0.18 : 0.1 }, rotate: { duration: first.current ? 1.1 : 0.9, ease: IN_OUT, delay: first.current ? 0.7 + i * 0.18 : 0.1 }, default: { duration: 0.45, ease: [0.22, 1, 0.36, 1] } }}
                style={{ originX: "50%", originY: "50%" }}
              />
            ))}
          </svg>
          <div className="cb-donut-center pointer-events-none">
            <b className="text-[22px] font-semibold leading-[1.1] tracking-[-0.03em]"><Count value={p ? (p.value / total) * 100 : 0} format={(x) => `${Math.round(x)}%`} duration={0.6} /></b>
            <small className="cb-donut-center-label cb-faint">{p?.label}</small>
          </div>
        </div>
        <div className="cb-donut-summary">
          <p className="text-[26px] font-semibold leading-[1.1] tracking-[-0.025em]"><Count value={total} format={fmt} duration={1.3} delay={first.current ? 0.8 : 0.1} /></p>
          <p className="cb-faint mt-1.5 flex flex-wrap items-center gap-1.5 text-[12.5px]">vs periode lalu <Delta v={d.delta} /></p>
          <ul className="cb-donut-legend m-0 mt-3.5 list-none gap-0.5 p-0">
            {parts.map((part, i) => (
              <li key={i}>
                <button
                  type="button"
                  aria-pressed={focus === i}
                  aria-label={`${part.label}: ${fmt(part.value)} (${Math.round((part.value / total) * 100)}%)`}
                  onPointerEnter={() => setFocus(i)}
                  onPointerLeave={() => setFocus(-1)}
                  onFocus={() => setFocus(i)}
                  onBlur={() => setFocus(-1)}
                  onClick={() => setFocus((f) => (f === i ? -1 : i))}
                  className={`cb-donut-row -ml-2 flex w-full items-center gap-[9px] rounded-[9px] px-2 py-1.5 transition-[background-color,opacity] duration-200 hover:bg-[var(--cb-well)] ${focus >= 0 && focus !== i ? "opacity-40" : ""}`}
                >
                  <i className="h-2.5 w-2.5 flex-none rounded-[3px]" style={{ background: ringColors[i % ringColors.length] }} />
                  <motion.span key={`${part.label}-${i}`} className="cb-muted min-w-0 flex-1 truncate text-left text-[12.5px]" initial={first.current ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.1 + i * 0.05 }}>{part.label}</motion.span>
                  <b className="flex-none text-[12.5px] font-semibold"><Count value={part.value} format={fmt} duration={1.1} delay={first.current ? 0.8 : 0.1} /></b>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Land>
  );
}

function DaftarPanel({ data }: { data: CorbelHomeData }) {
  const [exported, setExported] = useState(false);
  const doExport = () => {
    const rows: (string | number)[][] = [
      [data.storeName, `Beranda ${data.sub} ${DASH} ${data.daftarJudul}`], [],
      ["Indikator", "Nilai"],
      ...data.kpis.map((k) => [k.label, k.format === "rp" ? rp(k.value) : k.value]),
    ];
    const csv = rows.map((row) => row.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c))).join(",")).join("\n");
    try {
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url; a.download = `pondok-${data.peran.toLowerCase()}-beranda.csv`; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { /* unduhan mungkin diblokir pratinjau */ }
    setExported(true);
    window.setTimeout(() => setExported(false), 1600);
  };
  if (!data.daftar.length) return null;
  return (
    <Land i={5} className="cb-pane col-span-12 p-5 max-sm:p-4" label={data.daftarJudul}>
      <header className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold">{data.daftarJudul}</h2>
        <button type="button" className="cb-btn cb-btn-sm" onClick={doExport}>
          <motion.span key={String(exported)} initial={{ scale: 0.72 }} animate={{ scale: 1 }} transition={{ duration: 0.55, ease: BACK }} className="inline-flex">
            {exported ? <Check size={15} strokeWidth={2.6} aria-hidden="true" /> : <Download size={15} aria-hidden="true" />}
          </motion.span>
          {data.eksporLabel}
        </button>
      </header>
      <ul className="m-0 grid list-none gap-0 p-0">
        {data.daftar.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-3 border-t border-[var(--cb-line)] py-2.5 first:border-t-0">
            <span className="min-w-0"><b className="block truncate font-semibold">{d.judul}</b><small className="cb-faint block truncate text-xs">{d.sub}</small></span>
            {d.kanan ? <span className="cb-muted flex-none text-[12.5px] font-semibold">{d.kanan}</span> : null}
          </li>
        ))}
      </ul>
    </Land>
  );
}

export default function CorbelHome({ data, children }: { data: CorbelHomeData; children?: ReactNode }) {
  const sparkVals = useMemo(() => {
    const cur = data.chart.cur;
    return cur.length >= 3 ? cur.slice(-6) : [data.kpis[0]?.value ?? 0, data.kpis[1]?.value ?? 0, data.kpis[2]?.value ?? 0];
  }, [data.chart.cur, data.kpis]);
  const barVals = useMemo(() => {
    const cur = data.chart.cur;
    return cur.length >= 3 ? cur.slice(-3) : [1, 2, 3];
  }, [data.chart.cur]);

  return (
    <div className="flex flex-col gap-4">
      <div className="mb-1 flex min-h-12 flex-wrap items-center gap-x-[clamp(20px,2.4vw,36px)] gap-y-3 max-md:mb-4">
        <RiseTitle key={data.judul} text={data.judul} />
        <p className="cb-faint hidden items-center gap-1.5 text-[12.5px] md:flex"><Clock size={15} aria-hidden="true" />{data.labelPeriode}, {data.scopeLabel}</p>
        <div className="ml-auto inline-flex h-[34px] items-center gap-[7px] rounded-full bg-[var(--cb-mint)] pl-3 pr-[13px] text-[13.5px] font-semibold text-[#14202a] [.cb[data-palette=mono][data-theme=dark]_&]:bg-[var(--cb-glass-2)] [.cb[data-palette=mono][data-theme=dark]_&]:text-[var(--cb-text)] [.cb[data-palette=mono]:not([data-theme=dark])_&]:shadow-[inset_0_0_0_1px_var(--cb-line)]" title={`${data.liveLabel} sekarang`}>
          <span className="cb-ping relative h-[7px] w-[7px] rounded-full bg-current" aria-hidden="true" />
          {data.liveFormat === "rp" ? <span className="font-semibold">{rp(data.liveValue)}</span> : <Odometer value={data.liveValue} />}
          <span className="sr-only">{data.liveLabel}: {data.liveFormat === "rp" ? rp(data.liveValue) : num(data.liveValue)}</span>
          <span className="font-medium max-md:hidden">{data.liveLabel}</span>
        </div>
      </div>

      <div className="cb-home-wrap @container" role="tabpanel" aria-label={data.judul}>
        <div className="cb-home-bento">
          <section aria-label="Indikator kunci" className="cb-kpi-row col-span-12">
            {data.kpis.map((kpi, i) => (
              <KpiTile key={kpi.id} i={i} kpi={kpi} spark={sparkVals} bars={barVals} />
            ))}
          </section>

          <Land i={1} className="cb-ocean cb-span-4 col-span-12 flex min-w-0 flex-col p-5 max-sm:p-4 @[700px]:grid @[700px]:grid-cols-2 @[700px]:items-center @[700px]:gap-x-6 @[960px]:flex" label={data.gauge.judul}>
            <header className="mb-3.5 flex min-h-8 items-center @[700px]:col-span-2"><h2 className="flex items-center gap-1.5 text-[15px] font-semibold">{data.gauge.judul} <InfoDot text={"Skor ringkasan 0\u2013100 dari antrean dan risiko periode ini."} /></h2></header>
            <Gauge skor={data.gauge.skor} skorDelta={data.gauge.skorDelta} judul={data.gauge.judul} />
            <div className="flex flex-col @[960px]:contents">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div key={data.gauge.catatanJudul} className="mt-4 grid gap-1" aria-live="polite" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.2 } }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
                  <h3 className="text-sm font-semibold">{data.gauge.catatanJudul}</h3>
                  <p className="cb-muted text-[12.5px]">{data.gauge.catatan}</p>
                </motion.div>
              </AnimatePresence>
              <Link href={data.gauge.aksiHref} className="mt-auto inline-flex items-center gap-1.5 self-start pt-3.5 text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current">
                {data.gauge.aksiLabel} <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </Land>

          <Land i={2} className="cb-pane cb-span-8 col-span-12 min-w-0 p-5 max-sm:p-4" label={data.chart.judul}>
            <ChartBars data={data} />
          </Land>

          <Land i={3} className="cb-pane cb-span-7 col-span-12 min-w-0 p-5 max-sm:p-4" label="Aktivitas menurut waktu">
            <Heatmap data={data} />
          </Land>

          <DonutPanel data={data} />

          <DaftarPanel data={data} />
        </div>
      </div>

      {children}
    </div>
  );
}