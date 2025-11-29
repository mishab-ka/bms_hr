import { QueryCtx } from "./_generated/server";

/**
 * Minimal auth helper used by server queries/mutations.
 * - Attempts to read the current authenticated identity.
 * - Returns the Convex users table _id if you maintain a mapping, otherwise null.
 *
 * NOTE:
 * This is intentionally conservative. If no auth identity is present, we return null.
 * Queries should handle null by returning empty data; mutations should still reject.
 */
export const auth = {
  getUserId: async (ctx: QueryCtx) => {
    // If Convex Auth is configured, this returns the identity of the current user.
    // In this app we use Supabase in the client, but Convex auth identity may not be wired.
    // We keep this simple: if there's no identity, return null; server queries will handle it.
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    // If you maintain a Convex "users" table mapping from identity.tokenIdentifier or subject,
    // you could resolve the actual Convex Id<"users"> here.
    // For now, we return null to avoid incorrect assumptions.
    // TODO: Wire Supabase -> Convex identity mapping and return the Convex user _id.
    return null;
  },
};