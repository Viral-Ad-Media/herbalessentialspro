import { ROLES } from "@/lib/auth";

export function RoleSelect({ value, name = "role" }: { value?: string; name?: string }) {
  return (
    <select id={name} name={name} defaultValue={value ?? "author"}>
      {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
    </select>
  );
}

export const ROLE_HELP = "Administrator: everything. Editor: all posts, pages, media, categories, products and redirects. Author: writes and publishes their own posts and uploads media. Contributor: writes their own posts but can't publish or upload. Subscriber: can only edit their profile.";
