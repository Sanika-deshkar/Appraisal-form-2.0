/**
 * Per-tab in-memory Optimistic Locking version tracker for appraisal snapshots.
 *
 * Intentionally kept in-memory (NOT localStorage) so each browser tab remembers the
 * exact snapshot version it loaded. If another tab or device saves a newer version,
 * this tab's next save sends its older `expected_version` and receives HTTP 409 Conflict
 * instead of silently overwriting newer work.
 */

const versionMap = new Map();

function makeKey(facultyEmail, academicYear) {
  return `${String(facultyEmail || "").trim().toLowerCase()}::${String(academicYear || "").trim()}`;
}

export function getSnapshotVersion(facultyEmail, academicYear) {
  const key = makeKey(facultyEmail, academicYear);
  return versionMap.has(key) ? versionMap.get(key) : undefined;
}

export function setSnapshotVersion(facultyEmail, academicYear, version) {
  if (version === undefined || version === null) return;
  const num = Number(version);
  if (!Number.isFinite(num) || num < 1) return;
  versionMap.set(makeKey(facultyEmail, academicYear), num);
}

export function clearSnapshotVersion(facultyEmail, academicYear) {
  versionMap.delete(makeKey(facultyEmail, academicYear));
}
