import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon, ChatIcon, HeartIcon, InstagramIcon, PawIcon } from "@/components/icons";
import { INSTAGRAM_LABEL, INSTAGRAM_URL, WHATSAPP_LABEL, WHATSAPP_URL } from "./contact";
import { GroupTabs } from "./GroupTabs";
import styles from "./prices.module.css";

export const metadata: Metadata = { title: "Preços" };

/**
 * Frame of the public price pages (spec 012), after the flyers: logo and tagline on top, the
 * group tabs, and the closing band. Static: it reads no session and no data.
 */
export default function PricesLayout({ children }: LayoutProps<"/precos">) {
  return (
    <div className={styles.page}>
      <header className={`container ${styles.header}`}>
        <Link href="/" className={styles.home}>
          <ArrowLeftIcon size={16} /> Início
        </Link>
        <Link href="/precos" className={styles.brand}>
          <span className={styles.brandMark}>
            <PawIcon size={40} />
          </span>
          <span className={styles.brandName}>Entre Patas e Turnos</span>
        </Link>
        <p className={styles.tagline}>Creche canina • Banho &amp; Tosa • Hotel • Adestramento</p>
        <GroupTabs />
      </header>

      <main className={`container ${styles.main}`}>{children}</main>

      <footer className={styles.band}>
        <div className={`container ${styles.bandInner}`}>
          <p className={styles.motto}>
            <HeartIcon size={28} />
            <span>
              <strong>Cuidado, carinho e respeito</strong>
              <em>em todos os turnos!</em>
            </span>
          </p>
          <ul className={styles.contacts}>
            <li>
              <a href={WHATSAPP_URL}>
                <ChatIcon size={22} /> WhatsApp {WHATSAPP_LABEL}
              </a>
            </li>
            <li>
              <a href={INSTAGRAM_URL}>
                <InstagramIcon size={22} /> {INSTAGRAM_LABEL}
              </a>
            </li>
          </ul>
        </div>
      </footer>
    </div>
  );
}
