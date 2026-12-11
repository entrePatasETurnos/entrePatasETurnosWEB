import type { ReactNode } from "react";
import { COAT_LABEL, SIZE_LABEL, unitLabel, type SizeCoatGridBlock } from "@/lib/price-list";
import styles from "../prices.module.css";
import { Amount } from "./Amount";

/** Bath and bath package: sizes by coats (FR-011). On phones each size becomes its own block. */
export function SizeCoatGrid({ block, icon }: { block: SizeCoatGridBlock; icon?: ReactNode }) {
  const { service, sizes, coats, cells } = block;
  const unit = block.unit !== "service" ? unitLabel(block.unit) : null;
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>
        {icon && <span className={`${styles.badge} ${styles.badgeSmall}`}>{icon}</span>}
        <span>
          {service.name} {unit && <span className={styles.unit}>({unit})</span>}
        </span>
      </h2>
      {service.description && <p className={styles.description}>{service.description}</p>}
      <table className={`${styles.table} ${styles.stack}`}>
        <caption className="visually-hidden">{service.name}: preço por porte e pelagem</caption>
        <thead>
          <tr>
            <th scope="col">Porte</th>
            {coats.map((coat) => (
              <th key={coat} scope="col">
                {COAT_LABEL[coat]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sizes.map((size, i) => (
            <tr key={size}>
              <th scope="row">Porte {SIZE_LABEL[size].toLowerCase()}</th>
              {coats.map((coat, j) => {
                const cell = cells[i][j];
                return (
                  <td key={coat} data-label={COAT_LABEL[coat]}>
                    {cell ? <Amount value={{ ...cell, unit: null }} /> : <span aria-label="Sem preço">—</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
