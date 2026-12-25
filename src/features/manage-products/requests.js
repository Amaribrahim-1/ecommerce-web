import { toPounds } from '@/lib/format';

// Between the API's product and the form's values. An input holds text and a
// list needs objects, so photos are { url } here and prices are pounds.
export const emptyVariant = { sku: '', color: '', size: '', price: '', stock: '' };

export const emptyProduct = {
  title: '',
  description: '',
  categoryId: '',
  images: [],
  attributes: [],
  variants: [emptyVariant],
};

export const toDetailsValues = ({ title, description, category, images, attributes }) => ({
  title,
  description: description ?? '',
  categoryId: category?._id ?? '',
  images: images.map((url) => ({ url })),
  attributes: attributes.map(({ name, value }) => ({ name, value })),
});

export const toVariantValues = ({ color, size, price }) => ({
  color: color ?? '',
  size: size ?? '',
  price: toPounds(price),
});

const toDetails = ({ images, ...values }) => ({ ...values, images: images.map(({ url }) => url) });

// The first stock is left out: the API refuses it here (see setFirstStock).
export const toCreateRequest = ({ variants, ...details }) => ({
  ...toDetails(details),
  variants: variants.map(({ sku, color, size, price }) => ({ sku, color, size, price })),
});

// Only what is different. An unchanged category must not be sent: when it is
// hidden, the API refuses it. An emptied text is sent as null, which removes it.
function changesBetween(before, after) {
  const changes = {};
  for (const [name, value] of Object.entries(after)) {
    if (JSON.stringify(value) === JSON.stringify(before[name])) continue;
    changes[name] = value === '' ? null : value;
  }
  return changes;
}

// Both compare with what the form opened with, not with the newest data: a value
// that someone else changed in the meantime was not touched here.
export const detailsChanges = (openedValues, values) =>
  changesBetween(toDetails(openedValues), toDetails(values));

export const variantChanges = ({ color = '', size = '', price }, values) =>
  changesBetween({ color, size, price }, values);

// The API's names for the inputs of the form: "images.2" is images.2.url here.
export const toInputName = (path) => path.replace(/^(images\.\d+)$/, '$1.url');

export const isProductInput = (name) =>
  ['title', 'description', 'categoryId'].includes(name) ||
  /^(images|attributes|variants)\.\d+\.\w+$/.test(name);
