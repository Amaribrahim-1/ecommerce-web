import { z } from 'zod';
import { moment, ok, pageOf, pagination, readQuery } from './core';
import { STATUSES } from './order-handlers';

// The two reports (P7-T02 and P7-T03), with the rules of the real API.
const MAX_DAYS = 366;
// One hour more: days that start in summer time and end in winter time are longer.
const MAX_MS = (MAX_DAYS * 24 + 1) * 60 * 60_000;
const salesSchema = z
  .object({ from: moment('from').nonoptional(), to: moment('to').nonoptional() })
  .refine(({ from, to }) => Date.parse(from) <= Date.parse(to), {
    error: 'from must not be after to',
    path: ['from'],
  })
  .refine(({ from, to }) => Date.parse(to) - Date.parse(from) <= MAX_MS, {
    error: `The range can be at most ${MAX_DAYS} days`,
    path: ['to'],
  });
const lowStockSchema = z.object({
  ...pagination,
  threshold: z.coerce.number().int().min(0).max(10_000).default(5),
});

// A request made before refunds had an amount has none to add.
const sum = (rows, field) => rows.reduce((total, row) => total + (row[field] ?? 0), 0);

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
    // Money given back for returns of these orders, taken off what was collected.
    const inRange = new Set(orders.map(({ _id }) => _id));
    const refunded = sum(
      info.db.returnRequests.filter(
        (it) => it.refundStatus === 'refunded_manually' && inRange.has(it.orderId),
      ),
      'refundAmount',
    );
    const revenue = sum(paid, 'total') - refunded;
    return ok({
      report: {
        from,
        to,
        revenue,
        refunded,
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
