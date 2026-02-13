import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { getUserMembership } from "@/lib/company";

type ShiftRow = {
  shift_date: string;
  worker_name: string;
  shift_type: string;
  overtime_hours: number;
  notes: string | null;
};

function csvEscape(value: unknown) {
  const text = value === null || value === undefined ? "" : String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, "\"\"")}"`;
  }
  return text;
}

function getNextMonthStart(month: string) {
  const [yearText, monthText] = month.split("-");
  const year = Number.parseInt(yearText, 10);
  const monthNumber = Number.parseInt(monthText, 10);

  if (Number.isNaN(year) || Number.isNaN(monthNumber)) {
    return null;
  }

  const next = new Date(Date.UTC(year, monthNumber, 1));
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}-01`;
}

export async function GET(request: Request) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  const membership = await getUserMembership(user.id, supabase);

  if (!membership) {
    return new Response("Create a company first", {
      status: 400
    });
  }

  const url = new URL(request.url);
  const month = url.searchParams.get("month");
  const hasMonth = Boolean(month);

  let query = supabase
    .from("shifts")
    .select("shift_date, worker_name, shift_type, overtime_hours, notes")
    .eq("company_id", membership.company_id)
    .order("shift_date", { ascending: true });

  if (month) {
    const validMonth = /^\d{4}-\d{2}$/.test(month);
    const nextMonthStart = getNextMonthStart(month);

    if (!validMonth || !nextMonthStart) {
      return new Response("Invalid month. Use YYYY-MM.", {
        status: 400
      });
    }

    query = query.gte("shift_date", `${month}-01`).lt("shift_date", nextMonthStart);
  }

  const { data, error } = await query;

  if (error) {
    return new Response(error.message, {
      status: 500
    });
  }

  const rows = (data ?? []) as ShiftRow[];
  const totalOt = rows.reduce((acc, row) => acc + Number(row.overtime_hours || 0), 0);
  const header = ["date", "worker", "shift_type", "overtime_hours", "notes"];
  const lines = rows.map((row) =>
    [
      csvEscape(row.shift_date),
      csvEscape(row.worker_name),
      csvEscape(row.shift_type),
      csvEscape(row.overtime_hours),
      csvEscape(row.notes)
    ].join(",")
  );
  lines.push("");
  lines.push(["", "", "TOTAL_OT_HOURS", csvEscape(totalOt), ""].join(","));

  const csv = `\uFEFF${header.join(",")}\n${lines.join("\n")}`;
  const filename = hasMonth ? `shifts-${month}.csv` : "shifts-all.csv";

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`
    }
  });
}

