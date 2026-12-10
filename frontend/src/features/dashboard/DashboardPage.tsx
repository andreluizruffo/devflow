import { Link } from 'react-router';
import { EmptyState, ErrorState, LoadingState } from '../../components/PageState';
import { getErrorMessage } from '../../lib/api';
import { useAuth } from '../auth/use-auth';
import { roleLabels } from '../organizations/roles';
import { useOrganization } from '../organizations/use-organization';

// Home of the current organization. Clients, projects and tasks arrive in phases 04–07.
export function DashboardPage() {
  const { user } = useAuth();
  const { current, isLoading, error } = useOrganization();

  if (!user) return null;
  const firstName = user.name.split(' ')[0];

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Welcome, {firstName}</h1>

      <section className="mt-8" aria-labelledby="current-org">
        <h2 id="current-org" className="text-sm font-medium uppercase tracking-wide text-slate-400">
          Current organization
        </h2>

        <div className="mt-3">
          {isLoading && <LoadingState />}
          {error !== null && !isLoading && <ErrorState message={getErrorMessage(error)} />}
          {!isLoading && error === null && !current && (
            <EmptyState title="You are not in any organization yet">
              <Link to="/organizations/new" className="text-indigo-400 hover:text-indigo-300">
                Create one
              </Link>
            </EmptyState>
          )}
          {current && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
              <h3 className="text-xl font-semibold">{current.name}</h3>
              <p className="mt-1 text-sm text-slate-400">
                You are {roleLabels[current.role].toLowerCase()} ·{' '}
                {current.memberCount === 1 ? '1 member' : `${current.memberCount} members`}
              </p>
              <div className="mt-4 flex gap-4 text-sm">
                <Link to="/organization" className="text-indigo-400 hover:text-indigo-300">
                  Manage members
                </Link>
                <Link to="/organizations/new" className="text-indigo-400 hover:text-indigo-300">
                  New organization
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
