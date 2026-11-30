import { NewMediaUploader } from "../../_components/media-uploader";
import { Notices, PageHeader, type SP } from "../../_components/ui";
import { pageGuard } from "../../_lib/guard";

export const metadata = { title: { absolute: "Upload New Media ‹ Admin" } };

export default async function NewMedia({ searchParams }: { searchParams: Promise<SP> }) {
  await pageGuard("upload_files");
  return (
    <>
      <PageHeader title="Upload New Media" />
      <Notices sp={await searchParams} />
      <NewMediaUploader blobEnabled={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} />
    </>
  );
}
