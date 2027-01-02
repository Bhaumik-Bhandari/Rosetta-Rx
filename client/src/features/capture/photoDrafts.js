// Unconfirmed photos and extracted lines stay in memory only.
const drafts = new Map();
export function putPhotoDraft(record, image, consentAt, isSample = false) {
  drafts.clear();
  drafts.set(record.id, { record, image, consentAt, isSample });
}
export function getPhotoDraft(id) { return drafts.get(id); }
export function removePhotoDraft(id) { drafts.delete(id); }
