import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { Flash, StatusBadge, JenisBadge, PoinBadge } from "@/components/ui";
import { fmt } from "@/lib/time";
import { statusPoin } from "@/lib/rules";
import { tambahPenjemput, hapusPenjemput, tandaiPemanggilan } from "@/app/actions/keamanan";
import { resetPasswordUser } from "@/app/actions/pengguna";
import FormAksi from "@/components/FormAksi";
import { waPemanggilan } from "@/lib/pemanggilan";
import { POIN_PANGGIL_ORTU, POIN_KELUAR } from "@/lib/rules";

export default async function DetailSantri({ params, searchParams }) {
  const id = Number(params.id);
  if (!id) notFound();
  const s = await prisma.santri.findUnique({
    where: { id },
    include: {
      wali: true, tahunAjaran: true, penjemput: { orderBy: { id: "asc" } },
      izin: { orderBy: { createdAt: "desc" }, take: 15, include: { penjemput: true } },
      poinLog: { orderBy: { createdAt: "desc" }, take: 15 },
      pemanggilan: { orderBy: { createdAt: "desc" }, take: 5, include: { petugas: true } },
    },
  });
  if (!s) notFound();
  const sp = statusPoin(s.poin);

  return (
    <>
      <p><Link href="/keamanan/santri">&larr; Kembali ke data santri</Link></p>
      <h1>{s.nama}</h1>
      <p className="sub">NIS {s.nis} | {s.gender === "L" ? "Putra" : "Putri"} | Kelas {s.kelas} | Tahun ajaran {s.tahunAjaran.nama}</p>
      <Flash searchParams={searchParams} />

      <div className="stat-grid">
        <div className="stat"><div className="n">{s.poin}</div><div className="l">Poin pelanggaran <br /><span className={`badge ${sp.level === "aman" ? "ok" : sp.level === "waspada" ? "warn" : "err"}`}>{sp.teks}</span></div></div>
        <div className="stat"><div className="n" style={{ fontSize: "1.1rem" }}>{s.wali.nama}</div><div className="l">Wali ({s.wali.phone || "-"})</div></div>
      </div>

      <div className="card">
        <h2>Akun wali</h2>
        <table>
          <tbody>
            <tr><td style={{ width: 160 }}>Nama wali</td><td>{s.wali.nama}</td></tr>
            <tr><td>Username login</td><td><code>{s.wali.username}</code></td></tr>
            <tr><td>No. HP/WhatsApp</td><td>{s.wali.phone || "-"}</td></tr>
          </tbody>
        </table>
        <div style={{ marginTop: ".8rem", maxWidth: 520 }}>
          <FormAksi action={resetPasswordUser} label="Reset password (acak)" pendingLabel="Mereset..." kelas="btn sec kecil">
            <input type="hidden" name="userId" value={s.wali.id} />
            <span className="mute">Password acak baru tampil sekali. Sampaikan ke wali, lalu minta menggantinya lewat menu Ubah password.</span>
          </FormAksi>
        </div>
      </div>

      {s.poin >= POIN_PANGGIL_ORTU && (
        <div className="card">
          <h2>Pemanggilan orang tua</h2>
          <p>
            Poin {s.poin}: {s.poin >= POIN_KELUAR ? "mencapai batas dikeluarkan dari pondok." : "orang tua perlu dipanggil ke pondok."}
          </p>
          <div className="aksi">
            {s.wali.phone
              ? <a className="btn" target="_blank" rel="noreferrer" href={waPemanggilan(s, s.wali)}>Kirim WhatsApp pemberitahuan</a>
              : <span className="badge warn">Nomor HP wali belum diisi</span>}
            <Link className="btn sec" href={`/keamanan/santri/${s.id}/surat`}>Surat pemanggilan (cetak)</Link>
            <form action={tandaiPemanggilan}>
              <input type="hidden" name="santriId" value={s.id} />
              <button className="btn sec" type="submit">Tandai sudah dihubungi</button>
            </form>
          </div>
          {s.pemanggilan.length > 0 && (
            <p className="mute" style={{ marginTop: ".6rem" }}>
              Terakhir dihubungi: {fmt(s.pemanggilan[0].createdAt)} oleh {s.pemanggilan[0].petugas.nama} (poin {s.pemanggilan[0].poin}).
            </p>
          )}
        </div>
      )}

      <div className="cols">
        {s.gender === "P" && (
        <div className="card">
          <h2>Penjemput terdaftar</h2>
          <p className="mute">Santriwati hanya boleh dijemput oleh nama di daftar ini saat izin pulang (minimal 1).</p>
          <table>
            <thead><tr><th>Nama</th><th>Hubungan</th><th>HP</th><th></th></tr></thead>
            <tbody>
              {s.penjemput.map((p) => (
                <tr key={p.id}>
                  <td>{p.nama}</td><td>{p.hubungan}</td><td>{p.phone || "-"}</td>
                  <td>
                    <form action={hapusPenjemput}>
                      <input type="hidden" name="id" value={p.id} />
                      <input type="hidden" name="santriId" value={s.id} />
                      <button className="btn bahaya kecil" type="submit">Hapus</button>
                    </form>
                  </td>
                </tr>
              ))}
              {s.penjemput.length === 0 && <tr><td colSpan={4} className="mute">Belum ada penjemput terdaftar.</td></tr>}
            </tbody>
          </table>
          <form action={tambahPenjemput} className="f" style={{ marginTop: ".8rem" }}>
            <input type="hidden" name="santriId" value={s.id} />
            <div className="row2">
              <label>Nama penjemput<input name="nama" required /></label>
              <label>Hubungan<input name="hubungan" required placeholder="Ayah / Ibu / Kakak / Paman" /></label>
            </div>
            <label>No. HP (opsional)<input name="phone" /></label>
            <button className="btn" type="submit">Tambah penjemput</button>
          </form>
        </div>
        )}

        <div className="card">
          <h2>Riwayat poin</h2>
          <table>
            <thead><tr><th>Waktu</th><th>Poin</th><th>Alasan</th></tr></thead>
            <tbody>
              {s.poinLog.map((p) => <tr key={p.id}><td>{fmt(p.createdAt)}</td><td><PoinBadge poin={p.poin} /></td><td>{p.alasan}</td></tr>)}
              {s.poinLog.length === 0 && <tr><td colSpan={3} className="mute">Belum ada pelanggaran.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2>Riwayat izin</h2>
          <Link className="btn kecil" href={`/keamanan/izin/baru?nis=${s.nis}`}>Buat izin untuk santri ini</Link>
        </div>
        <div className="scroll"><table>
          <thead><tr><th>Jenis</th><th>Dari</th><th>Sampai</th><th>Status</th><th>Penjemput</th></tr></thead>
          <tbody>
            {s.izin.map((i) => (
              <tr key={i.id}>
                <td><JenisBadge jenis={i.jenis} /></td><td>{fmt(i.mulai)}</td><td>{fmt(i.selesai)}</td>
                <td><StatusBadge status={i.status} /></td><td>{i.penjemput ? `${i.penjemput.nama} (${i.penjemput.hubungan})` : "-"}</td>
              </tr>
            ))}
            {s.izin.length === 0 && <tr><td colSpan={5} className="mute">Belum ada izin.</td></tr>}
          </tbody>
        </table></div>
      </div>
    </>
  );
}
