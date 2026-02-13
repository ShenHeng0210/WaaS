"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { getUserMembership } from "@/lib/company";
import { isManagerOrOwner } from "@/lib/roles";

function cleanFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export async function createReport(formData: FormData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  const membership = await getUserMembership(user.id, supabase);

  if (!membership) {
    throw new Error("Create a company first");
  }

  const area = String(formData.get("area") || "").trim();
  const severity = String(formData.get("severity") || "medium").trim();
  const description = String(formData.get("description") || "").trim();
  const shiftIdRaw = String(formData.get("shift_id") || "").trim();
  const shiftId = shiftIdRaw || null;

  if (!area || !description) {
    throw new Error("area and description are required");
  }

  if (!["low", "medium", "high"].includes(severity)) {
    throw new Error("severity must be low, medium, or high");
  }

  const { data: report, error: reportError } = await supabase
    .from("reports")
    .insert({
      company_id: membership.company_id,
      shift_id: shiftId,
      area,
      severity: severity as "low" | "medium" | "high",
      description,
      created_by: user.id
    })
    .select("id")
    .single();

  if (reportError) {
    throw new Error(reportError.message);
  }

  const maybeFile = formData.get("photo");

  if (maybeFile instanceof File && maybeFile.size > 0) {
    const path = `${user.id}/${report.id}/${Date.now()}-${cleanFileName(
      maybeFile.name
    )}`;
    const { error: uploadError } = await supabase.storage
      .from("report-photos")
      .upload(path, maybeFile, {
        upsert: false,
        contentType: maybeFile.type || "application/octet-stream"
      });

    if (uploadError) {
      throw new Error(uploadError.message);
    }

    const { error: attachmentError } = await supabase
      .from("report_attachments")
      .insert({
        report_id: report.id,
        file_path: path,
        uploaded_by: user.id
      });

    if (attachmentError) {
      throw new Error(attachmentError.message);
    }
  }

  revalidatePath("/report");
  revalidatePath("/dashboard");
}

export async function deleteReport(formData: FormData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  const membership = await getUserMembership(user.id, supabase);

  if (!membership) {
    throw new Error("Create a company first");
  }

  if (!isManagerOrOwner(membership.role)) {
    throw new Error("Only owners or managers can delete reports");
  }

  const reportId = String(formData.get("report_id") || "").trim();

  if (!reportId) {
    throw new Error("report_id is required");
  }

  const { error } = await supabase
    .from("reports")
    .delete()
    .eq("id", reportId)
    .eq("company_id", membership.company_id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/report");
  revalidatePath("/dashboard");
}
