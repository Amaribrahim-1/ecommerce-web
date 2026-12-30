import { z } from 'zod';
import { moment, ok, pageOf, pagination, readQuery } from './core';
import { STATUSES } from './order-handlers';

// The two reports (P7-T02 and P7-T03), a guess: see docs/api-gaps.md.
const MAX_DAYS = 366;
const salesSchema = z
  .object({ from: moment('from').nonoptional(), to: moment('to').nonoptional() })
  .refine(({ from, to }) => Date.parse(from) <= Date.parse(to), {
    error: 'from must not be after to',
    path: ['from'],
  })
  .refine(({ from, to }) => Date.parse(to) - Date.parse(from) <= MAX_DAYS * 24 * 60 * 60_000, {
    error: `The range can be at most ${MAX_DAYS} days`,
    path: ['to'],
  });
const lowStockSchema = z.object({
  ...pagination,
  threshold: z.coerce.number().int().min(0).max(10_000).default(5),
});

const sum = (orders, field) => orders.reduce((total, order) => total + order[field], 0);

export const salesHandlers = (handle, store) => [
  handle('get', '/admin/reports/sales', async (info) => {
    await store.identify(info, ['admin']);
    const { from, to } = readQuery(info.request, salesSchema);
    const orders = (await store.allOrders(info, { from, to })).filter(
      ({ createdAt }) =>
        Date.parse(createdAt) >= Date.parse(from) && Date.parse(createdAt) <= Date.parse(to),
    );
    const paid = orders.filter(
      ({ status, paymentStatus }) => status === 'delivered' && paymentStatus === 'paid',
    );
    const withCoupon = orders.filter(({ status, coupon }) => coupon && status !== 'cancelled');
    const revenue = sum(paid, 'total');
    return ok({
      report: {
        from,
        to,
        revenue,
        paidOrders: paid.length,
        averageOrderValue: paid.length > 0 ? Math.round(revenue / paid.length) : 0,
        ordersByStatus: Object.fromEntries(
          STATUSES.map((status) => [status, orders.filter((it) => it.status === status).length]),
        ),
        couponOrders: withCoupon.length,
        totalDiscount: sum(withCoupon, 'discount'),
      },
    });
  }),
];

export const lowStockHandlers = (handle, store) => [
  handle('get', '/admin/reports/low-stock', async (info) => {
    await store.identify(info, ['admin', 'catalog_manager']);
    const { threshold, ...query } = readQuery(info.request, lowStockSchema);
    const found = (await store.allProducts(info))
      .filter(({ isActive }) => isActive)
      .flatMap(({ _id: productId, title, variants }) =>
        variants
          .filter((variant) => variant.isActive && variant.stock <= threshold)
          .map(({ _id: variantId, sku, size, color, stock }) => ({
            variantId,
            productId,
            title,
            sku,
            size,
            color,
            stock,
          })),
      )
      .sort((a, b) => a.stock - b.stock || a.sku.localeCompare(b.sku));
    const { items, meta } = pageOf(found, query);
    return ok({ variants: items }, { meta });
  }),
];
