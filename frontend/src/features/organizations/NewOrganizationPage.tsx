import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import { FormError } from '../../components/FormError';
import { TextField } from '../../components/TextField';
import { getErrorMessage } from '../../lib/api';
import { organizationNameSchema, type OrganizationNameValues } from './organization-schemas';
import { organizationKeys, organizationsApi } from './organizations-api';
import { useOrganization } from './use-organization';

export function NewOrganizationPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { selectOrganization } = useOrganization();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<OrganizationNameValues>({ resolver: zodResolver(organizationNameSchema) });

  const mutation = useMutation({
    mutationFn: (values: OrganizationNameValues) => organizationsApi.create(values.name),
    onSuccess: async (organization) => {
      await queryClient.invalidateQueries({ queryKey: organizationKeys.all });
      selectOrganization(organization.id);
      navigate('/', { replace: true });
    },
  });

  return (
    <div className="max-w-md">
      <h1 className="text-3xl font-bold tracking-tight">New organization</h1>
      <p className="mt-2 text-slate-400">You will be its owner and can add members afterwards.</p>

      <form
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        noValidate
        className="mt-8 space-y-4"
      >
        <TextField
          label="Organization name"
          autoComplete="organization"
          placeholder="e.g. Pixel Studio"
          error={errors.name?.message}
          {...register('name')}
        />
        {mutation.isError && <FormError message={getErrorMessage(mutation.error)} />}
        <div className="flex gap-3">
          <Button type="submit" loading={mutation.isPending}>
            Create organization
          </Button>
          <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
