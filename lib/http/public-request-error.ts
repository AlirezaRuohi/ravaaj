/** Only explicitly safe domain messages may be returned to the client. */
export class PublicRequestError extends Error {
  constructor(message: string, public code = "INVALID_INPUT", public httpStatus = 400) {
    super(message);
    this.name = "PublicRequestError";
  }
}
