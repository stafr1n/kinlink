import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "亲连 KinLink · AI 陪伴与真人直连",
  description: "亲连 KinLink，一处留给远方亲人的聊天空间。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

