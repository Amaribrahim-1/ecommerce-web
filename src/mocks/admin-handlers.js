import { z } from 'zod';
import { GOVERNORATES } from '@/lib/governorates';
import { ROLES } from '@/lib/roles';
import { emailSchema, nameSchema, passwordSchema, phoneSchema, titleText } from '@/lib/validation';
import {
  authenticate,
  Failure,
  handle,
  mergePatch,
  moment,
  newestFirst,
  objectId,
  ok,
  omit,
  pageOf,
  pagination,
  publicUser,
  readBody,
  readParams,
  readQuery,
} from './core';
import { hash, recordAudit } from './db';
import { newId } from './ids';

// Follows the admin-only parts of the backend: shipping zones, staff accounts and
// the audit log.
const zoneFields = {
  name: titleText('Name', 50),
  governorates: z
    .array(z.enum(Object.keys(GOVERNORATES), { error: 'Invalid governorate' }))
    .min(1, { error: 'A shipping zone needs at least one governorate' }),
  fee: z
    .int({ error: 'Fee must be a whole number of piasters' })
    .min(0, { error: 'Fee cannot be negative' }),
};
const createZoneSchema = z.object(zoneFields);
const updateZoneSchema = createZoneSchema
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    error: 'Provide at least one field to update',
  });

const role = z.enum(Object.values(ROLES), { error: 'Invalid role' });
const createStaffSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  role: role.exclude([ROLES.CUSTOMER]),
});
const listUsersSchema = z.object({
  ...pagination,
  role: role.optional(),
  staff: z.literal('true', { error: 'staff can only be true' }).optional(),
  email: z.string().trim().toLowerCase().min(1).max(254).optional(),
});

// The API refuses the names that it does not know.
const AUDIT_ACTIONS = [
  'user.role_changed',
  'user.status_changed',
  'product.created',
  'product.deleted',
  'variant.created',
  'variant.price_changed',
  'variant.stock_adjusted',
  'shipping_zone.created',
  'shipping_zone.fee_changed',
  'shipping_zone.deleted',
  'coupon.created',
  'coupon.changed',
  'order.status_changed',
  'order.payment_status_changed',
  'return_request.status_changed',
  'return_request.refund_status_changed',
];
const AUDIT_ENTITY_TYPES = [
  'User',
  'Product',
  'Variant',
  'ShippingZone',
  'Coupon',
  'Order',
  'ReturnRequest',
];
const listAuditSchema = z
  .object({
    ...pagination,
    entityType: z.enum(AUDIT_ENTITY_TYPES, { error: 'Invalid entity type' }).optional(),
    entityId: objectId.optional(),
    actorId: objectId.optional(),
    action: z.enum(AUDIT_ACTIONS, { error: 'Invalid action' }).optional(),
    from: moment('from'),
    to: moment('to'),
  })
  .refine(({ from, to }) => !from || !to || Date.parse(from) <= Date.parse(to), {
    error: 'from must not be after to',
    path: ['from'],
  });

const byId = (items, id, label) => {
  const item = items.find(({ _id }) => _id === id);
  if (!item) throw new Failure(404, `${label} not found`);
  return item;
};

function ensureZoneFits(db, zone) {
  const others = db.shippingZones.filter(({ _id }) => _id !== zone._id);
  if (others.some(({ name }) => name.toLowerCase() === zone.name.toLowerCase())) {
    throw new Failure(409, 'A record with this name already exists.');
  }
  if (!zone.isActive) return;
  const taken = others
    .filter(({ isActive }) => isActive)
    .flatMap(({ governorates }) => governorates);
  const code = zone.governorates.find((item) => taken.includes(item));
  if (code) throw new Failure(409, `${code} is already in another active shipping zone`);
}

// The user to change, after the checks that every change shares.
function changeableUser(db, actor, id, field, value) {
  if (actor._id === id) throw new Failure(409, 'You cannot change your own account');
  const user = byId(db.users, id, 'User');
  if (user[field] === value) {
    throw new Failure(
      409,
      field === 'role'
        ? `User already has the role ${value}`
        : `User is already ${value ? 'active' : 'deactivated'}`,
    );
  }
  return user;
}

// Where each kind of item is, and the field that names it.
const NAMED = {
  User: [(db) => db.users, 'name'],
  Product: [(db) => db.products, 'title'],
  Variant: [(db) => db.products.flatMap(({ variants }) => variants), 'sku'],
  ShippingZone: [(db) => db.shippingZones, 'name'],
  Coupon: [(db) => db.coupons, 'code'],
  Order: [(db) => db.orders, 'orderNumber'],
  ReturnRequest: [(db) => db.returnRequests, 'orderNumber'],
};

// null: the item no longer exists.
function nameOf(db, type, id) {
  const [itemsOf, field] = NAMED[type];
  return itemsOf(db).find(({ _id }) => _id === id)?.[field] ?? null;
}

const handleAdmin = (method, path, resolve) =>
  handle(method, `/admin${path}`, (info) => {
    const actor = authenticate(info.request, info.db, { roles: ['admin'] });
    const params = readParams(info.params, ...(path.includes(':id') ? ['id'] : []));
    return resolve({ ...info, actor, params });
  });

export const adminHandlers = [
  handleAdmin('get', '/shipping-zones', ({ request, db }) => {
    const query = readQuery(request, z.object(pagination));
    const { items, meta } = pageOf(newestFirst(db.shippingZones), query);
    return ok({ shippingZones: items }, { meta });
  }),

  handleAdmin('post', '/shipping-zones', async ({ request, db, actor }) => {
    const fields = await readBody(request, createZoneSchema);
    const shippingZone = {
      _id: newId(),
      ...fields,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    ensureZoneFits(db, shippingZone);
    db.shippingZones.push(shippingZone);
    recordAudit(db, {
      actor,
      action: 'shipping_zone.created',
      entityType: 'ShippingZone',
      entityId: shippingZone._id,
      after: fields,
    });
    return ok({ shippingZone }, { status: 201 });
  }),

  handleAdmin('patch', '/shipping-zones/:id', async ({ request, params, db, actor }) => {
    const changes = await readBody(request, updateZoneSchema);
    const shippingZone = byId(db.shippingZones, params.id, 'Shipping zone');
    const before = shippingZone.fee;
    mergePatch(shippingZone, changes);
    ensureZoneFits(db, shippingZone);
    if (shippingZone.fee !== before) {
      recordAudit(db, {
        actor,
        action: 'shipping_zone.fee_changed',
        entityType: 'ShippingZone',
        entityId: shippingZone._id,
        before: { fee: before },
        after: { fee: shippingZone.fee },
      });
    }
    return ok({ shippingZone });
  }),

  handleAdmin('delete', '/shipping-zones/:id', ({ params, db, actor }) => {
    const zone = byId(db.shippingZones, params.id, 'Shipping zone');
    db.shippingZones = db.shippingZones.filter((item) => item !== zone);
    recordAudit(db, {
      actor,
      action: 'shipping_zone.deleted',
      entityType: 'ShippingZone',
      entityId: zone._id,
      before: { name: zone.name, governorates: zone.governorates, fee: zone.fee },
    });
    return ok(null);
  }),

  handleAdmin('get', '/users', ({ request, db }) => {
    const { role: wanted, staff, email, ...query } = readQuery(request, listUsersSchema);
    if (wanted && staff) {
      const message = 'Send role or staff, not both';
      const details = [{ location: 'query', path: 'staff', message }];
      throw new Failure(400, 'Invalid request data.', details);
    }
    const found = newestFirst(db.users)
      .filter((user) => !wanted || user.role === wanted)
      .filter((user) => !staff || user.role !== ROLES.CUSTOMER)
      .filter((user) => !email || user.email.includes(email));
    const { items, meta } = pageOf(found, query);
    return ok({ users: items.map((user) => omit(publicUser(user), 'addresses')) }, { meta });
  }),

  handleAdmin('post', '/users', async ({ request, db }) => {
    const { password, ...fields } = await readBody(request, createStaffSchema);
    if (db.users.some(({ email }) => email === fields.email)) {
      throw new Failure(409, 'A record with this email already exists.');
    }
    const createdAt = new Date().toISOString();
    const user = {
      _id: newId(),
      ...fields,
      isActive: true,
      addresses: [],
      createdAt,
      updatedAt: createdAt,
      passwordHash: await hash(password),
    };
    db.users.push(user);
    return ok({ user: publicUser(user) }, { status: 201 });
  }),

  handleAdmin('patch', '/users/:id/role', async ({ request, params, db, actor }) => {
    const { role: next } = await readBody(request, z.object({ role }));
    const user = changeableUser(db, actor, params.id, 'role', next);
    const before = user.role;
    user.role = next;
    recordAudit(db, {
      actor,
      action: 'user.role_changed',
      entityType: 'User',
      entityId: user._id,
      before: { role: before },
      after: { role: next },
    });
    return ok({ user: publicUser(user) });
  }),

  handleAdmin('patch', '/users/:id/status', async ({ request, params, db, actor }) => {
    const { isActive } = await readBody(request, z.object({ isActive: z.boolean() }));
    const user = changeableUser(db, actor, params.id, 'isActive', isActive);
    user.isActive = isActive;
    recordAudit(db, {
      actor,
      action: 'user.status_changed',
      entityType: 'User',
      entityId: user._id,
      before: { isActive: !isActive },
      after: { isActive },
    });
    return ok({ user: publicUser(user) });
  }),

  handleAdmin('get', '/audit-logs', ({ request, db }) => {
    const { from, to, entityType, entityId, actorId, action, ...query } = readQuery(
      request,
      listAuditSchema,
    );
    const found = newestFirst(db.auditLogs).filter(
      (entry) =>
        (!entityType || entry.entityType === entityType) &&
        (!entityId || entry.entityId === entityId) &&
        (!actorId || entry.actorId === actorId) &&
        (!action || entry.action === action) &&
        (!from || Date.parse(entry.createdAt) >= Date.parse(from)) &&
        (!to || Date.parse(entry.createdAt) <= Date.parse(to)),
    );
    const { items, meta } = pageOf(found, query);
    const auditLogs = items.map((entry) => ({
      ...entry,
      actorName: nameOf(db, 'User', entry.actorId),
      entityName: nameOf(db, entry.entityType, entry.entityId),
    }));
    return ok({ auditLogs }, { meta });
  }),
];
