import { MoneyField, TextField } from '@/components/shared/form';

// Color, size and price: the part of a variant that can change later. `prefix`
// is for a variant inside a list: "variants.0.".
export function VariantFields({ form, prefix = '' }) {
  return (
    <>
      <TextField
        form={form}
        name={`${prefix}color`}
        label="Color"
        optional
        placeholder="Red"
        autoComplete="off"
      />
      <TextField
        form={form}
        name={`${prefix}size`}
        label="Size"
        optional
        placeholder="M"
        autoComplete="off"
      />
      <MoneyField form={form} name={`${prefix}price`} label="Price" />
    </>
  );
}

export function NewVariantFields({ form, prefix = '' }) {
  return (
    <div className="grid gap-4 sm:grid-cols-6 sm:*:col-span-2 sm:*:nth-[-n+2]:col-span-3">
      <TextField
        form={form}
        name={`${prefix}sku`}
        label="SKU"
        placeholder="SNK-42-BLK"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        hint="Your own code for it. It cannot change later."
      />
      <TextField
        form={form}
        name={`${prefix}stock`}
        label="Units you have now"
        inputMode="numeric"
        placeholder="0"
        autoComplete="off"
        hint="You can also add them later."
      />
      <VariantFields form={form} prefix={prefix} />
    </div>
  );
}
