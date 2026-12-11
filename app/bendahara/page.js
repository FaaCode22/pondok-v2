import Link from "next/link";
import { prisma } from "@/lib/db";
import { SantriPicker } from "@/components/ui";
import FormAksi from "@/components/FormAksi";
import { topup, ambil } from "@/app/actions/bendahara";
import { bagianWIB, fmt, rupiah, waLink } from "@/lib/time";
import { BATAS_AMBIL_HARIAN, jendelaAmbilTerbuka } from "@/lib/rules";
import CorbelHome from "@/components/CorbelHome";
import { dataBerandaBendahara } from "@/lib/corbel-data";

const PER_HALAMAN = 25;

export default async function Uangsaku({ searchParams }) {
  const buka = jendelaAmbilTerbuka();
  const { hour, minute } = bagianWIB();
  const jam = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

  const q = (searchParams?.q || "").trim();
  const hal = Math.max(1, Number(searchParams?.hal) || 1);
  const where = { aktif: true, ...(q && { OR: [{ nama: { contains: q } }, { nis: { contains: q } }] }) };

  const [pilihan, hasil, jumlah, jumlahRendah, totalSaldo, transaksi] = await Promise.all([
    prisma.santri.findMany({ where: { aktif: true }, orderBy: { nis: "asc" }, select: { id: true, nis: true, nama: true, gender: true, kelas: true } }),
    // tanpa pencarian: saldo paling sedikit di atas. Dengan pencarian: diurutkan menurut kemiripan nama (di bawah)
    q
      ? prisma.santri.findMany({ where, include: { wali: true } })
      : prisma.santri.findMany({ where, include: { wali: true }, orderBy: [{ saldo: "asc" }, { nama: "asc" }], skip: (hal - 1) * PER_HALAMAN, take: PER_HALAMAN }),
    prisma.santri.count({ where }),
    prisma.santri.count({ where: { aktif: true, saldo: { lt: BATAS_AMBIL_HARIAN } } }),
    prisma.santri.aggregate({ where: { aktif: true }, _sum: { saldo: true } }),
    prisma.transaksi.findMany({ include: { santri: true }, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  // kemiripan nama: 0 sama persis, 1 salah satu kata sama, 2 diawali, 3 kata diawali, 4 mengandung, 5 cocok NIS
  const skor = (sn) => {
    const n = sn.nama.toLowerCase(), k = q.toLowerCase(), kata = n.split(/\s+/);
    if (n === k) return 0;
    if (kata.includes(k)) return 1;
    if (n.startsWith(k)) return 2;
    if (kata.some((w) => w.startsWith(k))) return 3;
    if (n.includes(k)) return 4;
    return 5;
  };
  const daftar = q
    ? hasil.map((sn) => ({ sn, r: skor(sn) }))
        .sort((a, b) => a.r - b.r || a.sn.nama.localeCompare(b.sn.nama, "id") || a.sn.saldo - b.sn.saldo)
        .map((x) => x.sn)
    : hasil;
  const corbel = await dataBerandaBendahara();
  const jmlHal = Math.max(1, Math.ceil(jumlah / PER_HALAMAN));
  const qs = (p) => `/bendahara?${new URLSearchParams({ ...(q && { q }), hal: String(p) }).toString()}`;

  return (
    <>
      <CorbelHome data={corbel} />

      <div className="card" style={{ marginTop: "1rem", marginBottom: ".4rem" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: ".6rem 1rem" }}>
          <span className={`status-dot ${buka ? "open" : "closed"}`} aria-hidden="true" />
          <b style={{ color: "var(--cb-text)" }}>Layanan pengambilan {buka ? "Dibuka" : "Ditutup"}</b>
          <span className="mute">16:00–17:00 WIB · Sekarang {jam} WIB · Total saldo seluruh santri {rupiah(totalSaldo._sum.saldo)} · {jumlahRendah} santri saldo menipis</span>
        </div>
      </div>

      <div className="cols">
        <div className="card">
          <h2>Terima uang saku dari wali (top-up)</h2>
          <FormAksi action={topup} label="Simpan setoran" pendingLabel="Menyimpan..." kelas="btn full">
            <label>Santri tujuan<SantriPicker santri={pilihan} id="santri-topup" /></label>
            <label>Jumlah (Rp)<input type="number" name="jumlah" min="1000" step="1000" required placeholder="mis. 100000" /></label>
            <label>Catatan (opsional)<input name="catatan" placeholder="mis. dititipkan Ayah" /></label>
          </FormAksi>
        </div>

        <div className="card">
          <h2>Pengambilan uang saku</h2>
          {!buka && <div className="banner">Pengambilan hanya dilayani pukul 16:00-17:00 WIB. Saat ini ditutup.</div>}
          <p className="mute">Maksimal {rupiah(BATAS_AMBIL_HARIAN)} per santri per hari.</p>
          <FormAksi action={ambil} label={buka ? "Catat pengambilan" : "Ditutup (di luar 16:00-17:00)"} pendingLabel="Menyimpan..." disabled={!buka} kelas="btn full">
            <label>Santri<SantriPicker santri={pilihan} id="santri-ambil" /></label>
            <label>Jumlah (Rp)<input type="number" name="jumlah" min="1000" max={BATAS_AMBIL_HARIAN} step="1000" required placeholder="maks. 20000" /></label>
          </FormAksi>
        </div>
      </div>

      <div className="card">
        <h2>Saldo seluruh santri</h2>
        <p className="mute">{q ? "Diurutkan menurut kemiripan nama dengan yang diketik." : "Diurutkan dari saldo paling sedikit."} Santri dengan saldo di bawah {rupiah(BATAS_AMBIL_HARIAN)} bisa diingatkan lewat tombol WhatsApp.</p>
        <form className="f" style={{ gridTemplateColumns: "1fr auto auto", alignItems: "end", marginBottom: ".9rem" }}>
          <label>Cari nama atau NIS santri<input name="q" defaultValue={q} placeholder="mis. Yusuf" list="saran-cari" autoComplete="off" /></label>
          <button className="btn" type="submit">Cari</button>
          {q && <Link className="btn sec" href="/bendahara">Reset</Link>}
          <datalist id="saran-cari">
            {pilihan.map((p) => <option key={p.id} value={p.nama}>{`${p.nis} | ${p.gender === "L" ? "Putra" : "Putri"}, ${p.kelas}`}</option>)}
          </datalist>
        </form>
        <div className="scroll"><table>
          <thead><tr><th>Santri</th><th>Kelas</th><th className="kanan">Saldo</th><th>Wali</th><th></th></tr></thead>
          <tbody>
            {daftar.map((s) => {
              const rendah = s.saldo < BATAS_AMBIL_HARIAN;
              return (
                <tr key={s.id}>
                  <td><b>{s.nama}</b><div className="mute">{s.nis} | {s.gender === "L" ? "Putra" : "Putri"}</div></td>
                  <td>{s.kelas}</td>
                  <td className="kanan"><b>{rupiah(s.saldo)}</b>{rendah && <div style={{ marginTop: ".2rem" }}><span className="badge warn">Menipis</span></div>}</td>
                  <td>{s.wali.nama}<div className="mute">{s.wali.phone || "-"}</div></td>
                  <td style={{ textAlign: "right" }}>
                    {rendah && s.wali.phone && (
                      <a className="btn wa kecil" target="_blank" rel="noopener noreferrer"
                        href={waLink(s.wali.phone, `Assalamu'alaikum ${s.wali.nama}. Kami dari bendahara pondok. Saldo uang saku ananda ${s.nama} saat ini ${rupiah(s.saldo)} (di bawah ${rupiah(BATAS_AMBIL_HARIAN)}). Mohon berkenan mengirim uang saku tambahan. Terima kasih.`)}>
                        Kirim WhatsApp
                      </a>
                    )}
                  </td>
                </tr>
              );
            })}
            {daftar.length === 0 && <tr><td colSpan={5} className="mute">Tidak ada santri yang cocok.</td></tr>}
          </tbody>
        </table></div>
        <div className="pager">
          {hal > 1 && <Link className="btn sec kecil" href={qs(hal - 1)}>Sebelumnya</Link>}
          <span className="mute">Halaman {hal} dari {jmlHal} ({jumlah} santri)</span>
          {hal < jmlHal && <Link className="btn sec kecil" href={qs(hal + 1)}>Berikutnya</Link>}
        </div>
      </div>

      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: ".5rem" }}>
          <h2 style={{ margin: 0 }}>Transaksi terakhir</h2>
          <Link className="btn sec kecil" href="/bendahara/transaksi">Lihat semua dan filter</Link>
        </div>
        <div className="scroll" style={{ marginTop: ".7rem" }}><table>
          <thead><tr><th>Waktu</th><th>Santri</th><th>Jenis</th><th className="kanan">Jumlah</th><th className="kanan">Saldo setelah</th></tr></thead>
          <tbody>
            {transaksi.map((t) => (
              <tr key={t.id}>
                <td>{fmt(t.createdAt)}</td>
                <td><b>{t.santri.nama}</b><div className="mute">{t.santri.nis}</div></td>
                <td><span className={`badge ${t.jenis === "TOPUP" ? "ok" : "warn"}`}>{t.jenis === "TOPUP" ? "Setoran" : "Pengambilan"}</span></td>
                <td className="kanan"><b>{t.jenis === "TOPUP" ? "+" : "-"}{rupiah(t.jumlah)}</b></td>
                <td className="kanan">{rupiah(t.saldoSetelah)}</td>
              </tr>
            ))}
            {transaksi.length === 0 && <tr><td colSpan={5} className="mute">Belum ada transaksi.</td></tr>}
          </tbody>
        </table></div>
      </div>
    </>
  );
}
