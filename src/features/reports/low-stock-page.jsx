import { PackageCheckIcon } from 'lucide-react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/shared/page';
import { PagedList } from '@/components/shared/paged-list';
import { EmptyState } from '@/components/shared/states';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { variantLabel } from '@/features/catalog/variants';
import { unitsLabel } from '@/features/manage-products/product-facts';
import { readOption, readPage } from '@/lib/url-params';
import { useUrlFilters } from '@/lib/use-url-filters';
import { useLowStock } from './api';
import { DEFAULT_THRESHOLD, THRESHOLDS } from './thresholds';

const readFilters = (params) => ({
  threshold: readOption(params, 'threshold', THRESHOLDS),
  page: readPage(params),
});

function StockRow({ variant }) {
  const { productId, title, sku, stock } = variant;
  return (
    <li className="relative flex items-center justify-between gap-6 px-5 py-4 first:rounded-t-xl last:rounded-b-xl hover:bg-muted has-[a:focus-visible]:bg-muted">
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <h2 className="font-medium">
          <Link
            to={`/dashboard/products/${productId}`}
            className="outline-none after:absolute after:inset-0"
          >
            {title}
          </Link>
        </h2>
        <p className="text-sm text-muted-foreground">
          {[variantLabel(variant), sku].filter(Boolean).join(', ')}
        </p>
      </div>
      {stock === 0 ? (
        <Badge variant="destructive" className="h-6">
          Sold out
        </Badge>
      ) : (
        <p className="shrink-0 font-medium tabular-nums">{unitsLabel(stock)}</p>
      )}
    </li>
  );
}

export default function LowStockPage() {
  const { filters, change, linkTo } = useUrlFilters('/dashboard/low-stock', readFilters);
  const threshold = filters.threshold || DEFAULT_THRESHOLD;
  const query = useLowStock({ ...filters, threshold });
  const { data } = query;

  return (
    <>
      <PageHeader title="Low stock">
        What to buy again first. Hidden products and variants are left out. Open a product to change
        its stock.
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Label htmlFor="threshold" className="text-muted-foreground">
          Show variants with
        </Label>
        <NativeSelect
          id="threshold"
          className="w-44"
          value={threshold}
          onChange={({ target }) =>
            change({ threshold: target.value === DEFAULT_THRESHOLD ? '' : target.value })
          }
        >
          {THRESHOLDS.map((value) => (
            <NativeSelectOption key={value} value={value}>
              {value === '0' ? 'Nothing left' : `${value} units or fewer`}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <p role="status" className="text-sm text-muted-foreground">
          {data && `${data.total} ${data.total === 1 ? 'variant' : 'variants'}`}
        </p>
      </div>
      <PagedList
        query={query}
        items={data?.variants}
        page={filters.page}
        linkTo={linkTo}
        icon={PackageCheckIcon}
        loadingLabel="Loading stock"
        renderItem={(variant) => <StockRow key={variant.variantId} variant={variant} />}
        empty={
          <EmptyState icon={PackageCheckIcon} title="Nothing is running out">
            {threshold === '0'
              ? 'Every variant on sale has at least one unit.'
              : `Every variant on sale has more than ${threshold} units.`}
          </EmptyState>
        }
      />
    </>
  );
}
