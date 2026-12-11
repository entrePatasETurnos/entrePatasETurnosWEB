import { ScissorsIcon } from "@/components/icons";
import type { ExtrasBlock } from "@/lib/price-list";
import styles from "../prices.module.css";
import { Amount } from "./Amount";

/** "Serviços avulsos": one line per price, sizes merged as on the flyer. */
export function ExtrasList({ block }: { block: ExtrasBlock }) {
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>
        <span className={`${styles.badge} ${styles.badgeSmall}`}>
          <ScissorsIcon size={20} />
        </span>
        Serviços avulsos
      </h2>
      <ul className={styles.extras}>
        {block.items.flatMap((item) =>
          item.type === "single"
            ? [
                <li key={item.service.id}>
                  {item.service.name}: <Amount value={item.value} />
                </li>,
              ]
            : item.lines.map((line) => (
                <li key={`${item.service.id}-${line.label}`}>
                  {item.service.name} {line.label}: <Amount value={line.value} />
                </li>
              )),
        )}
      </ul>
    </section>
  );
}
