// Local text history only. No indexing, persistence, network records or contact discovery.
// Results use indices in the selected chat's current retained history (the same absolute
// index as the UI's data-message attribute), NOT persistent or protocol message IDs.
// They stay valid as messages append. Re-run search after a chat is replaced, erased or
// restored. Before jumping, verify that the row still has the returned side/time/text.
const MAX_QUERY = 256
const MAX_RESULTS = 50
const MAX_SCAN = 2048

function search (state, who, query, before = null, limit = 20) {
  if (typeof who !== 'string' || !/^[0-9a-f]{64}$/.test(who)) throw Error('Choose a chat.')
  const chats = state?.chats
  const history = chats && Object.prototype.hasOwnProperty.call(chats, who) ? chats[who]?.m : null
  if (!Array.isArray(history)) throw Error('That chat is not available.')
  if (typeof query !== 'string' || query.length > MAX_QUERY || !query.trim()) throw Error('Enter search text (up to 256 characters).')
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_RESULTS) throw Error('Invalid search result limit.')
  if (before === null) before = history.length
  if (!Number.isSafeInteger(before) || before < 0 || before > history.length) throw Error('Invalid search cursor. Search again.')

  const needle = query.trim().toLowerCase()
  const results = []
  let i = before
  // Bound both scanning work and outgoing JSON, even for long histories. Follow nextBefore
  // (exclusive index) until null, including if this page happens to contain no matches.
  const floor = Math.max(0, before - MAX_SCAN)
  while (i > floor && results.length < limit) {
    const index = --i
    const m = history[index]
    if (!m || (m.s !== 'm' && m.s !== 't') || typeof m.m !== 'string' || m.p) continue
    if (m.m.toLowerCase().includes(needle)) results.push({ index, s: m.s, t: m.t ?? null, m: m.m })
  }
  return { chat: who, results, nextBefore: i > 0 ? i : null }
}

module.exports = { search }
