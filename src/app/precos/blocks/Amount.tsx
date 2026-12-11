import type { Display } from "@/lib/price-list";
import styles from "../prices.module.css";

/** "R$ 280,00 a R$ 450,00/mês" */
export function Amount({ value }: { value: Display }) {
  return (
    <span className={styles.amount}>
      {value.text}
      {value.unit && <span className={styles.amountUnit}>{value.unit}</span>}
    </span>
  );
}
