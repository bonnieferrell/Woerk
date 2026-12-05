// Typed errors the data store throws, so callers can tell "you sent bad
// input" apart from "that record does not exist" without parsing messages.

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}
