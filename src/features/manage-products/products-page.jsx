import { PlusIcon, SearchIcon, ShirtIcon } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/shared/page';
import { Pagination } from '@/components/shared/pagination';
import { Rows, RowsSkeleton } from '@/components/shared/rows';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { ProductImage } from '@/features/catalog/product-image';
import { useStaffCategories } from '@/features/manage-categories/api';
import { readId, readOption, readPage } from '@/lib/url-params';
import { useUrlFilters } from '@/lib/use-url-filters';
import { useStaffProducts } from './api';
import { priceRange, storeStatus, totalStock, unitsLabel } from './product-facts';
import { StatusBadge } from './status-badge';

const VISIBILITY = { active: 'Not hidden', hidden: 'Hidden by staff' };

const readFilters = (params) => ({
  q: (params.get('q') ?? '').trim().slice(0, 100),
  category: readId(params, 'category'),
  visibility: readOption(params, 'visibility', Object.keys(VISIBILITY)),
  page: readPage(params),
});

function ProductRow({ product }) {
  const { _id, title, images, category, variants } = product;
  return (
    <li className="relative grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-2 p-4 first:rounded-t-xl last:rounded-b-xl hover:bg-muted has-[a:focus-visible]:bg-muted md:grid-cols-[3.5rem_minmax(0,1fr)_11rem_5rem_8rem]">
      <ProductImage
        src={images[0]}
        alt=""
        loading="lazy"
        className="row-span-2 self-start rounded-lg md:row-span-1"
      />
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <h2 className="font-medium">
          <Link
            to={`/dashboard/products/${_id}`}
            className="outline-none after:absolute after:inset-0"
          >
            {title}
          </Link>
        </h2>
        <p className="text-sm text-muted-foreground">
          {[category?.name, `${variants.length} ${variants.length === 1 ? 'variant' : 'variants'}`]
            .filter(Boolean)
            .join(', ')}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm tabular-nums md:contents">
        <p>{priceRange(variants)}</p>
        <p>{unitsLabel(totalStock(product))}</p>
        <StatusBadge status={storeStatus(product)} />
      </div>
    </li>
  );
}

export default function ProductsPage() {
  const { filters, change, linkTo } = useUrlFilters('/dashboard/products', readFilters);
  const { data, error, refetch, isPlaceholderData } = useStaffProducts(filters);
  const { data: categories } = useStaffCategories();
  const isFiltered = Boolean(filters.q || filters.category || filters.visibility);

  // While the categories load, or when a link points to a deleted one.
  const isUnlisted = filters.category && !categories?.some(({ _id }) => _id === filters.category);

  const onSearch = (event) => {
    event.preventDefault();
    change({ q: new FormData(event.currentTarget).get('q').trim() });
  };

  const addButton = (
    <Button asChild>
      <Link to="/dashboard/products/new">
        <PlusIcon /> Add product
      </Link>
    </Button>
  );

  return (
    <>
      <PageHeader title="Products and stock" action={addButton}>
        Everything you sell, newest first. Open a product to change its prices and stock.
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        {/* The key fills the input again when the back button changes the search. */}
        <form
          key={filters.q}
          role="search"
          onSubmit={onSearch}
          className="flex w-full gap-2 sm:w-80"
        >
          <Input
            type="search"
            name="q"
            aria-label="Title or SKU"
            placeholder="Title or SKU"
            autoComplete="off"
            maxLength={100}
            defaultValue={filters.q}
          />
          <Button type="submit" variant="outline" className="h-11">
            <SearchIcon /> Search
          </Button>
        </form>
        <NativeSelect
          aria-label="Category"
          className="w-full sm:w-52"
          value={filters.category}
          onChange={(event) => change({ category: event.target.value })}
        >
          <NativeSelectOption value="">All categories</NativeSelectOption>
          {isUnlisted && (
            <NativeSelectOption value={filters.category}>One category</NativeSelectOption>
          )}
          {categories?.map(({ _id, name, isActive }) => (
            <NativeSelectOption key={_id} value={_id}>
              {isActive ? name : `${name} (hidden)`}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Visibility"
          className="w-full sm:w-44"
          value={filters.visibility}
          onChange={(event) => change({ visibility: event.target.value })}
        >
          <NativeSelectOption value="">Hidden or not</NativeSelectOption>
          {Object.entries(VISIBILITY).map(([value, label]) => (
            <NativeSelectOption key={value} value={value}>
              {label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <p role="status" className="text-sm text-muted-foreground">
          {data && `${data.total} ${data.total === 1 ? 'product' : 'products'}`}
        </p>
      </div>

      {!data && !error && <RowsSkeleton label="Loading products" count={8} className="h-22" />}
      {!data && error && <ErrorState error={error} onRetry={refetch} />}
      {data?.products.length > 0 && (
        <div aria-busy={isPlaceholderData} className={isPlaceholderData ? 'opacity-60' : undefined}>
          <Rows>
            {data.products.map((product) => (
              <ProductRow key={product._id} product={product} />
            ))}
          </Rows>
          <Pagination
            page={filters.page}
            totalPages={data.totalPages}
            toPage={(page) => linkTo({ page })}
          />
        </div>
      )}
      {data?.products.length === 0 && data.total > 0 && (
        <EmptyState
          icon={ShirtIcon}
          title="There is no such page"
          action={
            <Button asChild variant="outline">
              <Link to={linkTo({ page: 1 })}>Go to the first page</Link>
            </Button>
          }
        >
          The list is shorter than that now.
        </EmptyState>
      )}
      {data?.total === 0 &&
        (isFiltered ? (
          <EmptyState
            icon={ShirtIcon}
            title="Nothing matches these filters"
            action={
              <Button asChild variant="outline">
                <Link to="/dashboard/products">Show all products</Link>
              </Button>
            }
          >
            Try other words or a part of the SKU, or remove a filter.
          </EmptyState>
        ) : (
          <EmptyState icon={ShirtIcon} title="No products yet" action={addButton}>
            Add the first one, with its sizes, colors and prices.
          </EmptyState>
        ))}
    </>
  );
}
