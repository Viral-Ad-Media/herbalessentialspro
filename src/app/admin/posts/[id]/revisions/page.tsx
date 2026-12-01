import { RevisionsScreen } from "../../../_components/revisions-screen";
import type { SP } from "../../../_components/ui";
import { pageGuard } from "../../../_lib/guard";

export const metadata = { title: { absolute: "Revisions ‹ Admin" } };

export default async function Revisions({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  await pageGuard("edit_posts");
  return <RevisionsScreen type="post" id={(await params).id} sp={await searchParams} />;
}
