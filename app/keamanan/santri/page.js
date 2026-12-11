import Link from "next/link";
import { prisma } from "@/lib/db";
import { Flash, PoinBadge } from "@/components/ui";
import FormSantri from "@/components/FormSantri";
import { tambahSantri, tambahTahunAjaran, aktifkanTahunAjaran } from "@/app/actions/keamanan";
import { CorbelTitle, CorbelSub, CorbelCard, CorbelRow } from "@/components/CorbelPageMotion";

const PER_HALAMAN = 40;

export default async function DataSantri({ searchParams }) {
  const q = (searchParams?.q || "").trim();
  const gender = ["L", "P"].includes(searchParams?.gender) ? searchParams.gender : "";
  const ta = Number(searchParams?.ta) || 0;
  const halaman = Math.max(1, Number(searchParams?.page) || 1);

  const where = {
    aktif: true,
    ...(gender && { gender }),
    ...(ta && { tahunAjaranId: ta }),
    ...(q && { OR: [{ nama: { contains: q } }, { nis: { contains: q } }] }),
  };

  const [daftar, jumlah, total, putra, putri, tahunAjaran, waliList] = await Promise.all([
    prisma.santri.findMany({ where, include: { wali: true, tahunAjaran: true }, orderBy: { nis: "asc" }, skip: (halaman - 1) * PER_HALAMAN, take: PER_HALAMAN }),
    prisma.santri.count({ where }),
    prisma.santri.count({ where: { aktif: true } }),
    prisma.santri.count({ where: { aktif: true, gender: "L" } }),
    prisma.santri.count({ where: { aktif: true, gender: "P" } }),
    prisma.tahunAjaran.findMany({ orderBy: { nama: "desc" } }),
    prisma.user.findMany({ where: { role: "WALI" }, select: { username: true, nama: true }, orderBy: { username: "asc" } }),
  ]);
  const aktifTA = tahunAjaran.find((t) => t.aktif);
  const jmlHal = Math.max(1, Math.ceil(jumlah / PER_HALAMAN));
  const qs = (p) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (gender) u.set("gender", gender);
    if (ta) u.set("ta", String(ta));
    u.set("page", String(p));
    return `/keamanan/santri?${u.toString()}`;
  };

  return (
    <>
      <CorbelTitle text="Data Santri" />
      <CorbelSub>Total {total} santri aktif: {putra} putra, {putri} putri.</CorbelSub>
      <Flash searchParams={searchParams} />

      <div className="cols">
        <CorbelCard i={1}>
          <h2>Tambah santri</h2>
          <FormSantri action={tambahSantri} tahunAjaran={tahunAjaran} aktifId={aktifTA?.id} waliList={waliList} />
        </CorbelCard>

        <CorbelCard i={2}>
          <h2>Periode / tahun ajaran</h2>
          <table>
            <thead><tr><th>Tahun ajaran</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {tahunAjaran.map((t) => (
                <tr key={t.id}>
                  <td>{t.nama}</td>
                  <td>{t.aktif ? <span className="badge ok">Aktif</span> : <span className="badge">Tidak aktif</span>}</td>
                  <td>{!t.aktif && (
                    <form action={aktifkanTahunAjaran}><input type="hidden" name="id" value={t.id} /><button className="btn sec kecil" type="submit">Jadikan aktif</button></form>
                  )}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <form action={tambahTahunAjaran} className="f" style={{ marginTop: ".8rem" }}>
            <label>Tambah tahun ajaran<input name="nama" placeholder="2027/2028" required pattern="\d{4}/\d{4}" /></label>
            <button className="btn sec" type="submit">Tambah</button>
          </form>
        </CorbelCard>
      </div>

      <CorbelCard i={3}>
        <form className="f" style={{ gridTemplateColumns: "2fr 1fr 1fr auto", alignItems: "end" }}>
          <label>Cari nama / NIS<input name="q" defaultValue={q} /></label>
          <label>Jenis kelamin
            <select name="gender" defaultValue={gender}>
              <option value="">Semua</option><option value="L">Putra</option><option value="P">Putri</option>
            </select>
          </label>
          <label>Tahun ajaran
            <select name="ta" defaultValue={ta || ""}>
              <option value="">Semua</option>
              {tahunAjaran.map((t) => <option key={t.id} value={t.id}>{t.nama}</option>)}
            </select>
          </label>
          <button className="btn" type="submit">Filter</button>
        </form>

        <div className="scroll" style={{ marginTop: ".9rem" }}>
          <table>
            <thead><tr><th>NIS</th><th>Nama</th><th>L/P</th><th>Kelas</th><th>Tahun ajaran</th><th>Wali</th><th>Poin</th></tr></thead>
            <tbody>
              {daftar.map((s, idx) => (
                <CorbelRow key={s.id} i={idx}>
                  <td>{s.nis}</td>
                  <td><Link href={`/keamanan/santri/${s.id}`}>{s.nama}</Link></td>
                  <td>{s.gender}</td>
                  <td>{s.kelas}</td>
                  <td>{s.tahunAjaran.nama}</td>
                  <td>{s.wali.nama}</td>
                  <td><PoinBadge poin={s.poin} /></td>
                </CorbelRow>
              ))}
              {daftar.length === 0 && <tr><td colSpan={7} className="mute">Tidak ada data.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="pager">
          {halaman > 1 && <Link className="btn sec kecil" href={qs(halaman - 1)}>Sebelumnya</Link>}
          <span className="mute">Halaman {halaman} dari {jmlHal} ({jumlah} santri)</span>
          {halaman < jmlHal && <Link className="btn sec kecil" href={qs(halaman + 1)}>Berikutnya</Link>}
        </div>
      </CorbelCard>
    </>
  );
}
