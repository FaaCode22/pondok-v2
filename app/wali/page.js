import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { Flash, StatusBadge } from "@/components/ui";
import { rupiah, fmtTgl } from "@/lib/time";
import { statusSekarang } from "@/lib/status";
import { BATAS_AMBIL_HARIAN } from "@/lib/rules";
import CorbelHome from "@/components/CorbelHome";
import { dataBerandaWali } from "@/lib/corbel-data";

function inisialNama(nama) {
  return String(nama || "")
    .trim()
    .split(/\s+/)
    .map((w) => w[0] || "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function rentangIzin(mulai, selesai) {
  const a = fmtTgl(mulai);
  const b = fmtTgl(selesai);
  return a === b ? a : `${a} \u2013 ${b}`;
}

export default async function BerandaWali({ searchParams }) {
  const s = await requireRole("WALI");
  const anak = await prisma.santri.findMany({
    where: { waliId: s.id },
    include: { izin: { orderBy: { createdAt: "desc" }, take: 10 } },
    orderBy: { nama: "asc" },
  });

  const izinTerakhir = anak
    .flatMap((a) => a.izin.map((i) => ({ ...i, anakNama: a.nama })))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);
  const corbel = await dataBerandaWali(s.id);

  return (
    <>
      <Flash searchParams={searchParams} />
      {anak.length === 0 && <div className="card">Belum ada santri yang terhubung dengan akun ini.</div>}
      <CorbelHome data={corbel}>
        {anak.length > 0 && (
          <>
            <div className="stat-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 320px), 1fr))", marginTop: "1rem" }}>
              {anak.map((a) => {
                const st = statusSekarang(a.izin);
                return (
                  <div className="card" key={a.id} style={{ marginBottom: 0 }}>
                    <div className="wali-child-header">
                      <div className="wali-avatar" aria-hidden="true">{inisialNama(a.nama)}</div>
                      <div>
                        <h2 className="wali-child-name">{a.nama}</h2>
                        <div className="wali-child-meta">NIS {a.nis} | {a.gender === "L" ? "Putra" : "Putri"} | Kelas {a.kelas}</div>
                      </div>
                    </div>
                    <div className="wali-mini-stats">
                      <div className="wali-mini-tile">
                        <small>Saldo uang saku</small>
                        <strong>{rupiah(a.saldo)}</strong>
                        {a.saldo < BATAS_AMBIL_HARIAN && <div><span className="badge warn">Menipis</span></div>}
                      </div>
                      <div className="wali-mini-tile">
                        <small>Poin pelanggaran</small>
                        <strong>{a.poin}</strong>
                      </div>
                    </div>
                    <div className="wali-status-line">
                      <span className={`badge ${st.level}`}>Status sekarang</span>
                      <span>{st.teks}.</span>
                    </div>
                    <Link className="btn full" href={`/wali/anak/${a.id}`}>Lihat detail &amp; ajukan izin</Link>
                  </div>
                );
              })}
            </div>

            <div className="card" style={{ marginTop: "1rem" }}>
              <h2>Izin terakhir</h2>
              {izinTerakhir.length === 0 ? (
                <p className="mute" style={{ marginBottom: 0 }}>Belum ada riwayat izin.</p>
              ) : (
                <div>
                  {izinTerakhir.map((i) => (
                    <div className="izin-item" key={i.id}>
                      <div>
                        <b>{i.alasan || (i.jenis === "PULANG" ? "Izin pulang" : i.jenis === "BEROBAT" ? "Berobat" : "Izin keluar")}</b>
                        <small>
                          {anak.length > 1 ? `${i.anakNama} · ` : ""}
                          {rentangIzin(i.mulai, i.selesai)}
                        </small>
                      </div>
                      <StatusBadge status={i.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </CorbelHome>
    </>
  );
}
