import { ChatIcon } from "@/components/icons";
import { dayExample } from "@/lib/health-tip";
import styles from "./cards.module.css";

/** "O dia do Thor": an illustration of the daily log in the app, not real data. Shown in the tutor area. */
export function DayExampleCard({ className }: { className?: string }) {
  const { dogName, subtitle, entries, teamNote } = dayExample;
  return (
    <figure
      className={[styles.dayCard, className].filter(Boolean).join(" ")}
      aria-label="Exemplo do acompanhamento diário no app"
    >
      <div className={styles.dayHead}>
        <span className={styles.dayAvatar} aria-hidden="true">
          {dogName[0]}
        </span>
        <span className={styles.dayWho}>
          <strong>{`O dia do ${dogName}`}</strong>
          <span>{subtitle}</span>
        </span>
        <span className={styles.liveBadge}>Ao vivo</span>
      </div>
      <ol className={styles.dayList}>
        {entries.map((item) => (
          <li key={item.time}>
            <time>{item.time}</time>
            <span>{item.text}</span>
          </li>
        ))}
      </ol>
      <figcaption className={styles.dayNote}>
        <ChatIcon size={18} /> {`Equipe: “${teamNote}”`}
      </figcaption>
    </figure>
  );
}
