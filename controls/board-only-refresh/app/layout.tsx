import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "折印 FOLDPRESS · 社区小印坊",
    template: "%s · 折印 FOLDPRESS",
  },
  description: "虚构社区小印坊的排产与取件跟单台。",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
