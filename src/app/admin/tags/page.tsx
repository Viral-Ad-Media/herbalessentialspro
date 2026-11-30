import { TaxonomyScreen } from "../_components/taxonomy-screen";
import type { SP } from "../_components/ui";
import { pageGuard } from "../_lib/guard";

export const metadata = { title: { absolute: "Tags ‹ Admin" } };

export default async function TagsPage({ searchParams }: { searchParams: Promise<SP> }) {
  await pageGuard("manage_categories");
  return <TaxonomyScreen kind="tag" sp={await searchParams} />;
}
