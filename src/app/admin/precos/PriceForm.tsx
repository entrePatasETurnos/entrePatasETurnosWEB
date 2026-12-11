"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  INITIAL_PRICE_EDIT_STATE,
  PRICE_KINDS,
  previewOf,
  validatePriceInput,
  valueToInput,
  type FieldErrors,
  type PriceEditState,
  type PriceFields,
} from "@/lib/price-edit";
import type { Value } from "@/lib/price-list";
import styles from "./prices.module.css";

export type PriceAction = (prev: PriceEditState, formData: FormData) => Promise<PriceEditState>;

/** Shown inside the open editor when the administrator asks to leave it with changes (research R7). */
export type DiscardPrompt = { onDiscard: () => void; onKeep: () => void };

type Props = {
  action: PriceAction;
  /** "Banho — Pequeno · Pelo curto": names the price for the title and screen readers. */
  title: string;
  initial: Value;
  onSaved: (value: Value, display: string) => void;
  onUnchanged: () => void;
  onCancel: () => void;
  onDirtyChange: (dirty: boolean) => void;
  discard: DiscardPrompt | null;
};

type AmountField = "amount" | "min" | "max";

const AMOUNT_LABELS: Record<AmountField, string> = { amount: "Valor", min: "Mínimo", max: "Máximo" };

/**
 * The editor of one price (contracts/ui-admin-prices.md "Editor"): its form and its amounts, never
 * anything else. Mounted only while open; the save's answer is handed to the parent, which outlives it.
 */
export function PriceForm({ action, title, initial, onSaved, onUnchanged, onCancel, onDirtyChange, discard }: Props) {
  const [state, formAction, pending] = useActionState(action, INITIAL_PRICE_EDIT_STATE);
  // What the editor opened with; "dirty" means the typed values differ from it.
  const [start] = useState<PriceFields>(() => valueToInput(initial));
  const [fields, setFields] = useState<PriceFields>(start);
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  // Server messages belong to one answer; editing afterwards hides them.
  const [editedAfter, setEditedAfter] = useState<PriceEditState | null>(null);
  const firstInput = useRef<HTMLInputElement>(null);
  const firstKind = useRef<HTMLInputElement>(null);
  const discardButton = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    (firstInput.current ?? firstKind.current)?.focus();
  }, []);

  useEffect(() => {
    if (state.status === "saved") onSaved(state.value, state.display);
    if (state.status === "unchanged") onUnchanged();
    // Only a new answer is handed on; the callbacks change on every render of the editor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useEffect(() => {
    if (discard) discardButton.current?.focus();
  }, [discard]);

  const serverError = state.status === "error" && editedAfter !== state ? state : null;
  const errors: FieldErrors = { ...(serverError?.fieldErrors ?? {}), ...clientErrors };
  const preview = previewOf(fields);

  function update(change: Partial<PriceFields>) {
    const next = { ...fields, ...change };
    setFields(next);
    setEditedAfter(state);
    setClientErrors((current) => {
      const copy = { ...current };
      for (const key of Object.keys(change)) delete copy[key as AmountField];
      return copy;
    });
    onDirtyChange(
      next.kind !== start.kind || next.amount !== start.amount || next.min !== start.min || next.max !== start.max,
    );
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (pending) {
      event.preventDefault();
      return;
    }
    const result = validatePriceInput(fields);
    if ("value" in result) {
      setClientErrors({});
      return;
    }
    event.preventDefault();
    setClientErrors(result.fieldErrors);
    const firstBad = (["amount", "min", "max"] as const).find((f) => result.fieldErrors[f]);
    if (firstBad) document.getElementById(`${id}-${firstBad}`)?.focus();
  }

  function onBlur(field: AmountField) {
    const result = validatePriceInput(fields);
    if (!("value" in result) && result.fieldErrors[field]) {
      setClientErrors((current) => ({ ...current, [field]: result.fieldErrors[field] }));
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "Escape") return;
    event.preventDefault();
    if (discard) discard.onKeep();
    else onCancel();
  }

  const amountFields: AmountField[] = fields.kind === "fixed" ? ["amount"] : fields.kind === "range" ? ["min", "max"] : [];

  return (
    <form
      action={formAction}
      onSubmit={onSubmit}
      onKeyDown={onKeyDown}
      className={styles.editor}
      aria-busy={pending || undefined}
      aria-labelledby={`${id}-title`}
      noValidate
    >
      <p id={`${id}-title`} className={styles.editorTitle}>
        Editar preço: {title}
      </p>
      <input type="hidden" name="original" value={JSON.stringify(initial)} />

      <fieldset className={styles.kinds} disabled={pending}>
        <legend>Tipo de preço</legend>
        {PRICE_KINDS.map(({ kind, label }, index) => (
          <label key={kind} className={styles.kindOption}>
            <input
              ref={index === 0 ? firstKind : undefined}
              type="radio"
              name="kind"
              value={kind}
              checked={fields.kind === kind}
              onChange={() => update({ kind })}
            />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>

      {amountFields.length > 0 ? (
        <div className={styles.amounts}>
          {amountFields.map((field, index) => (
            <div key={field} className={styles.field}>
              <label htmlFor={`${id}-${field}`}>{AMOUNT_LABELS[field]} (R$)</label>
              <div className={styles.money} data-invalid={errors[field] ? "true" : undefined}>
                <span aria-hidden="true">R$</span>
                <input
                  ref={index === 0 ? firstInput : undefined}
                  id={`${id}-${field}`}
                  name={field}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={fields[field]}
                  readOnly={pending}
                  aria-invalid={errors[field] ? true : undefined}
                  aria-describedby={errors[field] ? `${id}-${field}-error` : undefined}
                  onChange={(event) => update({ [field]: event.target.value })}
                  onBlur={() => onBlur(field)}
                />
              </div>
              {errors[field] && (
                <p id={`${id}-${field}-error`} className={styles.fieldError}>
                  {errors[field]}
                </p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className={styles.hint}>O preço aparece como “A combinar” na página pública.</p>
      )}

      <p className={styles.preview} aria-live="polite">
        Vai aparecer como: <strong>{preview ?? "—"}</strong>
      </p>

      {serverError?.formError && (
        <p role="alert" className={styles.formError}>
          {serverError.formError}{" "}
          {serverError.signIn && <Link href="/entrar?de=/admin/precos">Entrar de novo</Link>}
        </p>
      )}

      {discard ? (
        <div role="alertdialog" aria-labelledby={`${id}-discard`} className={styles.discard}>
          <p id={`${id}-discard`}>Descartar as alterações deste preço?</p>
          <div className={styles.actions}>
            <button ref={discardButton} type="button" className={styles.button} onClick={discard.onDiscard}>
              Descartar
            </button>
            <button type="button" className={styles.buttonSecondary} onClick={discard.onKeep}>
              Continuar editando
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.actions}>
          <button type="submit" className={styles.button} disabled={pending}>
            {pending ? "Salvando…" : "Salvar"}
          </button>
          <button type="button" className={styles.buttonSecondary} onClick={onCancel} disabled={pending}>
            Cancelar
          </button>
        </div>
      )}
    </form>
  );
}
