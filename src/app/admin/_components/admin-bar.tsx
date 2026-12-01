"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";
import { Icon } from "./icons";

export function AdminBar({ siteName, userName, canPages }: { siteName: string; userName: string; canPages: boolean }) {
  const router = useRouter();
  return (
    <div className="wp-adminbar">
      <div className="ab-group">
        <div className="ab-menu">
          <Link className="ab-item" href="/" title="Visit Site"><Icon name="home" /> {siteName}</Link>
          <div className="ab-sub"><Link href="/">Visit Site</Link></div>
        </div>
        <div className="ab-menu">
          <Link className="ab-item" href="/admin/posts/new"><Icon name="plus" /> New</Link>
          <div className="ab-sub">
            <Link href="/admin/posts/new">Post</Link>
            <Link href="/admin/media/new">Media</Link>
            {canPages && <Link href="/admin/pages/new">Page</Link>}
            <Link href="/admin/products/new">Affiliate product</Link>
          </div>
        </div>
      </div>
      <div className="ab-group ab-right">
        <div className="ab-menu">
          <Link className="ab-item" href="/admin/profile">
            Howdy, {userName} <span className="avatar">{userName.slice(0, 1).toUpperCase()}</span>
          </Link>
          <div className="ab-sub">
            <Link href="/admin/profile">Edit Profile</Link>
            <button onClick={async () => { await signOut(); router.push("/sign-in?loggedout=1"); router.refresh(); }}>Log Out</button>
          </div>
        </div>
      </div>
    </div>
  );
}
