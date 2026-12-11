import Link from "next/link";
import { prisma } from "@/lib/db";
import { fmt, fmtTgl, rupiah, awalHariWIB } from "@/lib/time";
import { PRESET, bacaPreset } from "@/lib/keuangan";

const PER_HALAMAN = 30;

export default async function Transaksi({ searchParams }) {
  const { preset, dari, sampai, awal, akhir } = bacaPreset(searchParams);
  const jenis = ["TOPUP", "AMBIL"].includes(searchParams?.jenis) ? searchParams.jenis : "";
  const hal = Math.max(1, Number(searchParams?.hal) || 1);
  const where = { createdAt: { gte: awal, lte: akhir }, ...(jenis && { jenis }) };

  const [daftar, jumlah, grup] = await Promise.all([
    prisma.transaksi.findMany({ where, include: { santri: true, petugas: { select: { nama: true } } }, orderBy: { createdAt: "desc" }, skip: (hal - 1) * PER_HALAMAN, take: PER_HALAMAN }),
    prisma.transaksi.count({ where }),
    prisma.transaksi.groupBy({ by: ["jenis"], where, _sum: { jumlah: true } }),
  ]);
  const total = (j) => grup.find((g) => g.jenis === j)?._sum.jumlah || 0;
  const jmlHal = Math.max(1, Math.ceil(jumlah / PER_HALAMAN));

  const param = (o) => {
    const u = new URLSearchParams({ preset, ...(jenis && { jenis }), ...o });
    if (preset === "rentang") { u.set("dari", dari); u.set("sampai", sampai); }
    return u.toString();
  };
  const judul = dari === sampai ? fmtTgl(awalHariWIB(dari)) : `${fmtTgl(awalHariWIB(dari))} s/d ${fmtTgl(awalHariWIB(sampai))}`;

  return (
    <>
      <div className="page-heading-desktop">
        <h1>Transaksi</h1>
        <p className="sub">Periode: {judul}</p>
      </div>

      <div className="card">
        <div className="aksi" style={{ marginBottom: ".8rem" }}>
          {PRESET.map(([k, l]) => (
            <Link key={k} className={`btn kecil ${preset === k ? "" : "sec"}`}
              href={`/bendahara/transaksi?${new URLSearchParams({ preset: k, ...(jenis && { jenis }), ...(k === "rentang" && { dari, sampai }) }).toString()}`}>
              {l}
            </Link>
          ))}
        </div>

        <form className="f" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", alignItems: "end" }}>
          <input type="hidden" name="preset" value="rentang" />
          <label>Dari tanggal<input type="date" name="dari" defaultValue={dari} required /></label>
          <label>Sampai tanggal<input type="date" name="sampai" defaultValue={sampai} required /></label>
          <label>Jenis
            <select name="jenis" defaultValue={jenis}>
              <option value="">Semua</option><option value="TOPUP">Setoran</option><option value="AMBIL">Pengambilan</option>
            </select>
          </label>
          <button className="btn" type="submit">Terapkan rentang</button>
        </form>
      </div>

      <div className="stat-grid">
        <div className="stat"><div className="n" style={{ fontSize: "1.3rem" }}>{rupiah(total("TOPUP"))}</div><div className="l">Total setoran</div></div>
        <div className="stat"><div className="n" style={{ fontSize: "1.3rem" }}>{rupiah(total("AMBIL"))}</div><div className="l">Total pengambilan</div></div>
        <div className="stat"><div className="n">{jumlah}</div><div className="l">Jumlah transaksi</div></div>
      </div>

      <div className="card">
        <div className="scroll"><table>
          <thead><tr><th>Waktu</th><th>Santri</th><th>Jenis</th><th className="kanan">Jumlah</th><th className="kanan">Saldo setelah</th><th>Petugas</th></tr></thead>
          <tbody>
            {daftar.map((t) => (
              <tr key={t.id}>
                <td>{fmt(t.createdAt)}</td>
                <td>{t.santri.nama}<div className="mute">{t.santri.nis}</div></td>
                <td><span className={`badge ${t.jenis === "TOPUP" ? "ok" : "warn"}`}>{t.jenis === "TOPUP" ? "Setoran" : "Pengambilan"}</span></td>
                <td className="kanan">{t.jenis === "TOPUP" ? "+" : "-"}{rupiah(t.jumlah)}</td>
                <td className="kanan">{rupiah(t.saldoSetelah)}</td>
                <td>{t.petugas.nama}</td>
              </tr>
            ))}
            {daftar.length === 0 && <tr><td colSpan={6} className="mute">Tidak ada transaksi pada periode ini.</td></tr>}
          </tbody>
        </table></div>
        <div className="pager">
          {hal > 1 && <Link className="btn sec kecil" href={`/bendahara/transaksi?${param({ hal: String(hal - 1) })}`}>Sebelumnya</Link>}
          <span className="mute">Halaman {hal} dari {jmlHal}</span>
          {hal < jmlHal && <Link className="btn sec kecil" href={`/bendahara/transaksi?${param({ hal: String(hal + 1) })}`}>Berikutnya</Link>}
        </div>
      </div>
    </>
  );
}
