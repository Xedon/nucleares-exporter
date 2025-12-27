import { z } from "zod";

// The API returns a nested structure with a "values" key
// Values can be strings, numbers, booleans, null, or objects (for JSON variables)
export const BatchResponseSchema = z.object({
  values: z.record(
    z.string(), // variable name
    z.union([
      z.string(),
      z.number(),
      z.boolean(),
      z.null(),
      z.record(z.unknown()),
    ]), // variable value (mixed types)
  ),
});

export type BatchResponse = z.infer<typeof BatchResponseSchema>;
