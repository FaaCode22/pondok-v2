"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeftRight,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  FileCheck2,
  FileText,
  GraduationCap,
  KeyRound,
  LayoutGrid,
  Lock,
  LogOut,
  Moon,
  MoreHorizontal,
  Search,
  Settings,
  Sun,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { CORBEL_STYLE, type CorbelPalette, type CorbelTheme } from "@/components/ui/corbel-sales-dashboard";

export interface CorbelShellLink {
  href: string;
  label: string;
  icon: string;
  badge?: number;
}

const IKON: Record<string, LucideIcon> = {
  beranda: LayoutGrid,
  santri: Users,
  izin: FileCheck2,
  ujian: CalendarDays,
  pengguna: GraduationCap,
  uang: Wallet,
  transaksi: ArrowLeftRight,
  notif: Bell,
  setuju: FileCheck2,
  laporan: FileText,
  akun: KeyRound,
};

const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const BACK: [number, number, number, number] = [0.22, 1, 0.36, 1];
const PALETTES: { id: CorbelPalette; label: string; sw: string[] }[] = [
  { id: "mono", label: "Mono", sw: ["#121212", "#ffffff", "#e2e2de", "#a6a6a1"] },
  { id: "pastel", label: "Pastel", sw: ["#a9d2f1", "#a7e1ca", "#f1e08f", "#f6b4a3"] },
  { id: "ocean", label: "Ocean", sw: ["#173f5f", "#9fcbef", "#9fdce0", "#8fc6d6"] },
  { id: "sage", label: "Sage", sw: ["#234a3a", "#bfe0c4", "#ece2a8", "#e9c9a7"] },
];

function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4.5 3.5h15v4.2h-4.6v4.4h-4.4v4.4H6.6v4h-2.1z" fill="currentColor" />
    </svg>
  );
}

function inisial(nama: string) {
  return nama.replace(/&/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join("") || "PM";
}

function isActive(pathname: string, href: string, index: number) {
  const base = href.split("#")[0];
  if (href.includes("#")) return false;
  if (index === 0) return pathname === base;
  return pathname === base || pathname.startsWith(base + "/");
}

function promptUntuk(pathname: string, links: CorbelShellLink[]) {
  const found = links.find((l, i) => isActive(pathname, l.href, i));
  if (!found) return "Cari menu atau halaman pondok.";
  const label = found.label.toLowerCase();
  if (label.includes("beranda") || label.includes("anak")) return "Tampilkan ringkasan hari ini.";
  if (label.includes("santri")) return "Kelola dan cari data santri.";
  if (label.includes("izin") || label.includes("persetujuan")) return "Tinjau pengajuan dan status izin.";
  if (label.includes("ujian")) return "Lihat jadwal pekan ujian pondok.";
  if (label.includes("pengguna")) return "Kelola akun dan hak akses pengguna.";
  if (label.includes("uang") || label.includes("keuangan")) return "Pantau saldo dan arus uang saku.";
  if (label.includes("transaksi")) return "Filter dan periksa riwayat transaksi.";
  if (label.includes("notifikasi")) return "Baca pemberitahuan terbaru.";
  return `Buka ${found.label}.`;
}

export default function CorbelShell({
  roleLabel,
  userName,
  links,
  mobileLinks,
  mobileBellHref,
  mobileBellBadge = 0,
  logoutAction,
  children,
}: {
  roleLabel: string;
  userName?: string;
  links: CorbelShellLink[];
  mobileLinks?: CorbelShellLink[];
  mobileBellHref?: string;
  mobileBellBadge?: number;
  logoutAction: () => Promise<void>;
  children: ReactNode;
}) {
  const pathname = usePathname() || "";
  const router = useRouter();
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const [theme, setTheme] = useState<CorbelTheme>("light");
  const [palette, setPalette] = useState<CorbelPalette>("sage");
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    try {
      const t = localStorage.getItem("pondok-corbel-theme");
      const p = localStorage.getItem("pondok-corbel-palette");
      if (t === "dark" || t === "light") setTheme(t);
      if (p === "mono" || p === "pastel" || p === "ocean" || p === "sage") setPalette(p);
    } catch { /* penyimpanan lokal tidak tersedia */ }
  }, []);

  useEffect(() => { setMoreOpen(false); setSearchOpen(false); mainRef.current?.scrollTo({ top: 0 }); }, [pathname]);

  const setThemeTo = (next: CorbelTheme, btn?: HTMLElement | null) => {
    if (next === theme) return;
    try { localStorage.setItem("pondok-corbel-theme", next); } catch { /* abaikan */ }
    const flip = () => { if (rootRef.current) rootRef.current.dataset.theme = next; setTheme(next); };
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
    if (!doc.startViewTransition || reduce || !btn) { flip(); return; }
    const r = btn.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const end = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    doc.startViewTransition(flip).ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
        { duration: 620, easing: "cubic-bezier(.65,0,.35,1)", pseudoElement: "::view-transition-new(root)" },
      );
    }).catch(() => { /* efek hanya dekorasi */ });
  };

  const setPaletteTo = (p: CorbelPalette) => {
    setPalette(p);
    try { localStorage.setItem("pondok-corbel-palette", p); } catch { /* abaikan */ }
  };

  const toggleTheme = (btn: HTMLElement) => setThemeTo(theme === "dark" ? "light" : "dark", btn);

  const bottomLinks = mobileLinks || [...links.slice(0, 3), { href: "/akun", label: "Akun", icon: "akun" }];
  const allSearch = [...links, { href: "/akun", label: "Ubah password", icon: "akun" }];
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const results = allSearch.filter((item) => terms.every((t) => `${item.label} ${item.href}`.toLowerCase().includes(t)));

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const first = results[0];
    if (first) { setSearchOpen(false); router.push(first.href); }
  };

  const totalBadge = links.reduce((s, l) => s + (l.badge ?? 0), 0) + mobileBellBadge;

  return (
    <MotionConfig reducedMotion="user">
      <div ref={rootRef} data-theme={theme} data-palette={palette} className="cb cb-pondok-shell relative isolate w-full min-w-0 overflow-x-clip lg:h-[100dvh] lg:overflow-hidden">
        <style dangerouslySetInnerHTML={{ __html: CORBEL_STYLE }} />
        <div className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden lg:absolute" aria-hidden="true"><i /><i /><i /></div>

        <div className="relative mx-auto flex w-full max-w-[100rem] flex-col lg:h-full">
          {/* dock kiri (lg+) / bar bawah (mobile) â€” link nyata */}
          <div className="fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 flex justify-center lg:absolute lg:inset-x-auto lg:bottom-0 lg:left-5 lg:top-0 lg:items-center">
            <motion.nav
              aria-label="Menu pondok"
              className="relative flex gap-1 rounded-full bg-[var(--cb-dock)] p-1.5 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-18px_rgba(10,20,30,.5)] lg:flex-col lg:p-2 [.cb[data-theme=dark]_&]:shadow-[inset_0_0_0_1px_var(--cb-line),0_20px_40px_-18px_rgba(0,0,0,.6)] [.cb[data-theme=dark]_&]:backdrop-blur-[18px]"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, ease: EXPO, delay: 0.1 }}
            >
              <Link href={links[0]?.href ?? "/"} aria-label="Beranda pondok" className="cb-dock-btn lg:hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/logoo.png" alt="" className="h-[22px] w-[22px] rounded-full object-cover" />
              </Link>
              {bottomLinks.map((l, i) => {
                const Icon = IKON[l.icon] ?? LayoutGrid;
                const aktif = isActive(pathname, l.href, i);
                return (
                  <Link
                    key={l.href + l.label}
                    href={l.href}
                    aria-label={l.badge ? `${l.label}, ${l.badge} menunggu` : l.label}
                    aria-current={aktif ? "page" : undefined}
                    className="cb-dock-btn lg:hidden"
                  >
                    <Icon size={18} aria-hidden="true" />
                    {l.badge ? <span className="absolute right-px top-0.5 h-[18px] min-w-[18px] rounded-full bg-[var(--cb-coral)] px-[5px] text-center text-[11px] font-bold leading-[18px] text-[#14202a]">{l.badge}</span> : null}
                    <span className="cb-tipr">{l.label}</span>
                  </Link>
                );
              })}
              <span className="mx-1 my-2.5 w-px bg-white/15 lg:hidden" aria-hidden="true" />

              <span className="hidden lg:contents">
                {links.map((l, i) => {
                  const Icon = IKON[l.icon] ?? LayoutGrid;
                  const aktif = isActive(pathname, l.href, i);
                  return (
                    <Link
                      key={l.href + l.label}
                      href={l.href}
                      aria-label={l.badge ? `${l.label}, ${l.badge} menunggu` : l.label}
                      aria-current={aktif ? "page" : undefined}
                      className="cb-dock-btn"
                    >
                      <Icon size={18} aria-hidden="true" />
                      {l.badge ? <span className="absolute right-px top-0.5 h-[18px] min-w-[18px] rounded-full bg-[var(--cb-coral)] px-[5px] text-center text-[11px] font-bold leading-[18px] text-[#14202a]">{l.badge}</span> : null}
                      <span className="cb-tipr">{l.label}</span>
                    </Link>
                  );
                })}
              </span>

              <span className="mx-1 my-2.5 w-px bg-white/15 lg:mx-2.5 lg:my-1 lg:h-px lg:w-auto" aria-hidden="true" />

              <button type="button" onClick={() => setSearchOpen(true)} aria-label="Cari menu" className="cb-dock-btn">
                <Search size={18} aria-hidden="true" />
                <span className="cb-tipr">Cari</span>
              </button>

              {mobileBellHref && (
                <Link href={mobileBellHref} aria-label={mobileBellBadge > 0 ? `Notifikasi, ${mobileBellBadge} belum dibaca` : "Notifikasi"} aria-current={isActive(pathname, mobileBellHref, 99) ? "page" : undefined} className="cb-dock-btn lg:hidden">
                  <Bell size={18} aria-hidden="true" />
                  {mobileBellBadge > 0 && <span className="absolute right-[11px] top-[10px] h-2 w-2 rounded-full bg-[var(--cb-down)] shadow-[0_0_0_2px_var(--cb-dock)]" aria-hidden="true" />}
                  <span className="cb-tipr">Notifikasi</span>
                </Link>
              )}

              <Link href="/akun" aria-label="Ubah password" aria-current={pathname.startsWith("/akun") ? "page" : undefined} className="cb-dock-btn">
                <KeyRound size={18} aria-hidden="true" />
                <span className="cb-tipr">Akun</span>
              </Link>

              <button type="button" onClick={(e) => toggleTheme(e.currentTarget)} aria-label={theme === "dark" ? "Mode terang" : "Mode gelap"} className="cb-dock-btn">
                <motion.span key={theme} className="inline-flex" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45, ease: BACK }}>
                  {theme === "dark" ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
                </motion.span>
                <span className="cb-tipr">Tema</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMoreOpen((o) => !o)}
                  aria-expanded={moreOpen}
                  aria-controls={moreOpen ? "cb-pondok-more" : undefined}
                  aria-label="Warna tampilan"
                  className="cb-dock-btn"
                >
                  <Settings size={18} aria-hidden="true" />
                  <span className="cb-tipr">Warna</span>
                </button>
                <AnimatePresence>
                  {moreOpen && (
                    <motion.div
                      id="cb-pondok-more"
                      role="dialog"
                      aria-label="Warna tampilan"
                      className="cb-float absolute bottom-[calc(100%+10px)] left-1/2 w-[min(300px,calc(100vw-24px))] -translate-x-1/2 rounded-[20px] p-3 text-[var(--cb-text)] lg:bottom-auto lg:left-[calc(100%+14px)] lg:top-1/2 lg:-translate-y-1/2 lg:translate-x-0"
                      initial={{ opacity: 0, scale: 0.95, y: 8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.97, y: 4, transition: { duration: 0.15 } }}
                      transition={{ duration: 0.35, ease: BACK }}
                    >
                      <p className="px-1 pb-2 text-sm font-bold">Warna tampilan</p>
                      <div role="radiogroup" aria-label="Palet warna" className="grid grid-cols-2 gap-2">
                        {PALETTES.map((p) => {
                          const on = p.id === palette;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              role="radio"
                              aria-checked={on}
                              onClick={() => setPaletteTo(p.id)}
                              className={`relative flex items-center gap-2 rounded-[12px] p-2 pr-2.5 text-[13px] font-semibold transition-[background-color,box-shadow] duration-300 ${on ? "bg-[var(--cb-glass-3)] shadow-[inset_0_0_0_1.5px_var(--cb-text)]" : "bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] hover:bg-[var(--cb-glass-3)]"}`}
                            >
                              <span aria-hidden="true" className="grid h-7 w-7 flex-none grid-cols-2 overflow-hidden rounded-[8px] shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]">
                                {p.sw.map((c) => <i key={c} style={{ background: c }} />)}
                              </span>
                              {p.label}
                              {on && <Check size={14} strokeWidth={3} className="ml-auto" aria-hidden="true" />}
                            </button>
                          );
                        })}
                      </div>
                      <p className="cb-faint px-1 pt-2 text-xs">Berlaku langsung di perangkat ini.</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <form action={logoutAction} style={{ margin: 0 }}>
                <button type="submit" aria-label="Keluar" className="cb-dock-btn">
                  <LogOut size={18} aria-hidden="true" />
                  <span className="cb-tipr">Keluar</span>
                </button>
              </form>
            </motion.nav>
          </div>

          {/* top bar */}
          <motion.header
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 px-4 pb-3 pt-4 sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:gap-5 lg:pb-5 lg:pl-[104px] lg:pr-7 lg:pt-[22px]"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EXPO }}
          >
            <Link href={links[0]?.href ?? "/"} className="inline-flex min-w-0 items-center gap-2.5 rounded-[14px] text-left" aria-label="Pondok Mabar">
              <span className="inline-flex h-11 w-11 flex-none items-center justify-center overflow-hidden rounded-full bg-[var(--cb-glass-3)] shadow-[inset_0_0_0_1px_var(--cb-rim)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/logoo.png" alt="Logo Pondok Mabar" width={44} height={44} style={{ width: 44, height: 44, objectFit: "contain", display: "block" }} />
              </span>
              <span className="inline-grid min-w-0 leading-[1.2]">
                <b className="truncate text-[17px] font-bold tracking-[-0.02em] max-md:text-[15px]">Pondok Mabar</b>
                <small className="cb-muted whitespace-nowrap text-xs max-lg:hidden">{roleLabel}</small>
              </span>
            </Link>

            <button type="button" onClick={() => setSearchOpen(true)} className="cb-well hidden h-11 min-w-0 items-center gap-2.5 rounded-full px-4 text-left shadow-[inset_0_0_0_1px_var(--cb-line-2)] lg:col-start-2 lg:justify-self-center lg:flex lg:w-[min(440px,42vw)]" aria-label="Cari menu">
              <span className="h-5 w-5 flex-none rounded-full bg-[var(--cb-primary)]" aria-hidden="true" />
              <span key={pathname} className="cb-muted min-w-0 flex-1 truncate text-[13.5px] font-medium">{promptUntuk(pathname, links)}</span>
              <Search size={16} className="cb-faint flex-none" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2.5 justify-self-end">
              {totalBadge > 0 && (
                <span className="cb-muted hidden items-center gap-1.5 rounded-full bg-[var(--cb-glass-2)] px-3 py-1.5 text-[12.5px] font-semibold shadow-[inset_0_0_0_1px_var(--cb-line)] md:inline-flex">
                  <span className="h-2 w-2 rounded-full bg-[var(--cb-down)]" aria-hidden="true" />
                  {totalBadge} menunggu
                </span>
              )}
              {userName && (
                <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--cb-glass-2)] p-0.5 shadow-[inset_0_0_0_1px_var(--cb-rim)]" title={`${userName} â€” ${roleLabel}`}>
                  <span className="cb-av" style={{ width: 38, height: 38, fontSize: 12, ["--h" as string]: "150", ["--cb-sat" as string]: "1" }} aria-hidden="true">{inisial(userName)}</span>
                  <span className="sr-only">Masuk sebagai {userName}, {roleLabel}</span>
                </span>
              )}
            </div>
          </motion.header>

          <main ref={mainRef} className="cb-scroll cb-pondok-main min-w-0 flex-1 px-4 pb-[120px] sm:px-6 lg:overflow-y-auto lg:pb-10 lg:pl-[104px] lg:pr-7">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={pathname} exit={{ opacity: 0, y: -8, transition: { duration: 0.2 } }}>
                {children}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        <AnimatePresence>
          {searchOpen && (
            <>
              <motion.button
                type="button"
                tabIndex={-1}
                aria-label="Tutup pencarian"
                onClick={() => setSearchOpen(false)}
                className="fixed inset-0 z-[60] cursor-default bg-[rgba(10,16,20,.32)] backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
              <motion.div
                className="cb-float cb-scroll fixed inset-x-3 top-[max(12px,env(safe-area-inset-top))] z-[61] mx-auto max-h-[calc(100dvh-110px)] max-w-[560px] overflow-y-auto rounded-[24px] p-3 text-[var(--cb-text)]"
                initial={{ opacity: 0, y: -16, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.98, transition: { duration: 0.16 } }}
                transition={{ duration: 0.35, ease: BACK }}
                role="dialog"
                aria-modal="true"
                aria-label="Navigasi cepat"
              >
                <form onSubmit={submitSearch} className="flex items-center gap-2">
                  <label className="relative min-w-0 flex-1">
                    <span className="sr-only">Cari halaman</span>
                    <Search size={16} className="cb-faint pointer-events-none absolute left-[13px] top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input autoFocus className="cb-input rounded-full pl-9" placeholder="Cari menu atau halaman..." value={query} onChange={(e) => setQuery(e.target.value)} />
                  </label>
                  <button type="button" onClick={() => setSearchOpen(false)} aria-label="Tutup" className="cb-muted grid h-9 w-9 flex-none place-items-center rounded-full hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]">
                    <X size={18} aria-hidden="true" />
                  </button>
                </form>
                <ul className="m-0 mt-2 grid list-none gap-0.5 p-0">
                  {results.map((item) => {
                    const Icon = IKON[item.icon] ?? LayoutGrid;
                    return (
                      <li key={item.href + item.label}>
                        <Link
                          href={item.href}
                          onClick={() => setSearchOpen(false)}
                          className="flex h-11 items-center gap-3 rounded-[14px] px-3 text-left text-[14px] font-semibold transition-colors hover:bg-[var(--cb-well)]"
                        >
                          <Icon size={18} aria-hidden="true" className="cb-muted" />
                          <span className="min-w-0 flex-1 truncate">{item.label}</span>
                          <span className="cb-faint text-xs">{item.href}</span>
                          {item.badge ? <span className="rounded-full bg-[var(--cb-coral)] px-2 py-0.5 text-[11px] font-bold text-[#14202a]">{item.badge}</span> : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                {results.length === 0 && <p className="cb-muted px-3 py-6 text-center text-sm" role="status">Menu tidak ditemukan.</p>}
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
