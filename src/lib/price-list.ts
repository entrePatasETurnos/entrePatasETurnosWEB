/**
 * The public price list (API spec 046, `GET /v1/services`) and how the price pages show it (spec 012).
 *
 * Pure and client-safe: no `next` imports, no API access. `src/lib/services.ts` reads the list; the
 * pages under `src/app/precos/` only render the blocks built here. No amount, service name or
 * description is written into the site: everything shown comes from the list (FR-006).
 */
import { joinNames } from "./format";

export const SIZES = ["small", "medium", "large", "giant"] as const;
export const COATS = ["short", "double", "long"] as const;
export const UNITS = ["month", "day", "service", "package"] as const;
export const CATEGORIES = ["daycare", "grooming", "hotel"] as const;

export type Size = (typeof SIZES)[number];
export type Coat = (typeof COATS)[number];
export type Unit = (typeof UNITS)[number];
export type CategoryCode = (typeof CATEGORIES)[number];

export type Value =
  | { kind: "fixed"; amountCents: number }
  | { kind: "range"; minCents: number; maxCents: number }
  | { kind: "on_request" };

export type Price = { id: number; size: Size | null; coat: Coat | null; unit: Unit | null; value: Value };
export type Service = {
  id: number;
  code: string;
  name: string;
  description: string | null;
  /** False only on the administrator's list for a withdrawn service (spec 013); the public list omits them. */
  offered: boolean;
  prices: Price[];
};
export type Category = { category: CategoryCode; name: string; services: Service[] };
export type PriceList = { categories: Category[] };

export const SIZE_LABEL: Record<Size, string> = { small: "Pequeno", medium: "Médio", large: "Grande", giant: "Gigante" };
export const SIZE_SHORT: Record<Size, string> = { small: "P", medium: "M", large: "G", giant: "GG" };
export const COAT_LABEL: Record<Coat, string> = { short: "Pelo curto", double: "Dupla pelagem", long: "Pelo longo" };
export const UNIT_LABEL: Record<Unit, string> = {
  month: "por mês",
  day: "por dia",
  service: "por serviço",
  package: "por pacote",
};
const UNIT_SUFFIX: Record<Unit, string | null> = { month: "/mês", day: "/dia", service: null, package: null };

/** The price pages, one per category, in the API's order. */
export const GROUPS = [
  { slug: "creche", category: "daycare", name: "Creche" },
  { slug: "banho-e-tosa", category: "grooming", name: "Banho & Tosa" },
  { slug: "hotel", category: "hotel", name: "Hotel" },
] as const satisfies readonly { slug: string; category: CategoryCode; name: string }[];

export type GroupSlug = (typeof GROUPS)[number]["slug"];

// ---------------------------------------------------------------------------------------------
// Formatting (research R6)

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** 135000 → "R$ 1.350,00". Amounts are integer centavos. */
export function formatCents(cents: number): string {
  return BRL.format(cents / 100).replace(/ /g, " ");
}

export function formatValue(value: Value): string {
  switch (value.kind) {
    case "fixed":
      return formatCents(value.amountCents);
    case "range":
      return `${formatCents(value.minCents)} a ${formatCents(value.maxCents)}`;
    case "on_request":
      return "A combinar";
  }
}

export function sameValue(a: Value, b: Value): boolean {
  if (a.kind === "fixed" && b.kind === "fixed") return a.amountCents === b.amountCents;
  if (a.kind === "range" && b.kind === "range") return a.minCents === b.minCents && a.maxCents === b.maxCents;
  return a.kind === "on_request" && b.kind === "on_request";
}

// ---------------------------------------------------------------------------------------------
// Reading the API answer (data-model "Validation on read")

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function oneOf<T extends string>(options: readonly T[], value: unknown): T | null {
  return typeof value === "string" && (options as readonly string[]).includes(value) ? (value as T) : null;
}

export function parseValue(raw: unknown): Value | null {
  if (!isRecord(raw)) return null;
  switch (raw.kind) {
    case "fixed":
      return isAmount(raw.amountCents) ? { kind: "fixed", amountCents: raw.amountCents } : null;
    case "range":
      return isAmount(raw.minCents) && isAmount(raw.maxCents) && raw.minCents < raw.maxCents
        ? { kind: "range", minCents: raw.minCents, maxCents: raw.maxCents }
        : null;
    case "on_request":
      return { kind: "on_request" };
    default:
      return null;
  }
}

export function parsePrice(raw: unknown): Price | null {
  if (!isRecord(raw)) return null;
  const value = parseValue(raw.value);
  if (!value) return null;
  return {
    id: typeof raw.id === "number" ? raw.id : 0,
    size: oneOf(SIZES, raw.size),
    coat: oneOf(COATS, raw.coat),
    unit: oneOf(UNITS, raw.unit),
    value,
  };
}

function parseService(raw: unknown): Service | null {
  if (!isRecord(raw) || typeof raw.name !== "string" || !raw.name.trim()) return null;
  const prices = Array.isArray(raw.prices) ? raw.prices.map(parsePrice).filter((p): p is Price => p !== null) : [];
  if (prices.length === 0) return null;
  return {
    id: typeof raw.id === "number" ? raw.id : 0,
    code: typeof raw.code === "string" ? raw.code : "",
    name: raw.name,
    description: typeof raw.description === "string" && raw.description.trim() ? raw.description : null,
    offered: raw.offered !== false,
    prices,
  };
}

/** The list as the pages can use it, or null when the body is not a price list. Never throws. */
export function parsePriceList(body: unknown): PriceList | null {
  if (!isRecord(body) || !Array.isArray(body.categories)) return null;
  const categories: Category[] = [];
  for (const raw of body.categories) {
    if (!isRecord(raw)) continue;
    const category = oneOf(CATEGORIES, raw.category);
    if (!category) continue;
    const services = Array.isArray(raw.services)
      ? raw.services.map(parseService).filter((s): s is Service => s !== null)
      : [];
    if (services.length === 0) continue;
    const fallback = GROUPS.find((g) => g.category === category)!.name;
    categories.push({ category, name: typeof raw.name === "string" && raw.name.trim() ? raw.name : fallback, services });
  }
  return { categories };
}

// ---------------------------------------------------------------------------------------------
// Display model (data-model "Display model", research R4–R5)

export type Display = { text: string; unit: string | null };
export type Line = { label: string; value: Display };
export type Row = { service: Service; value: Display };

export type SizeCoatGridBlock = {
  type: "sizeCoatGrid";
  service: Service;
  unit: Unit | null;
  sizes: Size[];
  coats: Coat[];
  /** cells[size index][coat index]; null where the combination has no price. */
  cells: (Display | null)[][];
};
export type SizeStripBlock = { type: "sizeStrip"; service: Service; unit: Unit | null; lines: Line[] };
export type SingleBlock = { type: "single"; service: Service; unit: Unit | null; value: Display };
export type CalloutBlock = { type: "callout"; service: Service };
export type GenericBlock = { type: "generic"; service: Service; lines: Line[] };
export type TableBlock = { type: "table"; rows: Row[] };
export type TosaBoxBlock = { type: "tosaBox"; items: SizeStripBlock[] };
export type ExtrasBlock = { type: "extras"; items: (SingleBlock | SizeStripBlock)[] };

export type Block =
  | TableBlock
  | SizeCoatGridBlock
  | SizeStripBlock
  | SingleBlock
  | CalloutBlock
  | GenericBlock
  | TosaBoxBlock
  | ExtrasBlock;

export type GroupView = { name: string; state: "ok" | "empty"; blocks: Block[] };

/** The only codes matched: the flyer's tosa box cannot be told from the prices' shape (research R4). */
const TOSA_BOX_CODES = new Set(["full-grooming", "hygienic-grooming"]);

function display(price: Price): Display {
  return {
    text: formatValue(price.value),
    unit: price.unit && price.value.kind !== "on_request" ? UNIT_SUFFIX[price.unit] : null,
  };
}

function sizeIndex(size: Size) {
  return SIZES.indexOf(size);
}

/**
 * One line per size, joining neighbouring sizes with exactly the same price ("P e M"), as on the
 * flyers. A size missing in between breaks the run. Display only: no price is changed or dropped.
 */
export function mergeSameSizes(prices: Price[]): Line[] {
  const sized = prices
    .filter((p): p is Price & { size: Size } => p.size !== null)
    .sort((a, b) => sizeIndex(a.size) - sizeIndex(b.size));
  const runs: (Price & { size: Size })[][] = [];
  for (const price of sized) {
    const run = runs[runs.length - 1];
    const last = run?.[run.length - 1];
    if (last && sizeIndex(price.size) === sizeIndex(last.size) + 1 && sameValue(last.value, price.value)) {
      run.push(price);
    } else {
      runs.push([price]);
    }
  }
  return runs.map((run) => ({
    label: run.length === 1 ? SIZE_LABEL[run[0].size] : joinNames(run.map((p) => SIZE_SHORT[p.size])),
    value: display(run[0]),
  }));
}

function genericLabel(price: Price) {
  const parts = [price.size && SIZE_LABEL[price.size], price.coat && COAT_LABEL[price.coat]].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Preço";
}

/** The block a service gets from the shape of its prices alone. */
function shapeOf(service: Service): SizeCoatGridBlock | SizeStripBlock | SingleBlock | GenericBlock {
  const { prices } = service;
  const unit = prices[0].unit;
  const sameUnit = prices.every((p) => p.unit === unit);
  const unique = (keys: string[]) => new Set(keys).size === keys.length;

  if (sameUnit && prices.every((p) => p.size && p.coat) && unique(prices.map((p) => `${p.size}/${p.coat}`))) {
    const sizes = SIZES.filter((s) => prices.some((p) => p.size === s));
    const coats = COATS.filter((c) => prices.some((p) => p.coat === c));
    const cells = sizes.map((s) =>
      coats.map((c) => {
        const price = prices.find((p) => p.size === s && p.coat === c);
        return price ? display(price) : null;
      }),
    );
    return { type: "sizeCoatGrid", service, unit, sizes, coats, cells };
  }
  if (sameUnit && prices.every((p) => p.size && !p.coat) && unique(prices.map((p) => p.size!))) {
    return { type: "sizeStrip", service, unit, lines: mergeSameSizes(prices) };
  }
  if (prices.length === 1 && !prices[0].size && !prices[0].coat) {
    return { type: "single", service, unit, value: display(prices[0]) };
  }
  return {
    type: "generic",
    service,
    lines: prices.map((price) => ({ label: genericLabel(price), value: display(price) })),
  };
}

function isOnRequest(block: SingleBlock) {
  return block.service.prices[0].value.kind === "on_request";
}

/** Creche and Hotel: plans/stays table, size strips, "a combinar" callouts. */
function arrangeTables(shapes: ReturnType<typeof shapeOf>[]): Block[] {
  const blocks: Block[] = [];
  for (const shape of shapes) {
    if (shape.type === "single" && isOnRequest(shape)) {
      blocks.push({ type: "callout", service: shape.service });
    } else if (shape.type === "single") {
      const last = blocks[blocks.length - 1];
      const row = { service: shape.service, value: shape.value };
      if (last?.type === "table") last.rows.push(row);
      else blocks.push({ type: "table", rows: [row] });
    } else {
      blocks.push(shape);
    }
  }
  return blocks;
}

/** Banho & Tosa: grids, the tosa box, then "Serviços avulsos", each at its first service's position. */
function arrangeGrooming(shapes: ReturnType<typeof shapeOf>[]): Block[] {
  const blocks: Block[] = [];
  let box: TosaBoxBlock | null = null;
  let extras: ExtrasBlock | null = null;
  for (const shape of shapes) {
    if (shape.type === "sizeStrip" && TOSA_BOX_CODES.has(shape.service.code)) {
      if (!box) blocks.push((box = { type: "tosaBox", items: [] }));
      box.items.push(shape);
    } else if (shape.type === "sizeStrip" || shape.type === "single") {
      if (!extras) blocks.push((extras = { type: "extras", items: [] }));
      extras.items.push(shape);
    } else {
      blocks.push(shape);
    }
  }
  return blocks;
}

export function toGroupView(list: PriceList, category: CategoryCode): GroupView {
  const found = list.categories.find((c) => c.category === category);
  const name = found?.name ?? GROUPS.find((g) => g.category === category)!.name;
  if (!found || found.services.length === 0) return { name, state: "empty", blocks: [] };
  const shapes = found.services.map(shapeOf);
  const blocks = category === "grooming" ? arrangeGrooming(shapes) : arrangeTables(shapes);
  return { name, state: "ok", blocks };
}

function servicesOf(block: Block): Service[] {
  switch (block.type) {
    case "table":
      return block.rows.map((r) => r.service);
    case "tosaBox":
    case "extras":
      return block.items.map((i) => i.service);
    default:
      return [block.service];
  }
}

/** How many prices a view shows; merging lines never changes it (SC-001 checks). */
export function countPrices(view: GroupView): number {
  return view.blocks.flatMap(servicesOf).reduce((sum, s) => sum + s.prices.length, 0);
}

export function unitLabel(unit: Unit | null): string | null {
  return unit ? UNIT_LABEL[unit] : null;
}
