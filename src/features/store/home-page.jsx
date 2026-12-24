import { BanknoteIcon, MapPinIcon, RulerIcon } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/api';

const facts = [
  {
    icon: BanknoteIcon,
    title: 'Pay on delivery',
    text: 'No card needed. You pay the courier in cash when the parcel arrives.',
  },
  {
    icon: MapPinIcon,
    title: 'Your addresses, saved',
    text: 'Keep up to ten: home, work, or the family house in another governorate.',
  },
  {
    icon: RulerIcon,
    title: 'Your size, in stock',
    text: 'Each size and color has its own stock, so you only order what we have.',
  },
];

export default function HomePage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto w-full max-w-6xl px-5">
      <title>Dukkan: everyday clothing in Egypt</title>
      <section className="max-w-3xl py-14 sm:py-24">
        <h1 className="font-heading text-5xl leading-[1.05] font-extrabold tracking-tight text-balance sm:text-7xl">
          Clothes for every day, paid for at your door.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          {user
            ? 'The shelves are being filled. Your account is ready: add a delivery address now and checkout will be quicker.'
            : 'The shelves are being filled. Create an account now and your delivery details will be ready for the first order.'}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          {user ? (
            <Button asChild size="lg">
              <Link to="/account/addresses">Manage your addresses</Link>
            </Button>
          ) : (
            <>
              <Button asChild size="lg">
                <Link to="/register">Create account</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/login">Log in</Link>
              </Button>
            </>
          )}
        </div>
      </section>
      <ul className="grid gap-8 border-t py-12 sm:grid-cols-3">
        {facts.map(({ icon: Icon, title, text }) => (
          <li key={title}>
            <Icon className="size-6 text-primary" aria-hidden="true" />
            <h2 className="mt-3 font-heading text-lg font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
