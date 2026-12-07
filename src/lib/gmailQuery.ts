export function buildGmailQuery(
  afterEpochSeconds: number,
  includePromotionsAndSocial: boolean
): string {
  if (includePromotionsAndSocial) {
    return `in:inbox after:${afterEpochSeconds}`;
  }
  return `in:inbox -category:promotions -category:social after:${afterEpochSeconds}`;
}
