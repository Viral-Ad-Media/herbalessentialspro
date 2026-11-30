import { createUser } from "../../_actions/users";
import { ROLE_HELP, RoleSelect } from "../../_components/role-select";
import { Notices, PageHeader, type SP } from "../../_components/ui";
import { pageGuard } from "../../_lib/guard";

export const metadata = { title: { absolute: "Add New User ‹ Admin" } };

export default async function NewUser({ searchParams }: { searchParams: Promise<SP> }) {
  await pageGuard("list_users");
  return (
    <>
      <PageHeader title="Add New User" />
      <Notices sp={await searchParams} />
      <p>Create a brand new user and add them to this site.</p>
      <form action={createUser}>
        <table className="form-table"><tbody>
          <tr><th><label htmlFor="email">Email (required)</label></th><td><input id="email" name="email" type="email" className="regular-text" required /></td></tr>
          <tr><th><label htmlFor="name">Display name</label></th><td><input id="name" name="name" type="text" className="regular-text" /></td></tr>
          <tr><th><label htmlFor="password">Password (required)</label></th><td><input id="password" name="password" type="password" className="regular-text" minLength={8} required autoComplete="new-password" /><p className="description">At least 8 characters. Share it with the user privately; they can change it in their profile or with “Lost your password?”.</p></td></tr>
          <tr><th><label htmlFor="role">Role</label></th><td><RoleSelect /><p className="description">{ROLE_HELP}</p></td></tr>
        </tbody></table>
        <p className="submit"><button className="button-primary">Add New User</button></p>
      </form>
    </>
  );
}
