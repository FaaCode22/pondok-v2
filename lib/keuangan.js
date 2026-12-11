// Pengolahan laporan keuangan (dipakai halaman laporan dan ekspor CSV)
import { prisma } from "./db";
import { awalHariWIB, akhirHariWIB, bagianWIB } from "./time";

const HARI = 86400000;

export function rentangDefault() {
  const sampai = bagianWIB().ymd;
  const dari = bagianWIB(new Date(Date.now() - 29 * HARI)).ymd;
  return { dari, sampai };
}

// Validasi rentang dari query string; maksimal 366 hari agar query tetap ringan
export function bacaRentang(sp) {
  const def = rentangDefault();
  let dari = /^\d{4}-\d{2}-\d{2}$/.test(sp?.dari || "") ? sp.dari : def.dari;
  let sampai = /^\d{4}-\d{2}-\d{2}$/.test(sp?.sampai || "") ? sp.sampai : def.sampai;
  let a = awalHariWIB(dari), b = akhirHariWIB(sampai);
  if (!a || !b) { dari = def.dari; sampai = def.sampai; a = awalHariWIB(dari); b = akhirHariWIB(sampai); }
  if (b < a) { [dari, sampai] = [sampai, dari]; [a, b] = [awalHariWIB(dari), akhirHariWIB(sampai)]; }
  if (b - a > 366 * HARI) { a = new Date(b.getTime() - 366 * HARI); dari = bagianWIB(a).ymd; }
  return { dari, sampai, awal: a, akhir: b };
}

export async function ambilTransaksi(awal, akhir) {
  return prisma.transaksi.findMany({
    where: { createdAt: { gte: awal, lte: akhir } },
    include: { santri: { select: { nis: true, nama: true, kelas: true, gender: true } }, petugas: { select: { nama: true } } },
    orderBy: { createdAt: "asc" },
  });
}

export function ringkas(transaksi) {
  let topup = 0, ambil = 0;
  const perHari = new Map();
  const perSantri = new Map();
  for (const t of transaksi) {
    const isTopup = t.jenis === "TOPUP";
    if (isTopup) topup += t.jumlah; else ambil += t.jumlah;

    const h = bagianWIB(t.createdAt).ymd;
    const dh = perHari.get(h) || { tanggal: h, topup: 0, ambil: 0, jumlahTransaksi: 0 };
    dh[isTopup ? "topup" : "ambil"] += t.jumlah; dh.jumlahTransaksi++;
    perHari.set(h, dh);

    const sn = t.santri || {};
    const ds = perSantri.get(t.santriId) || { nis: sn.nis || `#${t.santriId}`, nama: sn.nama || `Santri #${t.santriId}`, kelas: sn.kelas || "-", topup: 0, ambil: 0 };
    ds[isTopup ? "topup" : "ambil"] += t.jumlah;
    perSantri.set(t.santriId, ds);
  }
  return {
    topup, ambil,
    perHari: [...perHari.values()].sort((x, y) => (x.tanggal < y.tanggal ? 1 : -1)),
    perSantri: [...perSantri.values()].sort((x, y) => y.ambil - x.ambil),
  };
}

export const csvSel = (v) => {
  const s = String(v ?? "");
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// ---------- Filter rentang waktu cepat (halaman Transaksi bendahara) ----------
export const PRESET = [
  ["hari-ini", "Hari ini"],
  ["kemarin", "Kemarin"],
  ["7-hari", "7 hari terakhir"],
  ["30-hari", "30 hari terakhir"],
  ["rentang", "Rentang tanggal"],
];

// Mengembalikan { preset, dari, sampai, awal, akhir } dalam WIB.
// 7 hari terakhir = hari ini dan 6 hari sebelumnya; 30 hari terakhir = hari ini dan 29 hari sebelumnya.
export function bacaPreset(sp) {
  const ymdLalu = (n) => bagianWIB(new Date(Date.now() - n * HARI)).ymd;
  let preset = PRESET.some(([k]) => k === sp?.preset) ? sp.preset : "hari-ini";
  let dari, sampai;
  if (preset === "hari-ini") { dari = sampai = ymdLalu(0); }
  else if (preset === "kemarin") { dari = sampai = ymdLalu(1); }
  else if (preset === "7-hari") { dari = ymdLalu(6); sampai = ymdLalu(0); }
  else if (preset === "30-hari") { dari = ymdLalu(29); sampai = ymdLalu(0); }
  else {
    const r = bacaRentang(sp);
    return { preset, dari: r.dari, sampai: r.sampai, awal: r.awal, akhir: r.akhir };
  }
  return { preset, dari, sampai, awal: awalHariWIB(dari), akhir: akhirHariWIB(sampai) };
}
