import Link from "next/link";
import "./login.css";

/** The wp-login.php frame: logo, a form box, and the nav links under it. */
export function LoginShell({ children, nav }: { children: React.ReactNode; nav?: React.ReactNode }) {
  return (
    <div className="wp-login">
      <div id="login">
        <h1>
          <Link href="/"><span className="mark" aria-hidden="true">H</span>Herbal Essentials Pro</Link>
        </h1>
        {children}
        {nav && <p id="nav">{nav}</p>}
        <p id="backtoblog"><Link href="/">← Go to Herbal Essentials Pro</Link></p>
      </div>
    </div>
  );
}
