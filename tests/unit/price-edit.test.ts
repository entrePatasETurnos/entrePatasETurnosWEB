/**
 * Spec 013: the rules shared by the price editor form and its Server Action — amounts typed in reais,
 * validation messages, what the form starts with, and how the administrator's list is grouped.
 */
import { describe, expect, it } from "vitest";
import {
  AMOUNT_MESSAGE,
  KIND_MESSAGE,
  ORDER_MESSAGE,
  isSameValue,
  parseGroupParam,
  parseReais,
  readPriceForm,
  toAdminGroups,
  validatePriceInput,
  valueToInput,
} from "@/lib/price-edit";
import { parsePriceList } from "@/lib/price-list";
import { seedServices } from "./fixtures/seed-services";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const fields = (kind: string, amount = "", min = "", max = "") => ({ kind, amount, min, max });

describe("parseReais", () => {
  it.each([
    ["55", 5500],
    ["55,5", 5550],
    ["55,50", 5550],
    ["55.50", 5550],
    ["55.5", 5550],
    ["1.350,00", 135000],
    ["1350,00", 135000],
    ["1.350", 135000],
    ["R$ 1.350,00", 135000],
    ["r$55", 5500],
    [" 0,01 ", 1],
    ["99.999,99", 9999999],
    ["99999,99", 9999999],
  ])("reads %j as %i centavos", (text, cents) => {
    expect(parseReais(text)).toBe(cents);
  });

  it.each(["", "  ", "0", "0,00", "-10", "abc", "55,555", "1,2,3", "100.000,00", "1.35,00", "55,", ",5", "1.2.3", "5 5"])(
    "refuses %j",
    (text) => {
      expect(parseReais(text)).toBeNull();
    },
  );
});

describe("readPriceForm", () => {
  it("reads the kind, the amounts and the original value", () => {
    const input = readPriceForm(
      form({ kind: "range", amount: "", min: "300", max: "480", original: JSON.stringify({ kind: "fixed", amountCents: 5000 }) }),
    );
    expect(input).toEqual({
      kind: "range",
      amount: "",
      min: "300",
      max: "480",
      original: { kind: "fixed", amountCents: 5000 },
    });
  });

  it("treats a missing or broken original as unknown", () => {
    expect(readPriceForm(form({ kind: "fixed", amount: "5" })).original).toBeNull();
    expect(readPriceForm(form({ kind: "fixed", amount: "5", original: "{" })).original).toBeNull();
  });
});

describe("validatePriceInput", () => {
  it("accepts each kind of value", () => {
    expect(validatePriceInput(fields("fixed", "55"))).toEqual({ value: { kind: "fixed", amountCents: 5500 } });
    expect(validatePriceInput(fields("range", "", "300", "480,00"))).toEqual({
      value: { kind: "range", minCents: 30000, maxCents: 48000 },
    });
    expect(validatePriceInput(fields("on_request", "abc", "x", "y"))).toEqual({ value: { kind: "on_request" } });
  });

  it.each(["0", "-10", "abc", "55,555", "100.000,00", ""])("refuses the single value %j", (amount) => {
    expect(validatePriceInput(fields("fixed", amount))).toEqual({ fieldErrors: { amount: AMOUNT_MESSAGE } });
  });

  it("refuses a range with a missing amount", () => {
    expect(validatePriceInput(fields("range", "", "", "400"))).toEqual({ fieldErrors: { min: AMOUNT_MESSAGE } });
    expect(validatePriceInput(fields("range", "", "x", "y"))).toEqual({
      fieldErrors: { min: AMOUNT_MESSAGE, max: AMOUNT_MESSAGE },
    });
  });

  it("refuses a range whose maximum is not above its minimum", () => {
    expect(validatePriceInput(fields("range", "", "500", "400"))).toEqual({ fieldErrors: { max: ORDER_MESSAGE } });
    expect(validatePriceInput(fields("range", "", "400", "400,00"))).toEqual({ fieldErrors: { max: ORDER_MESSAGE } });
  });

  it("refuses an unknown kind", () => {
    expect(validatePriceInput(fields("free", "10"))).toEqual({ fieldErrors: {}, formError: KIND_MESSAGE });
  });
});

describe("valueToInput and isSameValue", () => {
  it("fills the form from the current value", () => {
    expect(valueToInput({ kind: "fixed", amountCents: 5000 })).toEqual(fields("fixed", "50,00"));
    expect(valueToInput({ kind: "range", minCents: 85000, maxCents: 135000 })).toEqual(
      fields("range", "", "850,00", "1.350,00"),
    );
    expect(valueToInput({ kind: "on_request" })).toEqual(fields("on_request"));
  });

  it("round-trips through the parser", () => {
    const value = { kind: "range" as const, minCents: 123456, maxCents: 9999999 };
    const input = valueToInput(value);
    expect(validatePriceInput(input)).toEqual({ value });
  });

  it("compares values", () => {
    expect(isSameValue({ kind: "fixed", amountCents: 5000 }, { kind: "fixed", amountCents: 5000 })).toBe(true);
    expect(isSameValue({ kind: "fixed", amountCents: 5000 }, { kind: "fixed", amountCents: 5500 })).toBe(false);
    expect(isSameValue({ kind: "on_request" }, { kind: "fixed", amountCents: 5000 })).toBe(false);
  });
});

describe("toAdminGroups", () => {
  const groups = () => toAdminGroups(parsePriceList(seedServices())!);

  it("gives the three groups in order with their price counts", () => {
    expect(groups().map((g) => [g.slug, g.name, g.priceCount])).toEqual([
      ["creche", "Creche", 7],
      ["banho-e-tosa", "Banho & Tosa", 41],
      ["hotel", "Hotel", 7],
    ]);
  });

  it("lays the bath and the package out as grids, the rest as lists", () => {
    const grooming = groups()[1];
    expect(grooming.services.map((s) => s.layout)).toEqual(["grid", "grid", "list", "list", "list", "list", "list"]);
    const bath = grooming.services[0];
    expect(bath.sizes).toEqual(["small", "medium", "large", "giant"]);
    expect(bath.coats).toEqual(["short", "double", "long"]);
    expect(bath.unitLabel).toBe("por serviço");
    expect(bath.prices[5]).toMatchObject({ label: "Médio · Pelo longo", display: "R$ 90,00" });
  });

  it("labels each price of a list on its own, never merged", () => {
    const tosa = groups()[1].services[2];
    expect(tosa.prices.map((p) => [p.label, p.display])).toEqual([
      ["Pequeno", "R$ 60,00"],
      ["Médio", "R$ 60,00"],
      ["Grande", "R$ 70,00"],
      ["Gigante", "R$ 70,00"],
    ]);
  });

  it("labels an unsized price 'Preço'", () => {
    const essencial = groups()[0].services[0];
    expect(essencial.unitLabel).toBe("por mês");
    expect(essencial.prices).toEqual([
      { id: 1, label: "Preço", size: null, coat: null, value: { kind: "range", minCents: 28000, maxCents: 45000 }, display: "R$ 280,00 a R$ 450,00" },
    ]);
  });

  it("keeps withdrawn services, marked", () => {
    const body = seedServices();
    (body.categories[2].services[1] as { offered?: boolean }).offered = false;
    const hotel = toAdminGroups(parsePriceList(body)!)[2];
    expect(hotel.services.map((s) => s.offered)).toEqual([true, false, true, true, true]);
  });

  it("keeps an absent group as an empty tab", () => {
    const body = seedServices();
    body.categories = body.categories.slice(0, 2);
    const hotel = toAdminGroups(parsePriceList(body)!)[2];
    expect(hotel).toMatchObject({ slug: "hotel", name: "Hotel", priceCount: 0, services: [] });
  });
});

describe("parseGroupParam", () => {
  it("keeps a known group and falls back to Creche", () => {
    expect(parseGroupParam("banho-e-tosa")).toBe("banho-e-tosa");
    expect(parseGroupParam("hotel")).toBe("hotel");
    expect(parseGroupParam(undefined)).toBe("creche");
    expect(parseGroupParam("adestramento")).toBe("creche");
    expect(parseGroupParam(["hotel", "creche"])).toBe("creche");
  });
});
