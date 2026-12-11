import Link from "next/link";
import { GROUPS, type GroupSlug } from "@/lib/price-list";
import { WHATSAPP_URL } from "./contact";
import styles from "./prices.module.css";

/** Where the prices will appear, while the list is on its way (FR-018). */
export function PricesLoading() {
  return (
    <div className={styles.skeleton} aria-busy="true">
      <span className="visually-hidden">Carregando preços…</span>
      <span aria-hidden="true" />
      <span aria-hidden="true" />
      <span aria-hidden="true" />
    </div>
  );
}

/** The list could not be read: say so, offer to try again and a human to ask (FR-019). */
export function PricesUnavailable({ path }: { path: string }) {
  return (
    <div className={`${styles.message} ${styles.alert}`} role="alert">
      <p>
        <strong>Não foi possível carregar os preços agora.</strong> Tente de novo em instantes ou fale com a
        gente.
      </p>
      <div className={styles.actions}>
        <a href={path} className={styles.button}>
          Tentar de novo
        </a>
        <a href={WHATSAPP_URL} className={`${styles.button} ${styles.buttonOutline}`}>
          Falar no WhatsApp
        </a>
      </div>
    </div>
  );
}

/** Nothing on offer in this group right now (FR-020). */
export function PricesEmpty({ currentSlug }: { currentSlug: GroupSlug }) {
  const others = GROUPS.filter((group) => group.slug !== currentSlug);
  return (
    <div className={styles.message}>
      <p>Nenhum serviço com preço publicado nesta categoria agora.</p>
      <div className={styles.actions}>
        {others.map(({ slug, name }) => (
          <Link key={slug} href={`/precos/${slug}`} className={`${styles.button} ${styles.buttonOutline}`}>
            Ver {name}
          </Link>
        ))}
        <a href={WHATSAPP_URL} className={styles.button}>
          Falar no WhatsApp
        </a>
      </div>
    </div>
  );
}
