import { SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { productsPath, readFilters, SEARCH_MAX } from '@/features/catalog/filters';

// A new search starts from the whole store; the list page narrows it down.
export function SearchBox({ className }) {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const current = pathname === '/products' ? readFilters(params).q : '';

  // The text follows the page (back button, removed filter), and typing wins
  // until the next change of the page.
  const [text, setText] = useState(current);
  const [seen, setSeen] = useState(current);
  if (seen !== current) {
    setSeen(current);
    setText(current);
  }

  const onSubmit = (event) => {
    event.preventDefault();
    navigate(productsPath({ q: text.trim() }));
    // To the results. It also closes the keyboard of a phone.
    document.getElementById('main')?.focus({ preventScroll: true });
  };

  return (
    <form role="search" onSubmit={onSubmit} className={className}>
      <div className="relative">
        <Input
          type="search"
          aria-label="Search products"
          placeholder="Search products"
          maxLength={SEARCH_MAX}
          enterKeyHint="search"
          autoComplete="off"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="border-transparent pr-12 text-foreground"
        />
        <Button
          type="submit"
          variant="ghost"
          size="icon"
          aria-label="Search"
          className="absolute inset-y-0.5 right-0.5 text-primary"
        >
          <SearchIcon />
        </Button>
      </div>
    </form>
  );
}
