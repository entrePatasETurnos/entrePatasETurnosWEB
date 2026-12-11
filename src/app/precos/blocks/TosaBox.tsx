import type { TosaBoxBlock } from "@/lib/price-list";
import styles from "../prices.module.css";
import { SizeStrip } from "./SizeStrip";

/** The framed box of the Banho & Tosa flyer: full and hygienic grooming side by side. */
export function TosaBox({ block }: { block: TosaBoxBlock }) {
  return (
    <div className={styles.box}>
      {block.items.map((item) => (
        <section key={item.service.id}>
          <h2 className={styles.subTitle}>{item.service.name}</h2>
          {item.service.description && <p>{item.service.description}</p>}
          <SizeStrip block={item} variant="lines" />
        </section>
      ))}
    </div>
  );
}
