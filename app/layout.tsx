import { appName } from "@/lib/brand";
import "@fontsource-variable/lora/index.css";
import "@fontsource-variable/dm-sans/index.css";
import "./globals.css";
import "./studio.css";
import "./websites.css";
import "./media.css";
import "./timeline.css";
export const metadata = {
  title: appName,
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
