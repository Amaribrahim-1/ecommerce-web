import { ArrowRightIcon, HistoryIcon, XIcon } from 'lucide-react';
import { Link } from 'react-router';
import { DayRangeInputs } from '@/components/shared/day-input';
import { PageHeader } from '@/components/shared/page';
import { Pagination } from '@/components/shared/pagination';
import { Rows, RowsSkeleton } from '@/components/shared/rows';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { useAllStaff } from '@/features/staff/api';
import { formatDateTime } from '@/lib/format';
import { useUrlFilters } from '@/lib/use-url-filters';
import { useAuditLogs } from './api';
import { actionLabel, actorOf, describeEntry, FILTER_ACTIONS, subjectOf } from './describe';
import { readFilters } from './filters';

// A list breaks between its items, not inside a SKU.
const Value = ({ value }) =>
  Array.isArray(value)
    ? value.map((item, index) => (
        <span key={item} className="inline-block">
          {item}
          {index < value.length - 1 && ','}&nbsp;
        </span>
      ))
    : value;

function Change({ label, from, to, difference }) {
  return (
    <div className="flex flex-wrap gap-x-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 flex-wrap items-center gap-x-1.5 [overflow-wrap:anywhere] tabular-nums">
        {from !== null && (
          <span>
            <Value value={from} />
          </span>
        )}
        {from !== null && to !== null && (
          <>
            <ArrowRightIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">to</span>
          </>
        )}
        {to !== null && (
          <span className="font-medium">
            <Value value={to} />
          </span>
        )}
        {difference && <span className="text-muted-foreground">{`(${difference})`}</span>}
      </dd>
    </div>
  );
}

function EntryRow({ entry }) {
  const { title, subject, changes, difference, reason, note } = describeEntry(entry);
  const actor = actorOf(entry);
  return (
    <li className="grid gap-x-8 gap-y-2 p-5 text-sm md:grid-cols-[13rem_minmax(0,1fr)]">
      <div>
        <p className="font-medium">{actor.name}</p>
        <p className="text-muted-foreground">{actor.role}</p>
        <time dateTime={entry.createdAt} className="text-muted-foreground tabular-nums">
          {formatDateTime(entry.createdAt)}
        </time>
      </div>
      <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
        <h2 className="text-base">
          <span className="font-medium">{title}</span>
          <span className="block text-sm">{subject}</span>
        </h2>
        {changes.length > 0 && (
          <dl className="space-y-1">
            {changes.map((change) => (
              <Change
                key={change.label}
                {...change}
                difference={change.label === 'Stock' ? difference : null}
              />
            ))}
          </dl>
        )}
        {reason && <p className="text-muted-foreground">{reason}</p>}
        {note && <p>{`“${note}”`}</p>}
      </div>
    </li>
  );
}

// actorName: of the chosen account, for one that is not staff now.
function Filters({ filters, staff, actorName, onChange }) {
  const isUnknownActor = filters.actorId && !staff.some(({ _id }) => _id === filters.actorId);
  return (
    <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="col-span-2 lg:col-span-1">
        <Label htmlFor="audit-action" className="mb-1.5 text-muted-foreground">
          What happened
        </Label>
        <NativeSelect
          id="audit-action"
          value={filters.action}
          onChange={(event) => onChange({ action: event.target.value })}
        >
          <NativeSelectOption value="">Everything</NativeSelectOption>
          {FILTER_ACTIONS.map((action) => (
            <NativeSelectOption key={action} value={action}>
              {actionLabel(action)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="col-span-2 lg:col-span-1">
        <Label htmlFor="audit-actor" className="mb-1.5 text-muted-foreground">
          Who did it
        </Label>
        <NativeSelect
          id="audit-actor"
          value={filters.actorId}
          onChange={(event) => onChange({ actorId: event.target.value })}
        >
          <NativeSelectOption value="">Anyone</NativeSelectOption>
          {isUnknownActor && (
            <NativeSelectOption value={filters.actorId}>
              {actorName ?? `Account …${filters.actorId.slice(-6)}`}
            </NativeSelectOption>
          )}
          {staff.map(({ _id, name }) => (
            <NativeSelectOption key={_id} value={_id}>
              {name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <DayRangeInputs id="audit" filters={filters} onChange={onChange} />
    </div>
  );
}

export default function AuditPage() {
  const { filters, change, linkTo } = useUrlFilters('/dashboard/audit-log', readFilters);
  const { data, error, refetch, isPlaceholderData } = useAuditLogs(filters);
  const { data: staff = [] } = useAllStaff();

  const isFiltered = Object.entries(filters).some(([name, value]) => name !== 'page' && value);

  // A deleted item has no name, but one of its entries may still carry it.
  const own = data?.entries.filter(({ entityId }) => entityId === filters.entityId) ?? [];
  const subject =
    filters.entityId &&
    subjectOf(
      own.find(
        ({ entityName, before, after }) =>
          entityName ?? (after ?? before)?.sku ?? (after ?? before)?.name,
      ) ?? filters,
    );
  const actorName = data?.entries.find(({ actorId }) => actorId === filters.actorId)?.actorName;

  return (
    <>
      <PageHeader title="Audit log">
        Changes to products, prices, stock, orders, delivery fees, coupons and roles. Nobody can
        edit or delete it.
      </PageHeader>
      <Filters filters={filters} staff={staff} actorName={actorName} onChange={change} />
      <div className="mb-4 flex min-h-9 flex-wrap items-center gap-3">
        <p role="status" className="text-sm text-muted-foreground">
          {data && `${data.total} ${data.total === 1 ? 'entry' : 'entries'}`}
        </p>
        {subject && (
          <Link
            to={linkTo({ entityType: '', entityId: '', page: 1 })}
            className="flex min-h-9 max-w-full items-center gap-1.5 rounded-full bg-secondary py-1 pr-2.5 pl-3.5 text-sm font-medium text-secondary-foreground hover:bg-input/60"
          >
            <span className="sr-only">Remove filter: </span>
            <span className="truncate">{`Only ${subject}`}</span>
            <XIcon className="size-4 shrink-0" aria-hidden="true" />
          </Link>
        )}
        {isFiltered && (
          <Button asChild variant="link" size="sm">
            <Link to="/dashboard/audit-log">Clear all</Link>
          </Button>
        )}
      </div>

      {!data && !error && <RowsSkeleton label="Loading the audit log" className="h-28" />}
      {!data && error && <ErrorState error={error} onRetry={refetch} />}
      {data?.entries.length > 0 && (
        <div aria-busy={isPlaceholderData} className={isPlaceholderData ? 'opacity-60' : undefined}>
          <Rows>
            {data.entries.map((entry) => (
              <EntryRow key={entry._id} entry={entry} />
            ))}
          </Rows>
          <Pagination
            page={filters.page}
            totalPages={data.totalPages}
            toPage={(page) => linkTo({ page })}
          />
        </div>
      )}
      {data?.entries.length === 0 && (
        <EmptyState
          icon={HistoryIcon}
          title={data.total > 0 ? 'There is no such page' : 'Nothing here'}
          action={
            isFiltered || data.total > 0 ? (
              <Button asChild variant="outline">
                <Link to="/dashboard/audit-log">Show everything</Link>
              </Button>
            ) : undefined
          }
        >
          {isFiltered
            ? 'No change matches these filters.'
            : 'The first change to a price, stock, a fee or a role will show up here.'}
        </EmptyState>
      )}
    </>
  );
}
