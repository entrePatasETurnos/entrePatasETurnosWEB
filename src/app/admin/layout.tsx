import { Suspense } from "react";
import { ChatMount } from "@/components/chat/ChatMount";

/**
 * Every /admin page, plus Nerinho's chat (spec 012). The chat lives in the layout so it stays
 * connected and open while the person moves between pages of this area.
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      {children}
      <Suspense fallback={null}>
        <ChatMount />
      </Suspense>
    </>
  );
}
