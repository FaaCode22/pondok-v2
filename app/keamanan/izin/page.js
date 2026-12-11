import Link from "next/link";
import { prisma } from "@/lib/db";
import { Flash, StatusBadge, JenisBadge } from "@/components/ui";
import { fmt, durasiTeks } from "@/lib/time";
import { aksiIzinKeamanan, tandaiWaDikirim } from "@/app/actions/keamanan";
import { waPenolakan } from "@/lib/pemanggilan";
import { CorbelTitle, CorbelSub, CorbelCard, CorbelRow } from "@/components/CorbelPageMotion";

const TAB = [
  ["aktif", "Perlu tindakan"],
  ["DIAJUKAN", "Pengajuan wali"],
  ["MENUNGGU_PENGASUH", "Menunggu pengasuh"],
  ["DISETUJUI", "Disetujui"],
  ["SELESAI", "Selesai"],
  ["DITOLAK", "Ditolak"],
  ["semua", "Semua"],
];

function Aksi({ id, aksi, label, kelas = "btn kecil", disabled = false, title }) {
  return (
    <form action={aksiIzinKeamanan}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="aksi" value={aksi} />
      <button className={kelas} type="submit" disabled={disabled} title={title}>{label}</button>
    </form>
  );
}

export default async function DaftarIzin({ searchParams }) {
  const status = searchParams?.status || "aktif";
  const where =
    status === "aktif" ? { status: { in: ["DIAJUKAN", "DISETUJUI"] } }
    : status === "semua" ? {}
    : { status };

  const [daftar, grup, belumWa] = await Promise.all([
    prisma.izin.findMany({
      where, include: { santri: { include: { wali: true } }, penjemput: true, dibuatOleh: true },
      orderBy: { createdAt: "desc" }, take: 100,
    }),
    prisma.izin.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.izin.count({ where: { status: "DITOLAK", ditolakOleh: "PENGASUH", waDikirim: false } }),
  ]);
  const sekarang = new Date();
  const ujian = await prisma.pekanUjian.findMany({ where: { selesai: { gte: sekarang } } });
  const bentrokUjian = (i) => i.jenis === "PULANG" && ujian.some((u) => u.mulai <= i.selesai && u.selesai >= i.mulai);

  const hitung = Object.fromEntries(grup.map((g) => [g.status, g._count._all]));
  const jumlahTab = {
    aktif: (hitung.DIAJUKAN || 0) + (hitung.DISETUJUI || 0),
    DIAJUKAN: hitung.DIAJUKAN || 0,
    MENUNGGU_PENGASUH: hitung.MENUNGGU_PENGASUH || 0,
    DISETUJUI: hitung.DISETUJUI || 0,
    DITOLAK: belumWa,
  };
  const perhatian = new Set(["DIAJUKAN", "MENUNGGU_PENGASUH", "DITOLAK"]);

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: ".5rem" }}>
        <div>
          <CorbelTitle text="Izin Santri" />
          <CorbelSub>Izin keluar, izin pulang, dan izin berobat.</CorbelSub>
        </div>
        <Link className="btn" href="/keamanan/izin/baru">+ Buat izin baru</Link>
      </div>
      <Flash searchParams={searchParams} />

      <div className="aksi" style={{ marginBottom: ".8rem" }}>
        {TAB.map(([k, l]) => (
          <Link key={k} href={`/keamanan/izin?status=${k}`} className={`btn kecil ${status === k ? "" : "sec"}`}>
            {l}
            {jumlahTab[k] > 0 && <span className={`tabcount ${perhatian.has(k) ? "hot" : ""}`}>{jumlahTab[k]}</span>}
          </Link>
        ))}
      </div>

      <CorbelCard i={1} className="card scroll">
        <table>
          <thead><tr><th>Santri</th><th>Jenis</th><th>Jadwal</th><th>Status</th><th>Realisasi</th><th>Aksi</th></tr></thead>
          <tbody>
            {daftar.map((i, idx) => {
              const diLuar = i.keluarAt && !i.kembaliAt;
              const telat = diLuar ? Math.round((sekarang - i.selesai) / 60000) : 0;
              return (
                <CorbelRow key={i.id} i={idx}>
                  <td>{i.santri.nama}<div className="mute">{i.santri.nis} | {i.santri.gender === "L" ? "Putra" : "Putri"}</div></td>
                  <td><JenisBadge jenis={i.jenis} /><div className="mute">{i.alasan}</div></td>
                  <td>{fmt(i.mulai)}<br />s/d {fmt(i.selesai)}
                    {i.penjemput && <div className="mute">Penjemput: {i.penjemput.nama} ({i.penjemput.hubungan})</div>}
                    <div className="mute">Dibuat oleh {i.dibuatOleh.nama}</div>
                  </td>
                  <td><StatusBadge status={i.status} />{i.catatan && <div className="mute">{i.catatan}</div>}</td>
                  <td>
                    {i.keluarAt ? <div>Keluar: {fmt(i.keluarAt)}</div> : <div className="mute">Belum keluar</div>}
                    {i.kembaliAt && <div>Kembali: {fmt(i.kembaliAt)}{i.telatMenit > 0 && i.jenis !== "BEROBAT" && <span className="badge err" style={{ marginLeft: 4 }}>telat {durasiTeks(i.telatMenit)}</span>}</div>}
                    {diLuar && telat > 0 && i.jenis !== "BEROBAT" && <span className="badge err">Sudah lewat {durasiTeks(telat)}</span>}
                  </td>
                  <td>
                    <div className="aksi">
                      {i.status === "DIAJUKAN" && (
                        <>
                          <Aksi id={i.id} aksi="setuju" label="Setujui" disabled={bentrokUjian(i)} title={bentrokUjian(i) ? "Bertepatan dengan pekan ujian" : undefined} />
                          <form action={aksiIzinKeamanan}>
                            <input type="hidden" name="id" value={i.id} />
                            <input type="hidden" name="aksi" value="tolak" />
                            <input type="text" name="catatan" placeholder="Alasan penolakan" />
                            <button className="btn bahaya kecil" type="submit">Tolak</button>
                          </form>
                        </>
                      )}
                      {i.status === "DITOLAK" && i.ditolakOleh === "PENGASUH" && (
                        i.waDikirim ? <span className="badge ok">WhatsApp terkirim</span> : (
                          <>
                            {i.santri.wali.phone
                              ? <a className="btn kecil" target="_blank" rel="noreferrer"
                                  href={waPenolakan({ jadwal: `${fmt(i.mulai)} s/d ${fmt(i.selesai)}`, alasan: i.catatan || "-" }, i.santri, i.santri.wali)}>
                                  Kirim WhatsApp ke wali
                                </a>
                              : <span className="badge warn">HP wali kosong</span>}
                            <form action={tandaiWaDikirim}>
                              <input type="hidden" name="id" value={i.id} />
                              <button className="btn sec kecil" type="submit">Tandai sudah dikirim</button>
                            </form>
                          </>
                        )
                      )}
                      {i.status === "MENUNGGU_PENGASUH" && <span className="mute">Menunggu keputusan pengasuh</span>}
                      {i.status === "DISETUJUI" && !i.keluarAt && <Aksi id={i.id} aksi="keluar" label="Catat keluar" />}
                      {i.status === "DISETUJUI" && diLuar && <Aksi id={i.id} aksi="kembali" label="Catat kembali" />}
                    </div>
                  </td>
                </CorbelRow>
              );
            })}
            {daftar.length === 0 && <tr><td colSpan={6} className="mute">Tidak ada data.</td></tr>}
          </tbody>
        </table>
      </CorbelCard>
    </>
  );
}
