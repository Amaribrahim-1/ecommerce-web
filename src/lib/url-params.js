// Lists keep their filters in the URL. Anyone can edit a URL, so these read only
// what the API would accept.
export const readPage = (params) => {
  const page = params.get('page') ?? '';
  return /^[1-9]\d{0,5}$/.test(page) ? Number(page) : 1;
};

export const readId = (params, name) => {
  const id = params.get(name) ?? '';
  return /^[0-9a-f]{24}$/i.test(id) ? id : '';
};

export const readOption = (params, name, options) => {
  const value = params.get(name);
  return options.includes(value) ? value : '';
};

// "?role=admin&page=2" from the filters in use. Empty ones and page 1 are left
// out, and so is "?" when nothing remains.
export function toQuery(filters) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    if (value && !(name === 'page' && value === 1)) params.set(name, value);
  }
  const query = params.toString();
  return query && `?${query}`;
}
