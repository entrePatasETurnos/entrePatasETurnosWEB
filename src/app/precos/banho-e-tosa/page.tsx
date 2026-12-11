import type { Metadata } from "next";
import { CardIcon, HeartIcon, ScissorsIcon } from "@/components/icons";
import { BlockList } from "../blocks/BlockList";
import { PriceSection } from "../PriceSection";
import styles from "../prices.module.css";

export const metadata: Metadata = { title: "Preços — Banho & Tosa" };

/** /precos/banho-e-tosa: the Banho & Tosa flyer, prices from the API (spec 012, Story 1). */
export default function GroomingPricesPage() {
  return (
    <>
      <h1 className={styles.title}>
        <span className={styles.badge}>
          <ScissorsIcon size={28} />
        </span>
        Banho &amp; Tosa
      </h1>

      <PriceSection slug="banho-e-tosa">{(view) => <BlockList blocks={view.blocks} />}</PriceSection>

      <p className={styles.note}>*Dupla pelagem: pelo + subpelo</p>

      <div className={styles.columns}>
        <section className={styles.highlight}>
          <h2>
            <HeartIcon size={26} />O banho mais completo, especial e transparente.
          </h2>
          <p>
            Escovação dos dentes, limpeza das orelhas e corte de unhas inclusos. Utilizamos produtos
            hipoalergênicos e veganos.
          </p>
        </section>
        <section className={styles.plain}>
          <h2>
            <span className={`${styles.badge} ${styles.badgeSmall}`}>
              <CardIcon size={20} />
            </span>
            Formas de pagamento
          </h2>
          <ul>
            <li>Cartão de crédito e débito</li>
            <li>Dinheiro</li>
            <li>PIX</li>
            <li>Transferência bancária</li>
          </ul>
        </section>
      </div>
    </>
  );
}
