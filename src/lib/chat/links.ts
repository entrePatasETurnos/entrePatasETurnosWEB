/**
 * Splits a reply into plain text and web links (research R11). The chat renders text as text and
 * only http(s) links as anchors: nothing in a reply is ever rendered as HTML.
 */

export type Segment = { kind: "text" | "link"; value: string };

const URL_PATTERN = /https?:\/\/[^\s<>"']+/g;
const TRAILING = /[.,;:!?)\]]+$/;

export function splitLinks(text: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  const pushText = (value: string) => {
    if (!value) return;
    const previous = segments[segments.length - 1];
    if (previous?.kind === "text") previous.value += value;
    else segments.push({ kind: "text", value });
  };

  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index ?? 0;
    const url = match[0].replace(TRAILING, "");
    pushText(text.slice(last, start));
    // After trimming punctuation there must still be a host.
    if (/^https?:\/\/[^/]/.test(url)) {
      segments.push({ kind: "link", value: url });
    } else {
      pushText(url);
    }
    last = start + url.length;
  }
  pushText(text.slice(last));
  return segments;
}
