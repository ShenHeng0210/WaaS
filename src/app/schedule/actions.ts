"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { getUserMembership } from "@/lib/company";
import { isManagerOrOwner } from "@/lib/roles";

function parseOvertime(raw: FormDataEntryValue | null) {
  const text = String(raw || "0").trim();
  const value = Number.parseFloat(text || "0");

  if (Number.isNaN(value) || value < 0) {
    throw new Error("overtime_hours must be a non-negative number");
  }

  return value;
}

export async function createShift(formData: FormData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  const membership = await getUserMembership(user.id, supabase);

  if (!membership) {
    throw new Error("Create a company first");
  }

  if (!isManagerOrOwner(membership.role)) {
    throw new Error("Only owners or managers can create shifts");
  }

  const workerName = String(formData.get("worker_name") || "").trim();
  const shiftDate = String(formData.get("shift_date") || "").trim();
  const shiftType = String(formData.get("shift_type") || "").trim();
  const notes = String(formData.get("notes") || "").trim();
  const overtimeHours = parseOvertime(formData.get("overtime_hours"));

  if (!workerName || !shiftDate || !shiftType) {
    throw new Error("worker_name, shift_date and shift_type are required");
  }

  const { error } = await supabase.from("shifts").insert({
    company_id: membership.company_id,
    worker_name: workerName,
    shift_date: shiftDate,
    shift_type: shiftType,
    overtime_hours: overtimeHours,
    notes: notes || null,
    created_by: user.id
  });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/schedule");
  revalidatePath("/dashboard");
}

export async function updateShift(formData: FormData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  const membership = await getUserMembership(user.id, supabase);

  if (!membership) {
    throw new Error("Create a company first");
  }

  if (!isManagerOrOwner(membership.role)) {
    throw new Error("Only owners or managers can edit shifts");
  }

  const shiftId = String(formData.get("shift_id") || "").trim();
  const workerName = String(formData.get("worker_name") || "").trim();
  const shiftDate = String(formData.get("shift_date") || "").trim();
  const shiftType = String(formData.get("shift_type") || "").trim();
  const notes = String(formData.get("notes") || "").trim();
  const overtimeHours = parseOvertime(formData.get("overtime_hours"));

  if (!shiftId || !workerName || !shiftDate || !shiftType) {
    throw new Error("shift_id, worker_name, shift_date and shift_type are required");
  }

  const { error } = await supabase
    .from("shifts")
    .update({
      worker_name: workerName,
      shift_date: shiftDate,
      shift_type: shiftType,
      overtime_hours: overtimeHours,
      notes: notes || null
    })
    .eq("id", shiftId)
    .eq("company_id", membership.company_id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/schedule");
  revalidatePath("/dashboard");
}

export async function deleteShift(formData: FormData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  const membership = await getUserMembership(user.id, supabase);

  if (!membership) {
    throw new Error("Create a company first");
  }

  if (!isManagerOrOwner(membership.role)) {
    throw new Error("Only owners or managers can delete shifts");
  }

  const shiftId = String(formData.get("shift_id") || "").trim();

  if (!shiftId) {
    throw new Error("shift_id is required");
  }

  const { error } = await supabase
    .from("shifts")
    .delete()
    .eq("id", shiftId)
    .eq("company_id", membership.company_id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/schedule");
  revalidatePath("/dashboard");
}
