import { getSettings } from "@/lib/settings";
import { saveReading } from "../../_actions/settings";
import { Notices, PageHeader, type SP } from "../../_components/ui";
import { pageGuard } from "../../_lib/guard";

export const metadata = { title: { absolute: "Reading Settings ‹ Admin" } };

export default async function Reading({ searchParams }: { searchParams: Promise<SP> }) {
  await pageGuard("manage_options");
  const s = await getSettings();
  return (
    <>
      <PageHeader title="Reading Settings" />
      <Notices sp={await searchParams} />
      <form action={saveReading}>
        <table className="form-table"><tbody>
          <tr><th><label htmlFor="ppp">Blog pages show at most</label></th><td><input id="ppp" name="posts_per_page" type="number" min={1} max={100} className="small-text" defaultValue={s.posts_per_page} /> posts</td></tr>
          <tr><th>Search engine visibility</th><td>Individual posts and pages can be hidden from search engines in their Rank Math box (Advanced → Robots Meta).</td></tr>
        </tbody></table>
        <p className="submit"><button className="button-primary">Save Changes</button></p>
      </form>
    </>
  );
}
