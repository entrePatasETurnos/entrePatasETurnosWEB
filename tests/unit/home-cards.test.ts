import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children?: ReactNode }) =>
    createElement("a", { href, ...rest }, children),
}));

import LandingPage from "@/app/page";
import { DayExampleCard } from "@/components/DayExampleCard";
import { HealthTipCard } from "@/components/HealthTipCard";
import { healthTip } from "@/lib/health-tip";

/** renderToStaticMarkup escapes quotes; compare against text with entities decoded. */
function render(element: Parameters<typeof renderToStaticMarkup>[0]): string {
  return renderToStaticMarkup(element).replaceAll("&quot;", '"').replaceAll("&#x27;", "'");
}

describe("health tip (US1)", () => {
  it("is the tip the spec asks for (FR-003)", () => {
    expect(healthTip.title).toBe("Água fresca e passeios nas horas frescas");
    expect(healthTip.text).toBe(
      "Na seca de Brasília, deixe sempre água limpa e fresca à vontade e troque ao longo do dia. " +
        "Prefira passear antes das 10h ou depois das 17h: se o asfalto estiver quente demais para encostar " +
        "o dorso da mão por 7 segundos, está quente demais para as patas do seu cão. Língua muito vermelha, " +
        "ofegância intensa ou apatia são sinais para procurar o veterinário.",
    );
  });

  it("renders the heading, the tip and the vet note, with nothing to click (FR-002, FR-004)", () => {
    const html = render(createElement(HealthTipCard));
    expect(html).toContain("Dicas para saúde do seu cão");
    expect(html).toContain(healthTip.title);
    expect(html).toContain(healthTip.text);
    expect(html).toContain("Em caso de dúvida, consulte o veterinário.");
    expect(html).not.toMatch(/<(a|button|input)\b/);
  });

  it("is on the public home, and the Thor example is not (FR-001)", () => {
    const html = render(createElement(LandingPage));
    expect(html).toContain("Dicas para saúde do seu cão");
    expect(html).toContain(healthTip.title);
    expect(html).not.toContain("O dia do Thor");
    expect(html).not.toContain("Chegou animado");
  });
});

describe("daily-log example (US2)", () => {
  it("keeps the content it had on the home page, labelled as an example (FR-005, FR-006)", () => {
    const html = render(createElement(DayExampleCard));
    expect(html).toContain("O dia do Thor");
    expect(html).toContain("Hospedagem · Hoje");
    expect(html).toContain("Ao vivo");
    for (const [time, text] of [
      ["07:30", "Chegou animado e tomou café da manhã"],
      ["09:30", "Passeio e brincadeiras no pátio"],
      ["13:00", "Soneca depois do almoço"],
      ["20:00", "Remédio da alergia tomado"],
    ]) {
      expect(html).toContain(`<time>${time}</time>`);
      expect(html).toContain(text);
    }
    expect(html).toContain("Ele está ótimo, mandamos fotos!");
    expect(html).toContain('aria-label="Exemplo do acompanhamento diário no app"');
  });

  it("adds the class it is given to the card", () => {
    const html = render(createElement(DayExampleCard, { className: "flat" }));
    expect(html).toMatch(/<figure class="[^"]*\bflat\b/);
  });
});
