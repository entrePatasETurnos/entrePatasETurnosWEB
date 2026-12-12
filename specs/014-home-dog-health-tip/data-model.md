# Data Model: Dog Health Tip and Daily-Log Example

All content is fixed in the source (`src/lib/health-tip.ts`); nothing is stored or fetched.

## HealthTip

| Field | Type | Value |
|---|---|---|
| `title` | string | "Água fresca e passeios nas horas frescas" |
| `text` | string | The FR-003 text, verbatim |

Rule: non-empty; Portuguese; exactly one tip is exported (`healthTip`).

## DayExample

| Field | Type | Value |
|---|---|---|
| `dogName` | string | "Thor" (avatar shows its initial) |
| `subtitle` | string | "Hospedagem · Hoje" |
| `entries` | `{ time: string; text: string }[]` | 07:30 "Chegou animado e tomou café da manhã"; 09:30 "Passeio e brincadeiras no pátio"; 13:00 "Soneca depois do almoço"; 20:00 "Remédio da alergia tomado" |
| `teamNote` | string | "Ele está ótimo, mandamos fotos!" |

Rule: the content is the same as on the home page today (FR-005); `time` values are unique (used as list keys).
