import { ArrowRightIcon, BanknoteIcon, MapPinIcon, RulerIcon } from 'lucide-react';
import { Link } from 'react-router';
import { ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/api';
import { useCategories, useNewestProducts } from '@/features/catalog/api';
import { productsPath } from '@/features/catalog/filters';
import { ProductGrid, ProductGridSkeleton } from '@/features/catalog/product-grid';
import { ProductImage } from '@/features/catalog/product-image';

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

const WINDOW_SIZE = 3;
const NEW_COUNT = 8;
const CATEGORY_SKELETONS = 6;

// The skeleton uses the same classes, so the page does not move when it is replaced.
const WINDOW_ITEM = '-mx-[4%] -mb-[3%] min-w-0 flex-1 nth-2:grow-[1.3]';

// The shop window: the three newest products standing on a shelf.
function ShopWindow({ products }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-secondary">
      <ul className="flex items-end px-2 pt-6">
        {products
          ? products.map(({ _id, title, slug, image }) => (
              <li key={_id} className={WINDOW_ITEM}>
                <Link
                  to={`/products/${slug}`}
                  className="block rounded-xl transition-transform duration-300 outline-none hover:-translate-y-1.5 focus-visible:ring-3 focus-visible:ring-ring"
                >
                  <ProductImage src={image} alt={title} className="bg-transparent" />
                </Link>
              </li>
            ))
          : Array.from({ length: WINDOW_SIZE }, (_, index) => (
              <li key={index} className={WINDOW_ITEM}>
                <div className="aspect-square p-[14%]">
                  <Skeleton className="size-full bg-card/70" />
                </div>
              </li>
            ))}
      </ul>
      <div className="relative h-4 bg-primary" aria-hidden="true" />
    </div>
  );
}

function SectionTitle({ children, link }) {
  return (
    <div className="mb-6 flex items-baseline justify-between gap-4">
      <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{children}</h2>
      {link}
    </div>
  );
}

// Without `categories` it keeps their place while they load.
function Categories({ categories }) {
  return (
    <section className="py-10">
      <SectionTitle>Shop by category</SectionTitle>
      <ul className="grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
        {!categories &&
          Array.from({ length: CATEGORY_SKELETONS }, (_, index) => (
            <li key={index} className="border-t py-5">
              <Skeleton className="h-7 w-1/2" />
              <Skeleton className="mt-1 h-5 w-3/4" />
            </li>
          ))}
        {categories?.map(({ _id, name, slug, description }) => (
          <li key={_id} className="border-t">
            <Link
              to={productsPath({ category: slug })}
              className="group flex h-full items-start justify-between gap-4 rounded-lg py-5 outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
              <span>
                <span className="block font-heading text-xl font-semibold group-hover:text-primary">
                  {name}
                </span>
                {description && (
                  <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">
                    {description}
                  </span>
                )}
              </span>
              <ArrowRightIcon
                className="mt-1.5 size-5 shrink-0 text-primary transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function HomePage() {
  const { user } = useAuth();
  const { data: categories, isPending: categoriesPending } = useCategories();
  const { data, error, refetch } = useNewestProducts(WINDOW_SIZE + NEW_COUNT);

  const products = data?.products;
  const isEmpty = products?.length === 0;
  // A window with one lonely product looks broken; the grid shows it instead.
  const hasWindow = !error && (!products || products.length > WINDOW_SIZE);
  const inWindow = hasWindow ? products?.slice(0, WINDOW_SIZE) : [];
  const inGrid = hasWindow ? products?.slice(WINDOW_SIZE) : products;

  return (
    <div className="mx-auto w-full max-w-6xl px-5">
      <title>Dukkan: everyday clothing in Egypt</title>
      <section
        className={
          hasWindow
            ? 'grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[1.1fr_1fr] lg:gap-14'
            : 'max-w-3xl py-14 sm:py-20'
        }
      >
        <div>
          <h1 className="font-heading text-5xl leading-[1.05] font-extrabold tracking-tight text-balance sm:text-6xl">
            Clothes for every day, paid for at your door.
          </h1>
          <p className="mt-5 max-w-md text-lg text-muted-foreground">
            {isEmpty
              ? 'The shelves are being filled. Come back soon.'
              : 'Pick your size, order online, and pay in cash when it arrives. We deliver across Egypt.'}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            {!isEmpty && (
              <Button asChild size="lg">
                <Link to={productsPath()}>Shop all products</Link>
              </Button>
            )}
            {!user && (
              <Button asChild size="lg" variant="outline">
                <Link to="/register">Create account</Link>
              </Button>
            )}
          </div>
        </div>
        {hasWindow && <ShopWindow products={inWindow} />}
      </section>

      {(categoriesPending || categories?.length > 0) && <Categories categories={categories} />}

      {!isEmpty && (
        <section className="py-10">
          <SectionTitle
            link={
              <Link
                to={productsPath()}
                className="shrink-0 text-sm font-medium text-primary underline underline-offset-4"
              >
                See all
              </Link>
            }
          >
            New in
          </SectionTitle>
          {inGrid && <ProductGrid products={inGrid} headingLevel="h3" />}
          {!products && error && <ErrorState error={error} onRetry={refetch} />}
          {!products && !error && <ProductGridSkeleton count={NEW_COUNT} />}
        </section>
      )}

      <ul className="mt-6 grid gap-8 border-t py-12 sm:grid-cols-3">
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
