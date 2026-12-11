import type { Metadata } from "next";
import { CapIcon, HeartIcon, PawIcon, ShieldIcon } from "@/components/icons";
import { BlockList } from "../blocks/BlockList";
import { PriceSection } from "../PriceSection";
import styles from "../prices.module.css";

export const metadata: Metadata = { title: "Preços — Creche" };

const PLAN_COLUMNS = {
  name: "Plano",
  description: "O que inclui",
  price: "Mensalidade",
  caption: "Planos da creche educativa",
};

/** /precos/creche: the Creche Educativa flyer, prices from the API (spec 012, Story 2). */
export default function DaycarePricesPage() {
  return (
    <>
      <h1 className={styles.title}>
        <span className={styles.badge}>
          <CapIcon size={28} />
        </span>
        <span>
          Creche educativa <span className={styles.titleNote}>(Daycare)</span>
        </span>
      </h1>
      <p className={styles.lead}>
        <HeartIcon size={24} />
        <span>
          <strong>Propósito: Educar para a liberdade.</strong> Conhecimento que transforma o cão e liberta a
          família.
        </span>
      </p>
      <div className={styles.divider} aria-hidden="true">
        <PawIcon size={22} />
      </div>

      <PriceSection slug="creche">{(view) => <BlockList blocks={view.blocks} columns={PLAN_COLUMNS} />}</PriceSection>

      <div className={styles.columns}>
        <section className={styles.highlight}>
          <h2>
            <HeartIcon size={26} />
            Mais que diversão
          </h2>
          <p>
            Uma rotina estruturada que desenvolve o <strong>comportamento</strong>,{" "}
            <strong>autonomia e equilíbrio</strong> do seu cão.
          </p>
          <ul className={styles.promises}>
            <li>
              <PawIcon size={20} /> Ambiente seguro
            </li>
            <li>
              <HeartIcon size={20} /> Monitores especializados
            </li>
            <li>
              <ShieldIcon size={20} /> Educação com propósito
            </li>
          </ul>
        </section>
      </div>
    </>
  );
}
