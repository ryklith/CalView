// One error type for everything that can go wrong talking to the CalDAV
// server, so the UI can map `kind` to a message without knowing HTTP.
export const ErrorKind = Object.freeze({
  NETWORK: 'network', // no response at all: offline, DNS, or blocked by CORS
  UNAUTHORIZED: 'unauthorized', // 401: wrong or missing credentials
  FORBIDDEN: 'forbidden', // 403: credentials valid but not allowed
  NOT_FOUND: 'notFound', // 404/410: the item is gone
  CONFLICT: 'conflict', // 412: someone else changed the item meanwhile
  HTTP: 'http', // any other unexpected status
});

export class CalDavError extends Error {
  constructor(kind, message, status = null) {
    super(message);
    this.name = 'CalDavError';
    this.kind = kind;
    this.status = status;
  }
}

export function errorFromStatus(status, context) {
  const message = `${context}: HTTP ${status}`;
  switch (status) {
    case 401:
      return new CalDavError(ErrorKind.UNAUTHORIZED, message, status);
    case 403:
      return new CalDavError(ErrorKind.FORBIDDEN, message, status);
    case 404:
    case 410:
      return new CalDavError(ErrorKind.NOT_FOUND, message, status);
    case 412:
      return new CalDavError(ErrorKind.CONFLICT, message, status);
    default:
      return new CalDavError(ErrorKind.HTTP, message, status);
  }
}
