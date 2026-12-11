import "./globals.css";

export const metadata = {
  title: "Sistem Perizinan & Uang Saku Santri",
  description: "Perizinan santri dan pengelolaan uang saku pondok",
  icons: { icon: "/images/logoo.png" },
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
