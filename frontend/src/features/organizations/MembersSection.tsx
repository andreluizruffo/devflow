import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Button } from '../../components/Button';
import { FormError } from '../../components/FormError';
import { ErrorState, LoadingState } from '../../components/PageState';
import { SelectField } from '../../components/SelectField';
import { TextField } from '../../components/TextField';
import { getErrorMessage } from '../../lib/api';
import { addMemberSchema, type AddMemberValues } from './organization-schemas';
import { organizationKeys, organizationsApi, type OrganizationSummary } from './organizations-api';
import { canManageRole, roleLabels, type AssignableRole } from './roles';

type Props = { organization: OrganizationSummary; currentUserId: string };

export function MembersSection({ organization, currentUserId }: Props) {
  const queryClient = useQueryClient();
  const membersQuery = useQuery({
    queryKey: organizationKeys.members(organization.id),
    queryFn: () => organizationsApi.listMembers(organization.id),
  });

  // Members and the organization list (memberCount) both change after any mutation here.
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: organizationKeys.members(organization.id) }),
      queryClient.invalidateQueries({ queryKey: organizationKeys.all }),
    ]);

  const canAdd = organization.role !== 'MEMBER';

  const addForm = useForm<AddMemberValues>({
    resolver: zodResolver(addMemberSchema),
    defaultValues: { email: '', role: 'MEMBER' },
  });
  const addMutation = useMutation({
    mutationFn: (values: AddMemberValues) => organizationsApi.addMember(organization.id, values),
    onSuccess: async () => {
      addForm.reset();
      await refresh();
    },
  });

  const roleMutation = useMutation({
    mutationFn: (input: { userId: string; role: AssignableRole }) =>
      organizationsApi.changeRole(organization.id, input.userId, input.role),
    onSuccess: refresh,
  });

  const removeMutation = useMutation({
    mutationFn: (userId: string) => organizationsApi.removeMember(organization.id, userId),
    onSuccess: refresh,
  });

  function confirmRemove(userId: string, name: string) {
    const question =
      userId === currentUserId
        ? `Leave ${organization.name}? You will lose access to it.`
        : `Remove ${name} from ${organization.name}?`;
    if (window.confirm(question)) removeMutation.mutate(userId);
  }

  const actionError = roleMutation.error ?? removeMutation.error;

  return (
    <section aria-labelledby="members-heading" className="mt-10">
      <h2 id="members-heading" className="text-xl font-semibold">
        Members
      </h2>

      {canAdd && (
        <form
          onSubmit={addForm.handleSubmit((values) => addMutation.mutate(values))}
          noValidate
          className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:flex-row sm:items-start"
        >
          <div className="flex-1">
            <TextField
              label="Email of an existing account"
              type="email"
              placeholder="colleague@example.com"
              error={addForm.formState.errors.email?.message}
              {...addForm.register('email')}
            />
          </div>
          <div className="sm:w-36">
            <SelectField
              label="Role"
              error={addForm.formState.errors.role?.message}
              {...addForm.register('role')}
            >
              <option value="MEMBER">Member</option>
              {/* Only the owner can grant admin (same rule as the API). */}
              {organization.role === 'OWNER' && <option value="ADMIN">Admin</option>}
            </SelectField>
          </div>
          <Button type="submit" loading={addMutation.isPending} className="sm:mt-7">
            Add member
          </Button>
          {addMutation.isError && (
            <div className="sm:basis-full">
              <FormError message={getErrorMessage(addMutation.error)} />
            </div>
          )}
        </form>
      )}

      <div className="mt-4">
        {membersQuery.isPending && <LoadingState label="Loading members…" />}
        {membersQuery.isError && <ErrorState message={getErrorMessage(membersQuery.error)} />}
        {actionError && <ErrorState message={getErrorMessage(actionError)} />}

        {membersQuery.data && (
          <ul className="divide-y divide-slate-800 rounded-xl border border-slate-800">
            {membersQuery.data.map((member) => {
              const isSelf = member.userId === currentUserId;
              const canManage = canManageRole(organization.role, member.role);
              const canChangeRole = organization.role === 'OWNER' && canManage && !isSelf;
              const canRemove = isSelf ? member.role !== 'OWNER' : canManage;

              return (
                <li
                  key={member.userId}
                  className="flex flex-wrap items-center gap-3 px-4 py-3"
                  aria-label={member.name}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                      {member.name}
                      {isSelf && <span className="ml-2 text-xs text-slate-500">(you)</span>}
                    </p>
                    <p className="truncate text-sm text-slate-400">{member.email}</p>
                  </div>

                  {canChangeRole ? (
                    <SelectField
                      label={`Role of ${member.name}`}
                      hideLabel
                      value={member.role}
                      disabled={roleMutation.isPending}
                      onChange={(event) =>
                        roleMutation.mutate({
                          userId: member.userId,
                          role: event.target.value as AssignableRole,
                        })
                      }
                      className="w-32 py-1.5 text-sm"
                    >
                      <option value="ADMIN">Admin</option>
                      <option value="MEMBER">Member</option>
                    </SelectField>
                  ) : (
                    <span className="w-32 text-sm text-slate-400">{roleLabels[member.role]}</span>
                  )}

                  {canRemove && (
                    <Button
                      variant="secondary"
                      className="py-1.5 text-sm"
                      loading={
                        removeMutation.isPending && removeMutation.variables === member.userId
                      }
                      onClick={() => confirmRemove(member.userId, member.name)}
                    >
                      {isSelf ? 'Leave' : 'Remove'}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
