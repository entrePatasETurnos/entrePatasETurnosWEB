import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { CapIcon, HomeIcon, ScissorsIcon } from "@/components/icons";
import { GROUPS, type GroupSlug } from "@/lib/price-list";
import { getPublicServices } from "@/lib/services";
import { WHATSAPP_URL } from "./contact";
import { PricesUnavailable } from "./PriceStates";
import styles from "./prices.module.css";

const ICONS: Record<GroupSlug, typeof HomeIcon> = { creche: CapIcon, "banho-e-tosa": ScissorsIcon, hotel: HomeIcon };

const BLURBS: Record<GroupSlug, string> = {
  creche: "Creche educativa: rotina, socialização e educação.",
  "banho-e-tosa": "Banho, tosa e cuidados de higiene.",
  hotel: "Hotelaria comportamental: cuidado mesmo longe de casa.",
};

/** /precos: the groups that have prices published right now (spec 012). */
export default function PricesIndexPage() {
  return (
    <>
      <h1 className={styles.title}>Catálogo de serviços</h1>
      <p className={styles.lead}>Escolha uma categoria para ver os preços atualizados.</p>
      <Suspense fallback={<GroupCards slugs={null} />}>
        <PublishedGroups />
      </Suspense>
    </>
  );
}

async function PublishedGroups() {
  await connection();
  const list = await getPublicServices();
  if (list === "unavailable") {
    return (
      <>
        <PricesUnavailable path="/precos" />
        <GroupCards slugs={GROUPS.map((g) => g.slug)} />
      </>
    );
  }
  const present = GROUPS.filter((g) => list.categories.some((c) => c.category === g.category)).map((g) => g.slug);
  if (present.length === 0) {
    return (
      <div className={styles.message}>
        <p>Nenhum preço publicado agora.</p>
        <div className={styles.actions}>
          <a href={WHATSAPP_URL} className={styles.button}>
            Falar no WhatsApp
          </a>
        </div>
      </div>
    );
  }
  return <GroupCards slugs={present} />;
}

/** `slugs` null while the list loads: every group is shown, its page handles what it finds. */
function GroupCards({ slugs }: { slugs: GroupSlug[] | null }) {
  const groups = GROUPS.filter((g) => slugs === null || slugs.includes(g.slug));
  return (
    <ul className={styles.cards} aria-busy={slugs === null ? true : undefined}>
      {groups.map(({ slug, name }) => {
        const Icon = ICONS[slug];
        return (
          <li key={slug}>
            <Link href={`/precos/${slug}`} className={styles.card}>
              <span className={styles.badge}>
                <Icon size={26} />
              </span>
              <h2>{name}</h2>
              <p>{BLURBS[slug]}</p>
              <span className={styles.cardCta}>Ver preços</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
