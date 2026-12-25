import { ApiError, errorMessage } from './api-error';

// Puts the API's field errors under their inputs and everything else on the
// form itself (errors.root).
// - fields: the inputs the form has, as a list or as a test of one name;
// - rename: an API path to the name of its input, as a map or a function;
// - conflicts: [pattern, input, text] rows. A 404 or 409 has no field and no
//   code, only a sentence, so the sentence decides which input it is about.
export function showApiError(error, { setError, fields, rename = {}, conflicts = [] }) {
  const hasInput = typeof fields === 'function' ? fields : (name) => fields.includes(name);
  const nameOf = typeof rename === 'function' ? rename : (path) => rename[path] ?? path;

  if (error.status === 404 || error.status === 409) {
    const conflict = conflicts.find(([pattern]) => pattern.test(error.message));
    if (conflict) {
      const [, name, message] = conflict;
      setError(name, { type: 'server', message }, { shouldFocus: name !== 'root' });
      return;
    }
  }

  const unplaced = [];
  let placed = 0;

  for (const detail of error instanceof ApiError ? error.details : []) {
    const name = nameOf(detail.path);
    if (hasInput(name)) {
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
