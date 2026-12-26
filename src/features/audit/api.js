import { keepPreviousData } from '@tanstack/react-query';
import { useCouponNames } from '@/features/coupons/api';
import { useAdminQuery } from '@/features/dashboard/api';
import { useWholeCatalog } from '@/features/manage-products/api';
import { variantName } from '@/features/manage-products/product-facts';
import { useZones } from '@/features/shipping/api';
import { useUsers } from '@/features/staff/api';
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

// The log holds ids only, so names come from the other lists of the dashboard,
// and each list is read only when an entry needs it. A name that cannot be found
// is no error: describe.js falls back to the end of the id.
export function useNames(entityTypes) {
  const needs = (type) => entityTypes.includes(type);
  const { data: staff } = useUsers({ role: '', email: '', page: 1 });
  const { data: zones } = useZones({ enabled: needs('ShippingZone') });
  const { data: catalog } = useWholeCatalog({ enabled: needs('Variant') || needs('Product') });

  const { data: coupons } = useCouponNames({ enabled: needs('Coupon') });

  const names = new Map();
  for (const { _id, code } of coupons ?? []) names.set(_id, code);
  for (const { _id, name } of staff?.users ?? []) names.set(_id, name);
  for (const { _id, name } of zones ?? []) names.set(_id, name);
  for (const { _id, title, variants } of catalog?.products ?? []) {
    names.set(_id, title);
    for (const variant of variants) {
      const label = variants.length > 1 ? `${title}, ${variantName(variant)}` : title;
      names.set(variant._id, `${label} (${variant.sku})`);
    }
  }
  return { names, staff: staff?.users ?? [] };
}
