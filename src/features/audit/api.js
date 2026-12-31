import { keepPreviousData } from '@tanstack/react-query';
import { useAdminQuery } from '@/features/dashboard/api';
import { api } from '@/lib/api-client';
import { toApiParams } from './filters';

const PAGE_SIZE = 20;

export function useAuditLogs(filters) {
  return useAdminQuery(
    ['audit-logs', filters],
    async ({ signal }) => {
      const params = { ...toApiParams(filters), limit: PAGE_SIZE };
      const { data, meta } = await api.getPage('/admin/audit-logs', { signal, params });
      return { entries: data.auditLogs, ...meta };
    },
    { placeholderData: keepPreviousData },
  );
}
