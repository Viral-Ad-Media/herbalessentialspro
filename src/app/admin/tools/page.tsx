import { importFile } from "../_actions/tools";
import { Notices, PageHeader, type SP } from "../_components/ui";
import { pageGuard } from "../_lib/guard";

export const metadata = { title: { absolute: "Import ‹ Admin" } };

export default async function ImportPage({ searchParams }: { searchParams: Promise<SP> }) {
  await pageGuard("import");
  return (
    <>
      <PageHeader title="Import" />
      <Notices sp={await searchParams} />
      <p>Bring posts and pages in from a WordPress site, or restore a backup made with Tools → Export.</p>
      <div className="postbox" style={{ maxWidth: 760 }}>
        <div className="postbox-header"><h2 className="hndle">Upload a file</h2></div>
        <div className="inside">
          <form action={importFile}>
            <table className="form-table" style={{ marginTop: 0 }}><tbody>
              <tr><th><label htmlFor="file">File</label></th><td><input id="file" name="file" type="file" accept=".xml,.json,application/xml,text/xml,application/json" required /><p className="description">WordPress: in the old site go to Tools → Export → All content, then upload the .xml here. Rank Math and Yoast focus keywords, titles and descriptions are kept. Content is converted to Markdown. Maximum 20 MB.</p></td></tr>
              <tr><th>Posts that already exist</th><td>
                <label style={{ display: "block" }}><input type="radio" name="existing" value="skip" defaultChecked /> Skip them (match by URL slug)</label>
                <label style={{ display: "block" }}><input type="radio" name="existing" value="overwrite" /> Overwrite them</label>
              </td></tr>
              <tr><th>Status</th><td><label><input type="checkbox" name="keepStatus" /> Keep each post&apos;s published/draft status</label><p className="description">Unchecked, everything comes in as a draft for review. Posts scoring below the SEO minimum always come in as drafts.</p></td></tr>
            </tbody></table>
            <p className="submit"><button className="button-primary">Upload file and import</button></p>
          </form>
        </div>
      </div>
      <p className="description">Images aren&apos;t downloaded from the old site. Image links keep pointing at their old URLs; re-upload images to the Media Library if that site is going away.</p>
    </>
  );
}
