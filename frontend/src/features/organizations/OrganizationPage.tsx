import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import { FormError } from '../../components/FormError';
import { TextField } from '../../components/TextField';
import { EmptyState, ErrorState, LoadingState } from '../../components/PageState';
import { getErrorMessage } from '../../lib/api';
import { useAuth } from '../auth/use-auth';
import { MembersSection } from './MembersSection';
import { organizationNameSchema, type OrganizationNameValues } from './organization-schemas';
import { organizationKeys, organizationsApi, type OrganizationSummary } from './organizations-api';
import { roleLabels } from './roles';
import { useOrganization } from './use-organization';

// Settings of the current organization: name, members and (for the owner) deletion.
export function OrganizationPage() {
  const { user } = useAuth();
  const { current, isLoading, error } = useOrganization();

  if (!user) return null;
  if (isLoading) return <LoadingState />;
  if (error !== null) return <ErrorState message={getErrorMessage(error)} />;
  if (!current) {
    return (
      <EmptyState title="You are not in any organization yet">
        <Link to="/organizations/new" className="text-indigo-400 hover:text-indigo-300">
          Create one
        </Link>
      </EmptyState>
    );
  }

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">{current.name}</h1>
      <p className="mt-1 text-sm text-slate-400">
        You are {roleLabels[current.role].toLowerCase()}.
      </p>

      {current.role !== 'MEMBER' && <RenameForm key={current.id} organization={current} />}
      <MembersSection
        key={`members-${current.id}`}
        organization={current}
        currentUserId={user.id}
      />
      {current.role === 'OWNER' && <DangerZone organization={current} />}
    </>
  );
}

function RenameForm({ organization }: { organization: OrganizationSummary }) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<OrganizationNameValues>({
    resolver: zodResolver(organizationNameSchema),
    defaultValues: { name: organization.name },
  });

  const mutation = useMutation({
    mutationFn: (values: OrganizationNameValues) =>
      organizationsApi.rename(organization.id, values.name),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: organizationKeys.all }),
  });

  return (
    <form
      onSubmit={handleSubmit((values) => mutation.mutate(values))}
      noValidate
      className="mt-8 flex max-w-lg flex-col gap-3 sm:flex-row sm:items-start"
    >
      <div className="flex-1">
        <TextField label="Organization name" error={errors.name?.message} {...register('name')} />
      </div>
      <Button type="submit" loading={mutation.isPending} disabled={!isDirty} className="sm:mt-7">
        Save name
      </Button>
      {mutation.isError && (
        <div className="sm:basis-full">
          <FormError message={getErrorMessage(mutation.error)} />
        </div>
      )}
    </form>
  );
}

function DangerZone({ organization }: { organization: OrganizationSummary }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: () => organizationsApi.remove(organization.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: organizationKeys.all });
      navigate('/', { replace: true });
    },
  });

  function confirmDelete() {
    const question = `Delete ${organization.name}? Its members, clients, projects and tasks will be removed. This cannot be undone.`;
    if (window.confirm(question)) mutation.mutate();
  }

  return (
    <section
      aria-labelledby="danger-heading"
      className="mt-12 rounded-xl border border-red-500/40 p-4"
    >
      <h2 id="danger-heading" className="font-semibold text-red-300">
        Delete organization
      </h2>
      <p className="mt-1 text-sm text-slate-400">
        Removes the organization and everything inside it. Only the owner can do this.
      </p>
      {mutation.isError && (
        <div className="mt-3">
          <FormError message={getErrorMessage(mutation.error)} />
        </div>
      )}
      <Button
        variant="secondary"
        className="mt-4 border-red-500/60 text-red-300 hover:bg-red-500/10"
        loading={mutation.isPending}
        onClick={confirmDelete}
      >
        Delete {organization.name}
      </Button>
    </section>
  );
}
