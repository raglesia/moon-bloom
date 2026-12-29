import "@fontsource-variable/lora/index.css";
import "@fontsource-variable/dm-sans/index.css";
import "./globals.css";
export const metadata = {
  title: "Chapter 18",
  robots: { index: false, follow: false },
};
export const viewport = { viewportFit: "cover" };
export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
