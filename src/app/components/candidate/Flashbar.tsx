// Spec 7 S6: the candidate's sticky notification stack (AWS console Flashbar style).
// Presentational: it is given the items and what to do with them. The data comes from
// CandidateNotifications.tsx; the rules (kinds, order, dismissals) from lib/flashbar.ts.
import { useEffect, useId, useState } from "react";
import { Icon } from "../brand/icons";
import { roleFor, stackSummary, TYPE_NAMES, type FlashItem, type FlashType } from "../../lib/flashbar";

const ICONS: Record<FlashType, string> = { info: "notification", success: "passed", warning: "alert", error: "failed" };

export interface FlashbarProps {
  items: FlashItem[];
  /** The item's inline action ("I will be there", "Accept", "Apply now"...). Links open on their own. */
  onAction: (item: FlashItem) => void;
  onDetails: (item: FlashItem) => void;
  onDismiss: (item: FlashItem) => void;
  /** The item whose action is being sent. */
  busyId?: string | null;
  /** A just-finished action, shown as success on that item before the stack folds. */
  done?: { id: string; message: string } | null;
  /** Start expanded (tests, or one item). Default: folded when there is more than one. */
  defaultExpanded?: boolean;
}

const FlashRow = ({ item, onAction, onDetails, onDismiss, busy, done }: {
  item: FlashItem;
  onAction: FlashbarProps["onAction"];
  onDetails: FlashbarProps["onDetails"];
  onDismiss: FlashbarProps["onDismiss"];
  busy: boolean;
  done?: string;
}) => {
  const type: FlashType = done ? "success" : item.type;
  const primary = item.primary;
  return (
    <li className="wv-flash" data-type={type} data-source={item.source}>
      <div role={roleFor(type)} className="wv-flash__text">
        <span className="wv-flash__icon" aria-hidden="true"><Icon name={ICONS[type]} filled className="w-5 h-5" /></span>
        <p className="wv-flash__line">
          <strong className="wv-flash__title">{done ? "Done" : item.title}</strong>
          <span className="wv-flash__summary">{done ?? item.summary}</span>
        </p>
      </div>
      {!done && (
        <div className="wv-flash__actions">
          {primary && (primary.href ? (
            <a className="wv-flash__button wv-flash__button--primary" href={primary.href} target="_blank" rel="noopener noreferrer">
              {primary.label}<span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : (
            <button type="button" className="wv-flash__button wv-flash__button--primary" disabled={busy} aria-busy={busy || undefined}
              onClick={() => onAction(item)}>
              {busy ? "Sending" : primary.label}
            </button>
          ))}
          <button type="button" className="wv-flash__button" onClick={() => onDetails(item)}>
            View details<span className="sr-only">: {item.title}</span>
          </button>
        </div>
      )}
      {item.dismissible && !done && (
        <button type="button" className="wv-flash__dismiss" aria-label={`Dismiss: ${item.title}`} onClick={() => onDismiss(item)}>
          <Icon name="failed" filled={false} className="w-4 h-4" />
        </button>
      )}
    </li>
  );
};

/** Pinned under the top bar. Nothing is drawn when there is nothing to say. */
export const Flashbar = ({ items, onAction, onDetails, onDismiss, busyId, done, defaultExpanded }: FlashbarProps) => {
  const [expanded, setExpanded] = useState(!!defaultExpanded);
  const listId = useId();

  // A finished action folds the stack again a moment later, as AWS does.
  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => setExpanded(false), 2500);
    return () => window.clearTimeout(t);
  }, [done]);

  if (!items.length) return null;
  const stacked = items.length > 1;
  const shown = stacked && !expanded ? items.slice(0, 1) : items;
  const summary = stackSummary(items);

  return (
    <section className="wv-flashbar" role="region" aria-label="Notifications" data-stacked={(stacked && !expanded) || undefined} data-expanded={(stacked && expanded) || undefined}>
      <ul id={listId} className="wv-flashbar__list">
        {shown.map((item) => (
          <FlashRow key={item.id} item={item} onAction={onAction} onDetails={onDetails} onDismiss={onDismiss}
            busy={busyId === item.id} done={done?.id === item.id ? done.message : undefined} />
        ))}
      </ul>
      {stacked && (
        <button type="button" className="wv-flashbar__toggle" aria-expanded={expanded} aria-controls={listId}
          onClick={() => setExpanded((e) => !e)}>
          <span className="wv-flashbar__count">{summary.label}</span>
          <span className="wv-flashbar__kinds">
            {summary.counts.map(({ type, count }) => (
              <span key={type} className="wv-flashbar__kind" data-type={type}>
                <Icon name={ICONS[type]} filled className="w-3.5 h-3.5" aria-hidden="true" />
                {count} {TYPE_NAMES[type][count === 1 ? 0 : 1]}
              </span>
            ))}
          </span>
          <span className="wv-flashbar__more">{expanded ? "Show fewer" : "Show all"}</span>
          <Icon name="down" filled={false} className="wv-flashbar__chevron w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </section>
  );
};
