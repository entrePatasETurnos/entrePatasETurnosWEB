"use server";

import { refresh } from "next/cache";
import { updatePrice } from "@/lib/admin-prices";
import { ApiError } from "@/lib/api";
import { getAccessToken, getCurrentUser } from "@/lib/auth";
import {
  isSameValue,
  readPriceForm,
  validatePriceInput,
  type FieldErrors,
  type PriceEditState,
  type PriceFields,
} from "@/lib/price-edit";
import { formatValue } from "@/lib/price-list";

/**
 * Saving one price of the administrator's editor (spec 013, research R3–R6, R9).
 *
 * The price id is bound on the server (`savePriceAction.bind(null, id)`), never read from the form.
 * The caller's role is asked of the API again on every save. This action never redirects: a lost session
 * or a refusal comes back as a message with the typed values, so nothing typed is silently lost.
 * Only the price's value is replaced; nothing is created, deleted, withdrawn or returned.
 */

const GENERAL = "Não foi possível salvar agora. Tente novamente.";
const FORBIDDEN = "Você não tem permissão para fazer isso.";
const SESSION = "Sua sessão expirou. Entre de novo para salvar.";
const NOT_FOUND = "Este preço não existe mais. A lista foi atualizada.";

const API_FIELDS: Record<string, keyof FieldErrors> = { amountCents: "amount", minCents: "min", maxCents: "max" };

type ErrorState = Extract<PriceEditState, { status: "error" }>;

export async function savePriceAction(priceId: number, _prev: PriceEditState, formData: FormData): Promise<PriceEditState> {
  const input = readPriceForm(formData);
  const values: PriceFields = { kind: input.kind, amount: input.amount, min: input.min, max: input.max };
  const error = (extra: Partial<Omit<ErrorState, "status" | "values">>): PriceEditState => ({
    status: "error",
    values,
    fieldErrors: {},
    ...extra,
  });

  // Access, asked of the API now: the page may have been opened long ago (FR-003).
  const token = await getAccessToken();
  if (!token) return error({ formError: SESSION, signIn: true });
  let role: string | undefined;
  try {
    role = (await getCurrentUser())?.role;
  } catch (failure) {
    console.error("price editor: role check failed", failure);
    return error({ formError: GENERAL });
  }
  if (!role) return error({ formError: SESSION, signIn: true });
  if (role !== "ADMINISTRATOR") return error({ formError: FORBIDDEN });

  const result = validatePriceInput(values);
  if (!("value" in result)) return error(result);
  if (input.original && isSameValue(input.original, result.value)) return { status: "unchanged" };

  try {
    const saved = await updatePrice(token, priceId, result.value);
    refresh();
    return { status: "saved", value: saved.value, display: formatValue(saved.value) };
  } catch (failure) {
    return error(failureState(failure));
  }
}

function failureState(failure: unknown): Partial<ErrorState> {
  if (!(failure instanceof ApiError)) {
    console.error("price editor: save failed", failure);
    return { formError: GENERAL };
  }
  switch (failure.status) {
    case 400:
      return fromApiFields(failure.body);
    case 401:
      return { formError: SESSION, signIn: true };
    case 403:
      return { formError: FORBIDDEN };
    case 404:
      refresh();
      return { formError: NOT_FOUND, notFound: true };
    default:
      console.error("price editor: save failed", failure);
      return { formError: GENERAL };
  }
}

/** The API's 400 reasons, shown as it wrote them: amounts on their field, anything else on the form. */
function fromApiFields(body: unknown): Partial<ErrorState> {
  const fields =
    body && typeof body === "object" && "fields" in body && body.fields && typeof body.fields === "object"
      ? (body.fields as Record<string, unknown>)
      : {};
  const fieldErrors: FieldErrors = {};
  const other: string[] = [];
  for (const [name, message] of Object.entries(fields)) {
    if (typeof message !== "string") continue;
    const field = API_FIELDS[name];
    if (field) fieldErrors[field] = message;
    else other.push(message);
  }
  if (!other.length && !Object.keys(fieldErrors).length) return { formError: GENERAL };
  return { fieldErrors, ...(other.length ? { formError: other.join(" ") } : {}) };
}
