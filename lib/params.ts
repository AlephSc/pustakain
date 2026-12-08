export type QueryParams = Record<string, string | string[] | undefined>;

export function firstParam(params: QueryParams, key: string): string {
  const value = params[key];
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export function pageNumber(params: QueryParams): number {
  const value = Number(firstParam(params, "page") || "1");
  return Number.isSafeInteger(value) && value > 0 ? value : 1;
}

/** Buang nilai kosong agar schema service memakai default, bukan string kosong. */
export function compact(values: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(values).filter((entry): entry is [string, string] => typeof entry[1] === "string" && entry[1] !== ""),
  );
}
