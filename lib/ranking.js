export function rankScores(scores) {
  const order = { won: 0, active: 1, lost: 2 };
  const sorted = [...scores].sort((a, b) => order[a.state] - order[b.state]
    || (a.state === 'won' ? a.attempts - b.attempts : 0)
    || a.nickname.localeCompare(b.nickname, 'es') || a.game_id.localeCompare(b.game_id));
  let place = 0;
  return sorted.map((score, i) => {
    if (score.state !== 'won') return { ...score, place: null };
    if (sorted[i - 1]?.attempts !== score.attempts) place = i + 1;
    return { ...score, place };
  });
}
