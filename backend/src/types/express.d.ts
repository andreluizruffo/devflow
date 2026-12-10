import type { MemberRole } from '../generated/prisma/enums';

// Fields added to Express' Request by our middlewares.
declare global {
  namespace Express {
    interface Request {
      // Set by "authenticate": id of the user from the verified access token.
      userId?: string;
      // Set by "requireMembership": the caller's membership in the organization of the URL.
      membership?: { organizationId: string; role: MemberRole };
    }
  }
}

export {};
