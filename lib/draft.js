export function saveDraft(gameId, text, pending) {
  try { sessionStorage.setItem(`palabra-draft:${gameId}`, JSON.stringify({ text, pending })); } catch { /* Optional local draft. */ }
}
export function readDraft(gameId) {
  try { return JSON.parse(sessionStorage.getItem(`palabra-draft:${gameId}`)) || {}; } catch { return {}; }
}
export function clearDraft(gameId) {
  try { sessionStorage.removeItem(`palabra-draft:${gameId}`); } catch { /* Optional local draft. */ }
}
