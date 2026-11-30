import { PostsScreen } from "../_components/posts-screen";
import type { SP } from "../_components/ui";
import { pageGuard } from "../_lib/guard";

export const metadata = { title: { absolute: "Posts ‹ Admin" } };

export default async function PostsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await pageGuard("edit_posts");
  return <PostsScreen type="post" sp={await searchParams} me={me} />;
}
