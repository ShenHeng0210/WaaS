export type MembershipRole = "owner" | "manager" | "member";

export function isManagerOrOwner(role: string | null | undefined) {
  return role === "owner" || role === "manager";
}

export function isOwner(role: string | null | undefined) {
  return role === "owner";
}
