export const MEMO_TYPE_FILTERS = {
  DAILY_LOG_ONLY: 'memo_type == "DAILY_LOG"',
  EXCLUDE_DAILY_LOG: 'memo_type != "DAILY_LOG"',
} as const;

export const combineFilters = (...filters: Array<string | undefined>) => {
  const conditions = filters.filter((filter): filter is string => Boolean(filter && filter.trim()));
  if (conditions.length === 0) {
    return undefined;
  }
  return conditions.map((condition) => `(${condition})`).join(" && ");
};
