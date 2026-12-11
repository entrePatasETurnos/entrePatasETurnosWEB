import type { TableBlock } from "@/lib/price-list";
import styles from "../prices.module.css";
import { Amount } from "./Amount";

export type TableColumns = { name: string; description: string; price: string; caption: string };

/** Daycare plans and hotel stays (FR-017). Stacks into cards on phones. */
export function PriceTable({ block, columns }: { block: TableBlock; columns: TableColumns }) {
  return (
    <div className={styles.section}>
      <table className={`${styles.table} ${styles.stack}`}>
        <caption className="visually-hidden">{columns.caption}</caption>
        <thead>
          <tr>
            <th scope="col">{columns.name}</th>
            <th scope="col">{columns.description}</th>
            <th scope="col">{columns.price}</th>
          </tr>
        </thead>
        <tbody>
          {block.rows.map(({ service, value }) => (
            <tr key={service.id}>
              <th scope="row" className={styles.rowName}>
                {service.name}
              </th>
              <td className={styles.rowDescription}>{service.description ?? "—"}</td>
              <td>
                <Amount value={value} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
