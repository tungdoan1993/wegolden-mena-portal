/** Calendar date in Asia/Dubai as YYYY-MM-DD. Dubai is UTC+4 year-round. */
export function dubaiDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dubai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const pick = (type) => parts.find((part) => part.type === type).value;
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

/** True when an article date is still in the future on the Asia/Dubai calendar. */
export function isFutureDate(iso, now = new Date()) {
  return iso > dubaiDate(now);
}
