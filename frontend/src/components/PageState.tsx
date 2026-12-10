// Loading / error / empty states that every page shares, so they look and behave the same.

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <p role="status" className="text-slate-400">
      {label}
    </p>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-red-300">
      {message}
    </p>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-700 p-8 text-center">
      <p className="font-medium text-slate-200">{title}</p>
      {children && <div className="mt-3 text-sm text-slate-400">{children}</div>}
    </div>
  );
}
