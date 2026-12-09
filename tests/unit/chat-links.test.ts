import { describe, expect, it } from "vitest";
import { splitLinks } from "@/lib/chat/links";

describe("splitLinks", () => {
  it("returns plain text as one segment", () => {
    expect(splitLinks("Au au! Tudo certo.")).toEqual([{ kind: "text", value: "Au au! Tudo certo." }]);
  });

  it("finds http and https links in the middle of text", () => {
    expect(splitLinks("Veja https://www.entrepataseturnos.com/app e http://x.test agora")).toEqual([
      { kind: "text", value: "Veja " },
      { kind: "link", value: "https://www.entrepataseturnos.com/app" },
      { kind: "text", value: " e " },
      { kind: "link", value: "http://x.test" },
      { kind: "text", value: " agora" },
    ]);
  });

  it("leaves trailing punctuation out of the link", () => {
    expect(splitLinks("Acesse (https://a.test/x).")).toEqual([
      { kind: "text", value: "Acesse (" },
      { kind: "link", value: "https://a.test/x" },
      { kind: "text", value: ")." },
    ]);
    expect(splitLinks("Fim: https://a.test, ok")).toEqual([
      { kind: "text", value: "Fim: " },
      { kind: "link", value: "https://a.test" },
      { kind: "text", value: ", ok" },
    ]);
  });

  it("never turns other schemes into links", () => {
    for (const text of ["javascript:alert(1)", "data:text/html,<b>x</b>", "ftp://a.test"]) {
      expect(splitLinks(text)).toEqual([{ kind: "text", value: text }]);
    }
  });

  it("keeps markup as text", () => {
    const markup = '<img src=x onerror="alert(1)">';
    expect(splitLinks(markup)).toEqual([{ kind: "text", value: markup }]);
  });

  it("keeps a bare scheme as text", () => {
    expect(splitLinks("https://.")).toEqual([{ kind: "text", value: "https://." }]);
  });
});
