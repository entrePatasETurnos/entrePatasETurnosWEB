"use client";

import type { Ref } from "react";
import { COPY } from "@/lib/chat/persona";
import { NerinhoAvatar } from "./NerinhoAvatar";
import styles from "./chat.module.css";

/** The minimized chat: Nerinho's face in a corner, with the count of replies not yet seen. */
export function ChatBadge({ unread, onOpen, ref }: { unread: number; onOpen(): void; ref?: Ref<HTMLButtonElement> }) {
  return (
    <button ref={ref} type="button" className={styles.badge} onClick={onOpen} aria-label={COPY.openBadge(unread)}>
      <NerinhoAvatar size={56} decorative />
      {unread > 0 && (
        <span className={styles.unread} aria-hidden="true">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
}
