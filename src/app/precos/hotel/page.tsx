import type { Metadata } from "next";
import { HeartIcon, HomeIcon, PawIcon, PinIcon, ShieldIcon } from "@/components/icons";
import { BlockList } from "../blocks/BlockList";
import { PriceSection } from "../PriceSection";
import styles from "../prices.module.css";

export const metadata: Metadata = { title: "Preços — Hotel" };

const STAY_COLUMNS = {
  name: "Serviço",
  description: "Característica",
  price: "Diária (base)",
  caption: "Tipos de hospedagem",
};

/** /precos/hotel: the Hotelaria Comportamental flyer, prices from the API (spec 012, Story 2). */
export default function HotelPricesPage() {
  return (
    <>
      <h1 className={styles.title}>
        <span className={styles.badge}>
          <HomeIcon size={28} />
        </span>
        Hotelaria comportamental
      </h1>
      <p className={styles.lead}>
        <HeartIcon size={24} />
        <span>
          <strong>Mais que hospedagem:</strong> cuidado, estrutura e educação para manter o equilíbrio do seu
          cão, mesmo longe de casa.
        </span>
      </p>
      <div className={styles.divider} aria-hidden="true">
        <PawIcon size={22} />
      </div>

      <PriceSection slug="hotel">{(view) => <BlockList blocks={view.blocks} columns={STAY_COLUMNS} />}</PriceSection>

      <div className={styles.columns}>
        <section className={styles.highlight}>
          <h2>
            <ShieldIcon size={26} />
            Nossa promessa
          </h2>
          <p>Segurança, rotina estruturada, educação e muito carinho em todos os turnos.</p>
          <ul className={styles.promises}>
            <li>
              <ShieldIcon size={20} /> Ambiente seguro e monitorado 24h
            </li>
            <li>
              <HeartIcon size={20} /> Monitores especializados
            </li>
            <li>
              <PawIcon size={20} /> Educação que gera equilíbrio
            </li>
          </ul>
        </section>
        <section className={styles.plain}>
          <h2>
            <span className={`${styles.badge} ${styles.badgeSmall}`}>
              <PinIcon size={20} />
            </span>
            Onde estamos
          </h2>
          <address className={styles.address}>
            <strong>Vicente Pires – próx. DF Plaza</strong>
            Rua 04, Chácara 136, Conjunto 2, Lote 10
            <br />
            Vicente Pires – Brasília/DF
            <br />
            (Setor Habitacional Vicente Pires – Trecho 3)
          </address>
        </section>
      </div>
    </>
  );
}
