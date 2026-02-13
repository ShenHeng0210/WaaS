import Link from "next/link";
import { createShift, deleteShift, updateShift } from "@/app/schedule/actions";
import { requireUser } from "@/lib/auth";
import { getUserMembership } from "@/lib/company";
import { isManagerOrOwner } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function SchedulePage() {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  const membership = await getUserMembership(user.id, supabase);

  if (!membership) {
    return (
      <article className="card">
        <h1 className="title">Schedule</h1>
        <p className="subtitle">Create a company first to start scheduling.</p>
        <Link className="btn-primary" href="/dashboard">
          Go to dashboard setup
        </Link>
      </article>
    );
  }

  const { data: shifts, error } = await supabase
    .from("shifts")
    .select("id, worker_name, shift_date, shift_type, overtime_hours, notes")
    .eq("company_id", membership.company_id)
    .order("shift_date", { ascending: false })
    .limit(50);

  if (error) {
    throw new Error(error.message);
  }

  const currentMonth = new Date().toISOString().slice(0, 7);
  const canManageShifts = isManagerOrOwner(membership.role);

  return (
    <section className="grid cols-2">
      <article className="card">
        <h1 className="title">Create shift</h1>
        <p className="subtitle">
          Add one shift record for worker scheduling.
          {!canManageShifts ? " You are in read-only mode (member role)." : ""}
        </p>
        <form action={createShift}>
          <div className="row cols-2">
            <div>
              <label htmlFor="worker_name">Worker name</label>
              <input id="worker_name" name="worker_name" required disabled={!canManageShifts} />
            </div>
            <div>
              <label htmlFor="shift_date">Shift date</label>
              <input
                id="shift_date"
                name="shift_date"
                type="date"
                required
                disabled={!canManageShifts}
              />
            </div>
          </div>
          <div className="row cols-2">
            <div>
              <label htmlFor="shift_type">Shift type</label>
              <select id="shift_type" name="shift_type" required disabled={!canManageShifts}>
                <option value="day">Day</option>
                <option value="night">Night</option>
                <option value="off">Off</option>
              </select>
            </div>
            <div>
              <label htmlFor="overtime_hours">OT hours</label>
              <input
                id="overtime_hours"
                name="overtime_hours"
                type="number"
                min="0"
                step="0.5"
                defaultValue="0"
                disabled={!canManageShifts}
              />
            </div>
          </div>
          <div className="row">
            <div>
              <label htmlFor="notes">Notes</label>
              <textarea
                id="notes"
                name="notes"
                placeholder="Optional notes"
                disabled={!canManageShifts}
              />
            </div>
          </div>
          <button className="btn-primary" type="submit" disabled={!canManageShifts}>
            Save shift
          </button>
        </form>
      </article>

      <article className="card">
        <h2 className="title">Recent shifts</h2>
        <div className="menu" style={{ marginBottom: "0.75rem" }}>
          <a className="btn-ghost" href={`/api/export/shifts?month=${currentMonth}`}>
            Export {currentMonth} CSV
          </a>
          <a className="btn-ghost" href="/api/export/shifts">
            Export all CSV
          </a>
        </div>
        {shifts && shifts.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Worker</th>
                <th>Type</th>
                <th>OT</th>
                <th>Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {shifts.map((shift) => (
                <tr key={shift.id}>
                  <td>{shift.shift_date}</td>
                  <td>{shift.worker_name}</td>
                  <td>{shift.shift_type}</td>
                  <td>{shift.overtime_hours}</td>
                  <td>{shift.notes ?? "-"}</td>
                  <td>
                    {canManageShifts ? (
                      <>
                        <div className="menu">
                          <form action={deleteShift}>
                            <input type="hidden" name="shift_id" value={shift.id} />
                            <button className="btn-danger" type="submit">
                              Delete
                            </button>
                          </form>
                        </div>
                        <details style={{ marginTop: "0.4rem" }}>
                          <summary className="small">Edit</summary>
                          <form action={updateShift} style={{ marginTop: "0.5rem" }}>
                            <input type="hidden" name="shift_id" value={shift.id} />
                            <div className="row">
                              <div>
                                <label>Worker</label>
                                <input
                                  name="worker_name"
                                  defaultValue={shift.worker_name}
                                  required
                                />
                              </div>
                            </div>
                            <div className="row cols-2">
                              <div>
                                <label>Date</label>
                                <input
                                  name="shift_date"
                                  type="date"
                                  defaultValue={shift.shift_date}
                                  required
                                />
                              </div>
                              <div>
                                <label>Type</label>
                                <select name="shift_type" defaultValue={shift.shift_type} required>
                                  <option value="day">Day</option>
                                  <option value="night">Night</option>
                                  <option value="off">Off</option>
                                </select>
                              </div>
                            </div>
                            <div className="row cols-2">
                              <div>
                                <label>OT</label>
                                <input
                                  name="overtime_hours"
                                  type="number"
                                  min="0"
                                  step="0.5"
                                  defaultValue={shift.overtime_hours}
                                />
                              </div>
                              <div>
                                <label>Notes</label>
                                <input name="notes" defaultValue={shift.notes ?? ""} />
                              </div>
                            </div>
                            <button className="btn-primary" type="submit">
                              Save
                            </button>
                          </form>
                        </details>
                      </>
                    ) : (
                      <span className="small">Read-only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="small">No shifts yet.</p>
        )}
      </article>
    </section>
  );
}
