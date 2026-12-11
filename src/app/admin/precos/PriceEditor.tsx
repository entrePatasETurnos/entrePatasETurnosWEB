"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { AdminGroup, AdminPrice, AdminService } from "@/lib/price-edit";
import { COAT_LABEL, SIZE_LABEL, formatValue, type GroupSlug, type Value } from "@/lib/price-list";
import { PriceForm, type PriceAction } from "./PriceForm";
import styles from "./prices.module.css";

type Props = {
  groups: AdminGroup[];
  /** Each price's save, bound to its id on the server (research R3). */
  actions: Record<number, PriceAction>;
  initialGroup: GroupSlug;
};

/** Where the administrator asked to go while the open editor has changes (research R7). */
type Pending = { kind: "price"; id: number } | { kind: "tab"; slug: GroupSlug } | null;

/** A saved value shown until the refreshed list arrives: only while the list still shows what it replaced. */
type Override = { before: string; value: Value };

/**
 * The administrator's price editor (spec 013, contracts/ui-admin-prices.md): one tab per group, one card
 * per service, one price open at a time. Only values change here; services, sizes, coats and units are text.
 */
export function PriceEditor({ groups, actions, initialGroup }: Props) {
  const [selected, setSelected] = useState<GroupSlug>(initialGroup);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const [overrides, setOverrides] = useState<Record<number, Override>>({});
  // The answer of the last editor closed: one message at a time, next to its price.
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null);
  const triggers = useRef(new Map<number, HTMLButtonElement>());
  const tabRefs = useRef(new Map<GroupSlug, HTMLButtonElement>());
  const focusAfterClose = useRef<number | null>(null);

  // Leaving the page with an unsaved change: let the browser ask (FR-014).
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // Focus goes back to the button that opened the editor once it has closed.
  useEffect(() => {
    if (editingId === null && focusAfterClose.current !== null) {
      triggers.current.get(focusAfterClose.current)?.focus();
      focusAfterClose.current = null;
    }
  }, [editingId]);

  function shown(price: AdminPrice): { value: Value; display: string } {
    const override = overrides[price.id];
    return override && override.before === price.display
      ? { value: override.value, display: formatValue(override.value) }
      : { value: price.value, display: price.display };
  }

  function openPrice(id: number) {
    setEditingId(id);
    setDirty(false);
    setPending(null);
    setNotice(null);
  }

  function selectTab(slug: GroupSlug) {
    setSelected(slug);
    setEditingId(null);
    setDirty(false);
    setPending(null);
    window.history.replaceState(null, "", `?grupo=${slug}`);
    tabRefs.current.get(slug)?.focus();
  }

  function requestPrice(id: number) {
    if (editingId === id) return;
    if (editingId !== null && dirty) setPending({ kind: "price", id });
    else openPrice(id);
  }

  function requestTab(slug: GroupSlug) {
    if (slug === selected) return;
    if (editingId !== null && dirty) setPending({ kind: "tab", slug });
    else selectTab(slug);
  }

  function close(id: number, text = "") {
    focusAfterClose.current = id;
    setEditingId((current) => (current === id ? null : current));
    setDirty(false);
    setPending(null);
    setNotice(text ? { id, text } : null);
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = groups.length - 1;
    const target =
      event.key === "ArrowRight" ? (index === last ? 0 : index + 1)
      : event.key === "ArrowLeft" ? (index === 0 ? last : index - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (target === null) return;
    event.preventDefault();
    requestTab(groups[target].slug);
  }

  const group = groups.find((g) => g.slug === selected) ?? groups[0];

  function editorFor(service: AdminService, price: AdminPrice) {
    const current = shown(price);
    return (
      <PriceForm
        key={price.id}
        action={actions[price.id]}
        title={`${service.name} — ${price.label}`}
        initial={current.value}
        onSaved={(value, display) => {
          setOverrides((all) => ({ ...all, [price.id]: { before: price.display, value } }));
          close(price.id, `Preço salvo: ${display}`);
        }}
        onUnchanged={() => close(price.id, "Nada mudou.")}
        onCancel={() => close(price.id)}
        onDirtyChange={setDirty}
        discard={
          pending
            ? {
                onDiscard: () => (pending.kind === "tab" ? selectTab(pending.slug) : openPrice(pending.id)),
                onKeep: () => setPending(null),
              }
            : null
        }
      />
    );
  }

  return (
    <>
      <div role="tablist" aria-label="Categorias de preço" className={styles.tabs}>
        {groups.map((g, index) => (
          <button
            key={g.slug}
            ref={(element) => {
              if (element) tabRefs.current.set(g.slug, element);
            }}
            id={`tab-${g.slug}`}
            type="button"
            role="tab"
            aria-selected={g.slug === selected}
            aria-controls={`painel-${g.slug}`}
            tabIndex={g.slug === selected ? 0 : -1}
            className={styles.tab}
            onClick={() => requestTab(g.slug)}
            onKeyDown={(event) => onTabKeyDown(event, index)}
          >
            {g.name}
            <span className={styles.count} aria-label={`${g.priceCount} preços`}>
              {g.priceCount}
            </span>
          </button>
        ))}
      </div>

      <div id={`painel-${group.slug}`} role="tabpanel" aria-labelledby={`tab-${group.slug}`} className={styles.panel}>
        {group.services.length === 0 ? (
          <p className={styles.message}>Nenhum serviço nesta categoria.</p>
        ) : (
          group.services.map((service) => (
            <ServiceCard
              key={service.id}
              service={service}
              editingId={editingId}
              shown={shown}
              notice={notice}
              onEdit={requestPrice}
              registerTrigger={(id, element) => {
                if (element) triggers.current.set(id, element);
                else triggers.current.delete(id);
              }}
              editorFor={editorFor}
            />
          ))
        )}
      </div>
    </>
  );
}

type CardProps = {
  service: AdminService;
  editingId: number | null;
  shown: (price: AdminPrice) => { value: Value; display: string };
  notice: { id: number; text: string } | null;
  onEdit: (id: number) => void;
  registerTrigger: (id: number, element: HTMLButtonElement | null) => void;
  editorFor: (service: AdminService, price: AdminPrice) => ReactNode;
};

/** One service: its prices as rows, or for the bath and the package as a size × coat grid (research R8). */
function ServiceCard({ service, editingId, shown, notice, onEdit, registerTrigger, editorFor }: CardProps) {
  const headingId = `servico-${service.id}`;
  const editing = service.prices.find((p) => p.id === editingId) ?? null;
  const noticed = notice ? service.prices.find((p) => p.id === notice.id) : undefined;

  return (
    <section className={`${styles.card} ${service.offered ? "" : styles.withdrawn}`} aria-labelledby={headingId}>
      <div className={styles.cardHead}>
        <h2 id={headingId}>{service.name}</h2>
        {service.unitLabel && <span className={styles.chip}>{service.unitLabel}</span>}
        {!service.offered && <span className={styles.badge}>Fora do catálogo</span>}
      </div>
      {service.description && <p className={styles.description}>{service.description}</p>}
      {!service.offered && (
        <p className={styles.withdrawnNote}>Não aparece para os clientes. Mudar o preço não o coloca de volta.</p>
      )}

      {service.layout === "grid" ? (
        <>
          <table className={styles.grid}>
            <caption className="visually-hidden">{service.name}: preços por porte e pelagem</caption>
            <thead>
              <tr>
                <th scope="col">Porte</th>
                {service.coats.map((coat) => (
                  <th key={coat} scope="col">
                    {COAT_LABEL[coat]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {service.sizes.map((size) => (
                <tr key={size}>
                  <th scope="row">{SIZE_LABEL[size]}</th>
                  {service.coats.map((coat) => {
                    const price = service.prices.find((p) => p.size === size && p.coat === coat);
                    if (!price) return <td key={coat}>—</td>;
                    const { display } = shown(price);
                    return (
                      <td key={coat}>
                        <button
                          ref={(element) => registerTrigger(price.id, element)}
                          type="button"
                          className={styles.cell}
                          aria-expanded={editingId === price.id}
                          aria-label={`Editar preço: ${service.name} — ${price.label}, ${display}`}
                          onClick={() => onEdit(price.id)}
                        >
                          <span className={styles.cellLabel} aria-hidden="true">
                            {COAT_LABEL[coat]}
                          </span>
                          {display}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {editing && editorFor(service, editing)}
          <p role="status" className={styles.status}>
            {noticed && notice ? `${noticed.label}: ${notice.text}` : ""}
          </p>
        </>
      ) : (
        <ul className={styles.rows}>
          {service.prices.map((price) => {
            const { display } = shown(price);
            const open = editingId === price.id;
            return (
              <li key={price.id} className={styles.row}>
                <div className={styles.rowView}>
                  <span className={styles.label}>{price.label}</span>
                  <span className={styles.value}>{display}</span>
                  {!open && (
                    <button
                      ref={(element) => registerTrigger(price.id, element)}
                      type="button"
                      className={styles.editLink}
                      aria-label={`Editar preço: ${service.name} — ${price.label}`}
                      onClick={() => onEdit(price.id)}
                    >
                      Editar
                    </button>
                  )}
                </div>
                {open && editorFor(service, price)}
                <p role="status" className={styles.status}>
                  {notice?.id === price.id ? notice.text : ""}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
