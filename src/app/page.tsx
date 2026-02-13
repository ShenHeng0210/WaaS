import Link from "next/link";

export default function HomePage() {
  return (
    <section className="grid cols-2">
      <article className="card">
        <h1 className="title">Ship your zero-cost MVP fast</h1>
        <p className="subtitle">
          This starter includes auth, multi-company setup, shift scheduling,
          and on-site incident reporting with photo upload hooks.
        </p>
        <div className="menu">
          <Link className="btn-primary" href="/login">
            Start with login
          </Link>
          <Link className="btn-ghost" href="/dashboard">
            Open dashboard
          </Link>
        </div>
      </article>
      <article className="card">
        <h2 className="title">MVP scope</h2>
        <ul>
          <li>Email/password auth (Supabase)</li>
          <li>Company setup for first user</li>
          <li>Create and list shifts</li>
          <li>Create and list incident reports</li>
          <li>Optional photo upload to storage bucket</li>
        </ul>
      </article>
    </section>
  );
}

