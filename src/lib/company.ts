import { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export async function getUserMembership(
  userId: string,
  existingClient?: SupabaseServerClient
) {
  const supabase = existingClient ?? (await createClient());
  const { data, error } = await supabase
    .from("memberships")
    .select("id, company_id, role")
    .eq("user_id", userId)
    .order("id", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}

export async function getCompany(
  companyId: string,
  existingClient?: SupabaseServerClient
) {
  const supabase = existingClient ?? (await createClient());
  const { data, error } = await supabase
    .from("companies")
    .select("id, name, join_code, created_by")
    .eq("id", companyId)
    .single();

  if (error) {
    throw new Error(error.message);
  }

  return data;
}
