import { prisma } from "@/lib/db";
import { rupiah, fmtTgl, awalHariWIB } from "@/lib/time";
import { ambilTransaksi, bacaRentang, ringkas } from "@/lib/keuangan";

export default async function LaporanKeuangan({ searchParams }) {
  const { dari, sampai, awal, akhir } = bacaRentang(searchParams);
  const [transaksi, saldo, aktif] = await Promise.all([
    ambilTransaksi(awal, akhir),
    prisma.santri.aggregate({ where: { aktif: true }, _sum: { saldo: true } }),
    prisma.santri.count({ where: { aktif: true } }),
  ]);
  const r = ringkas(transaksi);

  return (
    <>
      <div className="page-heading-desktop">
        <h1>Laporan Keuangan Santri</h1>
        <p className="sub">Periode {fmtTgl(awalHariWIB(dari))} s/d {fmtTgl(awalHariWIB(sampai))}</p>
      </div>

      <div className="card">
        <form className="f" style={{ gridTemplateColumns: "1fr 1fr auto auto", alignItems: "end" }}>
          <label>Dari<input type="date" name="dari" defaultValue={dari} /></label>
          <label>Sampai<input type="date" name="sampai" defaultValue={sampai} /></label>
          <button className="btn" type="submit">Tampilkan</button>
          <a className="btn sec" href={`/pengasuh/keuangan/export?dari=${dari}&sampai=${sampai}`}>Unduh CSV</a>
        </form>
      </div>

      <div className="stat-grid">
        <div className="stat"><div className="n" style={{ fontSize: "1.3rem" }}>{rupiah(r.topup)}</div><div className="l">Total setoran masuk</div></div>
        <div className="stat"><div className="n" style={{ fontSize: "1.3rem" }}>{rupiah(r.ambil)}</div><div className="l">Total diambil santri</div></div>
        <div className="stat"><div className="n" style={{ fontSize: "1.3rem" }}>{rupiah(r.topup - r.ambil)}</div><div className="l">Selisih periode</div></div>
        <div className="stat"><div className="n" style={{ fontSize: "1.3rem" }}>{rupiah(saldo._sum.saldo)}</div><div className="l">Saldo seluruh santri saat ini ({aktif} santri)</div></div>
      </div>

      <div className="cols">
        <div className="card">
          <h2>Rekap per hari</h2>
          <div className="scroll" style={{ maxHeight: 420, overflowY: "auto" }}>
            <table>
              <thead><tr><th>Tanggal</th><th className="kanan">Setoran</th><th className="kanan">Diambil</th><th className="kanan">Transaksi</th></tr></thead>
              <tbody>
                {r.perHari.map((h) => <tr key={h.tanggal}><td>{fmtTgl(awalHariWIB(h.tanggal))}</td><td className="kanan">{rupiah(h.topup)}</td><td className="kanan">{rupiah(h.ambil)}</td><td className="kanan">{h.jumlahTransaksi}</td></tr>)}
                {r.perHari.length === 0 && <tr><td colSpan={4} className="mute">Tidak ada transaksi pada periode ini.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h2>Rekap per santri</h2>
          <div className="scroll" style={{ maxHeight: 420, overflowY: "auto" }}>
            <table>
              <thead><tr><th>Santri</th><th className="kanan">Setoran</th><th className="kanan">Diambil</th></tr></thead>
              <tbody>
                {r.perSantri.map((s) => <tr key={s.nis}><td>{s.nama}<div className="mute">{s.nis} | {s.kelas}</div></td><td className="kanan">{rupiah(s.topup)}</td><td className="kanan">{rupiah(s.ambil)}</td></tr>)}
                {r.perSantri.length === 0 && <tr><td colSpan={3} className="mute">Tidak ada data.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
