// The one error type of the app. status 0 means no response arrived at all.
export class ApiError extends Error {
  // retryAfter: seconds to wait, on a 429 that says so.
  constructor({ status, message, details = [], retryAfter }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.retryAfter = retryAfter;
  }
}

function waitText(seconds = 15 * 60) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return minutes === 1 ? '1 minute' : `${minutes} minutes`;
}

// A sentence that is safe to show to the user, for any error.
export function errorMessage(error) {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.';
  switch (error.status) {
    case 0:
      return 'We cannot reach the store right now. Check your connection and try again.';
    case 403:
      return error.message || 'Your account is not allowed to do this.';
    case 429:
      return `Too many attempts. Please wait ${waitText(error.retryAfter)}, then try again.`;
    default:
      return error.status >= 500
        ? 'Something went wrong on our side. Please try again in a moment.'
        : error.message;
  }
}
