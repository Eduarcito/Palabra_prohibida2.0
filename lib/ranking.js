export function rankScores(scores) {
  const sorted = [...scores].sort((a, b) => Number(b.completed === 10) - Number(a.completed === 10)
    || b.wins - a.wins || a.attempts - b.attempts
    || a.nickname.localeCompare(b.nickname, 'es') || a.game_id.localeCompare(b.game_id));
  let place = 0;
  return sorted.map((score, i) => {
    if (score.completed !== 10) return { ...score, place: null };
    const prior = sorted[i - 1];
    if (!prior || prior.wins !== score.wins || prior.attempts !== score.attempts) place = i + 1;
    return { ...score, place };
  });
}
