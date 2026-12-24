import { Outlet } from 'react-router';
import { Logo } from '@/components/shared/logo';
import { Main, SkipLink } from '@/components/shared/page';
import { DemoAccounts } from '@/mocks/demo-ui';

export default function AuthLayout() {
  return (
    <div className="flex min-h-svh flex-col lg:grid lg:grid-cols-[minmax(22rem,2fr)_3fr]">
      <SkipLink />
      <div className="lg:relative lg:bg-primary">
        <header className="bg-primary px-5 py-4 text-primary-foreground lg:p-10 lg:pt-16">
          <Logo />
          <p className="mt-10 hidden max-w-xs font-heading text-4xl leading-tight font-bold tracking-tight text-balance lg:block">
            Clothes for every day, paid for at your door.
          </p>
          <p className="mt-4 hidden max-w-xs text-white/80 lg:block">
            One account keeps your delivery addresses ready for checkout.
          </p>
        </header>
        <div className="awning lg:absolute lg:inset-x-0 lg:top-0" aria-hidden="true" />
      </div>
      <Main className="flex flex-1 flex-col items-center justify-start px-5 py-8 sm:justify-center lg:py-12">
        <div className="w-full max-w-md">
          <Outlet />
          {import.meta.env.DEV && <DemoAccounts />}
        </div>
      </Main>
    </div>
  );
}
