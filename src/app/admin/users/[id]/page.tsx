import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { user } from "@/db/schema";
import { deleteUser, updateUser } from "../../_actions/users";
import { ROLE_HELP, RoleSelect } from "../../_components/role-select";
import { Notices, PageHeader, type SP } from "../../_components/ui";
import { pageGuard } from "../../_lib/guard";

export const metadata = { title: { absolute: "Edit User ‹ Admin" } };

export default async function EditUser({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  await pageGuard("list_users");
  const [u] = await db.select().from(user).where(eq(user.id, (await params).id));
  if (!u) notFound();
  return (
    <>
      <PageHeader title={`Edit User ${u.name}`} action={{ href: "/admin/users/new", label: "Add New User" }} />
      <Notices sp={await searchParams} />
      <form action={updateUser.bind(null, u.id)}>
        <table className="form-table"><tbody>
          <tr><th>Email</th><td><input type="email" className="regular-text" value={u.email} disabled aria-label="Email" /></td></tr>
          <tr><th><label htmlFor="name">Display name</label></th><td><input id="name" name="name" type="text" className="regular-text" defaultValue={u.name} /></td></tr>
          <tr><th><label htmlFor="role">Role</label></th><td><RoleSelect value={u.role} /><p className="description">{ROLE_HELP}</p></td></tr>
          <tr><th><label htmlFor="password">New Password</label></th><td><input id="password" name="password" type="password" className="regular-text" minLength={8} autoComplete="new-password" /><p className="description">Leave empty to keep the current password. Setting one signs the user out everywhere.</p></td></tr>
        </tbody></table>
        <p className="submit" style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <button className="button-primary">Update User</button>
          <button className="submitdelete" formAction={deleteUser.bind(null, u.id)} formNoValidate>Delete user</button>
        </p>
      </form>
    </>
  );
}
