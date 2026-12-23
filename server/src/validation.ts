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
  // Omitted URLs leave existing images unchanged; an empty string clears one.
  if (body.imageUrl !== undefined) {
    if (typeof body.imageUrl !== "string" || body.imageUrl.trim().length > 2048)
      throw new HttpError(400, "Image link must be a URL of at most 2048 characters");
    const imageUrl = body.imageUrl.trim();
    if (imageUrl) {
      let url: URL;
      try {
        url = new URL(imageUrl);
      } catch {
        throw new HttpError(400, "Enter a valid HTTPS image link");
      }
      if (url.protocol !== "https:" || url.username || url.password)
        throw new HttpError(400, "Enter an HTTPS image link without login credentials");
    }
    result.imageUrl = imageUrl;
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
