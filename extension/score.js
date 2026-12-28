// X01 only. Discard ambiguous states instead of treating a blank as a zero.
const Match = (() => {
  const text = el => el?.textContent?.trim().toUpperCase() || '';
  function read(doc) {
    const variant = text(doc.querySelector('#ad-ext-game-variant'));
    if (variant && !/X01|[1-9]\d?01/.test(variant)) return null;
    const els = [...doc.querySelectorAll('.ad-ext-player-score')];
    if (els.length !== 2 || els.some(el => !/^\d{1,4}$/.test(text(el)))) return null;
    const scores = els.map(el => Number(text(el)));
    const activeEl = doc.querySelector('.ad-ext-player-active');
    const active = els.findIndex(el => activeEl?.contains(el));
    const shots = [...doc.querySelectorAll('.ad-ext-turn-throw')].map(text)
      .map(s => s.replace(/\s+/g,'')).filter(s=> s && !/^[-–—]+$/.test(s)).slice(0,3);
    const visit = text(doc.querySelector('.ad-ext-turn-points'));
    return {scores, active, shots, visit};
  }
  function event(prev, next) {
    if (!prev || !next) return '';
    const {scores, shots, active, visit} = next;
    if (scores.some((s,i) => s===0 && prev.scores[i]>0)) return 'win';
    const bust = x => /BUST|ÜBERWORFEN|BUSTED/.test(x.visit+' '+x.shots.join(' '));
    if (bust(next) && !bust(prev)) return 'bust';
    if (/^180(?:\D|$)/.test(visit) && !/^180(?:\D|$)/.test(prev.visit)) return 'max';
    if (shots.length===3 && /^26(?:\D|$)/.test(visit) &&
        (prev.shots.length<3 || prev.visit!==visit)) return 'pub';
    if (!shots.length || (shots.length<=prev.shots.length && active===prev.active)) return '';
    const last = shots.at(-1);
    if (/^(D25|DB|DBULL|BULL(SEYE)?|50)(50)?$/.test(last)) return 'bull';
    if (/^(MISS|M0|S0|OUT|0)$/.test(last)) return 'miss';
    return '';
  }
  return {read,event};
})();
if (typeof module !== 'undefined') module.exports = Match;
