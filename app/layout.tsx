import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

// 这就是告诉浏览器去读取 PWA 配置的地方
export const metadata: Metadata = {
  title: "亲连 KinLink",
  description: "连接时空，让陪伴没有距离",
  manifest: "/manifest.json", // 关键代码在这里！
};

// 设置手机顶部状态栏的颜色
export const viewport: Viewport = {
  themeColor: "#2563eb",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className={inter.className}>{children}</body>
    </html>
  );
}