import { getSettings } from "@/lib/settings";
import { SITE } from "@/lib/site";
import { saveGeneral } from "../_actions/settings";
import { Notices, PageHeader, type SP } from "../_components/ui";
import { pageGuard } from "../_lib/guard";

export const metadata = { title: { absolute: "General Settings ‹ Admin" } };

export default async function General({ searchParams }: { searchParams: Promise<SP> }) {
  await pageGuard("manage_options");
  const s = await getSettings();
  return (
    <>
      <PageHeader title="General Settings" />
      <Notices sp={await searchParams} />
      <form action={saveGeneral}>
        <table className="form-table"><tbody>
          <tr><th><label htmlFor="blogname">Site Title</label></th><td><input id="blogname" name="blogname" type="text" className="regular-text" defaultValue={s.blogname} /></td></tr>
          <tr><th><label htmlFor="blogdescription">Tagline</label></th><td><input id="blogdescription" name="blogdescription" type="text" className="regular-text" defaultValue={s.blogdescription} /><p className="description">In a few words, explain what this site is about. Used in the home page title.</p></td></tr>
          <tr><th>Site Address (URL)</th><td><input type="url" className="regular-text" value={SITE.url} disabled aria-label="Site address" /><p className="description">Set with the <code>NEXT_PUBLIC_SITE_URL</code> environment variable in Vercel.</p></td></tr>
          <tr><th>Permalink structure</th><td><code>{SITE.url}/sample-post/</code> (Post name)<p className="description">Old date-based links (/2022/08/16/post/) redirect here automatically. Add other redirects under Rank Math SEO → Redirections.</p></td></tr>
        </tbody></table>
        <p className="submit"><button className="button-primary">Save Changes</button></p>
      </form>
    </>
  );
}
