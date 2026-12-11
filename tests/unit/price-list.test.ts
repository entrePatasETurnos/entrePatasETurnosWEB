/**
 * Spec 012: how the public price list becomes what the price pages show. The pages only render the
 * blocks built here (research R4–R6), so every display decision is checked in these cases.
 */
import { describe, expect, it } from "vitest";
import {
  countPrices,
  formatCents,
  formatValue,
  mergeSameSizes,
  parsePriceList,
  toGroupView,
  type Block,
  type PriceList,
} from "@/lib/price-list";
import { seedServices } from "./fixtures/seed-services";

function seed(): PriceList {
  const list = parsePriceList(seedServices());
  if (!list) throw new Error("seed did not parse");
  return list;
}

function types(blocks: Block[]) {
  return blocks.map((block) => block.type);
}

function only<T extends Block["type"]>(blocks: Block[], type: T) {
  const found = blocks.filter((block): block is Extract<Block, { type: T }> => block.type === type);
  expect(found).toHaveLength(1);
  return found[0];
}

/** The seed answer with some services removed, as the API answers once they are withdrawn. */
function without(...codes: string[]) {
  const body = seedServices();
  for (const category of body.categories) {
    category.services = category.services.filter((service) => !codes.includes(service.code));
  }
  body.categories = body.categories.filter((category) => category.services.length > 0);
  return body;
}

describe("formatting", () => {
  it("formats centavos as reais", () => {
    expect(formatCents(5000)).toBe("R$ 50,00");
    expect(formatCents(135000)).toBe("R$ 1.350,00");
    expect(formatCents(1)).toBe("R$ 0,01");
  });

  it("formats each kind of value", () => {
    expect(formatValue({ kind: "fixed", amountCents: 9000 })).toBe("R$ 90,00");
    expect(formatValue({ kind: "range", minCents: 28000, maxCents: 45000 })).toBe("R$ 280,00 a R$ 450,00");
    expect(formatValue({ kind: "on_request" })).toBe("A combinar");
  });
});

describe("parsePriceList", () => {
  it("keeps every price of the initial list", () => {
    const list = seed();
    expect(list.categories.map((c) => c.category)).toEqual(["daycare", "grooming", "hotel"]);
    expect(list.categories.flatMap((c) => c.services)).toHaveLength(17);
    expect(list.categories.flatMap((c) => c.services).flatMap((s) => s.prices)).toHaveLength(55);
  });

  it("refuses a body that is not a price list", () => {
    for (const body of [null, undefined, "x", {}, { categories: "x" }, []]) {
      expect(parsePriceList(body)).toBeNull();
    }
  });

  it("drops invalid prices and keeps the rest of the service", () => {
    const body = seedServices();
    const bath = body.categories[1].services[0];
    bath.prices[0].value = { kind: "fixed", amountCents: 0 };
    bath.prices[1].value = { kind: "fixed", amountCents: 1.5 };
    bath.prices[2].value = { kind: "free" };
    bath.prices[3].value = { kind: "range", minCents: 500, maxCents: 500 };
    const list = parsePriceList(body)!;
    const parsed = list.categories[1].services[0];
    expect(parsed.code).toBe("bath");
    expect(parsed.prices).toHaveLength(8);
  });

  it("drops a service left without prices, and a category left without services", () => {
    const body = seedServices();
    body.categories[2].services = body.categories[2].services.map((service) => ({
      ...service,
      prices: service.prices.map((price) => ({ ...price, value: { kind: "unknown" } })),
    }));
    const list = parsePriceList(body)!;
    expect(list.categories.map((c) => c.category)).toEqual(["daycare", "grooming"]);
  });

  it("drops an unknown category and tolerates unknown sizes, coats and units", () => {
    const body = seedServices() as { categories: unknown[] };
    body.categories.push({
      category: "training",
      name: "Adestramento",
      services: [{ id: 99, code: "x", name: "X", description: null, prices: [] }],
    });
    const grooming = (body.categories[1] as ReturnType<typeof seedServices>["categories"][number]).services[2];
    grooming.prices[0] = { ...grooming.prices[0], size: "tiny", unit: "hour" };
    const list = parsePriceList(body)!;
    expect(list.categories.map((c) => c.category)).toEqual(["daycare", "grooming", "hotel"]);
    const price = list.categories[1].services[2].prices[0];
    expect(price.size).toBeNull();
    expect(price.unit).toBeNull();
  });
});

describe("mergeSameSizes", () => {
  const price = (size: "small" | "medium" | "large" | "giant", amount: number) => ({
    id: 0,
    size,
    coat: null,
    unit: "service" as const,
    value: { kind: "fixed" as const, amountCents: amount },
  });

  it("joins neighbouring sizes with the same price, as on the flyer", () => {
    const lines = mergeSameSizes([price("small", 6000), price("medium", 6000), price("large", 7000), price("giant", 7000)]);
    expect(lines.map((l) => [l.label, l.value.text])).toEqual([
      ["P e M", "R$ 60,00"],
      ["G e GG", "R$ 70,00"],
    ]);
  });

  it("keeps full names when every size has its own price", () => {
    const lines = mergeSameSizes([price("small", 8000), price("medium", 9500), price("large", 12500)]);
    expect(lines.map((l) => [l.label, l.value.text])).toEqual([
      ["Pequeno", "R$ 80,00"],
      ["Médio", "R$ 95,00"],
      ["Grande", "R$ 125,00"],
    ]);
  });

  it("joins three sizes with commas", () => {
    const lines = mergeSameSizes([price("small", 100), price("medium", 100), price("large", 100), price("giant", 200)]);
    expect(lines.map((l) => l.label)).toEqual(["P, M e G", "Gigante"]);
  });

  it("does not join equal prices across a missing size", () => {
    const lines = mergeSameSizes([price("small", 100), price("large", 100)]);
    expect(lines.map((l) => l.label)).toEqual(["Pequeno", "Grande"]);
  });

  it("orders sizes from small to giant whatever the input order", () => {
    const lines = mergeSameSizes([price("giant", 200), price("small", 100)]);
    expect(lines.map((l) => l.label)).toEqual(["Pequeno", "Gigante"]);
  });
});

describe("toGroupView: Banho & Tosa", () => {
  it("arranges the grooming services as on the flyer", () => {
    const view = toGroupView(seed(), "grooming");
    expect(view.state).toBe("ok");
    expect(view.name).toBe("Banho & Tosa");
    expect(types(view.blocks)).toEqual(["sizeCoatGrid", "sizeCoatGrid", "tosaBox", "extras"]);
  });

  it("shows the bath as sizes by coats", () => {
    const [bath, pack] = toGroupView(seed(), "grooming").blocks;
    if (bath.type !== "sizeCoatGrid" || pack.type !== "sizeCoatGrid") throw new Error("expected grids");
    expect(bath.service.name).toBe("Banho");
    expect(bath.sizes).toEqual(["small", "medium", "large", "giant"]);
    expect(bath.coats).toEqual(["short", "double", "long"]);
    expect(bath.cells[1][2]?.text).toBe("R$ 90,00");
    expect(pack.service.name).toBe("Pacote de 4 banhos");
    expect(pack.unit).toBe("package");
    expect(pack.cells[3][2]?.text).toBe("R$ 480,00");
  });

  it("puts the two groomings in the tosa box with merged sizes", () => {
    const box = only(toGroupView(seed(), "grooming").blocks, "tosaBox");
    expect(box.items.map((item) => item.service.name)).toEqual(["Tosa completa", "Tosa higiênica"]);
    expect(box.items[0].lines.map((l) => [l.label, l.value.text])).toEqual([
      ["P e M", "R$ 60,00"],
      ["G e GG", "R$ 70,00"],
    ]);
  });

  it("lists the extra services, the nail trim with a single price", () => {
    const extras = only(toGroupView(seed(), "grooming").blocks, "extras");
    expect(extras.items.map((item) => item.type)).toEqual(["single", "sizeStrip", "sizeStrip"]);
    const nails = extras.items[0];
    if (nails.type !== "single") throw new Error("expected single");
    expect(nails.value.text).toBe("R$ 10,00");
  });

  it("shows all 41 grooming prices", () => {
    expect(countPrices(toGroupView(seed(), "grooming"))).toBe(41);
  });

  it("marks a missing size and coat combination", () => {
    const body = seedServices();
    body.categories[1].services[0].prices.splice(5, 1); // medium, long
    const [bath] = toGroupView(parsePriceList(body)!, "grooming").blocks;
    if (bath.type !== "sizeCoatGrid") throw new Error("expected grid");
    expect(bath.cells[1][2]).toBeNull();
    expect(bath.cells[1][1]?.text).toBe("R$ 80,00");
  });
});

describe("toGroupView: Creche and Hotel", () => {
  it("arranges the daycare as plans table, daily rate strip and on-request callout", () => {
    const view = toGroupView(seed(), "daycare");
    expect(types(view.blocks)).toEqual(["table", "sizeStrip", "callout"]);
    const table = only(view.blocks, "table");
    expect(table.rows.map((r) => r.service.name)).toEqual(["Plano Essencial", "Plano Evolution", "Plano Elite"]);
    expect(table.rows[0].value).toEqual({ text: "R$ 280,00 a R$ 450,00", unit: "/mês" });
    expect(table.rows[2].value.text).toBe("R$ 850,00 a R$ 1.350,00");
    expect(table.rows[0].service.description).toContain("1x na semana");
    const strip = only(view.blocks, "sizeStrip");
    expect(strip.lines.map((l) => [l.label, l.value.text])).toEqual([
      ["Pequeno", "R$ 55,00"],
      ["Médio", "R$ 65,00"],
      ["Grande", "R$ 80,00"],
    ]);
    expect(only(view.blocks, "callout").service.description).toBe("Atendimento personalizado conforme avaliação.");
    expect(countPrices(view)).toBe(7);
  });

  it("arranges the hotel as stays table, size strip and on-request callout", () => {
    const view = toGroupView(seed(), "hotel");
    expect(types(view.blocks)).toEqual(["table", "sizeStrip", "callout"]);
    const table = only(view.blocks, "table");
    expect(table.rows.map((r) => r.value.text)).toEqual(["R$ 90,00 a R$ 120,00", "R$ 170,00", "R$ 125,00"]);
    expect(table.rows[0].value.unit).toBe("/dia");
    expect(only(view.blocks, "sizeStrip").lines.map((l) => l.value.text)).toEqual(["R$ 80,00", "R$ 95,00", "R$ 125,00"]);
    expect(countPrices(view)).toBe(7);
  });

  it("shows all 55 prices across the three groups", () => {
    const list = seed();
    const total = (["daycare", "grooming", "hotel"] as const).reduce((sum, c) => sum + countPrices(toGroupView(list, c)), 0);
    expect(total).toBe(55);
  });

  it("starts a new table when single-price services are not consecutive", () => {
    const body = seedServices();
    const hotel = body.categories[2].services;
    // Move the size strip between the first and the second stay.
    body.categories[2].services = [hotel[0], hotel[3], hotel[1], hotel[2], hotel[4]];
    const view = toGroupView(parsePriceList(body)!, "hotel");
    expect(types(view.blocks)).toEqual(["table", "sizeStrip", "table", "callout"]);
  });
});

describe("toGroupView: follows the administrator", () => {
  it("omits a withdrawn service", () => {
    const view = toGroupView(parsePriceList(without("hotel-educational"))!, "hotel");
    expect(only(view.blocks, "table").rows.map((r) => r.service.name)).toEqual(["Hospedagem Padrão", "Long Stay (7+ dias)"]);
  });

  it("is empty when every service of the group is withdrawn", () => {
    const hotelCodes = seedServices().categories[2].services.map((s) => s.code);
    const view = toGroupView(parsePriceList(without(...hotelCodes))!, "hotel");
    expect(view.state).toBe("empty");
    expect(view.blocks).toEqual([]);
  });

  it("shows a service it does not know in a generic block, at its position", () => {
    const body = seedServices();
    body.categories[1].services.splice(1, 0, {
      id: 50,
      code: "spa",
      name: "Spa",
      description: "Hidratação.",
      prices: [
        { id: 500, size: "medium", coat: "long", unit: "service", value: { kind: "fixed", amountCents: 9000 } },
        { id: 501, size: null, coat: null, unit: "service", value: { kind: "range", minCents: 5000, maxCents: 8000 } },
      ],
    });
    const view = toGroupView(parsePriceList(body)!, "grooming");
    expect(types(view.blocks)).toEqual(["sizeCoatGrid", "generic", "sizeCoatGrid", "tosaBox", "extras"]);
    const generic = only(view.blocks, "generic");
    expect(generic.lines.map((l) => [l.label, l.value.text])).toEqual([
      ["Médio · Pelo longo", "R$ 90,00"],
      ["Preço", "R$ 50,00 a R$ 80,00"],
    ]);
    expect(countPrices(view)).toBe(43);
  });

  it("puts a new single-price daycare service in the plans table when it follows the plans", () => {
    const body = seedServices();
    body.categories[0].services.splice(3, 0, {
      id: 51,
      code: "daycare-premium",
      name: "Plano Premium",
      description: null,
      prices: [{ id: 510, size: null, coat: null, unit: "month", value: { kind: "fixed", amountCents: 150000 } }],
    });
    const table = only(toGroupView(parsePriceList(body)!, "daycare").blocks, "table");
    expect(table.rows.map((r) => r.service.name)).toContain("Plano Premium");
    expect(table.rows[3].value).toEqual({ text: "R$ 1.500,00", unit: "/mês" });
  });
});
