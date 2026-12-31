import { useQueryClient } from '@tanstack/react-query';
import { ArrowRightIcon, BanknoteIcon, PackageXIcon, ShoppingBagIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { EmptyState, ErrorState } from '@/components/shared/states';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useAuth } from '@/features/auth/api';
import { MAX_LINE_QUANTITY, useAddToCart, useCart } from '@/features/cart/api';
import { errorMessage } from '@/lib/api-error';
import { formatMoney } from '@/lib/format';
import { productKey, useListedProduct, useProduct } from './api';
import { productsPath } from './filters';
import { Gallery } from './gallery';
import { ProductImage } from './product-image';
import { VariantPicker } from './variant-picker';
import { DIMENSIONS, findVariant, readSelection, variantLabel } from './variants';

function priceText(variants, chosen) {
  if (chosen) return formatMoney(chosen.price);
  const prices = variants.map(({ price }) => price);
  const lowest = Math.min(...prices);
  return `${lowest === Math.max(...prices) ? '' : 'From '}${formatMoney(lowest)}`;
}

function Availability({ inStock, children }) {
  return (
    <p role="status" className="flex items-center gap-2 text-sm font-medium">
      <span
        className={`size-2.5 rounded-full ${inStock ? 'bg-ring' : 'bg-destructive'}`}
        aria-hidden="true"
      />
      {children}
    </p>
  );
}

function BuyBox({ product }) {
  const { variants, title } = product;
  const auth = useAuth();
  const { data: cart } = useCart();
  const addToCart = useAddToCart();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const [missing, setMissing] = useState(null);
  const [error, setError] = useState(null);
  const [wanted, setWanted] = useState(1);

  const selection = readSelection(variants, params);
  const chosen = findVariant(variants, selection);
  const soldOut = chosen ? !chosen.inStock : variants.every(({ inStock }) => !inStock);
  const inCart = cart?.items.find(({ variantId }) => variantId === chosen?._id)?.quantity ?? 0;
  // How many more of this one the cart can take. The stock is checked by the API.
  const room = Math.max(MAX_LINE_QUANTITY - inCart, 0);
  const quantity = Math.min(wanted, room || 1);

  const onChoose = (next) => {
    setMissing(null);
    setError(null);
    setWanted(1);
    const nextParams = new URLSearchParams(params);
    for (const dimension of DIMENSIONS) {
      if (next[dimension] === null) nextParams.delete(dimension);
      else nextParams.set(dimension, next[dimension]);
    }
    setParams(nextParams, { replace: true, preventScrollReset: true });
  };

  const onAdd = async () => {
    setError(null);
    if (!chosen) {
      const dimension = DIMENSIONS.find((item) => selection[item] === null);
      setMissing(dimension);
      document.querySelector(`#choose-${dimension} input`)?.focus();
      return;
    }
    if (auth.status === 'guest') {
      navigate('/login', {
        state: {
          from: location.pathname + location.search,
          notice: `Log in to add “${title}” to your cart. We will bring you back to it.`,
        },
      });
      return;
    }
    try {
      const { sku, size, color, price: unitPrice } = chosen;
      await addToCart.mutateAsync({
        variantId: chosen._id,
        quantity,
        // What the cart can show before the server answers.
        line: { title, slug: product.slug, image: product.images[0], sku, size, color, unitPrice },
      });
      setWanted(1);
      const name = [title, variantLabel(chosen)].filter(Boolean).join(', ');
      toast.success('Added to your cart', {
        description: quantity > 1 ? `${quantity} × ${name}` : name,
        action: { label: 'View cart', onClick: () => navigate('/cart') },
      });
    } catch (failure) {
      setError(
        failure.status === 404 ? 'This one was just taken off the shelf.' : errorMessage(failure),
      );
      // Refused: the stock on this page is probably old.
      queryClient.invalidateQueries({ queryKey: productKey(product.slug) });
    }
  };

  return (
    <div className="space-y-6">
      <p className="font-heading text-2xl font-semibold tabular-nums">
        {priceText(variants, chosen)}
      </p>
      <VariantPicker
        variants={variants}
        selection={selection}
        missing={missing}
        onChange={onChoose}
      />
      <div className="space-y-3">
        {(chosen || soldOut) && (
          <Availability inStock={!soldOut}>{soldOut ? 'Out of stock' : 'In stock'}</Availability>
        )}
        <div className="flex gap-3">
          <NativeSelect
            aria-label="Quantity"
            className="w-20 shrink-0 [&>select]:h-12"
            value={quantity}
            disabled={soldOut || room === 0}
            onChange={(event) => setWanted(Number(event.target.value))}
          >
            {Array.from({ length: room || 1 }, (_, index) => (
              <NativeSelectOption key={index + 1} value={index + 1}>
                {index + 1}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <Button
            size="lg"
            className="flex-1"
            onClick={onAdd}
            disabled={soldOut || room === 0 || addToCart.isPending}
            aria-busy={addToCart.isPending}
          >
            {addToCart.isPending ? (
              <Spinner aria-hidden="true" role={undefined} />
            ) : (
              <ShoppingBagIcon />
            )}
            Add to cart
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        {inCart > 0 && (
          <p className="text-sm text-muted-foreground">
            {`You have ${inCart} of this in your cart${room === 0 ? ', the most you can order' : ''}. `}
            <Link to="/cart" className="font-medium text-primary underline underline-offset-4">
              View cart
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

// `known` is what the list the shopper came from already said.
function ProductSkeleton({ known }) {
  return (
    <div role="status" aria-label="Loading product" className="grid gap-10 md:grid-cols-2">
      {known ? (
        <ProductImage src={known.image} alt="" className="rounded-2xl" />
      ) : (
        <Skeleton className="aspect-square rounded-2xl" />
      )}
      <div className="space-y-4">
        {known ? (
          <>
            <p className="font-heading text-3xl leading-tight font-bold tracking-tight text-balance [overflow-wrap:anywhere] sm:text-4xl">
              {known.title}
            </p>
            <p className="font-heading text-2xl font-semibold tabular-nums">
              {known.minPrice !== known.maxPrice && 'From '}
              {formatMoney(known.minPrice)}
            </p>
          </>
        ) : (
          <>
            <Skeleton className="h-9 w-4/5" />
            <Skeleton className="h-7 w-32" />
          </>
        )}
        <Skeleton className="h-11 w-3/5" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}

function ProductDetails({ product }) {
  const { title, description, images, attributes, category } = product;
  return (
    <>
      <title>{`${title} | Dukkan`}</title>
      <nav aria-label="Breadcrumb" className="mb-5 text-sm">
        <ol className="flex flex-wrap items-center gap-2 text-muted-foreground">
          <li>
            <Link to={productsPath()} className="underline-offset-4 hover:underline">
              All products
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link
              to={productsPath({ category: category.slug })}
              className="underline-offset-4 hover:underline"
            >
              {category.name}
            </Link>
          </li>
        </ol>
      </nav>
      <div className="grid items-start gap-8 md:grid-cols-2 lg:gap-14">
        <Gallery images={images} title={title} />
        <div className="space-y-6 md:sticky md:top-8">
          <h1 className="font-heading text-3xl leading-tight font-bold tracking-tight text-balance [overflow-wrap:anywhere] sm:text-4xl">
            {title}
          </h1>
          <BuyBox product={product} />
          <p className="flex gap-2.5 border-y py-4 text-sm text-muted-foreground">
            <BanknoteIcon className="size-5 shrink-0 text-primary" aria-hidden="true" />
            Cash on delivery: you pay the courier when it arrives.
          </p>
          {description && <p className="leading-relaxed whitespace-pre-line">{description}</p>}
          {attributes.length > 0 && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm">
              {attributes.map(({ name, value }, index) => (
                <div key={index} className="contents">
                  <dt className="text-muted-foreground">{name}</dt>
                  <dd className="[overflow-wrap:anywhere]">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </>
  );
}

export default function ProductPage() {
  const { slug } = useParams();
  const { data: product, error, refetch } = useProduct(slug);
  const known = useListedProduct(slug);

  let content = <ProductSkeleton known={known} />;
  // Hidden, deleted or never there: the API does not say which. Also when the
  // page was open and the product was hidden since.
  if (error?.status === 404 || error?.status === 400) {
    content = (
      <EmptyState
        icon={PackageXIcon}
        title="We do not sell this product"
        action={
          <Button asChild>
            <Link to={productsPath()}>
              See all products <ArrowRightIcon />
            </Link>
          </Button>
        }
      >
        <title>Product not found | Dukkan</title>
        It may have been taken off the shelf, or the link has a typo.
      </EmptyState>
    );
  } else if (product) {
    content = <ProductDetails key={product._id} product={product} />;
  } else if (error) {
    content = <ErrorState error={error} onRetry={refetch} />;
  }

  return <div className="mx-auto w-full max-w-6xl px-5 py-8 md:py-10">{content}</div>;
}
