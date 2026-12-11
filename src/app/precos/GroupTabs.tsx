"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GROUPS } from "@/lib/price-list";
import styles from "./prices.module.css";

/**
 * Links to the three price pages. Always all three, so moving between them never waits for the
 * API; the current one is marked for assistive technology (contracts/ui-prices.md).
 */
export function GroupTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Categorias de preço">
      <ul className={styles.tabs}>
        {GROUPS.map(({ slug, name }) => {
          const href = `/precos/${slug}`;
          return (
            <li key={slug}>
              <Link href={href} className={styles.tab} aria-current={pathname === href ? "page" : undefined}>
                {name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
