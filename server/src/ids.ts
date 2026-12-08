// Turns an id from the URL or the request, like "5", into the number 5.
// Anything that isn't a positive whole number (like "abc" or "-1") becomes 0,
// which matches no row, so the route answers "not found" instead of crashing.
export function readId(value: unknown) {
  const id = Number(value);
  if (Number.isInteger(id) && id > 0 && id <= 2147483647) {
    return id;
  }
  return 0;
}
