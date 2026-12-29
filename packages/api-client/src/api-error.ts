/** A refusal from the server. On its own, so a page can recognise one without the whole client. */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}
