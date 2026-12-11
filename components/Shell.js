import { logout } from "@/app/actions/auth";
import CorbelShell from "@/components/CorbelShell";
import RolePageTransition from "@/components/RolePageTransition";

const NAMA_PERAN = { KEAMANAN: "Petugas Keamanan", BENDAHARA: "Bendahara", PENGASUH: "Pengasuh", WALI: "Wali Santri" };

export default function Shell({ session, links, mobileLinks, mobileBellHref, mobileBellBadge = 0, children }) {
  return (
    <CorbelShell
      roleLabel={NAMA_PERAN[session.role]}
      userName={session.nama}
      links={links}
      mobileLinks={mobileLinks}
      mobileBellHref={mobileBellHref}
      mobileBellBadge={mobileBellBadge}
      logoutAction={logout}
    >
      <RolePageTransition>{children}</RolePageTransition>
    </CorbelShell>
  );
}
