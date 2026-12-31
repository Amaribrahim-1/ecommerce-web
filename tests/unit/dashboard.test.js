import { describe, expect, test, vi } from 'vitest';
import { describeEntry, actorOf } from '@/features/audit/describe';
import { readFilters, toApiParams } from '@/features/audit/filters';
import { readCategoryFacts } from '@/features/manage-categories/api';
import { priceRange, storeStatus } from '@/features/manage-products/product-facts';
import {
  detailsChanges,
  isProductInput,
  toCreateRequest,
  toDetailsValues,
  toInputName,
  variantChanges,
} from '@/features/manage-products/requests';
import { newProductSchema, stockSchema } from '@/features/manage-products/schemas';
import { stockChange } from '@/features/manage-products/stock-reasons';
import { takenBy, takenGovernorate, uncovered } from '@/features/shipping/coverage';
import { ApiError } from '@/lib/api-error';
import { showApiError } from '@/lib/form-errors';
import { withDay } from '@/lib/day-range';
import { cairoDay, parsePounds, toPounds } from '@/lib/format';
import { toQuery } from '@/lib/url-params';
import { poundsText, unitsText } from '@/lib/validation';

const id = (digit) => String(digit).repeat(24);
const messagesOf = ({ error }) =>
  Object.fromEntries((error?.issues ?? []).map(({ path, message }) => [path.join('.'), message]));

describe('money and days as people type them', () => {
  test('pounds become whole piasters, without floating point', () => {
    expect(parsePounds('19.99')).toBe(1999);
    expect(parsePounds(' 1,250.5 ')).toBe(125050);
    expect(parsePounds('1,000,000')).toBe(100000000);
    expect(parsePounds('0')).toBe(0);
    for (const text of ['', '1,5', '1.234', '-5', '1e3', 'EGP 5', '٥', '1.', '1234567890']) {
      expect(parsePounds(text), text).toBeNull();
    }
    for (const piasters of [1, 10, 99, 100, 1999, 125050]) {
      expect(parsePounds(toPounds(piasters))).toBe(piasters);
    }
  });

  test('a price cannot be 0, a delivery fee can', () => {
    expect(poundsText('Price').safeParse('0').success).toBe(false);
    expect(poundsText('Fee', { min: 0 }).parse('0')).toBe(0);
    expect(messagesOf(poundsText('Price').safeParse('abc'))['']).toMatch(/in pounds, like 250/);
  });

  test('units are whole and positive; an optional count can be empty', () => {
    expect(unitsText('Units').parse(' 12 ')).toBe(12);
    for (const text of ['', '0', '-2', '1.5']) {
      expect(unitsText('Units').safeParse(text).success, text).toBe(false);
    }
    expect(unitsText('Stock', { optional: true }).parse('')).toBe(0);
  });

  test('a day in Cairo, in winter, in summer and when the clock changes', () => {
    expect(cairoDay('2026-01-15')).toEqual({
      start: '2026-01-14T22:00:00.000Z',
      end: '2026-01-15T21:59:59.999Z',
    });
    expect(cairoDay('2026-07-01').start).toBe('2026-06-30T21:00:00.000Z');
    // Summer time starts on the last Friday of April, so that day has 23 hours.
    const { start, end } = cairoDay('2026-04-24');
    expect(Date.parse(end) - Date.parse(start) + 1).toBe(23 * 60 * 60 * 1000);
  });
});

describe('products', () => {
  const variant = { sku: 'a-1', color: 'Red', size: '', price: '10', stock: '' };
  const product = {
    title: 'Wool hat',
    description: '',
    categoryId: id(1),
    images: [{ url: 'https://example.com/a.webp' }],
    attributes: [],
    variants: [variant],
  };

  test('the create request has whole piasters and never the stock', () => {
    const values = newProductSchema.parse({
      ...product,
      variants: [{ ...variant, stock: '5' }],
    });
    expect(values.variants[0].stock).toBe(5);
    expect(toCreateRequest(values)).toEqual({
      title: 'Wool hat',
      description: '',
      categoryId: id(1),
      images: ['https://example.com/a.webp'],
      attributes: [],
      variants: [{ sku: 'A-1', color: 'red', size: '', price: 1000 }],
    });
  });

  test('a repeated SKU or a repeated color and size is marked on the second one', () => {
    const result = newProductSchema.safeParse({
      ...product,
      variants: [variant, { ...variant, sku: 'A-1' }, { ...variant, sku: 'B-1', size: 'M' }],
    });
    expect(Object.keys(messagesOf(result))).toEqual(['variants.1.sku', 'variants.1.size']);
  });

  test('an edit sends only what changed, and null for what was emptied', () => {
    const opened = toDetailsValues({
      title: 'Hat',
      description: 'Warm',
      category: { _id: id(1), isActive: false },
      images: ['https://example.com/a.webp'],
      attributes: [{ name: 'Material', value: 'Wool' }],
    });
    expect(detailsChanges(opened, opened)).toEqual({});
    expect(detailsChanges(opened, { ...opened, description: '', images: [] })).toEqual({
      description: null,
      images: [],
    });
    expect(variantChanges({ size: 'm', price: 500 }, { color: '', size: '', price: 500 })).toEqual({
      size: null,
    });
  });

  test("the API's field names find their inputs", () => {
    expect(toInputName('images.2')).toBe('images.2.url');
    expect(toInputName('variants.0.sku')).toBe('variants.0.sku');
    expect(isProductInput('variants.0.sku')).toBe(true);
    expect(isProductInput('variants')).toBe(false);
  });

  test('the status says what keeps a product out of the store', () => {
    const active = {
      isActive: true,
      category: { name: 'Hats', isActive: true },
      variants: [{ isActive: true, stock: 1, price: 100 }],
    };
    const label = (changes) => storeStatus({ ...active, ...changes }).label;
    expect(label({})).toBe('In the store');
    expect(label({ isActive: false, category: null })).toBe('Hidden');
    expect(label({ category: null })).toBe('No category');
    expect(label({ category: { name: 'Hats', isActive: false } })).toBe('Category hidden');
    expect(label({ variants: [{ isActive: false, stock: 9 }] })).toBe('Nothing on sale');
    // Units of a hidden variant cannot be bought.
    expect(
      label({
        variants: [
          { isActive: true, stock: 0 },
          { isActive: false, stock: 9 },
        ],
      }),
    ).toBe('Out of stock');
    expect(priceRange([{ price: 300 }, { price: 100 }])).toBe('EGP 1 to EGP 3');
    expect(priceRange([])).toBe('No price yet');
  });

  test('the reason decides the sign of a stock change', () => {
    const change = (reason, direction) => stockChange({ reason, direction, units: 3 });
    expect(change('restock', 'out')).toBe(3);
    expect(change('damaged', 'in')).toBe(-3);
    expect(change('correction', 'in')).toBe(3);
    expect(change('correction', 'out')).toBe(-3);
    expect(
      stockSchema.safeParse({ reason: 'lost', direction: 'out', units: '0', note: '' }).success,
    ).toBe(false);
  });
});

test('hidden categories are found through their products', () => {
  const hats = { _id: 'c1', name: 'Hats', isActive: true };
  const scarves = { _id: 'c2', name: 'Scarves', isActive: false };
  const products = [{ category: hats }, { category: scarves }, { category: hats }, {}];
  const facts = readCategoryFacts({ products, isComplete: true });
  expect(facts.hidden).toEqual([scarves]);
  expect(facts.countOf('c1')).toBe(2);
  expect(facts.countOf('c9')).toBe(0);
  // Some products were not read, so nobody knows.
  expect(readCategoryFacts({ products, isComplete: false }).countOf('c9')).toBeUndefined();
});

test('a governorate belongs to one active zone', () => {
  const zones = [
    { _id: 'z1', isActive: true, governorates: ['cairo', 'giza'] },
    { _id: 'z2', isActive: false, governorates: ['aswan'] },
  ];
  expect([...takenBy(zones).keys()]).toEqual(['cairo', 'giza']);
  expect(takenBy(zones, 'z1').size).toBe(0);
  expect(uncovered(zones)).toContain('aswan');
  expect(uncovered(zones)).not.toContain('giza');
  expect(takenGovernorate('giza is already in another active shipping zone')).toBe('Giza');
  expect(takenGovernorate('Something else')).toBeFalsy();
});

describe('audit log', () => {
  const names = new Map([
    [id(1), 'Karim Fouad'],
    [id(2), 'Wool hat, Red (A-1)'],
  ]);
  const entry = {
    actorId: id(1),
    actorRole: 'admin',
    entityType: 'Variant',
    entityId: id(2),
    createdAt: '2026-02-01T10:00:00Z',
  };

  test('entries read as sentences', () => {
    const described = describeEntry(
      {
        ...entry,
        action: 'variant.stock_adjusted',
        before: { stock: 5 },
        after: { stock: 3 },
        reason: 'damaged',
        meta: { change: -2 },
      },
      names,
    );
    expect(described).toEqual({
      title: 'Stock changed',
      subject: 'Wool hat, Red (A-1)',
      changes: [{ label: 'Stock', from: '5 units', to: '3 units' }],
      difference: '-2',
      reason: 'Units are damaged',
      note: null,
    });
    expect(actorOf(entry, names)).toEqual({ name: 'Karim Fouad', role: 'Admin' });
  });

  test('a deleted item, a new action and a strange value are still shown', () => {
    const described = describeEntry(
      {
        ...entry,
        action: 'order.refunded',
        entityType: 'Order',
        entityId: id(9),
        after: { governorates: 5, extra: { a: 1 } },
      },
      new Map(),
    );
    expect(described.title).toBe('Order refunded');
    expect(described.subject).toBe('order …999999');
    expect(described.changes.map(({ to }) => to)).toEqual(['5', '{"a":1}']);
    expect(actorOf(entry, new Map()).name).toBe('Account …111111');

    const zone = { ...entry, action: 'shipping_zone.deleted', before: { name: 'Delta', fee: 0 } };
    expect(describeEntry(zone, new Map())).toMatchObject({
      subject: 'Delta',
      changes: [{ label: 'Delivery fee', from: 'Free', to: null }],
    });
  });

  test('a coupon value is a percentage or an amount', () => {
    const value = (after) =>
      describeEntry({ ...entry, action: 'coupon.created', after }, names).changes.find(
        ({ label }) => label === 'Value',
      ).to;
    expect(value({ type: 'percent', value: 10 })).toBe('10%');
    expect(value({ type: 'fixed', value: 5000 })).toBe('EGP 50');
  });

  test('filters come from the URL, and broken ones are dropped', () => {
    const read = (search) => readFilters(new URLSearchParams(search));
    expect(read('?action=order.status_changed').action).toBe('order.status_changed');
    expect(read(`?entityType=Order&entityId=${id(1)}`).entityType).toBe('Order');
    expect(read('?action=return_request.refund_status_changed').action).toBe(
      'return_request.refund_status_changed',
    );
    expect(read('?action=hack&actorId=1&from=2026-13-40&page=0&entityId=x')).toEqual({
      action: '',
      actorId: '',
      entityType: '',
      entityId: '',
      from: '',
      to: '',
      page: 1,
    });
    // An item needs both its type and its id.
    expect(read(`?entityId=${id(2)}`).entityId).toBe('');
    // The wrong way round.
    const filters = read('?from=2026-02-10&to=2026-02-01&action=user.role_changed&page=3');
    expect(toQuery(filters)).toBe('?action=user.role_changed&from=2026-02-01&to=2026-02-10&page=3');
    expect(toApiParams(filters)).toMatchObject({
      from: '2026-01-31T22:00:00.000Z',
      to: '2026-02-10T21:59:59.999Z',
    });
    // Typing a day past the other end moves that end too.
    expect(withDay(filters, 'from', '2026-02-20')).toEqual({
      from: '2026-02-20',
      to: '2026-02-20',
    });
    expect(withDay(filters, 'to', '')).toEqual({ from: '2026-02-01', to: '' });
  });
});

test('a conflict goes to the input its sentence is about', () => {
  const show = (error) => {
    const setError = vi.fn();
    showApiError(error, {
      setError,
      fields: ['units'],
      rename: { change: 'units' },
      conflicts: [[/not enough/i, 'units', 'There are not that many left.']],
    });
    return setError.mock.calls.map(([name, { message }]) => [name, message]);
  };
  const conflict = (message) => new ApiError({ status: 409, message });
  expect(show(conflict('Not enough stock for this change'))).toEqual([
    ['units', 'There are not that many left.'],
  ]);
  expect(show(conflict('Something new'))).toEqual([['root', 'Something new']]);
  const details = [{ location: 'body', path: 'change', message: 'Change cannot be 0' }];
  expect(show(new ApiError({ status: 400, message: 'Invalid', details }))).toEqual([
    ['units', 'Change cannot be 0'],
  ]);
});
