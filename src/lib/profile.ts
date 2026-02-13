import { createClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

export async function upsertCurrentUserProfile(
  user: { id: string; email?: string | null },
  existingClient?: SupabaseServerClient
) {
  const supabase = existingClient ?? (await createClient());
  const { error } = await supabase.from("profiles").upsert(
    {
      user_id: user.id,
      email: user.email ?? null,
      updated_at: new Date().toISOString()
    },
    { onConflict: "user_id" }
  );

  if (error) {
    throw new Error(error.message);
  }
}

