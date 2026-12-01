import { PostsScreen } from "../_components/posts-screen";
import type { SP } from "../_components/ui";
import { pageGuard } from "../_lib/guard";

export const metadata = { title: { absolute: "Pages ‹ Admin" } };

export default async function PagesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await pageGuard("edit_pages");
  return <PostsScreen type="page" sp={await searchParams} me={me} />;
}
