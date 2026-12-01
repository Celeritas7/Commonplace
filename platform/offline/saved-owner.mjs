// Existing packs and work keep their original owner keys. Only the selector
// changes. A separate lock ID prevents an older in-flight verification in
// another tab from making its selector valid after an account boundary.
export function createSavedOwner(storage, namespace) {
  const key = "cp:u8:" + namespace + ":saved-owner";
  const lockKey = key + ":lock";
  const lockId = () => storage.getItem(lockKey);
  function read() {
    try {
      const marker = JSON.parse(storage.getItem(key));
      if (
        marker?.unlocked === true &&
        typeof marker.owner === "string" &&
        (marker.lockId ?? null) === lockId()
      )
        return marker;
    } catch {
      // A missing or unreadable selector cannot open saved study.
    }
    return null;
  }
  // The generation includes the selection, not only the lock and UUID.
  // Old markers without a selectionId remain readable.
  const stamp = () => {
    const lock = lockId(), marker = read();
    return JSON.stringify([lock, marker?.owner ?? null, marker?.selectionId ?? null]);
  };
  function lock() {
    // Shrinking the old marker can free space on a nearly full device. Try
    // both writes so either successful invalidation protects the new reader.
    try {
      storage.setItem(key, JSON.stringify({ unlocked: false }));
    } finally {
      storage.setItem(lockKey, crypto.randomUUID());
    }
  }
  function select(owner, verifiedUnder, verifiedSelection = stamp()) {
    if (lockId() !== verifiedUnder || stamp() !== verifiedSelection)
      throw Error("Account changed");
    const prior = read();
    const selectionId = prior?.owner === owner
      ? prior.selectionId ?? null
      : crypto.randomUUID();
    if (lockId() !== verifiedUnder || stamp() !== verifiedSelection)
      throw Error("Account changed");
    storage.setItem(
      key,
      JSON.stringify({ owner, unlocked: true, lockId: verifiedUnder, selectionId }),
    );
    const expected = JSON.stringify([verifiedUnder, owner, selectionId]);
    if (stamp() !== expected) throw Error("Account changed");
    return expected;
  }
  return { key, lockKey, lockId, read, stamp, lock, select };
}
