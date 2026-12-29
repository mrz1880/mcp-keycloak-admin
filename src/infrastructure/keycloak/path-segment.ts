/**
 * Turns a name chosen by the caller into exactly one segment of an admin path.
 * Encoding alone is not enough: `fetch` resolves `.` and `..`, which
 * `encodeURIComponent` leaves as they are.
 */
export function pathSegment(name: string): string {
  if (name === "." || name === "..") {
    throw new Error(`"${name}" cannot be used in a path`);
  }
  return encodeURIComponent(name);
}
