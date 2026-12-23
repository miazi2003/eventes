export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function integer(
  value: unknown,
  name: string,
  minimum: number,
  maximum = 1000000,
) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < minimum ||
    value > maximum
  )
    throw new HttpError(
      400,
      `${name} must be a whole number between ${minimum} and ${maximum}`,
    );
  return value;
}
export function eventInput(body: Record<string, unknown>) {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new HttpError(400, "An event object is required");
  const result: Record<string, string | number | Date> = {};
  for (const [field, limit] of Object.entries({
    title: 150,
    description: 5000,
    category: 60,
    location: 300,
  })) {
    const value = body[field];
    if (
      typeof value !== "string" ||
      !value.trim() ||
      value.trim().length > limit
    )
      throw new HttpError(
        400,
        `${field} is required (maximum ${limit} characters)`,
      );
    result[field] = value.trim();
  }
  const date =
    typeof body.date === "string" ? new Date(body.date) : new Date(NaN);
  if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now())
    throw new HttpError(400, "Choose a future event date");
  return {
    ...result,
    date,
    priceCents: integer(body.priceCents, "Price in cents", 0, 100000000),
    capacity: integer(body.capacity, "Capacity", 1),
  };
}
