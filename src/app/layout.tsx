import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "모임챗",
  description: "AI 봇이 일정, 정산, 요약을 도와주는 친구 모임 채팅",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
