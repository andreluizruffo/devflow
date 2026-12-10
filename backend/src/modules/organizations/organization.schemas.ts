import { z } from 'zod';

const organizationName = z
  .string()
  .trim()
  .min(2, 'Organization name must have at least 2 characters')
  .max(80);

export const organizationIdParams = z.object({ organizationId: z.uuid() });
export const memberParams = organizationIdParams.extend({ userId: z.uuid() });

export const createOrganizationSchema = z.object({ name: organizationName });
export const updateOrganizationSchema = z.object({ name: organizationName });

// OWNER is never assigned through the API: the creator of the organization is its owner.
const assignableRole = z.enum(['ADMIN', 'MEMBER']);

export const addMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: 'Invalid email' })),
  role: assignableRole.default('MEMBER'),
});

export const updateMemberRoleSchema = z.object({ role: assignableRole });

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type AddMemberInput = z.infer<typeof addMemberSchema>;
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;
export type AssignableRole = z.infer<typeof assignableRole>;
