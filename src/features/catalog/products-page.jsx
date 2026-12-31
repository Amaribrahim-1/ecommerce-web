import { SearchXIcon, SlidersHorizontalIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { PageHeader } from '@/components/shared/page';
import { Pagination } from '@/components/shared/pagination';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { formatMoney } from '@/lib/format';
import { useCategories, useProducts } from './api';
import { FilterPanel } from './filter-panel';
import { PAGE_SIZE, productsPath, readFilters, SORTS } from './filters';
import { ProductGrid, ProductGridSkeleton } from './product-grid';

const countLabel = (count) => `${count} ${count === 1 ? 'product' : 'products'}`;

function priceLabel({ minPrice, maxPrice }) {
  const [from, to] = [minPrice, maxPrice].map((pounds) => pounds && formatMoney(pounds * 100));
  if (from && to) return `${from} to ${to}`;
  return from ? `From ${from}` : `Up to ${to}`;
}

// The filters in use, each with what removes it.
function activeFilters(filters, categoryName) {
  const { q, category, minPrice, maxPrice, inStock } = filters;
  return [
    q && {
      label: `“${q}”`,
      without: { q: '', sort: filters.sort === 'relevance' ? null : filters.sort },
    },
    category && { label: categoryName ?? category, without: { category: '' } },
    (minPrice || maxPrice) && {
      label: priceLabel(filters),
      without: { minPrice: null, maxPrice: null },
    },
    inStock && { label: 'In stock only', without: { inStock: false } },
  ].filter(Boolean);
}

function FilterChips({ filters, active }) {
  if (active.length === 0) return null;
  return (
    <ul aria-label="Filters in use" className="mb-6 flex flex-wrap items-center gap-2">
      {active.map(({ label, without }) => (
        <li key={label} className="max-w-full">
          <Link
            to={productsPath({ ...filters, ...without, page: 1 })}
            preventScrollReset
            className="flex h-9 items-center gap-1.5 rounded-full bg-secondary pr-2.5 pl-3.5 text-sm font-medium text-secondary-foreground hover:bg-input/60"
          >
            <span className="sr-only">Remove filter: </span>
            <span className="truncate">{label}</span>
            <XIcon className="size-4 shrink-0" aria-hidden="true" />
          </Link>
        </li>
      ))}
      {active.length > 1 && (
        <li>
          <Button asChild variant="link" size="sm">
            <Link to={productsPath()}>Clear all</Link>
          </Button>
        </li>
      )}
    </ul>
  );
}

function Results({ filters, products, active, isUnknownCategory }) {
  const { data, error, refetch, isPlaceholderData } = products;

  if (!data && error) return <ErrorState error={error} onRetry={refetch} />;
  if (!data) return <ProductGridSkeleton count={PAGE_SIZE} columns={3} />;

  if (data.products.length > 0) {
    return (
      <>
        <ProductGrid
          products={data.products}
          columns={3}
          aria-busy={isPlaceholderData}
          className={isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
        />
        <Pagination
          page={filters.page}
          totalPages={data.totalPages}
          toPage={(page) => productsPath({ ...filters, page })}
        />
      </>
    );
  }

  const link = (to, text) => (
    <Button asChild variant="outline">
      <Link to={to}>{text}</Link>
    </Button>
  );
  if (data.total > 0) {
    return (
      <EmptyState
        icon={SearchXIcon}
        title="There is no such page"
        action={link(productsPath({ ...filters, page: 1 }), 'Go to the first page')}
      >
        {`This list has ${countLabel(data.total)} on ${data.totalPages} pages.`}
      </EmptyState>
    );
  }
  if (active.length === 0) {
    return (
      <EmptyState icon={SearchXIcon} title="No products yet">
        The shelves are still being filled. Come back soon.
      </EmptyState>
    );
  }
  const isOnlyFilter = active.length === 1;
  let title = 'Nothing matches these filters';
  let text = 'Remove one of the filters above to see more.';
  if (filters.q && isOnlyFilter) text = 'Check the spelling, or search for one word, like “shirt”.';
  if (filters.category && isOnlyFilter) {
    title = 'No products in this category yet';
    text = 'Have a look at the rest of the store.';
  }
  if (isUnknownCategory) {
    title = 'We do not have that category';
    if (isOnlyFilter) text = 'It may have been removed, or the link has a typo.';
  }
  return (
    <EmptyState icon={SearchXIcon} title={title} action={link(productsPath(), 'Show all products')}>
      {text}
    </EmptyState>
  );
}

export default function ProductsPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [sheetOpen, setSheetOpen] = useState(false);
  const filters = readFilters(params);
  const products = useProducts(filters);
  const { data: categories } = useCategories();

  const category = categories?.find(({ slug }) => slug === filters.category);
  const active = activeFilters(filters, category?.name);
  const total = products.data?.total;

  // Any change goes back to the first page of the new list. It starts from the
  // address bar, because a quick second change can come before this page has
  // rendered the first one.
  const change = (changes) => {
    const latest = readFilters(new URLSearchParams(window.location.search));
    navigate(productsPath({ ...latest, ...changes, page: 1 }), { preventScrollReset: true });
  };

  const panel = { filters, categories, onChange: change };
  const title = filters.q ? `Results for “${filters.q}”` : (category?.name ?? 'All products');

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 md:py-12">
      <PageHeader title={title}>{!filters.q && category?.description}</PageHeader>
      <div className="gap-10 lg:grid lg:grid-cols-[14rem_1fr]">
        <aside aria-label="Filters" className="hidden lg:block">
          <FilterPanel {...panel} idPrefix="side" />
        </aside>
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Button variant="outline" className="h-11 lg:hidden" onClick={() => setSheetOpen(true)}>
              <SlidersHorizontalIcon /> Filters
              {active.length > 0 && ` (${active.length})`}
            </Button>
            <NativeSelect
              aria-label="Sort by"
              className="w-auto min-w-0 flex-1 sm:max-w-52 lg:order-last lg:ml-auto"
              value={filters.sort}
              onChange={(event) => change({ sort: event.target.value })}
            >
              {Object.entries(SORTS)
                .filter(([value]) => value !== 'relevance' || filters.q)
                .map(([value, label]) => (
                  <NativeSelectOption key={value} value={value}>
                    {label}
                  </NativeSelectOption>
                ))}
            </NativeSelect>
            <p role="status" className="w-full text-sm text-muted-foreground sm:w-auto">
              {total !== undefined && countLabel(total)}
            </p>
          </div>
          <FilterChips filters={filters} active={active} />
          <Results
            filters={filters}
            products={products}
            active={active}
            isUnknownCategory={Boolean(filters.category && categories && !category)}
          />
        </div>
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="left"
          className="w-[min(22rem,90vw)] outline-none"
          // By default the price input gets the focus, and a phone opens its keyboard.
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            event.currentTarget.focus();
          }}
        >
          <SheetHeader>
            <SheetTitle className="text-xl font-semibold">Filters</SheetTitle>
            <SheetDescription>The list behind changes as you choose.</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-4">
            <FilterPanel {...panel} idPrefix="sheet" />
          </div>
          <SheetFooter>
            <Button size="lg" onClick={() => setSheetOpen(false)}>
              {total === undefined ? 'Show products' : `Show ${countLabel(total)}`}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
