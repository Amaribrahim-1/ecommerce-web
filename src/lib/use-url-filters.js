import { useNavigate, useSearchParams } from 'react-router';
import { toQuery } from './url-params';

// The filters of a list, kept in the URL of the page at `path`. `read` turns
// URLSearchParams into an object of filters with a `page`.
export function useUrlFilters(path, read) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const filters = read(params);

  // Changes a filter and goes back to page 1. It starts from the address bar,
  // not from `filters`: a second change can come before the page has rendered
  // the first one, and would undo it.
  const change = (changes) => {
    const latest = read(new URLSearchParams(window.location.search));
    const next = typeof changes === 'function' ? changes(latest) : changes;
    navigate(`${path}${toQuery({ ...latest, ...next, page: 1 })}`, { preventScrollReset: true });
  };

  return {
    filters,
    change,
    linkTo: (changes) => `${path}${toQuery({ ...filters, ...changes })}`,
  };
}
