import { PageHeader } from '@/components/shared/page';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/features/auth/api';
import { ROLE_LABELS } from '@/lib/roles';
import { sectionsFor } from './sections';

export default function OverviewPage() {
  const { user } = useAuth();

  return (
    <>
      <PageHeader title="Overview">
        {`You are logged in as ${user.name}. Your role is ${ROLE_LABELS[user.role].toLowerCase()}.`}
      </PageHeader>
      <h2 className="mb-3 font-heading text-lg font-semibold">What you will manage here</h2>
      <ul className="divide-y rounded-xl border bg-card">
        {sectionsFor(user.role).map(({ title, text }) => (
          <li key={title} className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <h3 className="font-medium">{title}</h3>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
            <Badge variant="secondary">Not built yet</Badge>
          </li>
        ))}
      </ul>
    </>
  );
}
