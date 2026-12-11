import { AlertIcon } from "@/components/icons";
import type { CalloutBlock } from "@/lib/price-list";
import styles from "../prices.module.css";

/** A price "a combinar": never an amount, never zero (spec Story 2, scenario 3). */
export function Callout({ block }: { block: CalloutBlock }) {
  const { service } = block;
  return (
    <section className={styles.callout}>
      <AlertIcon size={32} />
      <div className={styles.calloutText}>
        <h2>{service.name}</h2>
        {service.description && <p>{service.description}</p>}
      </div>
      <span className={styles.calloutAmount}>A combinar</span>
    </section>
  );
}
