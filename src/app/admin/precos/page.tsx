import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { ArrowRightIcon } from "@/components/icons";
import { listAllServices } from "@/lib/admin-prices";
import { requireRole } from "@/lib/auth";
import { parseGroupParam, toAdminGroups, type AdminGroup } from "@/lib/price-edit";
import { AdminNav } from "../AdminNav";
import admin from "../admin.module.css";
import { savePriceAction } from "./actions";
import { PriceEditor } from "./PriceEditor";
import type { PriceAction } from "./PriceForm";
import styles from "./prices.module.css";

export const metadata: Metadata = { title: "Preços" };

/**
 * /admin/precos: every price of the public price pages, changed in place by an administrator (spec 013).
 * Only values change; nothing is added, removed, withdrawn or returned here.
 */
export default function PrecosPage({ searchParams }: PageProps<"/admin/precos">) {
  return (
    <>
      <AppHeader area="Painel do administrador · Vicente Pires · Brasília" />
      <AdminNav current="precos" />
      <main className={`container ${admin.main}`}>
        <div className={admin.intro}>
          <span className="eyebrow">Preços</span>
          <h1>Preços</h1>
          <p>Altere os valores que aparecem na página pública de preços. As mudanças valem na próxima visita.</p>
          <Link href="/precos" className={styles.publicLink}>
            Ver página pública <ArrowRightIcon size={16} />
          </Link>
        </div>
        <Suspense fallback={<Loading />}>
          <Prices searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function Prices({ searchParams }: { searchParams: PageProps<"/admin/precos">["searchParams"] }) {
  const { token } = await requireRole("ADMINISTRATOR");
  const initialGroup = parseGroupParam((await searchParams).grupo);

  let groups: AdminGroup[];
  try {
    groups = toAdminGroups(await listAllServices(token));
  } catch (error) {
    console.error("admin prices: list failed", error);
    return (
      <div role="alert" className={`${styles.message} ${styles.alert}`}>
        <p>
          <strong>Não foi possível carregar os preços.</strong>{" "}
          <a href={`/admin/precos?grupo=${initialGroup}`}>Tentar de novo</a>
        </p>
      </div>
    );
  }

  if (groups.every((group) => group.services.length === 0)) {
    return <p className={styles.message}>Nenhum serviço cadastrado.</p>;
  }

  // One save per price, its id bound here on the server, never read from the form (research R3).
  const actions: Record<number, PriceAction> = {};
  for (const group of groups) {
    for (const service of group.services) {
      for (const price of service.prices) actions[price.id] = savePriceAction.bind(null, price.id);
    }
  }

  return <PriceEditor groups={groups} actions={actions} initialGroup={initialGroup} />;
}

function Loading() {
  return (
    <div className={styles.skeleton} aria-busy="true">
      <span className="visually-hidden">Carregando preços…</span>
      <span aria-hidden="true" />
      <span aria-hidden="true" />
      <span aria-hidden="true" />
    </div>
  );
}
