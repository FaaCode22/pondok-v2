import { prisma } from "@/lib/db";
import { Flash } from "@/components/ui";
import { fmtTgl } from "@/lib/time";
import { tambahUjian, hapusUjian } from "@/app/actions/keamanan";
import { CorbelTitle, CorbelSub, CorbelCard, CorbelRow } from "@/components/CorbelPageMotion";

const JENIS_UJIAN = [
  "Ujian Tengah Semester Ganjil",
  "Ujian Akhir Semester Ganjil",
  "Ujian Tengah Semester Genap",
  "Ujian Akhir Semester Genap",
  "Ujian Kenaikan Kelas",
  "Ujian Praktik / Lisan",
];

export default async function PekanUjian({ searchParams }) {
  const [daftar, tahunAjaran] = await Promise.all([
    prisma.pekanUjian.findMany({ include: { tahunAjaran: true }, orderBy: { mulai: "desc" } }),
    prisma.tahunAjaran.findMany({ orderBy: { nama: "desc" } }),
  ]);
  const sekarang = new Date();
  const aktifTA = tahunAjaran.find((t) => t.aktif);

  return (
    <>
      <CorbelTitle text="Pekan Ujian" />
      <CorbelSub>Selama pekan ujian, pembuatan dan persetujuan izin pulang dinonaktifkan otomatis (izin berobat tetap boleh).</CorbelSub>
      <Flash searchParams={searchParams} />

      <div className="cols">
        <CorbelCard i={1}>
          <h2>Tambah pekan ujian</h2>
          <form action={tambahUjian} className="f">
            <label>Jenis ujian
              <select name="nama" required defaultValue="">
                <option value="" disabled>Pilih jenis ujian</option>
                {JENIS_UJIAN.map((j) => <option key={j} value={j}>{j}</option>)}
              </select>
            </label>
            <label>Tahun ajaran
              <select name="tahunAjaranId" required defaultValue={aktifTA?.id || ""}>
                {tahunAjaran.map((t) => <option key={t.id} value={t.id}>{t.nama}{t.aktif ? " (aktif)" : ""}</option>)}
              </select>
            </label>
            <div className="row2">
              <label>Tanggal mulai<input type="date" name="mulai" required /></label>
              <label>Tanggal selesai<input type="date" name="selesai" required /></label>
            </div>
            <button className="btn" type="submit">Simpan</button>
          </form>
        </CorbelCard>

        <CorbelCard i={2}>
          <h2>Jadwal pekan ujian</h2>
          <table>
            <thead><tr><th>Ujian</th><th>Tanggal</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {daftar.map((u, idx) => {
                const berlangsung = u.mulai <= sekarang && u.selesai >= sekarang;
                const lewat = u.selesai < sekarang;
                return (
                  <CorbelRow key={u.id} i={idx}>
                    <td>{u.nama}<div className="mute">{u.tahunAjaran.nama}</div></td>
                    <td>{fmtTgl(u.mulai)} - {fmtTgl(u.selesai)}</td>
                    <td>{berlangsung ? <span className="badge err">Berlangsung (izin pulang off)</span> : lewat ? <span className="badge">Selesai</span> : <span className="badge warn">Akan datang</span>}</td>
                    <td>
                      <form action={hapusUjian}><input type="hidden" name="id" value={u.id} /><button className="btn bahaya kecil" type="submit">Hapus</button></form>
                    </td>
                  </CorbelRow>
                );
              })}
              {daftar.length === 0 && <tr><td colSpan={4} className="mute">Belum ada pekan ujian.</td></tr>}
            </tbody>
          </table>
        </CorbelCard>
      </div>
    </>
  );
}
