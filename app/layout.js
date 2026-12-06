import "./globals.css";

export const metadata = {
  title: "InternAI — Find work that fits you",
  description: "Turn your résumé skills into thoughtful job role recommendations.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
