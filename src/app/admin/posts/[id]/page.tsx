import { EditScreen } from "../../_components/edit-screen";
import type { SP } from "../../_components/ui";
import { pageGuard } from "../../_lib/guard";

export const metadata = { title: { absolute: "Edit Post ‹ Admin" } };

export default async function EditPostPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const me = await pageGuard("edit_posts");
  return <EditScreen type="post" id={(await params).id} sp={await searchParams} me={me} />;
}
