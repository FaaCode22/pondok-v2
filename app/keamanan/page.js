import Link from "next/link";
import { prisma } from "@/lib/db";
import { Flash, PoinBadge } from "@/components/ui";
import CorbelHome from "@/components/CorbelHome";
import { dataBerandaKeamanan } from "@/lib/corbel-data";
import { waPemanggilan } from "@/lib/pemanggilan";
import { bagianWIB, awalHariWIB, fmt, fmtTgl, durasiTeks } from "@/lib/time";

export default async function Beranda({ searchParams }) {
  const sekarang = new Date();
  const awalHari = awalHariWIB(bagianWIB().ymd);

  const [total, putra, putri, diLuar, menungguKeamanan, ujianAktif, poinTinggi] = await Promise.all([
    prisma.santri.count({ where: { aktif: true } }),
    prisma.santri.count({ where: { aktif: true, gender: "L" } }),
    prisma.santri.count({ where: { aktif: true, gender: "P" } }),
    prisma.izin.findMany({
      where: { keluarAt: { not: null }, kembaliAt: null },
      include: { santri: true },
      orderBy: { selesai: "asc" },
    }),
    prisma.izin.count({ where: { status: "DIAJUKAN" } }),
    prisma.pekanUjian.findMany({ where: { selesai: { gte: awalHari } }, orderBy: { mulai: "asc" }, take: 3 }),
    prisma.santri.findMany({ where: { aktif: true, poin: { gte: 50 } }, orderBy: { poin: "desc" }, take: 10, include: { wali: true } }),
  ]);

  const sedangUjian = ujianAktif.find((u) => u.mulai <= sekarang && u.selesai >= sekarang);
  const corbel = await dataBerandaKeamanan();

  return (
    <>
      <Flash searchParams={searchParams} />
      <CorbelHome data={corbel} />

      {sedangUjian && (
        <div className="banner">Sedang pekan ujian: <b>{sedangUjian.nama}</b> ({fmtTgl(sedangUjian.mulai)} - {fmtTgl(sedangUjian.selesai)}). Izin pulang dinonaktifkan, kecuali izin berobat.</div>
      )}

      <div className="cols" style={{ marginTop: "1rem" }}>
        <div className="card">
          <h2>Santri di luar pondok</h2>
          {diLuar.length === 0 ? <p className="mute">Tidak ada santri di luar.</p> : (
            <div className="scroll"><table>
              <thead><tr><th>Santri</th><th>Jenis</th><th>Batas kembali</th><th></th></tr></thead>
              <tbody>
                {diLuar.map((i) => {
                  const telat = Math.round((sekarang - i.selesai) / 60000);
                  return (
                    <tr key={i.id}>
                      <td>{i.santri.nama}<div className="mute">{i.santri.nis}</div></td>
                      <td>{i.jenis}</td>
                      <td>{fmt(i.selesai)}</td>
                      <td>{telat > 0 && i.jenis !== "BEROBAT" ? <span className="badge err">Telat {durasiTeks(telat)}</span> : <span className="badge ok">Sesuai waktu</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          )}
        </div>

        <div className="card">
          <h2>Poin pelanggaran tinggi (50 ke atas)</h2>
          {poinTinggi.length === 0 ? <p className="mute">Belum ada.</p> : (
            <table>
              <thead><tr><th>Santri</th><th>Poin</th><th>Tindak lanjut</th><th></th></tr></thead>
              <tbody>
                {poinTinggi.map((s) => (
                  <tr key={s.id}>
                    <td><Link href={`/keamanan/santri/${s.id}`}>{s.nama}</Link></td>
                    <td><PoinBadge poin={s.poin} /></td>
                    <td>{s.poin >= 100 ? "Dikeluarkan" : "Panggil orang tua"}</td>
                    <td>
                      <div className="aksi">
                        {s.wali.phone && <a className="btn kecil" target="_blank" rel="noreferrer" href={waPemanggilan(s, s.wali)}>WhatsApp</a>}
                        <Link className="btn sec kecil" href={`/keamanan/santri/${s.id}/surat`}>Surat</Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="card">
        <h2>Pekan ujian mendatang</h2>
        {ujianAktif.length === 0 ? <p className="mute">Belum ada pekan ujian terjadwal. <Link href="/keamanan/ujian">Tambah pekan ujian</Link></p> : (
          <ul>{ujianAktif.map((u) => <li key={u.id}>{u.nama}: {fmtTgl(u.mulai)} - {fmtTgl(u.selesai)}</li>)}</ul>
        )}
      </div>
    </>
  );
}
