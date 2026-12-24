import { ApiError, errorMessage } from './api-error';

// Puts the API's field errors under their inputs and everything else on the
// form itself (errors.root). `fields` lists the inputs the form has; `rename`
// maps an API field name to an input with another name.
export function showApiError(error, { setError, fields, rename = {} }) {
  const unplaced = [];
  let placed = 0;

  for (const detail of error instanceof ApiError ? error.details : []) {
    const name = rename[detail.path] ?? detail.path;
    if (fields.includes(name)) {
      setError(name, { type: 'server', message: detail.message }, { shouldFocus: placed === 0 });
      placed += 1;
    } else {
      unplaced.push(detail.message);
    }
  }

  if (unplaced.length > 0) {
    setError('root', { type: 'server', message: unplaced.join('. ') });
  } else if (placed === 0) {
    setError('root', { type: 'server', message: errorMessage(error) });
  }
}
