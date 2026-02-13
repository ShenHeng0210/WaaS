import Link from "next/link";
import { createReport, deleteReport } from "@/app/report/actions";
import { requireUser } from "@/lib/auth";
import { getUserMembership } from "@/lib/company";
import { isManagerOrOwner } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function ReportPage() {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  const membership = await getUserMembership(user.id, supabase);

  if (!membership) {
    return (
      <article className="card">
        <h1 className="title">Report</h1>
        <p className="subtitle">Create a company first before reporting.</p>
        <Link className="btn-primary" href="/dashboard">
          Go to dashboard setup
        </Link>
      </article>
    );
  }

  const [{ data: shifts, error: shiftsError }, { data: reports, error: reportsError }] =
    await Promise.all([
      supabase
        .from("shifts")
        .select("id, shift_date, worker_name, shift_type")
        .eq("company_id", membership.company_id)
        .order("shift_date", { ascending: false })
        .limit(100),
      supabase
        .from("reports")
        .select("id, area, severity, description, created_at")
        .eq("company_id", membership.company_id)
        .order("created_at", { ascending: false })
        .limit(50)
    ]);

  if (shiftsError) {
    throw new Error(shiftsError.message);
  }

  if (reportsError) {
    throw new Error(reportsError.message);
  }

  const canManageReports = isManagerOrOwner(membership.role);

  return (
    <section className="grid cols-2">
      <article className="card">
        <h1 className="title">Create incident report</h1>
        <p className="subtitle">
          Attach one optional photo from the work floor. Owners/managers can delete
          reports.
        </p>
        <form action={createReport}>
          <div className="row cols-2">
            <div>
              <label htmlFor="area">Area</label>
              <input id="area" name="area" placeholder="Line 3 / QA station" required />
            </div>
            <div>
              <label htmlFor="severity">Severity</label>
              <select id="severity" name="severity" defaultValue="medium">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>
          <div className="row">
            <div>
              <label htmlFor="shift_id">Shift (optional)</label>
              <select id="shift_id" name="shift_id" defaultValue="">
                <option value="">No linked shift</option>
                {shifts?.map((shift) => (
                  <option key={shift.id} value={shift.id}>
                    {shift.shift_date} - {shift.worker_name} ({shift.shift_type})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="row">
            <div>
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                name="description"
                placeholder="Describe issue, impact, and immediate action."
                required
              />
            </div>
          </div>
          <div className="row">
            <div>
              <label htmlFor="photo">Photo (optional)</label>
              <input id="photo" name="photo" type="file" accept="image/*" />
            </div>
          </div>
          <button className="btn-primary" type="submit">
            Save report
          </button>
        </form>
      </article>

      <article className="card">
        <h2 className="title">Recent reports</h2>
        {reports && reports.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Area</th>
                <th>Severity</th>
                <th>Description</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((report) => (
                <tr key={report.id}>
                  <td>{new Date(report.created_at).toLocaleString()}</td>
                  <td>{report.area}</td>
                  <td>{report.severity}</td>
                  <td>{report.description}</td>
                  <td>
                    {canManageReports ? (
                      <form action={deleteReport}>
                        <input type="hidden" name="report_id" value={report.id} />
                        <button className="btn-danger" type="submit">
                          Delete
                        </button>
                      </form>
                    ) : (
                      <span className="small">Read-only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="small">No reports yet.</p>
        )}
      </article>
    </section>
  );
}
