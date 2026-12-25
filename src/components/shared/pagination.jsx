import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';

// `toPage` gives the link of a page, so pages can be opened in a new tab.
export function Pagination({ page, totalPages, toPage }) {
  if (totalPages <= 1) return null;

  const step = (target, content) =>
    target >= 1 && target <= totalPages ? (
      <Button asChild variant="outline">
        <Link to={toPage(target)}>{content}</Link>
      </Button>
    ) : (
      <Button variant="outline" disabled>
        {content}
      </Button>
    );

  return (
    <nav aria-label="Pages" className="mt-12 flex items-center justify-center gap-4">
      {step(
        page - 1,
        <>
          <ArrowLeftIcon /> Previous
        </>,
      )}
      <p className="text-sm text-muted-foreground tabular-nums">
        Page {page} of {totalPages}
      </p>
      {step(
        page + 1,
        <>
          Next <ArrowRightIcon />
        </>,
      )}
    </nav>
  );
}
