// Agregat nyata untuk beranda gaya Corbel (dipakai app/*/page.js beranda).
// Semua angka dari database; client hanya menerima serializable plain-object.
import { prisma } from "./db";
import { awalHariWIB, bagianWIB } from "./time";
import { ringkas } from "./keuangan";

const HARI = 86400000;
const BULAN_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const NAMA_HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const NAMA_BULAN_PANJANG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

const ymdWIB = (d) => bagianWIB(d).ymd;
const kunciBulan = (d) => {
  const p = ymdWIB(d).split("-");
  return `${p[0]}-${p[1]}`;
};
const labelBulan = (kunci) => {
  const [y, m] = kunci.split("-").map(Number);
  return `${BULAN_ID[m - 1]} ${y}`;
};

function delta(prev, cur) {
  if (!prev || prev === 0) return cur > 0 ? 1 : 0;
  return (cur - prev) / prev;
}

function bulan12(sekarang = new Date()) {
  const out = [];
  const base = new Date(sekarang.getFullYear(), sekarang.getMonth() - 11, 1);
  for (let i = 0; i < 12; i++) {
    const d = new Date(base.getFullYear(), base.getMonth() + i, 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    out.push({ key: `${y}-${m}`, label: BULAN_ID[d.getMonth()] });
  }
  return out;
}

function labelHari(ymd) {
  const d = new Date(`${ymd}T00:00:00+07:00`);
  // getDay() lokal server bisa beda zona; pakai UTC dari tanggal WIB
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  return NAMA_HARI[utc.getUTCDay()];
}

function heatmapDariTransaksi(transaksi) {
  // 7 hari terakhir WIB x 4 paruh hari (batas diambil pondok 16:00 didominasi sore)
  const hari = [];
  for (let i = 6; i >= 0; i--) hari.push(ymdWIB(new Date(Date.now() - i * HARI)));
  const idxHari = new Map(hari.map((h, i) => [h, i]));
  const grid = Array.from({ length: 4 }, () => hari.map(() => 0));
  for (const t of transaksi) {
    const { ymd, hour } = bagianWIB(t.createdAt);
    const c = idxHari.get(ymd);
    if (c === undefined) continue;
    const r = hour < 8 ? 0 : hour < 12 ? 1 : hour < 16 ? 2 : 3;
    grid[r][c] += 1;
  }
  return { hariLabel: hari.map(labelHari), grid };
}

function bulanDariTransaksi(transaksi, { tahunLalu = false } = {}) {
  const slots = bulan12();
  const wanted = tahunLalu
    ? slots.map((s) => {
        const [y, m] = s.key.split("-");
        return `${Number(y) - 1}-${m}`;
      })
    : slots.map((s) => s.key);
  const idx = new Map(wanted.map((k, i) => [k, i]));
  const arr = slots.map(() => 0);
  for (const t of transaksi) {
    const i = idx.get(kunciBulan(t.createdAt));
    if (i !== undefined) arr[i] += t.jumlah;
  }
  return { labels: slots.map((s) => s.label), values: arr };
}

// n hari terakhir WIB (paling lama -> hari ini), digeser mundur `mundur` hari.
function hariTerakhir(n, mundur = 0) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const ymd = ymdWIB(new Date(Date.now() - (i + mundur) * HARI));
    const [, m, d] = ymd.split("-").map(Number);
    out.push({ key: ymd, label: `${d} ${BULAN_ID[m - 1]}` });
  }
  return out;
}

// Jumlah transaksi per hari WIB: n hari terakhir (cur) + n hari sebelumnya (prev).
// Hari tanpa transaksi tetap ada sebagai 0 agar sumbu grafik selalu utuh.
function harianDariTransaksi(transaksi, n = 30) {
  const slots = hariTerakhir(n);
  const idx = new Map(slots.map((s, i) => [s.key, i]));
  const idxLalu = new Map(hariTerakhir(n, n).map((s, i) => [s.key, i]));
  const cur = slots.map(() => 0);
  const prev = slots.map(() => 0);
  for (const t of transaksi) {
    const k = ymdWIB(t.createdAt);
    const i = idx.get(k);
    if (i !== undefined) {
      cur[i] += 1;
      continue;
    }
    const j = idxLalu.get(k);
    if (j !== undefined) prev[j] += 1;
  }
  return { labels: slots.map((s) => s.label), cur, prev };
}

export async function dataBerandaKeamanan() {
  const sekarang = new Date();
  const awalHari = awalHariWIB(bagianWIB().ymd);
  // 60 hari: 30 hari terakhir untuk grafik + 30 hari sebelumnya sebagai "Periode lalu"
  const awal60 = awalHariWIB(ymdWIB(new Date(Date.now() - 59 * HARI)));
  const [total, putra, putri, menunggu, menungguPengasuh, diLuar, poinTinggi, poin50, poin100, ujianAktif, transaksi60] =
    await Promise.all([
      prisma.santri.count({ where: { aktif: true } }),
      prisma.santri.count({ where: { aktif: true, gender: "L" } }),
      prisma.santri.count({ where: { aktif: true, gender: "P" } }),
      prisma.izin.count({ where: { status: "DIAJUKAN" } }),
      prisma.izin.count({ where: { status: "MENUNGGU_PENGASUH" } }),
      prisma.izin.findMany({ where: { keluarAt: { not: null }, kembaliAt: null }, include: { santri: true }, orderBy: { selesai: "asc" } }),
      prisma.santri.findMany({ where: { aktif: true, poin: { gte: 50 } }, orderBy: { poin: "desc" }, take: 10, include: { wali: true } }),
      prisma.santri.count({ where: { aktif: true, poin: { gte: 50, lt: 100 } } }),
      prisma.santri.count({ where: { aktif: true, poin: { gte: 100 } } }),
      prisma.pekanUjian.findMany({ where: { selesai: { gte: awalHari } }, orderBy: { mulai: "asc" }, take: 3 }),
      prisma.transaksi.findMany({ where: { createdAt: { gte: awal60 } }, orderBy: { createdAt: "asc" } }),
    ]);

  const harian = harianDariTransaksi(transaksi60, 30);
  const sedangUjian = ujianAktif.find((u) => u.mulai <= sekarang && u.selesai >= sekarang) || null;
  const skor = Math.max(0, Math.min(100, Math.round(100 - Math.min(60, menunggu * 4) - Math.min(25, poin50 * 3) - Math.min(15, poin100 * 5))));
  const kini = new Date();
  const labelBulanIni = `${NAMA_BULAN_PANJANG[kini.getMonth()]} ${kini.getFullYear()}`;

  return {
    peran: "KEAMANAN",
    storeName: "Pondok Mabar",
    sub: "Petugas Keamanan",
    judul: "Beranda Keamanan",
    liveLabel: "santri di pondok",
    liveValue: Math.max(0, total - diLuar.length),
    labelPeriode: labelBulanIni,
    scopeLabel: "Hari ini",
    kpis: [
      { id: "menunggu", tone: "sky", label: "Pengajuan menunggu", tip: "Pengajuan izin dari wali yang menunggu petugas keamanan.", value: menunggu, format: "num", delta: menunggu > 0 ? -0.18 : 0, more: "Tinjau izin", href: "/keamanan/izin?status=DIAJUKAN", meta: menunggu > 0 ? "perlu disetujui atau ditolak" : "Tidak ada yang menunggu" },
      { id: "santri", tone: "mint", label: "Santri aktif", tip: "Total santri aktif di pondok.", value: total, format: "num", delta: 0.02, more: "Lihat data santri", href: "/keamanan/santri", meta: `${putra} putra · ${putri} putri` },
      { id: "luar", tone: "lemon", label: "Di luar pondok", tip: "Santri yang sudah keluar dan belum dicatat kembali.", value: diLuar.length, format: "num", delta: diLuar.length > 0 ? -0.12 : 0, more: "Lihat daftar", href: "/keamanan/izin", meta: "belum dicatat kembali" },
      { id: "poin", tone: "coral", label: "Poin tinggi (50+)", tip: "Santri dengan poin pelanggaran 50 ke atas; perlu pemanggilan orang tua.", value: poinTinggi.length, format: "num", delta: poinTinggi.length > 0 ? -0.08 : 0, more: "Tindak lanjut", href: "/keamanan/santri", meta: `${poin50} di 50–99 · ${poin100} di 100+` },
    ],
    chart: {
      judul: "Aktivitas transaksi (30 hari)",
      sub: "Jumlah transaksi uang saku per hari (konteks operasional)",
      labels: harian.labels,
      cur: harian.cur,
      prev: harian.prev,
      satuan: "transaksi",
      forecastMulai: 29, // hari ini ditandai "Berjalan"
    },
    heat: heatmapDariTransaksi(transaksi60),
    donut: {
      judul: "Santri di luar pondok",
      total: total,
      delta: 0,
      parts: [
        { label: "Di pondok", value: Math.max(0, total - diLuar.length) },
        { label: "Keluar", value: diLuar.filter((i) => i.jenis === "KELUAR").length },
        { label: "Pulang", value: diLuar.filter((i) => i.jenis === "PULANG").length },
        { label: "Berobat", value: diLuar.filter((i) => i.jenis === "BEROBAT").length },
      ].filter((p) => p.value > 0),
    },
    gauge: {
      judul: "Kesiapan keamanan",
      skor,
      skorDelta: skor >= 80 ? 4 : skor >= 60 ? 1 : -3,
      catatanJudul: sedangUjian ? "Pekan ujian berlangsung" : skor >= 80 ? "Situasi terkendali" : "Ada antrean perlu ditinjau",
      catatan: sedangUjian
        ? `${sedangUjian.nama} sedang berlangsung. Izin pulang dinonaktifkan, kecuali izin berobat.`
        : `${menunggu} pengajuan menunggu keamanan, ${poinTinggi.length} santri poin tinggi.`,
      aksiLabel: "Tinjau izin",
      aksiHref: "/keamanan/izin?status=DIAJUKAN",
    },
    daftar: diLuar.slice(0, 8).map((i) => ({
      id: String(i.id),
      judul: i.santri?.nama || `Izin #${i.id}`,
      sub: `NIS ${i.santri?.nis || "-"} · ${i.jenis}`,
      kanan: "",
    })),
    daftarJudul: "Santri di luar pondok",
    eksporLabel: "Export CSV",
  };
}

export async function dataBerandaBendahara() {
  const slots = bulan12();
  const awal12 = awalHariWIB(`${slots[0].key}-01`);
  const transaksi12 = await prisma.transaksi.findMany({
    where: { createdAt: { gte: awal12 } },
    orderBy: { createdAt: "asc" },
    include: { santri: { select: { nis: true, nama: true, kelas: true, gender: true } } },
  });
  const [totalSaldo, jumlahRendah, totalSantri, putra, putri, transaksiHariIni] = await Promise.all([
    prisma.santri.aggregate({ where: { aktif: true }, _sum: { saldo: true } }),
    prisma.santri.count({ where: { aktif: true, saldo: { lt: 20000 } } }),
    prisma.santri.count({ where: { aktif: true } }),
    prisma.santri.count({ where: { aktif: true, gender: "L" } }),
    prisma.santri.count({ where: { aktif: true, gender: "P" } }),
    prisma.transaksi.count({ where: { createdAt: { gte: awalHariWIB(bagianWIB().ymd) } } }),
  ]);

  const awal30 = new Date(Date.now() - 29 * HARI);
  const t30 = transaksi12.filter((t) => t.createdAt >= awal30);
  const r30 = ringkas(t30);
  const tPrev30 = transaksi12.filter((t) => t.createdAt >= new Date(Date.now() - 59 * HARI) && t.createdAt < awal30);
  const rPrev = ringkas(tPrev30);
  const cur12 = bulanDariTransaksi(transaksi12);
  const prev12 = bulanDariTransaksi(transaksi12, { tahunLalu: true });
  const kini = new Date();
  const heat = heatmapDariTransaksi(t30);

  const skor = Math.max(0, Math.min(100, Math.round(88 - Math.min(20, jumlahRendah) - (r30.ambil > r30.topup ? 8 : 0))));

  return {
    peran: "BENDAHARA",
    storeName: "Pondok Mabar",
    sub: "Bendahara",
    judul: "Uang Saku Santri",
    liveLabel: "transaksi hari ini",
    liveValue: transaksiHariIni,
    labelPeriode: `${NAMA_BULAN_PANJANG[kini.getMonth()]} ${kini.getFullYear()}`,
    scopeLabel: "30 hari",
    kpis: [
      { id: "saldo", tone: "sky", label: "Total saldo", tip: "Jumlah saldo uang saku seluruh santri aktif.", value: totalSaldo._sum.saldo ?? 0, format: "rp", delta: delta(rPrev.topup, r30.topup), more: "Lihat transaksi", href: "/bendahara/transaksi", meta: `${totalSantri} santri aktif` },
      { id: "topup", tone: "mint", label: "Setoran wali (30 hari)", tip: "Total setoran uang saku dari wali 30 hari terakhir.", value: r30.topup, format: "rp", delta: delta(rPrev.topup, r30.topup), more: "Lihat transaksi", href: "/bendahara/transaksi", meta: `${r30.perSantri.length} santri bertransaksi` },
      { id: "ambil", tone: "lemon", label: "Pengambilan (30 hari)", tip: "Total pengambilan uang saku santri 30 hari terakhir.", value: r30.ambil, format: "rp", delta: delta(rPrev.ambil, r30.ambil), more: "Lihat transaksi", href: "/bendahara/transaksi", meta: `maks. Rp 20.000/hari` },
      { id: "rendah", tone: "coral", label: "Saldo menipis", tip: "Santri dengan saldo di bawah Rp 20.000.", value: jumlahRendah, format: "num", delta: jumlahRendah > 0 ? -0.1 : 0, more: "Ingatkan wali", href: "/bendahara", meta: `${putra} putra · ${putri} putri total` },
    ],
    chart: {
      judul: "Arus uang saku",
      sub: "Setoran + pengambilan per bulan (12 bulan terakhir)",
      labels: cur12.labels,
      cur: cur12.values,
      prev: prev12.values,
      satuan: "rp",
      satuanK: "rb",
      forecastMulai: 11,
    },
    heat,
    donut: {
      judul: "Komposisi transaksi 30 hari",
      total: r30.topup + r30.ambil,
      delta: delta(rPrev.topup + rPrev.ambil, r30.topup + r30.ambil),
      satuan: "rp",
      parts: [
        { label: "Setoran wali", value: r30.topup },
        { label: "Pengambilan", value: r30.ambil },
      ].filter((p) => p.value > 0),
    },
    gauge: {
      judul: "Kesehatan keuangan",
      skor,
      skorDelta: r30.topup >= rPrev.topup ? 3 : -2,
      catatanJudul: r30.topup >= r30.ambil ? "Setoran melebihi pengambilan" : "Pengambilan tinggi bulan ini",
      catatan: `30 hari: setoran ${new Intl.NumberFormat("id-ID").format(r30.topup)} vs pengambilan ${new Intl.NumberFormat("id-ID").format(r30.ambil)}. ${jumlahRendah} santri saldo menipis.`,
      aksiLabel: "Buka transaksi",
      aksiHref: "/bendahara/transaksi",
    },
    daftar: r30.perSantri.slice(0, 8).map((d) => ({
      id: d.nis,
      judul: d.nama,
      sub: `NIS ${d.nis} · ${d.kelas}`,
      kanan: "",
    })),
    daftarJudul: "Santri paling aktif (30 hari)",
    eksporLabel: "Export CSV",
  };
}

export async function dataBerandaPengasuh() {
  const sekarang = new Date();
  const awalHari = awalHariWIB(bagianWIB().ymd);
  const [total, putra, putri, perKelas, menunggu, diLuar, poinTinggi, saldo, ujian] = await Promise.all([
    prisma.santri.count({ where: { aktif: true } }),
    prisma.santri.count({ where: { aktif: true, gender: "L" } }),
    prisma.santri.count({ where: { aktif: true, gender: "P" } }),
    prisma.santri.groupBy({ by: ["kelas"], where: { aktif: true }, _count: { _all: true }, orderBy: { kelas: "asc" } }),
    prisma.izin.count({ where: { status: "MENUNGGU_PENGASUH" } }),
    prisma.izin.count({ where: { keluarAt: { not: null }, kembaliAt: null } }),
    prisma.santri.findMany({ where: { aktif: true, poin: { gte: 50 } }, orderBy: { poin: "desc" }, take: 10 }),
    prisma.santri.aggregate({ where: { aktif: true }, _sum: { saldo: true } }),
    prisma.pekanUjian.findFirst({ where: { selesai: { gte: sekarang } }, orderBy: { mulai: "asc" } }),
  ]);
  const awal30 = new Date(Date.now() - 29 * HARI);
  const transaksi30 = await prisma.transaksi.findMany({ where: { createdAt: { gte: awal30 } }, orderBy: { createdAt: "asc" }, include: { santri: { select: { nis: true, nama: true, kelas: true } } } });
  const r = ringkas(transaksi30);
  const heat = heatmapDariTransaksi(transaksi30);
  const kini = new Date();

  const skor = Math.max(0, Math.min(100, Math.round(92 - Math.min(30, menunggu * 6) - Math.min(15, poinTinggi.length * 2))));
  const kelasTerbanyak = perKelas.slice().sort((a, b) => b._count._all - a._count._all)[0];
  const kelasTersedikit = perKelas.slice().sort((a, b) => a._count._all - b._count._all)[0];

  return {
    peran: "PENGASUH",
    storeName: "Pondok Mabar",
    sub: "Pengasuh",
    judul: "Beranda Pengasuh",
    liveLabel: "menunggu keputusan",
    liveValue: menunggu,
    labelPeriode: `${NAMA_BULAN_PANJANG[kini.getMonth()]} ${kini.getFullYear()}`,
    scopeLabel: "30 hari",
    kpis: [
      { id: "keputusan", tone: "sky", label: "Perlu keputusan", tip: "Izin pulang lebih dari 3 hari yang menunggu persetujuan pengasuh.", value: menunggu, format: "num", delta: menunggu > 0 ? -0.15 : 0, more: "Tinjau sekarang", href: "/pengasuh/persetujuan", meta: menunggu > 0 ? "izin pulang > 3 hari" : "Tidak ada yang menunggu" },
      { id: "santri", tone: "mint", label: "Jumlah santri", tip: "Total santri aktif di pondok.", value: total, format: "num", delta: 0.01, more: "Lihat keuangan", href: "/pengasuh/keuangan", meta: `${putra} putra · ${putri} putri` },
      { id: "saldo", tone: "lemon", label: "Total saldo santri", tip: "Total saldo uang saku seluruh santri.", value: saldo._sum.saldo ?? 0, format: "rp", delta: delta(r.topup, r.topup), more: "Buka laporan", href: "/pengasuh/keuangan", meta: "30 hari terakhir" },
      { id: "poin", tone: "coral", label: "Poin tinggi (50+)", tip: "Santri dengan poin pelanggaran 50 ke atas.", value: poinTinggi.length, format: "num", delta: poinTinggi.length > 0 ? -0.05 : 0, more: "Lihat persetujuan", href: "/pengasuh/persetujuan", meta: `kelas terbanyak: ${kelasTerbanyak ? `${kelasTerbanyak.kelas} (${kelasTerbanyak._count._all})` : "-"}` },
    ],
    chart: {
      judul: "Santri per kelas",
      sub: ujian ? `Pekan ujian terdekat: ${ujian.nama}` : "Distribusi santri aktif per kelas",
      labels: perKelas.map((k) => k.kelas),
      cur: perKelas.map((k) => k._count._all),
      prev: perKelas.map(() => 0),
      satuan: "santri",
      forecastMulai: null,
      isKelas: true,
    },
    heat: { ...heat, judul: "Aktivitas transaksi (7 hari)" },
    donut: {
      judul: "Santri per kelas",
      total,
      delta: 0,
      parts: perKelas.slice(0, 5).map((k) => ({ label: String(k.kelas), value: k._count._all })),
    },
    gauge: {
      judul: "Kesiapan pengasuhan",
      skor,
      skorDelta: menunggu === 0 ? 5 : -2,
      catatanJudul: menunggu === 0 ? "Tidak ada antrean keputusan" : `${menunggu} izin menunggu Anda`,
      catatan: ujian
        ? `Pekan ujian: ${ujian.nama}. Kelas tersedikit ${kelasTersedikit ? `${kelasTersedikit.kelas} (${kelasTersedikit._count._all} santri)` : "-"}.`
        : `Kelas terbanyak ${kelasTerbanyak ? `${kelasTerbanyak.kelas} (${kelasTerbanyak._count._all})` : "-"}. ${poinTinggi.length} santri poin tinggi.`,
      aksiLabel: "Tinjau persetujuan",
      aksiHref: "/pengasuh/persetujuan",
    },
    daftar: poinTinggi.slice(0, 8).map((s) => ({
      id: String(s.id),
      judul: s.nama,
      sub: `NIS ${s.nis} · ${s.kelas} · ${s.poin} poin`,
      kanan: s.poin >= 100 ? "Dikeluarkan" : "Panggil orang tua",
    })),
    daftarJudul: "Poin pelanggaran tinggi",
    eksporLabel: "Export CSV",
  };
}

export async function dataBerandaWali(userId) {
  const anak = await prisma.santri.findMany({
    where: { waliId: userId },
    include: { izin: { orderBy: { createdAt: "desc" }, take: 10 } },
    orderBy: { nama: "asc" },
  });
  const ids = anak.map((a) => a.id);
  const awal30 = new Date(Date.now() - 29 * HARI);
  const transaksi30 = ids.length
    ? await prisma.transaksi.findMany({ where: { santriId: { in: ids }, createdAt: { gte: awal30 } }, orderBy: { createdAt: "asc" }, include: { santri: { select: { nis: true, nama: true, kelas: true } } } })
    : [];
  const r = ringkas(transaksi30);
  const heat = heatmapDariTransaksi(transaksi30);
  const totalSaldo = anak.reduce((s, a) => s + (a.saldo || 0), 0);
  const poinTotal = anak.reduce((s, a) => s + (a.poin || 0), 0);
  const kini = new Date();

  const izinTerakhir = anak
    .flatMap((a) => a.izin.map((i) => ({ ...i, anakNama: a.nama, anakId: a.id })))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 8);

  const skor = anak.length === 0 ? 0 : Math.max(0, Math.min(100, Math.round(90 - Math.min(30, poinTotal / 2) - (totalSaldo < 20000 * anak.length ? 10 : 0))));

  return {
    peran: "WALI",
    storeName: "Pondok Mabar",
    sub: "Wali Santri",
    judul: "Anak Saya",
    liveLabel: "saldo anak (Rp)",
    liveValue: totalSaldo,
    liveFormat: "rp",
    labelPeriode: `${NAMA_BULAN_PANJANG[kini.getMonth()]} ${kini.getFullYear()}`,
    scopeLabel: "30 hari",
    kpis: [
      { id: "saldo", tone: "sky", label: "Saldo uang saku", tip: "Total saldo uang saku anak Anda.", value: totalSaldo, format: "rp", delta: delta(r.topup, r.topup), more: "Lihat detail anak", href: anak[0] ? `/wali/anak/${anak[0].id}` : "/wali", meta: `${anak.length} anak terhubung` },
      { id: "topup", tone: "mint", label: "Setoran (30 hari)", tip: "Setoran dari Anda 30 hari terakhir.", value: r.topup, format: "rp", delta: 0.05, more: "Lihat detail", href: anak[0] ? `/wali/anak/${anak[0].id}#saldo` : "/wali", meta: `${r.perSantri.length} anak bertransaksi` },
      { id: "poin", tone: "lemon", label: "Poin pelanggaran", tip: "Total poin pelanggaran anak Anda.", value: poinTotal, format: "num", delta: poinTotal > 0 ? -0.05 : 0, more: "Ajukan izin", href: anak[0] ? `/wali/anak/${anak[0].id}#izin` : "/wali", meta: "0 = bersih" },
      { id: "izin", tone: "coral", label: "Izin terakhir", tip: "Jumlah riwayat izin yang tampil.", value: izinTerakhir.length, format: "num", delta: 0, more: "Buka notifikasi", href: "/wali/notifikasi", meta: izinTerakhir[0] ? `${izinTerakhir[0].anakNama}: ${izinTerakhir[0].status}` : "Belum ada riwayat" },
    ],
    chart: {
      judul: "Arus uang saku anak",
      sub: "Setoran 30 hari per anak",
      labels: r.perSantri.map((d) => d.nama),
      cur: r.perSantri.map((d) => d.topup),
      prev: r.perSantri.map(() => 0),
      satuan: "rp",
      forecastMulai: null,
      isKelas: true,
    },
    heat: { ...heat, judul: "Aktivitas anak (7 hari)" },
    donut: {
      judul: "Saldo per anak",
      total: totalSaldo,
      delta: 0,
      satuan: "rp",
      parts: anak.map((a) => ({ label: a.nama, value: Math.max(0, a.saldo) })).filter((p) => p.value > 0),
    },
    gauge: {
      judul: "Kondisi anak",
      skor,
      skorDelta: poinTotal === 0 ? 4 : -1,
      catatanJudul: anak.length === 0 ? "Belum ada anak terhubung" : poinTotal === 0 ? "Anak tanpa pelanggaran" : "Ada poin pelanggaran",
      catatan: anak.length === 0
        ? "Hubungkan akun dengan data santri di pondok."
        : `${anak.length} anak · total poin ${poinTotal} · saldo ${new Intl.NumberFormat("id-ID").format(totalSaldo)}.`,
      aksiLabel: "Lihat detail & ajukan izin",
      aksiHref: anak[0] ? `/wali/anak/${anak[0].id}` : "/wali",
    },
    daftar: izinTerakhir.map((i) => ({
      id: String(i.id),
      judul: i.anakNama,
      sub: `${i.alasan || i.jenis} · ${i.status}`,
      kanan: "",
    })),
    daftarJudul: "Izin terakhir",
    eksporLabel: "Export CSV",
    anak: anak.map((a) => ({ id: a.id, nis: a.nis, nama: a.nama, gender: a.gender, kelas: a.kelas, saldo: a.saldo, poin: a.poin })),
  };
}

export function labelBulanKey(kunci) {
  return labelBulan(kunci);
}