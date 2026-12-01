import { getSettings, seoPolicy } from "@/lib/settings";
import { saveSeoSettings } from "../../_actions/settings";
import { Notices, PageHeader, type SP } from "../../_components/ui";
import { pageGuard } from "../../_lib/guard";

export const metadata = { title: { absolute: "Rank Math Settings ‹ Admin" } };

export default async function SeoSettings({ searchParams }: { searchParams: Promise<SP> }) {
  await pageGuard("manage_options");
  const { min, block } = seoPolicy(await getSettings());
  return (
    <>
      <PageHeader title="Rank Math: General Settings" />
      <Notices sp={await searchParams} />
      <form action={saveSeoSettings}>
        <table className="form-table"><tbody>
          <tr><th><label htmlFor="min">Minimum SEO score to publish</label></th><td><input id="min" name="seo_min_score" type="number" min={0} max={100} className="small-text" defaultValue={min} /> / 100<p className="description">Rank Math shows 81+ as green. 80 matches your n8n workflow&apos;s quality bar.</p></td></tr>
          <tr><th>When a post scores lower</th><td>
            <label style={{ display: "block" }}><input type="radio" name="seo_enforcement" value="block" defaultChecked={block} /> Block publishing (it can only be saved as a draft)</label>
            <label style={{ display: "block", marginTop: 6 }}><input type="radio" name="seo_enforcement" value="warn" defaultChecked={!block} /> Warn only (show the score, allow publishing)</label>
          </td></tr>
        </tbody></table>
        <p className="submit"><button className="button-primary">Save Changes</button></p>
      </form>
    </>
  );
}
