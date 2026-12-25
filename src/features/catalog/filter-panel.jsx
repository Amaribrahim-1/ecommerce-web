import { cn } from 'cn';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { productsPath } from './filters';

function Group({ title, children }) {
  return (
    <section className="border-t py-5 first:border-t-0 first:pt-0">
      <h3 className="mb-2 font-heading font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function PriceForm({ filters, idPrefix, onChange }) {
  const onSubmit = (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const read = (name) => Number(data.get(name)) || null;
    let [minPrice, maxPrice] = [read('minPrice'), read('maxPrice')];
    if (minPrice && maxPrice && minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice];
    onChange({ minPrice, maxPrice });
  };

  const input = (name, label) => (
    <div className="min-w-0 flex-1">
      <Label htmlFor={`${idPrefix}-${name}`} className="mb-1.5 text-muted-foreground">
        {label}
      </Label>
      <Input
        id={`${idPrefix}-${name}`}
        name={name}
        type="number"
        inputMode="numeric"
        min={1}
        max={9999999}
        step={1}
        defaultValue={filters[name] ?? ''}
      />
    </div>
  );

  // The key fills the inputs again when the filter changes elsewhere, for
  // example with the back button.
  return (
    <form key={`${filters.minPrice}-${filters.maxPrice}`} onSubmit={onSubmit}>
      <div className="flex gap-2">
        {input('minPrice', 'From')}
        {input('maxPrice', 'To')}
      </div>
      <Button type="submit" variant="outline" className="mt-3 w-full">
        Set price
      </Button>
    </form>
  );
}

// Used in the sidebar and in the phone's sheet; `idPrefix` keeps the ids apart.
export function FilterPanel({ filters, categories = [], idPrefix, onChange }) {
  const categoryLink = (slug, name) => (
    <li key={slug}>
      <Link
        to={productsPath({ ...filters, category: slug, page: 1 })}
        preventScrollReset
        aria-current={filters.category === slug ? 'true' : undefined}
        className={cn(
          '-mx-2.5 flex min-h-10 items-center rounded-lg px-2.5 text-sm hover:bg-muted',
          'aria-[current]:bg-secondary aria-[current]:font-semibold aria-[current]:text-secondary-foreground',
        )}
      >
        {name}
      </Link>
    </li>
  );

  return (
    <>
      {categories.length > 0 && (
        <Group title="Category">
          <ul>
            {categoryLink('', 'All categories')}
            {categories.map(({ slug, name }) => categoryLink(slug, name))}
          </ul>
        </Group>
      )}
      <Group title="Price in EGP">
        <PriceForm filters={filters} idPrefix={idPrefix} onChange={onChange} />
      </Group>
      <Group title="Availability">
        <Label className="flex min-h-10 cursor-pointer items-center gap-2.5 font-normal">
          <input
            type="checkbox"
            className="size-5 accent-primary"
            checked={filters.inStock}
            onChange={(event) => onChange({ inStock: event.target.checked })}
          />
          In stock only
        </Label>
      </Group>
    </>
  );
}
