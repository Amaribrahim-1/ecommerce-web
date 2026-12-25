import {
  HistoryIcon,
  PlusIcon,
  SearchIcon,
  UserCheckIcon,
  UserCogIcon,
  UsersIcon,
  UserXIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ConfirmDialog, DialogActions, FormDialog } from '@/components/shared/dialogs';
import { PageHeader } from '@/components/shared/page';
import { Pagination } from '@/components/shared/pagination';
import { RowActions, Rows, RowsSkeleton } from '@/components/shared/rows';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { useAuth } from '@/features/auth/api';
import { errorMessage } from '@/lib/api-error';
import { formatDate } from '@/lib/format';
import { ROLE_LABELS, ROLES } from '@/lib/roles';
import { readOption, readPage } from '@/lib/url-params';
import { useUrlFilters } from '@/lib/use-url-filters';
import { AddStaffForm } from './add-staff-form';
import { describeUserConflict, ROLE_TEXTS, useChangeRole, useChangeStatus, useUsers } from './api';

const readFilters = (params) => ({
  role: readOption(params, 'role', Object.values(ROLES)),
  email: (params.get('email') ?? '').trim().toLowerCase().slice(0, 254),
  page: readPage(params),
});

function UserRow({ user, isSelf, onAction }) {
  const { _id, name, email, phone, role, isActive, createdAt } = user;
  return (
    <li className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <h2 className="flex flex-wrap items-center gap-2 font-medium">
            {name}
            {isSelf && <Badge className="bg-saffron text-foreground">You</Badge>}
            {!isActive && <Badge variant="destructive">Deactivated</Badge>}
          </h2>
          <p className="text-sm text-muted-foreground">{email}</p>
          <p className="text-sm text-muted-foreground">
            {`${phone}. Account created on ${formatDate(createdAt)}.`}
          </p>
        </div>
        <Badge variant="secondary" className="h-6">
          {ROLE_LABELS[role]}
        </Badge>
      </div>
      <RowActions className="mt-3">
        {!isSelf && (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onAction('role', user)}
              aria-label={`Change the role of ${name}`}
            >
              <UserCogIcon /> Change role
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onAction('status', user)}
              aria-label={`${isActive ? 'Deactivate' : 'Activate'} ${name}`}
            >
              {isActive ? <UserXIcon /> : <UserCheckIcon />} {isActive ? 'Deactivate' : 'Activate'}
            </Button>
          </>
        )}
        <Button asChild variant="ghost" size="sm">
          <Link
            to={`/dashboard/audit-log?entityType=User&entityId=${_id}`}
            aria-label={`History of ${name}`}
          >
            <HistoryIcon /> History
          </Link>
        </Button>
      </RowActions>
      {isSelf && (
        <p className="mt-1 text-sm text-muted-foreground">
          Only another admin can change your role or status.
        </p>
      )}
    </li>
  );
}

function RoleDialog({ user, onClose }) {
  const changeRole = useChangeRole();
  const [role, setRole] = useState(user.role);
  const [error, setError] = useState(null);

  const onSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    try {
      await changeRole.mutateAsync({ id: user._id, role });
      toast.success(`${user.name} is now ${ROLE_LABELS[role].toLowerCase()}`);
      onClose();
    } catch (failure) {
      setError(describeUserConflict(failure, { name: user.name, role }) ?? errorMessage(failure));
    }
  };

  return (
    <FormDialog
      title={`Change the role of ${user.name}`}
      description="It works from their next click. They do not have to log in again."
      onClose={onClose}
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <fieldset className="space-y-2">
          <legend className="sr-only">Role</legend>
          {Object.values(ROLES).map((value) => (
            <label
              key={value}
              className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-checked:border-primary has-checked:bg-secondary has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            >
              <input
                type="radio"
                name="role"
                value={value}
                checked={role === value}
                onChange={() => setRole(value)}
                className="mt-0.5 size-4 accent-primary outline-none"
              />
              <span>
                <span className="font-medium">
                  {ROLE_LABELS[value]}
                  {value === user.role && ' (now)'}
                </span>
                <span className="block text-muted-foreground">{ROLE_TEXTS[value]}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {error && (
          <p role="alert" className="font-medium text-destructive">
            {error}
          </p>
        )}
        <DialogActions
          pending={changeRole.isPending}
          submitLabel="Change role"
          onCancel={onClose}
          disabled={role === user.role || changeRole.isPending}
        />
      </form>
    </FormDialog>
  );
}

function StatusDialog({ user, onClose }) {
  const changeStatus = useChangeStatus();
  const { _id, name, isActive } = user;

  return (
    <ConfirmDialog
      title={isActive ? `Deactivate ${name}?` : `Activate ${name}?`}
      confirmLabel={isActive ? 'Deactivate' : 'Activate'}
      destructive={isActive}
      onConfirm={async () => {
        await changeStatus.mutateAsync({ id: _id, isActive: !isActive });
        toast.success(isActive ? `${name} is deactivated` : `${name} can log in again`);
      }}
      onClose={onClose}
      describeError={(error) =>
        error.status === 409 && /already/i.test(error.message)
          ? `Someone else just did this. ${name}'s account is already ${isActive ? 'deactivated' : 'active'}.`
          : (describeUserConflict(error, user) ?? errorMessage(error))
      }
    >
      <p>
        {isActive
          ? 'They are logged out at once and cannot log in again. Nothing they did is deleted, and you can activate the account later.'
          : `They can log in with their old password, as ${ROLE_LABELS[user.role].toLowerCase()}.`}
      </p>
    </ConfirmDialog>
  );
}

export default function StaffPage() {
  const { user: me } = useAuth();
  const { filters, change, linkTo } = useUrlFilters('/dashboard/staff', readFilters);
  const { data, error, refetch, isPlaceholderData } = useUsers(filters);
  // null, or { type: 'add' | 'role' | 'status', user }
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);

  const onSearch = (event) => {
    event.preventDefault();
    change({ email: new FormData(event.currentTarget).get('email').trim() });
  };

  return (
    <>
      <PageHeader
        title="Staff accounts"
        action={
          <Button onClick={() => setDialog({ type: 'add' })}>
            <PlusIcon /> Add staff
          </Button>
        }
      >
        Who can open this dashboard, and which part of it. To give a customer a staff role, choose
        Customers and find them by email.
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <NativeSelect
          aria-label="Role"
          className="w-full sm:w-48"
          value={filters.role}
          onChange={(event) => change({ role: event.target.value })}
        >
          <NativeSelectOption value="">All staff</NativeSelectOption>
          {Object.values(ROLES).map((role) => (
            <NativeSelectOption key={role} value={role}>
              {`${ROLE_LABELS[role]}s`}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {/* The key fills the input again when the back button changes the search. */}
        <form
          key={filters.email}
          role="search"
          onSubmit={onSearch}
          className="flex w-full gap-2 sm:w-80"
        >
          <Input
            type="search"
            name="email"
            aria-label="Part of an email"
            placeholder="Part of an email"
            autoComplete="off"
            maxLength={254}
            defaultValue={filters.email}
          />
          <Button type="submit" variant="outline" className="h-11">
            <SearchIcon /> Search
          </Button>
        </form>
        <p role="status" className="text-sm text-muted-foreground">
          {data && `${data.total} ${data.total === 1 ? 'account' : 'accounts'}`}
        </p>
      </div>

      {!data && !error && <RowsSkeleton label="Loading accounts" className="h-32" />}
      {!data && error && <ErrorState error={error} onRetry={refetch} />}
      {data?.users.length > 0 && (
        <div aria-busy={isPlaceholderData} className={isPlaceholderData ? 'opacity-60' : undefined}>
          <Rows>
            {data.users.map((user) => (
              <UserRow
                key={user._id}
                user={user}
                isSelf={user._id === me._id}
                onAction={(type, target) => setDialog({ type, user: target })}
              />
            ))}
          </Rows>
          <Pagination
            page={filters.page}
            totalPages={data.totalPages}
            toPage={(page) => linkTo({ page })}
          />
        </div>
      )}
      {data?.users.length === 0 && (
        <EmptyState
          icon={UsersIcon}
          title={data.total > 0 ? 'There is no such page' : 'No account matches'}
          action={
            <Button asChild variant="outline">
              <Link to="/dashboard/staff">Show all staff</Link>
            </Button>
          }
        >
          {filters.role === ROLES.CUSTOMER
            ? 'Customers appear here after they register in the store.'
            : 'Check the spelling. If it is a customer, choose Customers in the first filter.'}
        </EmptyState>
      )}

      {dialog?.type === 'add' && (
        <FormDialog
          title="Add a staff member"
          description="They can log in as soon as you add them."
          onClose={close}
        >
          <AddStaffForm
            onCancel={close}
            onSaved={(user) => {
              close();
              toast.success(`${user.name} can log in now`);
            }}
          />
        </FormDialog>
      )}
      {dialog?.type === 'role' && <RoleDialog user={dialog.user} onClose={close} />}
      {dialog?.type === 'status' && <StatusDialog user={dialog.user} onClose={close} />}
    </>
  );
}
