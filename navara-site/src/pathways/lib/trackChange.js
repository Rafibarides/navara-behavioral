// learner_set_track refuses track changes for members with paid or granted access (or unsynced
// billing state). The server's wording is shown verbatim; anything else gets the caller's fallback.
// Keep TRACK_CHANGE_REFUSAL identical to supabase/migrations/20261127d_learner_set_track.sql.
// Matching is tolerant on purpose: the sentence is recognised in message, details or hint
// (PostgREST/supabase-js versions differ in where they surface the exception text), so a
// refusal is never shown as a vague temporary failure.
export const TRACK_CHANGE_REFUSAL = 'Track changes affect billing for members with access. Please email info@navarabehavioralgroup.com about options.';
const MARK = 'Track changes affect billing for members with access';
export function isTrackRefusal(err) {
  if (!err) return false;
  return ['message', 'details', 'hint'].some((k) => typeof err[k] === 'string' && err[k].includes(MARK));
}
export function trackErrorMessage(err, fallback) {
  return isTrackRefusal(err) ? TRACK_CHANGE_REFUSAL : fallback;
}
