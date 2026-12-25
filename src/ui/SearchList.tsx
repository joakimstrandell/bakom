import { useRef, useState, type ReactNode } from "react";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@ui-sdk/react/command";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Search } from "lucide-react";
import { clsx } from "clsx";
import styles from "./SearchList.module.css";

export type SearchListItem = { value: string; label: string };

export type SearchListProps<Item extends SearchListItem> = {
  /** Already filtered and sorted. Only the rows in view are rendered. */
  items: Item[];
  query: string;
  onQueryChange: (query: string) => void;
  onSelect: (value: string) => void;
  /** Names the search field and is its placeholder. */
  label: string;
  emptyMessage: string;
  rowHeight: number;
  renderItem: (item: Item) => ReactNode;
  /** Stays below the list, also when nothing matches. */
  footer?: ReactNode;
  className?: string;
};

/** A search field over a long list. Arrow keys and Enter work from the field. */
export function SearchList<Item extends SearchListItem>({
  items,
  query,
  onQueryChange,
  onSelect,
  label,
  emptyMessage,
  rowHeight,
  renderItem,
  footer,
  className,
}: SearchListProps<Item>) {
  const scroller = useRef<HTMLDivElement>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => rowHeight,
    overscan: 5,
  });

  return (
    <Command
      items={items}
      filter={false}
      query={query}
      onQueryChange={(next) => {
        onQueryChange(next);
        scroller.current?.scrollTo({ top: 0 });
      }}
      value={highlighted}
      onValueChange={(value, { index, source }) => {
        setHighlighted(value);
        if (source === "keyboard" && index >= 0) virtualizer.scrollToIndex(index);
      }}
      onAction={onSelect}
      className={clsx(styles.root, className)}
    >
      <div className={styles.search}>
        <Search aria-hidden />
        <CommandInput aria-label={label} placeholder={label} className={styles.input} />
      </div>
      <CommandEmpty className={styles.empty}>{emptyMessage}</CommandEmpty>
      <CommandList ref={scroller} className={styles.scroller}>
        {() => (
          <div
            role="presentation"
            className={styles.rows}
            style={{ height: virtualizer.getTotalSize() }}
          >
            {virtualizer.getVirtualItems().map((row) => {
              const item = items[row.index];
              return (
                <CommandItem
                  key={item.value}
                  value={item.value}
                  label={item.label}
                  index={row.index}
                  className={styles.item}
                  style={{ height: rowHeight, top: row.start }}
                >
                  {renderItem(item)}
                </CommandItem>
              );
            })}
          </div>
        )}
      </CommandList>
      {footer && <div className={styles.footer}>{footer}</div>}
    </Command>
  );
}
