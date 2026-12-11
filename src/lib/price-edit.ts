/**
 * Rules of the administrator's price editor (spec 013), shared by the form (early feedback) and the
 * Server Action (the check that counts before the API). Pure and client-safe.
 *
 * Only a price's value is ever changed here: never a service, a size, a coat or a unit (FR-015, FR-016).
 */
import {
  COAT_LABEL,
  GROUPS,
  SIZES,
  COATS,
  SIZE_LABEL,
  UNIT_LABEL,
  formatValue,
  parseValue,
  sameValue,
  type Coat,
  type GroupSlug,
  type Price,
  type PriceList,
  type Size,
  type Value,
} from "./price-list";

export const AMOUNT_MESSAGE = "Informe um valor entre R$ 0,01 e R$ 99.999,99.";
export const ORDER_MESSAGE = "O valor máximo deve ser maior que o mínimo.";
export const KIND_MESSAGE = "Escolha o tipo de preço.";

const MAX_CENTS = 9_999_999;

// ---------------------------------------------------------------------------------------------
// Amounts typed in reais (research R5)

/**
 * "55" → 5500, "55,5" → 5550, "1.350,00" → 135000, "1.350" → 135000, "55.50" → 5550.
 * A comma is the decimal separator and dots group thousands; without a comma, a dot followed by
 * exactly three digits groups thousands and one followed by one or two digits is decimal.
 * Null when the text is not an amount from R$ 0,01 to R$ 99.999,99.
 */
export function parseReais(text: string): number | null {
  const s = text.trim().replace(/^r\$\s*/i, "");
  let whole: string;
  let fraction = "";

  let match: RegExpMatchArray | null;
  if ((match = s.match(/^(\d{1,3}(?:\.\d{3})+|\d+),(\d{1,2})$/))) {
    whole = match[1].replace(/\./g, "");
    fraction = match[2];
  } else if ((match = s.match(/^\d{1,3}(?:\.\d{3})+$/))) {
    whole = s.replace(/\./g, "");
  } else if ((match = s.match(/^(\d+)\.(\d{1,2})$/))) {
    whole = match[1];
    fraction = match[2];
  } else if (/^\d+$/.test(s)) {
    whole = s;
  } else {
    return null;
  }

  if (whole.length > 7) return null;
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return cents >= 1 && cents <= MAX_CENTS ? cents : null;
}

const REAIS = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 135000 → "1.350,00": how an amount is put back in an input. */
export function centsToInput(cents: number): string {
  return REAIS.format(cents / 100);
}

// ---------------------------------------------------------------------------------------------
// The form

export type PriceKind = Value["kind"];
export const PRICE_KINDS: { kind: PriceKind; label: string }[] = [
  { kind: "fixed", label: "Valor único" },
  { kind: "range", label: "Faixa de valores" },
  { kind: "on_request", label: "A combinar" },
];

/** What the administrator typed. `kind` is text: it comes from a form and is checked here. */
export type PriceFields = { kind: string; amount: string; min: string; max: string };
export type PriceInput = PriceFields & { original: Value | null };
export type FieldErrors = Partial<Record<"amount" | "min" | "max", string>>;

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export function readPriceForm(formData: FormData): PriceInput {
  let original: Value | null = null;
  try {
    original = parseValue(JSON.parse(text(formData, "original")));
  } catch {
    original = null;
  }
  return {
    kind: text(formData, "kind"),
    amount: text(formData, "amount"),
    min: text(formData, "min"),
    max: text(formData, "max"),
    original,
  };
}

export function validatePriceInput(input: PriceFields): { value: Value } | { fieldErrors: FieldErrors; formError?: string } {
  switch (input.kind) {
    case "fixed": {
      const amountCents = parseReais(input.amount);
      return amountCents === null ? { fieldErrors: { amount: AMOUNT_MESSAGE } } : { value: { kind: "fixed", amountCents } };
    }
    case "range": {
      const minCents = parseReais(input.min);
      const maxCents = parseReais(input.max);
      const fieldErrors: FieldErrors = {};
      if (minCents === null) fieldErrors.min = AMOUNT_MESSAGE;
      if (maxCents === null) fieldErrors.max = AMOUNT_MESSAGE;
      if (minCents === null || maxCents === null) return { fieldErrors };
      if (maxCents <= minCents) return { fieldErrors: { max: ORDER_MESSAGE } };
      return { value: { kind: "range", minCents, maxCents } };
    }
    case "on_request":
      return { value: { kind: "on_request" } };
    default:
      return { fieldErrors: {}, formError: KIND_MESSAGE };
  }
}

/** The form's starting values for a price as it stands. */
export function valueToInput(value: Value): PriceFields {
  switch (value.kind) {
    case "fixed":
      return { kind: "fixed", amount: centsToInput(value.amountCents), min: "", max: "" };
    case "range":
      return { kind: "range", amount: "", min: centsToInput(value.minCents), max: centsToInput(value.maxCents) };
    case "on_request":
      return { kind: "on_request", amount: "", min: "", max: "" };
  }
}

/** "Vai aparecer como: …" while typing; null when the input is not valid yet. */
export function previewOf(input: PriceFields): string | null {
  const result = validatePriceInput(input);
  return "value" in result ? formatValue(result.value) : null;
}

export const isSameValue = sameValue;

// ---------------------------------------------------------------------------------------------
// Save state

export type PriceEditState =
  | { status: "idle" }
  | { status: "unchanged" }
  | { status: "saved"; value: Value; display: string }
  | {
      status: "error";
      values: PriceFields;
      fieldErrors: FieldErrors;
      formError?: string;
      /** The session is gone: offer to sign in again, typed values kept (research R6). */
      signIn?: true;
      /** The price no longer exists; the list was refreshed. */
      notFound?: true;
    };

export const INITIAL_PRICE_EDIT_STATE: PriceEditState = { status: "idle" };

// ---------------------------------------------------------------------------------------------
// The administrator's list (data-model "View model")

export type AdminPrice = { id: number; label: string; size: Size | null; coat: Coat | null; value: Value; display: string };

export type AdminService = {
  id: number;
  name: string;
  description: string | null;
  offered: boolean;
  unitLabel: string | null;
  layout: "grid" | "list";
  sizes: Size[];
  coats: Coat[];
  prices: AdminPrice[];
};

export type AdminGroup = { slug: GroupSlug; name: string; priceCount: number; services: AdminService[] };

export function priceLabel(price: Pick<Price, "size" | "coat">): string {
  const parts = [price.size && SIZE_LABEL[price.size], price.coat && COAT_LABEL[price.coat]].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Preço";
}

export function toAdminGroups(list: PriceList): AdminGroup[] {
  return GROUPS.map(({ slug, category, name }) => {
    const found = list.categories.find((c) => c.category === category);
    const services: AdminService[] = (found?.services ?? []).map((service) => {
      const grid = service.prices.every((p) => p.size && p.coat);
      const unit = service.prices[0]?.unit ?? null;
      return {
        id: service.id,
        name: service.name,
        description: service.description,
        offered: service.offered,
        unitLabel: unit ? UNIT_LABEL[unit] : null,
        layout: grid ? "grid" : "list",
        sizes: grid ? SIZES.filter((s) => service.prices.some((p) => p.size === s)) : [],
        coats: grid ? COATS.filter((c) => service.prices.some((p) => p.coat === c)) : [],
        prices: service.prices.map((price) => ({
          id: price.id,
          label: priceLabel(price),
          size: price.size,
          coat: price.coat,
          value: price.value,
          display: formatValue(price.value),
        })),
      };
    });
    return {
      slug,
      name: found?.name ?? name,
      priceCount: services.reduce((sum, s) => sum + s.prices.length, 0),
      services,
    };
  });
}

/** `?grupo=` of the editor's address; anything unknown opens Creche. */
export function parseGroupParam(value: string | string[] | undefined): GroupSlug {
  return GROUPS.find((g) => g.slug === value)?.slug ?? "creche";
}
