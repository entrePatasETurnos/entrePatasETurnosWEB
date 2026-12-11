import { PawIcon } from "@/components/icons";
import type { SizeStripBlock } from "@/lib/price-list";
import styles from "../prices.module.css";
import { Amount } from "./Amount";

/**
 * Prices by size (FR-012), neighbouring sizes with the same price on one line. `strip` is the
 * flyers' "Valor da diária" band; `lines` is the plain list used inside the tosa box.
 */
export function SizeStrip({ block, variant = "strip" }: { block: SizeStripBlock; variant?: "strip" | "lines" }) {
  const { service, lines } = block;
  if (variant === "lines") {
    return (
      <dl className={styles.lines}>
        {lines.map((line) => (
          <div key={line.label}>
            <dt>{line.label}</dt>
            <dd>
              <Amount value={line.value} />
            </dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <section className={`${styles.section} ${styles.strip}`}>
      <h2 className={styles.stripTitle}>
        {service.name}
      </h2>
      {service.description && <p className={styles.description}>{service.description}</p>}
      <dl className={styles.stripList}>
        {lines.map((line) => (
          <div key={line.label} className={styles.stripItem}>
            <dt>
              <PawIcon size={22} />
              {line.label}
            </dt>
            <dd>
              <Amount value={line.value} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
