import type { ReactElement } from "react";
import { PageHeading } from "@/components/admin/AdminShell";
import CardSettingsEditor from "@/components/admin/CardSettingsEditor";
import { requireAdminSession } from "@/lib/admin/auth";
import { getAdminCards } from "@/lib/admin/cards";

/**
 * The /create gallery's order and the tags on its cards, and the background
 * music each design plays.
 *
 * Every listed design with its picture, grouped as the gallery shows them:
 * the Premium Collection, then each tradition. Up and Down move a design
 * within its group; switches choose its tags (Our pick, New, Royal, Minimal,
 * Floral) and can hide its automatic Bestseller tag, which is counted from
 * paid orders and never set here; a select chooses its music, with ten
 * seconds of it to hear (lib/bgm.ts). Save stores the lot (template_settings,
 * 0022 and 0024), and /create, the home page's Premium carousel, guests'
 * cards and the demos follow it from their next visit.
 *
 * Read fresh on every visit. Built for a phone first: one column of cards
 * and a Save bar that stays at the foot of the screen.
 */
export const dynamic = "force-dynamic";

export default async function AdminCardsPage(): Promise<ReactElement> {
  await requireAdminSession();

  return (
    <>
      <PageHeading
        title="Cards"
        description="The order of the designs in the /create gallery, the tags on them and the background music each plays. The home page's Premium carousel follows the Premium order."
      />
      <CardSettingsEditor initial={await getAdminCards()} />
    </>
  );
}
