import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import ErrorReporter from "@/components/ErrorReporter";
import { TEST_FULL_NAME, TEST_NAME } from "@/config";
import "./globals.css";

export const metadata: Metadata = {
  title: `${TEST_NAME} · ${TEST_FULL_NAME}`,
  robots: { index: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1f5f73",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ErrorReporter />
        {children}
      </body>
    </html>
  );
}
