import Link from "next/link";
import { prisma } from "@/lib/db";
import { Flash } from "@/components/ui";
import FormAksi from "@/components/FormAksi";
import { buatUser } from "@/app/actions/pengguna";
import { CorbelTitle, CorbelSub, CorbelCard, CorbelRow } from "@/components/CorbelPageMotion";

const PERAN = { KEAMANAN: "Petugas Keamanan", BENDAHARA: "Bendahara", PENGASUH: "Pengasuh", WALI: "Wali Santri" };
const PER_HALAMAN = 30;

export default async function Pengguna({ searchParams }) {
  const q = (searchParams?.q || "").trim();
  const peran = PERAN[searchParams?.peran] ? searchParams.peran : "";
  const status = ["aktif", "nonaktif"].includes(searchParams?.status) ? searchParams.status : "";
  const halaman = Math.max(1, Number(searchParams?.page) || 1);

  const where = {
    ...(peran && { role: peran }),
    ...(status && { aktif: status === "aktif" }),
    ...(q && { OR: [{ nama: { contains: q } }, { username: { contains: q } }] }),
  };
  const [daftar, jumlah, grup, nonaktif] = await Promise.all([
    prisma.user.findMany({ where, orderBy: [{ role: "asc" }, { nama: "asc" }], skip: (halaman - 1) * PER_HALAMAN, take: PER_HALAMAN }),
    prisma.user.count({ where }),
    prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
    prisma.user.count({ where: { aktif: false } }),
  ]);
  const hit = Object.fromEntries(grup.map((g) => [g.role, g._count._all]));
  const jmlHal = Math.max(1, Math.ceil(jumlah / PER_HALAMAN));
  const qs = (p) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (peran) u.set("peran", peran);
    if (status) u.set("status", status);
    u.set("page", String(p));
    return `/keamanan/pengguna?${u.toString()}`;
  };

  return (
    <>
      <CorbelTitle text="Pengguna" />
      <CorbelSub>Kelola akun semua peran: buat akun, reset password, dan nonaktifkan akun.</CorbelSub>
      <Flash searchParams={searchParams} />

      <div className="stat-grid">
        {Object.entries(PERAN).map(([k, l]) => <div className="stat" key={k}><div className="n">{hit[k] || 0}</div><div className="l">{l}</div></div>)}
        <div className="stat"><div className="n">{nonaktif}</div><div className="l">Akun nonaktif</div></div>
      </div>

      <CorbelCard i={1} className="card" style={{ maxWidth: 640 }}>
        <h2>Buat akun baru</h2>
        <FormAksi action={buatUser} label="Buat akun" pendingLabel="Membuat...">
          <div className="row2">
            <label>Peran
              <select name="role" required defaultValue="">
                <option value="" disabled>Pilih peran</option>
                {Object.entries(PERAN).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </label>
            <label>Username<input name="username" required placeholder="huruf kecil/angka" autoComplete="off" /></label>
          </div>
          <div className="row2">
            <label>Nama lengkap<input name="nama" required /></label>
            <label>No. HP/WhatsApp (opsional)<input name="phone" /></label>
          </div>
          <span className="mute">Password dibuat acak dan hanya tampil sekali setelah akun dibuat.</span>
        </FormAksi>
      </CorbelCard>

      <CorbelCard i={2} className="card">
        <form className="f" style={{ gridTemplateColumns: "2fr 1fr 1fr auto", alignItems: "end" }}>
          <label>Cari nama / username<input name="q" defaultValue={q} /></label>
          <label>Peran
            <select name="peran" defaultValue={peran}>
              <option value="">Semua</option>
              {Object.entries(PERAN).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <label>Status
            <select name="status" defaultValue={status}>
              <option value="">Semua</option><option value="aktif">Aktif</option><option value="nonaktif">Nonaktif</option>
            </select>
          </label>
          <button className="btn" type="submit">Filter</button>
        </form>
        <div className="scroll" style={{ marginTop: ".9rem" }}>
          <table>
            <thead><tr><th>Nama</th><th>Username</th><th>Peran</th><th>HP</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {daftar.map((u, idx) => (
                <CorbelRow key={u.id} i={idx}>
                  <td>{u.nama}</td><td><code>{u.username}</code></td><td>{PERAN[u.role]}</td><td>{u.phone || "-"}</td>
                  <td>{u.aktif ? <span className="badge ok">Aktif</span> : <span className="badge err">Nonaktif</span>}</td>
                  <td><Link className="btn sec kecil" href={`/keamanan/pengguna/${u.id}`}>Kelola</Link></td>
                </CorbelRow>
              ))}
              {daftar.length === 0 && <tr><td colSpan={6} className="mute">Tidak ada akun.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="pager">
          {halaman > 1 && <Link className="btn sec kecil" href={qs(halaman - 1)}>Sebelumnya</Link>}
          <span className="mute">Halaman {halaman} dari {jmlHal} ({jumlah} akun)</span>
          {halaman < jmlHal && <Link className="btn sec kecil" href={qs(halaman + 1)}>Berikutnya</Link>}
        </div>
      </CorbelCard>
    </>
  );
}
