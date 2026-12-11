import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { Flash, StatusBadge, JenisBadge, PoinBadge } from "@/components/ui";
import { ajukanIzin } from "@/app/actions/wali";
import FormIzin from "@/components/FormIzin";
import { fmt, fmtTgl, rupiah, durasiTeks } from "@/lib/time";
import { statusSekarang } from "@/lib/status";
import { statusPoin } from "@/lib/rules";

export default async function DetailAnak({ params, searchParams }) {
  const user = await requireRole("WALI");
  const id = Number(params.id);
  if (!id) notFound();
  // hanya anak milik wali yang sedang login
  const a = await prisma.santri.findFirst({
    where: { id, waliId: user.id },
    include: {
      penjemput: true,
      izin: { orderBy: { createdAt: "desc" }, take: 20, include: { penjemput: true } },
      transaksi: { orderBy: { createdAt: "desc" }, take: 30 },
      poinLog: { orderBy: { createdAt: "desc" }, take: 10 },
    },
  });
  if (!a) notFound();

  const ujian = await prisma.pekanUjian.findMany({ where: { selesai: { gte: new Date() } }, orderBy: { mulai: "asc" } });
  const st = statusSekarang(a.izin);
  const sp = statusPoin(a.poin);
  const pengambilan = a.transaksi.filter((t) => t.jenis === "AMBIL");

  return (
    <>
      <p><Link href="/wali">&larr; Kembali</Link></p>
      <h1>{a.nama}</h1>
      <p className="sub">NIS {a.nis} | {a.gender === "L" ? "Putra" : "Putri"} | Kelas {a.kelas}</p>
      <Flash searchParams={searchParams} />

      <div className="stat-grid">
        <div className="stat"><div className="n" style={{ fontSize: "1.4rem" }}>{rupiah(a.saldo)}</div><div className="l">Saldo uang saku</div></div>
        <div className="stat"><div className="n">{a.poin}</div><div className="l">Poin pelanggaran<br /><span className={`badge ${sp.level === "aman" ? "ok" : sp.level === "waspada" ? "warn" : "err"}`}>{sp.teks}</span></div></div>
        <div className="stat"><div className="l">Status sekarang</div><div><span className={`badge ${st.level}`}>{st.teks}</span></div></div>
      </div>

      <div className="cols">
        <div className="card" id="izin">
          <h2>Ajukan izin</h2>
          <FormIzin
            action={ajukanIzin}
            hiddenFields={{ santriId: a.id }}
            gender={a.gender}
            penjemput={a.penjemput.map((p) => ({ id: p.id, nama: p.nama, hubungan: p.hubungan }))}
            ujian={ujian.map((u) => ({ nama: u.nama, mulai: u.mulai.toISOString(), selesai: u.selesai.toISOString() }))}
            sedangUjian={ujian.some((u) => u.mulai <= new Date() && u.selesai >= new Date())}
            jenisList={[
              { value: "PULANG", label: "Izin pulang (lebih dari 3 hari perlu persetujuan pengasuh)" },
              { value: "BEROBAT", label: "Izin berobat" },
            ]}
            label="Kirim pengajuan"
          />
          <p className="mute">Izin keluar harian dicatat langsung oleh petugas keamanan.{a.gender === "P" ? " Untuk menambah penjemput, hubungi petugas keamanan." : ""}</p>
        </div>

        <div className="card" id="saldo">
          <h2>Riwayat pengambilan uang</h2>
          <table>
            <thead><tr><th>Waktu</th><th className="kanan">Jumlah</th><th className="kanan">Sisa saldo</th></tr></thead>
            <tbody>
              {pengambilan.map((t) => <tr key={t.id}><td>{fmt(t.createdAt)}</td><td className="kanan">{rupiah(t.jumlah)}</td><td className="kanan">{rupiah(t.saldoSetelah)}</td></tr>)}
              {pengambilan.length === 0 && <tr><td colSpan={3} className="mute">Belum ada pengambilan.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2>Riwayat setoran dan transaksi</h2>
        <div className="scroll"><table>
          <thead><tr><th>Waktu</th><th>Jenis</th><th>Catatan</th><th className="kanan">Jumlah</th><th className="kanan">Saldo setelah</th></tr></thead>
          <tbody>
            {a.transaksi.map((t) => (
              <tr key={t.id}>
                <td>{fmt(t.createdAt)}</td>
                <td><span className={`badge ${t.jenis === "TOPUP" ? "ok" : "warn"}`}>{t.jenis === "TOPUP" ? "Setoran" : "Pengambilan"}</span></td>
                <td>{t.catatan || "-"}</td>
                <td className="kanan">{t.jenis === "TOPUP" ? "+" : "-"}{rupiah(t.jumlah)}</td>
                <td className="kanan">{rupiah(t.saldoSetelah)}</td>
              </tr>
            ))}
            {a.transaksi.length === 0 && <tr><td colSpan={5} className="mute">Belum ada transaksi.</td></tr>}
          </tbody>
        </table></div>
      </div>

      <div className="card">
        <h2>Riwayat izin</h2>
        <div className="scroll"><table>
          <thead><tr><th>Jenis</th><th>Jadwal</th><th>Status</th><th>Realisasi</th></tr></thead>
          <tbody>
            {a.izin.map((i) => (
              <tr key={i.id}>
                <td><JenisBadge jenis={i.jenis} /><div className="mute">{i.alasan}</div></td>
                <td>{fmt(i.mulai)}<br />s/d {fmt(i.selesai)}{i.penjemput && <div className="mute">Penjemput: {i.penjemput.nama}</div>}</td>
                <td><StatusBadge status={i.status} />{i.catatan && <div className="mute">{i.catatan}</div>}</td>
                <td>
                  {i.keluarAt ? <div>Keluar: {fmt(i.keluarAt)}</div> : <span className="mute">Belum keluar</span>}
                  {i.kembaliAt && <div>Kembali: {fmt(i.kembaliAt)}{i.telatMenit > 0 && i.jenis !== "BEROBAT" && <span className="badge err" style={{ marginLeft: 4 }}>telat {durasiTeks(i.telatMenit)}</span>}</div>}
                </td>
              </tr>
            ))}
            {a.izin.length === 0 && <tr><td colSpan={4} className="mute">Belum ada izin.</td></tr>}
          </tbody>
        </table></div>
      </div>

      {a.poinLog.length > 0 && (
        <div className="card">
          <h2>Riwayat poin pelanggaran</h2>
          <table>
            <thead><tr><th>Waktu</th><th>Poin</th><th>Keterangan</th></tr></thead>
            <tbody>{a.poinLog.map((p) => <tr key={p.id}><td>{fmt(p.createdAt)}</td><td><PoinBadge poin={p.poin} /></td><td>{p.alasan}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
