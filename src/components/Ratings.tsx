import styles from "./Ratings.module.css";

/** Drawings of a rating. Always show the number beside them: screen readers skip these. */

export function StarDisplay({ rating, max = 5 }: { rating: number; max?: number }) {
  return (
    <span className={styles.stars} aria-hidden>
      {Array.from({ length: max }, (_, i) => {
        const part = rating - i;
        return (
          <span key={i} data-fill={part >= 1 ? "full" : part >= 0.3 ? "half" : "empty"}>
            ★
          </span>
        );
      })}
    </span>
  );
}

export function PipDisplay({ score, max = 6 }: { score: number; max?: number }) {
  return (
    <span className={styles.pips} aria-hidden>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} data-filled={i < score || undefined} />
      ))}
    </span>
  );
}
