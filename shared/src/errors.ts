/** Domain errors, mapped to HTTP status codes by the api-gateway error handler. */
export class ForbiddenError extends Error {} // 403: role ok, but not YOUR incident / child
export class NotFoundError extends Error {} // 404
export class ConflictError extends Error {} // 409: business rule (e.g. report not submitted yet)
export class InvalidTransitionError extends ConflictError {
  constructor(public readonly from: string, public readonly action: string) {
    super(`Invalid transition: cannot "${action}" an incident in state ${from}`);
  }
}
