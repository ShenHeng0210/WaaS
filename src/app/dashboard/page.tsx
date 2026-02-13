import Link from "next/link";
import { signOut } from "@/app/actions";
import {
  createCompany,
  joinCompanyByCode,
  regenerateJoinCode,
  updateMemberRole
} from "@/app/dashboard/actions";
import { requireUser } from "@/lib/auth";
import { getCompany, getUserMembership } from "@/lib/company";
import { upsertCurrentUserProfile } from "@/lib/profile";
import { isManagerOrOwner, isOwner } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  await upsertCurrentUserProfile(user, supabase);
  const membership = await getUserMembership(user.id, supabase);
  const company = membership ? await getCompany(membership.company_id, supabase) : null;

  const currentMonth = new Date().toISOString().slice(0, 7);
  const monthStart = `${currentMonth}-01`;
  const monthStartDate = new Date(`${monthStart}T00:00:00.000Z`);
  const nextMonthDate = new Date(
    Date.UTC(monthStartDate.getUTCFullYear(), monthStartDate.getUTCMonth() + 1, 1)
  );
  const nextMonthStart = `${nextMonthDate.getUTCFullYear()}-${String(
    nextMonthDate.getUTCMonth() + 1
  ).padStart(2, "0")}-01`;

  let totalOtHours = 0;
  let monthShiftCount = 0;
  let monthReportCount = 0;
  let monthHighSeverityCount = 0;
  let members:
    | Array<{ id: number; user_id: string; role: string; email: string | null }>
    | null = null;
  const canManage = membership ? isManagerOrOwner(membership.role) : false;
  const canManageMembers = membership ? isOwner(membership.role) : false;

  if (membership) {
    const shiftPromise = supabase
      .from("shifts")
      .select("overtime_hours")
      .eq("company_id", membership.company_id)
      .gte("shift_date", monthStart)
      .lt("shift_date", nextMonthStart);
    const reportPromise = supabase
      .from("reports")
      .select("severity, created_at")
      .eq("company_id", membership.company_id)
      .gte("created_at", `${monthStart}T00:00:00.000Z`)
      .lt("created_at", `${nextMonthStart}T00:00:00.000Z`);

    const [shiftResult, reportResult] = await Promise.all([shiftPromise, reportPromise]);
    const memberResult = canManageMembers
      ? await supabase
          .from("memberships")
          .select("id, user_id, role, profiles(email)")
          .eq("company_id", membership.company_id)
          .order("id", { ascending: true })
      : null;
    const shiftRows = (shiftResult.data ?? []) as Array<{ overtime_hours: number | null }>;
    const reportRows = (reportResult.data ?? []) as Array<{ severity: string }>;
    const shiftError = shiftResult.error;
    const reportError = reportResult.error;

    if (shiftError) {
      throw new Error(shiftError.message);
    }

    if (reportError) {
      throw new Error(reportError.message);
    }

    totalOtHours = shiftRows.reduce(
      (sum, row) => sum + Number(row.overtime_hours || 0),
      0
    );
    monthShiftCount = shiftRows.length;
    monthReportCount = reportRows.length;
    monthHighSeverityCount = reportRows.filter((report) => report.severity === "high").length;

    if (memberResult) {
      if (memberResult.error) {
        throw new Error(memberResult.error.message);
      }

      const membershipRows = (memberResult.data ?? []) as Array<{
        id: number;
        user_id: string;
        role: string;
        profiles:
          | { email?: string | null }
          | Array<{ email?: string | null }>
          | null;
      }>;

      members = membershipRows.map((row) => {
        const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
        return {
          id: row.id,
          user_id: row.user_id,
          role: row.role,
          email: profile?.email ?? null
        };
      });
    }
  }

  return (
    <section className="grid">
      <article className="card">
        <h1 className="title">Dashboard</h1>
        <p className="subtitle">
          Signed in as <strong>{user.email}</strong>
        </p>
        <div className="menu">
          <Link href="/schedule" className="btn-primary">
            Open Schedule
          </Link>
          <Link href="/report" className="btn-ghost">
            Open Report
          </Link>
          <form action={signOut}>
            <button className="btn-danger" type="submit">
              Sign out
            </button>
          </form>
        </div>
      </article>

      {membership ? (
        <>
          <article className="card">
            <h2 className="title">Current Company</h2>
            <p>
              <span className="badge">{company?.name}</span>{" "}
              <span className="badge">Role: {membership.role}</span>
            </p>
            <p>
              <span className="badge">Join Code: {company?.join_code}</span>
            </p>
            <p className="small">
              MVP currently uses the first company membership for all data reads and
              writes.
            </p>
            <p className="small">
              Permissions:{" "}
              {canManage
                ? "Can create/edit/delete shifts and delete reports."
                : "Can create reports and view schedule/report data."}
            </p>
            {canManageMembers ? (
              <form action={regenerateJoinCode}>
                <button className="btn-ghost" type="submit">
                  Regenerate Join Code
                </button>
              </form>
            ) : null}
          </article>
          <article className="card">
            <h2 className="title">Monthly Snapshot ({currentMonth})</h2>
            <div className="row cols-3">
              <div>
                <p className="small">Total OT Hours</p>
                <p className="title" style={{ marginBottom: 0 }}>
                  {totalOtHours.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="small">Shifts Logged</p>
                <p className="title" style={{ marginBottom: 0 }}>
                  {monthShiftCount}
                </p>
              </div>
              <div>
                <p className="small">Incidents (High)</p>
                <p className="title" style={{ marginBottom: 0 }}>
                  {monthReportCount} ({monthHighSeverityCount})
                </p>
              </div>
            </div>
          </article>
          {canManageMembers ? (
            <article className="card">
              <h2 className="title">Team Members</h2>
              <p className="subtitle">
                Owner can change roles between manager/member.
              </p>
              {members && members.length > 0 ? (
                <table>
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Role</th>
                      <th>Change Role</th>
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((member) => (
                      <tr key={member.id}>
                        <td>{member.email ?? member.user_id}</td>
                        <td>{member.role}</td>
                        <td>
                          {member.role === "owner" ? (
                            <span className="small">Owner is fixed</span>
                          ) : (
                            <form action={updateMemberRole} className="menu">
                              <input type="hidden" name="membership_id" value={member.id} />
                              <select name="role" defaultValue={member.role}>
                                <option value="manager">Manager</option>
                                <option value="member">Member</option>
                              </select>
                              <button className="btn-primary" type="submit">
                                Apply
                              </button>
                            </form>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="small">No members yet.</p>
              )}
            </article>
          ) : null}
        </>
      ) : (
        <div className="grid cols-2">
          <article className="card">
            <h2 className="title">Create your first company</h2>
            <p className="subtitle">
              This is required before creating shifts and reports.
            </p>
            <form action={createCompany}>
              <div className="row">
                <div>
                  <label htmlFor="company_name">Company name</label>
                  <input
                    id="company_name"
                    name="company_name"
                    placeholder="Acme Manufacturing Sdn Bhd"
                    required
                  />
                </div>
              </div>
              <button className="btn-primary" type="submit">
                Create company
              </button>
            </form>
          </article>
          <article className="card">
            <h2 className="title">Join existing company</h2>
            <p className="subtitle">Enter an 8-character join code from the owner.</p>
            <form action={joinCompanyByCode}>
              <div className="row">
                <div>
                  <label htmlFor="join_code">Join code</label>
                  <input
                    id="join_code"
                    name="join_code"
                    maxLength={16}
                    placeholder="AB12CD34"
                    required
                  />
                </div>
              </div>
              <button className="btn-ghost" type="submit">
                Join company
              </button>
            </form>
          </article>
        </div>
      )}
    </section>
  );
}
