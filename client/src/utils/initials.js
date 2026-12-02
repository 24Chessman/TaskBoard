// getProjectInitials(name): the first letter or digit of the first two words of a project name, upper case.
// Punctuation, brackets and symbols are ignored (any Unicode letter or digit counts), so "Launch week (example)"
// gives "LW" and "(example) test" gives "ET". A name with no letters or digits gives "?".
export const getProjectInitials = (name) => {
  const words = String(name ?? '')
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean);
  if (words.length === 0) return '?';
  return words
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase();
};
