import { cn } from 'cn';
import { choose, DIMENSIONS, optionLabel, optionsOf, optionState, SWATCHES } from './variants';

const TITLES = { color: 'Color', size: 'Size' };
const NOTES = {
  'sold-out': ' (out of stock)',
  'not-made': ' (not made with your other choice)',
};

function Option({ dimension, value, state, checked, onChange }) {
  const swatch = dimension === 'color' && SWATCHES[value];
  return (
    <label
      className={cn(
        'relative flex h-11 min-w-12 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-lg border border-input bg-card px-3.5 text-sm font-medium',
        'hover:border-primary has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground',
        'has-focus-visible:ring-3 has-focus-visible:ring-ring/60',
        state !== 'available' && 'text-muted-foreground',
        state === 'not-made' && 'border-dashed bg-transparent',
      )}
    >
      <input
        type="radio"
        name={dimension}
        value={value}
        checked={checked}
        onChange={onChange}
        className="sr-only"
      />
      {swatch && (
        <span
          className="size-4 rounded-full ring-1 ring-foreground/25"
          style={{ backgroundColor: swatch }}
          aria-hidden="true"
        />
      )}
      <span className={state === 'sold-out' ? 'line-through' : undefined}>
        {optionLabel(dimension, value)}
      </span>
      <span className="sr-only">{NOTES[state]}</span>
    </label>
  );
}

// `missing` is the dimension the shopper still has to choose, after they tried
// to add the product without it.
export function VariantPicker({ variants, selection, missing, onChange }) {
  return DIMENSIONS.map((dimension) => {
    const options = optionsOf(variants, dimension);
    const title = TITLES[dimension];

    if (options.length === 1) {
      return (
        options[0] && (
          <p key={dimension} className="text-sm">
            <span className="text-muted-foreground">{title}: </span>
            <span className="font-medium">{optionLabel(dimension, options[0])}</span>
          </p>
        )
      );
    }

    const isMissing = missing === dimension;
    return (
      <fieldset
        key={dimension}
        id={`choose-${dimension}`}
        aria-describedby={isMissing ? `choose-${dimension}-error` : undefined}
      >
        <legend className="mb-2 text-sm font-medium">{title}</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((value) => (
            <Option
              key={value}
              dimension={dimension}
              value={value}
              state={optionState(variants, selection, dimension, value)}
              checked={selection[dimension] === value}
              onChange={() => onChange(choose(variants, selection, dimension, value))}
            />
          ))}
        </div>
        {isMissing && (
          <p
            id={`choose-${dimension}-error`}
            role="alert"
            className="mt-2 text-sm font-medium text-destructive"
          >
            {`Choose a ${dimension} first.`}
          </p>
        )}
      </fieldset>
    );
  });
}
