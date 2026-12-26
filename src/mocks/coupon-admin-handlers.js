import { z } from 'zod';
import {
  authenticate,
  Failure,
  handle,
  mergePatch,
  moment,
  newestFirst,
  ok,
  pageOf,
  pagination,
  readBody,
  readParams,
  readQuery,
} from './core';
import { recordAudit } from './db';
import { newId } from './ids';

// Follows the staff side of the backend's coupons module.
const wholeNumber = (label, min = 1) =>
  z
    .int({ error: `${label} must be a whole number` })
    .min(min, { error: `${label} must be ${min ? 'greater than 0' : 'at least 0'}` });
const date = (label) => moment(label).nonoptional({ error: `${label} is required` });
const refused = (error) => z.never({ error }).optional();

const shared = {
  minSubtotal: wholeNumber('Min subtotal', 0).optional(),
  usageLimit: wholeNumber('Usage limit').optional(),
  startsAt: date('startsAt'),
  expiresAt: date('expiresAt'),
  usedCount: refused('usedCount is counted by the server; do not send it'),
};
const code = z
  .string()
  .trim()
  .toUpperCase()
  .min(3, { error: 'Code must be at least 3 characters long' })
  .max(20, { error: 'Code must be at most 20 characters long' })
  .regex(/^[A-Z0-9]+$/, { error: 'Code must be English letters and digits only, like SAVE10' });
const isAfter = (a, b) => Date.parse(a) > Date.parse(b);
const createSchema = z
  .discriminatedUnion('type', [
    z.object({
      ...shared,
      code,
      type: z.literal('percent'),
      value: wholeNumber('Value').max(100, {
        error: 'Value of a percent coupon must be at most 100',
      }),
      maxDiscount: wholeNumber('Max discount').optional(),
    }),
    z.object({
      ...shared,
      code,
      type: z.literal('fixed'),
      value: wholeNumber('Value'),
      maxDiscount: refused('Max discount is allowed for percent coupons only'),
    }),
  ])
  .refine(({ startsAt, expiresAt }) => isAfter(expiresAt, startsAt), {
    error: 'expiresAt must be after startsAt',
    path: ['expiresAt'],
  })
  .refine(({ expiresAt }) => Date.parse(expiresAt) > Date.now(), {
    error: 'expiresAt must be in the future',
    path: ['expiresAt'],
  });
const updateSchema = z
  .object({
    ...shared,
    code: refused('Code cannot be changed; stop this coupon and create a new one'),
    type: refused('Type cannot be changed; stop this coupon and create a new one'),
    value: wholeNumber('Value').optional(),
    maxDiscount: wholeNumber('Max discount').nullable().optional(),
    usageLimit: wholeNumber('Usage limit').nullable().optional(),
    startsAt: moment('startsAt'),
    expiresAt: moment('expiresAt'),
    isActive: z.boolean({ error: 'isActive must be true or false' }).optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    error: 'Provide at least one field to update',
  });
const listSchema = z.object({ ...pagination, status: z.enum(['active', 'expired']).optional() });

const LOCKED_AFTER_USE = ['value', 'maxDiscount', 'minSubtotal', 'startsAt'];

function ensureChangesAllowed(coupon, changes) {
  const locked = LOCKED_AFTER_USE.filter((field) => field in changes);
  if (coupon.usedCount > 0 && locked.length > 0) {
    throw new Failure(
      409,
      `This coupon has already been used; ${locked.join(', ')} cannot be changed. Stop it and create a new one`,
    );
  }
  if (coupon.type === 'percent' && changes.value > 100) {
    throw new Failure(400, 'Value of a percent coupon must be at most 100');
  }
  if (coupon.type === 'fixed' && changes.maxDiscount) {
    throw new Failure(400, 'Max discount is allowed for percent coupons only');
  }
  const { startsAt, expiresAt } = { ...coupon, ...changes };
  if ((changes.startsAt || changes.expiresAt) && !isAfter(expiresAt, startsAt)) {
    throw new Failure(400, 'expiresAt must be after startsAt');
  }
  if (changes.expiresAt && Date.parse(expiresAt) <= Date.now()) {
    throw new Failure(400, 'expiresAt must be in the future');
  }
  if (changes.usageLimit && changes.usageLimit < coupon.usedCount) {
    throw new Failure(
      409,
      `This coupon has already been used ${coupon.usedCount} times; usage limit cannot be lower`,
    );
  }
}

const handleAdmin = (method, path, resolve) =>
  handle(method, `/admin/coupons${path}`, (info) => {
    const actor = authenticate(info.request, info.db, { roles: ['admin'] });
    if (!info.params.id) return resolve({ ...info, actor });
    const { id } = readParams(info.params, 'id');
    const coupon = info.db.coupons.find(({ _id }) => _id === id);
    if (!coupon) throw new Failure(404, 'Coupon not found');
    return resolve({ ...info, actor, coupon });
  });

export const couponAdminHandlers = [
  handleAdmin('get', '', ({ request, db }) => {
    const { status, ...query } = readQuery(request, listSchema);
    const now = Date.now();
    const found = newestFirst(db.coupons).filter(({ isActive, startsAt, expiresAt }) => {
      const isOver = Date.parse(expiresAt) <= now;
      if (status === 'expired') return isOver;
      return !status || (isActive && !isOver && Date.parse(startsAt) <= now);
    });
    const { items, meta } = pageOf(found, query);
    return ok({ coupons: items }, { meta });
  }),

  handleAdmin('post', '', async ({ request, db, actor }) => {
    const fields = await readBody(request, createSchema);
    if (db.coupons.some((item) => item.code === fields.code)) {
      throw new Failure(409, 'A record with this code already exists.');
    }
    const coupon = {
      _id: newId(),
      minSubtotal: 0,
      ...fields,
      usedCount: 0,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    db.coupons.push(coupon);
    recordAudit(db, {
      actor,
      action: 'coupon.created',
      entityType: 'Coupon',
      entityId: coupon._id,
      after: { minSubtotal: 0, ...fields },
    });
    return ok({ coupon }, { status: 201 });
  }),

  handleAdmin('get', '/:id', ({ coupon }) => ok({ coupon })),

  handleAdmin('patch', '/:id', async ({ request, db, actor, coupon }) => {
    const sent = Object.entries(await readBody(request, updateSchema));
    const changes = Object.fromEntries(
      sent.filter(([field, value]) => value !== undefined && value !== (coupon[field] ?? null)),
    );
    const fields = Object.keys(changes);
    if (fields.length === 0) return ok({ coupon });
    ensureChangesAllowed(coupon, changes);
    const pick = () => Object.fromEntries(fields.map((field) => [field, coupon[field] ?? null]));
    const before = pick();
    mergePatch(coupon, changes);
    recordAudit(db, {
      actor,
      action: 'coupon.changed',
      entityType: 'Coupon',
      entityId: coupon._id,
      before,
      after: pick(),
    });
    return ok({ coupon });
  }),
];
