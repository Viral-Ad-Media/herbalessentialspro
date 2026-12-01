import { ROLES } from "@/lib/auth";
import { updateProfile } from "../_actions/users";
import { Notices, PageHeader, type SP } from "../_components/ui";
import { pageGuard } from "../_lib/guard";

export const metadata = { title: { absolute: "Profile ‹ Admin" } };

export default async function Profile({ searchParams }: { searchParams: Promise<SP> }) {
  const me = await pageGuard("read");
  return (
    <>
      <PageHeader title="Profile" />
      <Notices sp={await searchParams} />
      <form action={updateProfile}>
        <h2>Name</h2>
        <table className="form-table"><tbody>
          <tr><th>Role</th><td>{ROLES[me.role]}</td></tr>
          <tr><th>Email</th><td>{me.email}</td></tr>
          <tr><th><label htmlFor="name">Display name</label></th><td><input id="name" name="name" type="text" className="regular-text" defaultValue={me.name} /></td></tr>
        </tbody></table>
        <h2>Account Management</h2>
        <table className="form-table"><tbody>
          <tr><th><label htmlFor="password">New Password</label></th><td><input id="password" name="password" type="password" className="regular-text" minLength={8} autoComplete="new-password" /></td></tr>
          <tr><th><label htmlFor="password2">Repeat New Password</label></th><td><input id="password2" name="password2" type="password" className="regular-text" minLength={8} autoComplete="new-password" /><p className="description">Leave both empty to keep your current password.</p></td></tr>
        </tbody></table>
        <p className="submit"><button className="button-primary">Update Profile</button></p>
      </form>
    </>
  );
}
