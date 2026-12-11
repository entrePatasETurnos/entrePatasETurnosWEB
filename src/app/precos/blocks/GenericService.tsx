import { unitLabel, type GenericBlock, type SingleBlock } from "@/lib/price-list";
import styles from "../prices.module.css";
import { Amount } from "./Amount";

/** A service this site has no dedicated layout for: still shown, with every price (FR-013). */
export function GenericService({ block }: { block: GenericBlock | SingleBlock }) {
  const { service } = block;
  const lines =
    block.type === "generic"
      ? block.lines
      : [{ label: unitLabel(block.unit) ? `Preço (${unitLabel(block.unit)})` : "Preço", value: block.value }];
  return (
    <section className={styles.generic}>
      <h2 className={styles.subTitle}>{service.name}</h2>
      {service.description && <p>{service.description}</p>}
      <dl className={styles.lines}>
        {lines.map((line, i) => (
          <div key={i}>
            <dt>{line.label}</dt>
            <dd>
              <Amount value={line.value} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
