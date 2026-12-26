import { Link } from 'react-router';
import { Pagination } from '@/components/shared/pagination';
import { Rows, RowsSkeleton } from '@/components/shared/rows';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';

// One page of a list in all its states: loading, failed, rows, a page past the
// end, and nothing at all (`empty`). `query` is the TanStack query, with `total`
// and `totalPages` in its data; `linkTo` is from useUrlFilters.
export function PagedList({
  query,
  items,
  page,
  linkTo,
  icon,
  loadingLabel,
  skeletonClassName,
  renderItem,
  empty,
}) {
  const { data, error, refetch, isPlaceholderData } = query;
  if (!data) {
    if (error) return <ErrorState error={error} onRetry={refetch} />;
    return <RowsSkeleton label={loadingLabel} className={skeletonClassName} />;
  }
  if (data.total === 0) return empty;
  if (items.length === 0) {
    return (
      <EmptyState
        icon={icon}
        title="There is no such page"
        action={
          <Button asChild variant="outline">
            <Link to={linkTo({ page: 1 })}>Go to the first page</Link>
          </Button>
        }
      >
        The list is shorter than that now.
      </EmptyState>
    );
  }
  return (
    <div aria-busy={isPlaceholderData} className={isPlaceholderData ? 'opacity-60' : undefined}>
      <Rows>{items.map(renderItem)}</Rows>
      <Pagination
        page={page}
        totalPages={data.totalPages}
        toPage={(target) => linkTo({ page: target })}
      />
    </div>
  );
}
