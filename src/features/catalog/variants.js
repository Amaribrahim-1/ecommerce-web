// Choosing one variant of a product by its color and size. The API gives a
// plain list of variants; either field can be missing.
//
// '' stands for "no value" as an option, null for "nothing chosen yet".
export const DIMENSIONS = ['color', 'size'];

const valueOf = (variant, dimension) => variant[dimension] ?? '';
const otherOf = (dimension) => (dimension === 'color' ? 'size' : 'color');

export const optionsOf = (variants, dimension) => [
  ...new Set(variants.map((variant) => valueOf(variant, dimension))),
];

export const findVariant = (variants, { color, size }) =>
  variants.find((item) => valueOf(item, 'color') === color && valueOf(item, 'size') === size);

// The choice lives in the URL, so it survives the trip to the login page. An
// only option is chosen already; an unknown value counts as nothing.
export function readSelection(variants, params) {
  const selection = {};
  for (const dimension of DIMENSIONS) {
    const options = optionsOf(variants, dimension);
    const wanted = params.get(dimension);
    if (options.length === 1) selection[dimension] = options[0];
    else selection[dimension] = options.includes(wanted) ? wanted : null;
  }
  const isComplete = selection.color !== null && selection.size !== null;
  if (isComplete && !findVariant(variants, selection)) selection.size = null;
  return selection;
}

// available, sold-out, or not-made: no such variant with the other choice.
export function optionState(variants, selection, dimension, value) {
  const other = otherOf(dimension);
  const candidates = variants.filter(
    (variant) =>
      valueOf(variant, dimension) === value &&
      (selection[other] === null || valueOf(variant, other) === selection[other]),
  );
  if (candidates.length === 0) return 'not-made';
  return candidates.some(({ inStock }) => inStock) ? 'available' : 'sold-out';
}

// Choosing something that does not exist with the other choice frees the other.
export function choose(variants, selection, dimension, value) {
  const next = { ...selection, [dimension]: value };
  if (optionState(variants, selection, dimension, value) === 'not-made') {
    next[otherOf(dimension)] = null;
  }
  return next;
}

// The API stores sizes and colors in lowercase: "xl", "sky blue".
export function optionLabel(dimension, value) {
  if (!value) return dimension === 'color' ? 'No color' : 'One size';
  if (dimension === 'size' && value.length <= 4) return value.toUpperCase();
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export const variantLabel = ({ color, size }) =>
  [color && optionLabel('color', color), size && `Size ${optionLabel('size', size)}`]
    .filter(Boolean)
    .join(', ');

// Colors are free text, so a dot is shown only for the names we know.
export const SWATCHES = {
  beige: '#d8ccb4',
  black: '#1c1c1c',
  blue: '#3f6fb0',
  brown: '#6f4a2f',
  burgundy: '#6d1a2d',
  coral: '#ee6a64',
  gold: '#c9a063',
  gray: '#9aa0a2',
  green: '#3f7a5a',
  grey: '#9aa0a2',
  navy: '#27306b',
  orange: '#e07b2d',
  pink: '#eba6b9',
  purple: '#6d4a8f',
  red: '#c8242b',
  'sky blue': '#8ccbdc',
  tan: '#a9673a',
  teal: '#5b9486',
  white: '#ffffff',
  yellow: '#f0cd3c',
};
