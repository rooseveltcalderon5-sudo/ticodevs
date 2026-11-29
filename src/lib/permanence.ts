/** Minimum days a participant must stay in a project before joining another one. */
export const PERMANENCE_DAYS = 15;
const DAY_MS = 24 * 60 * 60 * 1000;

export type MembershipLike = { joined_at: string | null; left_at?: string | null };

export type Eligibility = {
  lastJoinedAt: Date | null;
  eligibleAt: Date | null;
  remainingMs: number;
  eligible: boolean;
  pendingEntry: boolean;
};

/**
 * Mirrors the database rule in decide_application_project: one project at a
 * time; any new join needs PERMANENCE_DAYS since the most recent join,
 * even for projects requested in the same application.
 */
export function computeEligibility(memberships: MembershipLike[], now: Date = new Date()): Eligibility {
  const pendingEntry = memberships.some((m) => m.joined_at === null && !m.left_at);
  const relevant = memberships.filter((m) => m.joined_at !== null);
  if (relevant.length === 0) {
    return { lastJoinedAt: null, eligibleAt: null, remainingMs: 0, eligible: !pendingEntry, pendingEntry };
  }
  const last = Math.max(...relevant.map((m) => m.joined_at ? new Date(m.joined_at).getTime() : 0));
  const eligibleAt = new Date(last + PERMANENCE_DAYS * DAY_MS);
  const remainingMs = Math.max(0, eligibleAt.getTime() - now.getTime());
  return { lastJoinedAt: new Date(last), eligibleAt, remainingMs, eligible: !pendingEntry && remainingMs === 0, pendingEntry };
}

export function formatRemaining(ms: number): string {
  if (ms <= 0) return "Cumple los requisitos";
  const days = Math.floor(ms / DAY_MS);
  const hours = Math.floor((ms % DAY_MS) / (60 * 60 * 1000));
  if (days > 0) return `${days} d ${hours} h restantes`;
  const minutes = Math.ceil((ms % (60 * 60 * 1000)) / 60000);
  return `${hours} h ${minutes} min restantes`;
}
