import { Trash2Icon, TriangleAlertIcon } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { ProductImage } from '@/features/catalog/product-image';
import { variantLabel } from '@/features/catalog/variants';
import { errorMessage } from '@/lib/api-error';
import { formatMoney } from '@/lib/format';
import { toQuery } from '@/lib/url-params';
import { MAX_LINE_QUANTITY, useSetQuantity } from './api';
import { describeIssue, lineName } from './line-texts';

export function CartLine({ line, onRemove }) {
  const { variantId, title, slug, image, size, color, unitPrice, quantity, lineTotal } = line;
  // Back to the product, with this size and color chosen. null: it was deleted.
  const productPath = slug && `/products/${slug}${toQuery({ size, color })}`;
  const setQuantity = useSetQuantity();
  const problem = describeIssue(line);
  const name = lineName(line);

  // The line moves to the other list at once, so this component is gone: the
  // message has to be a toast, and the focus goes to the page.
  const takeWhatIsLeft = () => {
    document.getElementById('main')?.focus({ preventScroll: true });
    toast.promise(setQuantity.mutateAsync({ variantId, quantity: problem.fixQuantity }), {
      success: `${title}: quantity is now ${problem.fixQuantity}`,
      error: errorMessage,
    });
  };

  let total = formatMoney(lineTotal);
  if (problem || line.isUpdating) {
    total = (
      <span className="text-sm font-normal text-muted-foreground">
        {problem ? 'Not counted' : 'Updating…'}
      </span>
    );
  }

  return (
    <li className="py-5 first:pt-0 last:pb-0">
      <div className="flex items-start gap-4">
        {/* The title is the link for keyboards and screen readers. */}
        <ProductImage
          src={image}
          alt=""
          loading="lazy"
          className="w-16 shrink-0 rounded-lg sm:w-20"
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-medium [overflow-wrap:anywhere]">
            {productPath ? (
              <Link to={productPath} className="underline-offset-4 hover:underline">
                {title}
              </Link>
            ) : (
              (title ?? 'Removed product')
            )}
          </h3>
          <p className="text-sm text-muted-foreground">{variantLabel(line)}</p>
          {unitPrice !== null && (
            <p className="text-sm text-muted-foreground tabular-nums">
              {formatMoney(unitPrice)} each
            </p>
          )}
        </div>
        <p className="shrink-0 text-right font-medium tabular-nums">{total}</p>
      </div>

      {problem && (
        <p className="mt-3 flex gap-2 text-sm">
          <TriangleAlertIcon
            className="mt-0.5 size-4 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <span>
            <strong className="font-semibold text-destructive">{problem.title}.</strong>{' '}
            {problem.text}
          </span>
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!problem && (
          <NativeSelect
            aria-label={`Quantity of ${name}`}
            className="w-20"
            value={quantity}
            onChange={(event) =>
              setQuantity.mutate({ variantId, quantity: Number(event.target.value) })
            }
          >
            {Array.from({ length: MAX_LINE_QUANTITY }, (_, index) => (
              <NativeSelectOption key={index + 1} value={index + 1}>
                {index + 1}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
        {problem?.fixQuantity && (
          <Button size="sm" onClick={takeWhatIsLeft}>
            {`Take ${problem.fixQuantity}`}
            <span className="sr-only">{` of ${name}`}</span>
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          className={problem && !problem.fixQuantity ? '-ml-3' : undefined}
          onClick={() => onRemove(line)}
          aria-label={`Remove ${name}`}
        >
          <Trash2Icon /> Remove
        </Button>
      </div>
      {setQuantity.isError && !problem && (
        <p role="alert" className="mt-2 text-sm font-medium text-destructive">
          {errorMessage(setQuantity.error)}
        </p>
      )}
    </li>
  );
}
