import { cn } from 'cn';
import { Link, useRouteError } from 'react-router';
import { Logo } from '@/components/shared/logo';
import { Button } from '@/components/ui/button';
import { homePathFor, isStaff, ROLE_LABELS } from '@/lib/roles';

function StatusPage({ code, title, children, action, className }) {
  return (
    <div
      className={cn(
        'mx-auto flex w-full max-w-6xl flex-1 flex-col items-start gap-4 px-5 py-14 sm:py-24',
        className,
      )}
    >
      <title>{`${title} | Dukkan`}</title>
      <p className="rounded-md bg-saffron px-2 py-0.5 text-sm font-semibold">{code}</p>
      <h1 className="font-heading text-3xl font-bold tracking-tight text-balance sm:text-4xl">
        {title}
      </h1>
      <p className="text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}

function BareFrame({ children }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex h-18 max-w-6xl items-center px-5">
          <Logo />
        </div>
      </header>
      <div className="awning" aria-hidden="true" />
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}

export function ForbiddenPage({ user }) {
  const staff = isStaff(user);
  return (
    <BareFrame>
      <StatusPage
        code="403"
        title={staff ? 'This page is for customers' : 'This page is for store staff'}
        action={
          <Button asChild>
            <Link to={homePathFor(user)}>{staff ? 'Go to the dashboard' : 'Go to the store'}</Link>
          </Button>
        }
      >
        {`You are logged in as ${user.email}. That account cannot open this page.`}
      </StatusPage>
    </BareFrame>
  );
}

// Shown next to the dashboard's menu, which already leaves this section out.
export function ForbiddenSection({ user }) {
  return (
    <StatusPage
      code="403"
      title="Your role does not include this page"
      className="px-0 py-4 sm:py-8"
      action={
        <Button asChild>
          <Link to="/dashboard">Go to the overview</Link>
        </Button>
      }
    >
      {`You are logged in as ${ROLE_LABELS[user.role].toLowerCase()}. If you need this page for your work, ask an admin to change your role.`}
    </StatusPage>
  );
}

export function NotFoundPage() {
  return (
    <BareFrame>
      <StatusPage
        code="404"
        title="We could not find that page"
        action={
          <Button asChild>
            <Link to="/">Go to the home page</Link>
          </Button>
        }
      >
        The link may be old, or the address may have a typo.
      </StatusPage>
    </BareFrame>
  );
}

// Shown by the router when a page crashes or its code cannot be downloaded.
export function CrashPage() {
  const error = useRouteError();
  console.error(error);
  return (
    <BareFrame>
      <StatusPage
        code="Error"
        title="This page stopped working"
        action={<Button onClick={() => window.location.reload()}>Reload the page</Button>}
      >
        Reloading usually fixes it. Anything you already saved is safe.
      </StatusPage>
    </BareFrame>
  );
}
