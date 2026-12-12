import { PawIcon } from "@/components/icons";
import { healthTip } from "@/lib/health-tip";
import styles from "./cards.module.css";

/** "Dicas para saúde do seu cão": one fixed care tip, shown in the public home's hero. */
export function HealthTipCard() {
  return (
    <article className={styles.tipCard} aria-labelledby="dica-saude">
      <div className={styles.tipHead}>
        <span className={styles.tipIcon} aria-hidden="true">
          <PawIcon size={22} />
        </span>
        <h2 id="dica-saude">Dicas para saúde do seu cão</h2>
      </div>
      <h3 className={styles.tipTitle}>{healthTip.title}</h3>
      <p className={styles.tipText}>{healthTip.text}</p>
      <p className={styles.tipNote}>Em caso de dúvida, consulte o veterinário.</p>
    </article>
  );
}
