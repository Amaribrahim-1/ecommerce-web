import { cn } from 'cn';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatMoney } from '@/lib/format';
import { usePrefetchProduct } from './api';
import { ProductImage } from './product-image';

const grid =
  'grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 lg:grid-cols-[repeat(var(--columns),minmax(0,1fr))]';

function ProductCard({ product, headingLevel: Heading }) {
  const { title, slug, image, minPrice, maxPrice, inStock } = product;
  const prefetch = usePrefetchProduct();
  return (
    <li className="group relative flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-xl">
        <ProductImage
          src={image}
          alt=""
          loading="lazy"
          className={cn(
            'transition-transform duration-300 group-hover:scale-[1.03]',
            !inStock && '*:opacity-50',
          )}
        />
        {!inStock && (
          <Badge className="absolute top-3 left-3 h-6 bg-card text-foreground">Out of stock</Badge>
        )}
      </div>
      <div>
        <Heading className="leading-snug font-medium text-pretty">
          {/* The link covers the whole card. */}
          <Link
            to={`/products/${slug}`}
            onPointerEnter={() => prefetch(slug)}
            onFocus={() => prefetch(slug)}
            className="rounded-xl outline-none group-hover:underline group-hover:underline-offset-4 after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring"
          >
            {title}
          </Link>
        </Heading>
        <p className="mt-0.5 text-muted-foreground tabular-nums">
          {minPrice !== maxPrice && 'From '}
          {formatMoney(minPrice)}
        </p>
      </div>
    </li>
  );
}

export function ProductGrid({ products, columns = 4, headingLevel = 'h2', className, ...props }) {
  return (
    <ul className={cn(grid, className)} style={{ '--columns': columns }} {...props}>
      {products.map((product) => (
        <ProductCard key={product._id} product={product} headingLevel={headingLevel} />
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count, columns = 4 }) {
  return (
    <div
      role="status"
      aria-label="Loading products"
      className={grid}
      style={{ '--columns': columns }}
    >
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="space-y-3">
          <Skeleton className="aspect-square rounded-xl" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-2/5" />
        </div>
      ))}
    </div>
  );
}
