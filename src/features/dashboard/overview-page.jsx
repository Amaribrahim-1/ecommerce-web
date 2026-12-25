import { cn } from 'cn';
import { ChevronRightIcon } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/shared/page';
import { Rows } from '@/components/shared/rows';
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
      <h2 className="mb-3 font-heading text-lg font-semibold">What you manage here</h2>
      <Rows>
        {sectionsFor(user.role).map(({ title, text, to, icon: Icon }) => (
          <li
            key={title}
            className={cn(
              'relative flex items-center gap-4 px-5 py-4 first:rounded-t-xl last:rounded-b-xl',
              to && 'hover:bg-muted has-[a:focus-visible]:bg-muted',
            )}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-medium">
                {to ? (
                  <Link to={to} className="outline-none after:absolute after:inset-0">
                    {title}
                  </Link>
                ) : (
                  title
                )}
              </h3>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
            {to ? (
              <ChevronRightIcon className="size-5 text-muted-foreground" aria-hidden="true" />
            ) : (
              <Badge variant="secondary">Not built yet</Badge>
            )}
          </li>
        ))}
      </Rows>
    </>
  );
}
