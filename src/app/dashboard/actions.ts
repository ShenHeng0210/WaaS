"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { getUserMembership } from "@/lib/company";
import { upsertCurrentUserProfile } from "@/lib/profile";
import { isOwner } from "@/lib/roles";

function randomJoinCode(length = 8) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export async function createCompany(formData: FormData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  await upsertCurrentUserProfile(user, supabase);

  const rawName = formData.get("company_name");
  const companyName = typeof rawName === "string" ? rawName.trim() : "";

  if (!companyName) {
    throw new Error("Company name is required");
  }

  const { data: company, error: companyError } = await supabase
    .from("companies")
    .insert({
      name: companyName,
      created_by: user.id
    })
    .select("id")
    .single();

  if (companyError) {
    throw new Error(companyError.message);
  }

  const { error: membershipError } = await supabase.from("memberships").insert({
    company_id: company.id,
    user_id: user.id,
    role: "owner"
  });

  if (membershipError) {
    throw new Error(membershipError.message);
  }

  revalidatePath("/dashboard");
  revalidatePath("/schedule");
  revalidatePath("/report");
}

export async function joinCompanyByCode(formData: FormData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  await upsertCurrentUserProfile(user, supabase);

  const joinCode = String(formData.get("join_code") || "")
    .trim()
    .toUpperCase();

  if (!joinCode) {
    throw new Error("Join code is required");
  }

  const { data, error } = await supabase.rpc("join_company_by_code", {
    p_join_code: joinCode
  });

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error("Invalid join code");
  }

  revalidatePath("/dashboard");
  revalidatePath("/schedule");
  revalidatePath("/report");
}

export async function regenerateJoinCode() {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  const membership = await getUserMembership(user.id, supabase);

  if (!membership || !isOwner(membership.role)) {
    throw new Error("Only owner can regenerate join code");
  }

  let updated = false;
  let lastError: string | null = null;

  for (let attempt = 0; attempt < 5 && !updated; attempt += 1) {
    const candidate = randomJoinCode();
    const { error } = await supabase
      .from("companies")
      .update({ join_code: candidate })
      .eq("id", membership.company_id);

    if (!error) {
      updated = true;
      break;
    }

    lastError = error.message;
  }

  if (!updated) {
    throw new Error(lastError || "Failed to regenerate join code");
  }

  revalidatePath("/dashboard");
}

export async function updateMemberRole(formData: FormData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  const membership = await getUserMembership(user.id, supabase);

  if (!membership || !isOwner(membership.role)) {
    throw new Error("Only owner can manage member roles");
  }

  const membershipIdRaw = String(formData.get("membership_id") || "").trim();
  const nextRole = String(formData.get("role") || "").trim();
  const membershipId = Number.parseInt(membershipIdRaw, 10);

  if (Number.isNaN(membershipId)) {
    throw new Error("membership_id is required");
  }

  if (!["manager", "member"].includes(nextRole)) {
    throw new Error("role must be manager or member");
  }

  const { data: target, error: targetError } = await supabase
    .from("memberships")
    .select("id, company_id, role, user_id")
    .eq("id", membershipId)
    .maybeSingle();

  if (targetError) {
    throw new Error(targetError.message);
  }

  if (!target || target.company_id !== membership.company_id) {
    throw new Error("Target membership not found");
  }

  if (target.role === "owner") {
    throw new Error("Owner role cannot be changed");
  }

  if (target.user_id === user.id) {
    throw new Error("Owner cannot change own role here");
  }

  const { error } = await supabase
    .from("memberships")
    .update({ role: nextRole })
    .eq("id", membershipId);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/dashboard");
}
