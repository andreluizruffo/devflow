import { z } from 'zod';

// Same rules as backend/src/modules/organizations/organization.schemas.ts.
export const organizationNameSchema = z.object({
  name: z.string().trim().min(2, 'Organization name must have at least 2 characters').max(80),
});

export const addMemberSchema = z.object({
  email: z.string().trim().min(1, 'Email is required').pipe(z.email('Invalid email')),
  role: z.enum(['ADMIN', 'MEMBER']),
});

export type OrganizationNameValues = z.infer<typeof organizationNameSchema>;
export type AddMemberValues = z.infer<typeof addMemberSchema>;
