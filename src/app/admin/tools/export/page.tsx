import { PageHeader } from "../../_components/ui";
import { pageGuard } from "../../_lib/guard";

export const metadata = { title: { absolute: "Export ‹ Admin" } };

export default async function ExportPage() {
  await pageGuard("import");
  return (
    <>
      <PageHeader title="Export" />
      <p>When you click the button below, your browser downloads a JSON file you can keep as a backup or import into this admin again (Tools → Import).</p>
      <form action="/api/admin/export" method="get">
        <h2>Choose what to export</h2>
        <fieldset>
          <label style={{ display: "block", margin: "6px 0" }}><input type="radio" name="content" value="all" defaultChecked /> All content</label>
          <p className="description" style={{ marginLeft: 22 }}>Posts, pages, categories, tags, affiliate products, redirects, menus, widgets, settings and media details (file links, alt text). Users aren&apos;t included.</p>
          <label style={{ display: "block", margin: "6px 0" }}><input type="radio" name="content" value="posts" /> Posts</label>
          <label style={{ display: "block", margin: "6px 0" }}><input type="radio" name="content" value="pages" /> Pages</label>
        </fieldset>
        <p className="submit"><button className="button-primary">Download Export File</button></p>
      </form>
    </>
  );
}
