import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { GROUPS, toGroupView, type GroupSlug, type GroupView } from "@/lib/price-list";
import { getPublicServices } from "@/lib/services";
import { PricesEmpty, PricesLoading, PricesUnavailable } from "./PriceStates";

type Props = {
  slug: GroupSlug;
  /** Renders the group's blocks once the list is read and the group has services. */
  children: (view: GroupView) => ReactNode;
};

/**
 * The part of a price page that comes from the API. The rest of the page is the static shell,
 * prerendered; this streams in at request time, so every visit sees the current prices
 * (research R1). Server Component only: `children` is a function.
 */
export function PriceSection({ slug, children }: Props) {
  return (
    <Suspense fallback={<PricesLoading />}>
      <Prices slug={slug}>{children}</Prices>
    </Suspense>
  );
}

async function Prices({ slug, children }: Props) {
  // Request time only: never read (or fail to read) the list while prerendering the shell.
  await connection();
  const list = await getPublicServices();
  if (list === "unavailable") return <PricesUnavailable path={`/precos/${slug}`} />;
  const group = GROUPS.find((g) => g.slug === slug)!;
  const view = toGroupView(list, group.category);
  if (view.state === "empty") return <PricesEmpty currentSlug={slug} />;
  return children(view);
}
