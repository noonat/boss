import type { ReactNode } from "react";

import styles from "./GroupHead.module.css";

interface GroupHeadProps {
  readonly title: string;
  readonly count?: number | undefined;
  /** An h3, inside a part that has an h2 already. */
  readonly sub?: boolean;
  /** The pane around it has a margin, and the band covers that too. */
  readonly wide?: boolean;
  /** Lays the title and what follows it out in the columns of the rows below. */
  readonly className?: string | undefined;
  readonly children?: ReactNode;
}

/** The head of a group of rows. */
export function GroupHead({ title, count, sub = false, wide = false, className = "", children }: GroupHeadProps): ReactNode {
  const Title = sub ? "h3" : "h2";
  return (
    <div className={`${styles.head} ${wide ? styles.wide : ""} ${className}`}>
      <Title className={styles.title}>
        {title} {count !== undefined && <span>{count}</span>}
      </Title>
      {children}
    </div>
  );
}
