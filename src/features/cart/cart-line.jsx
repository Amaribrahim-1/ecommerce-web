import { Trash2Icon, TriangleAlertIcon } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { ProductImage } from '@/features/catalog/product-image';
import { variantLabel } from '@/features/catalog/variants';
import { errorMessage } from '@/lib/api-error';
import { formatMoney } from '@/lib/format';
import { toQuery } from '@/lib/url-params';
import { useSetQuantity } from './api';
import { describeIssue, lineName } from './line-texts';

const MAX_QUANTITY = 10; // CART_ITEM_QUANTITY_MAX in the backend.

export function CartLine({ line, onRemove }) {
  const { variantId, title, slug, image, size, color, unitPrice, quantity, lineTotal } = line;
  // Back to the product, with this size and color chosen. null: it was deleted.
  const productPath = slug && `/products/${slug}${toQuery({ size, color })}`;
  const setQuantity = useSetQuantity();
  const problem = describeIssue(line);
  const name = lineName(line);

  const save = (next, onSuccess) =>
    setQuantity.mutate({ variantId, quantity: next }, { onSuccess });
  // The line then moves to the other list, so this component is gone: the
  // message has to be a toast, and the focus goes to the page.
  const takeWhatIsLeft = () => {
    toast.promise(
      setQuantity.mutateAsync({ variantId, quantity: problem.fixQuantity }).then(() => {
        document.getElementById('main')?.focus({ preventScroll: true });
      }),
      { success: `${title}: quantity is now ${problem.fixQuantity}`, error: errorMessage },
    );
  };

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
        <p className="shrink-0 text-right font-medium tabular-nums">
          {problem ? (
            <span className="text-sm font-normal text-muted-foreground">Not counted</span>
          ) : (
            formatMoney(lineTotal)
          )}
        </p>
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
            // Shows the wanted number while it is being saved.
            value={setQuantity.isPending ? setQuantity.variables.quantity : quantity}
            disabled={setQuantity.isPending}
            onChange={(event) => save(Number(event.target.value))}
          >
            {Array.from({ length: MAX_QUANTITY }, (_, index) => (
              <NativeSelectOption key={index + 1} value={index + 1}>
                {index + 1}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
        {problem?.fixQuantity && (
          <Button size="sm" onClick={takeWhatIsLeft} disabled={setQuantity.isPending}>
            {setQuantity.isPending && <Spinner />} {`Take ${problem.fixQuantity}`}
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
