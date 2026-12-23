// The sums Applier-2 does to find proof for one requirement. The facts are made up, the formulas and their numbers are
// the ones in its code (store/__init__.py, rerank.py and match.py) and settings (config.toml).

const RRF_K = 60;
const LOGIT_LOW = -7, LOGIT_HIGH = -1;

/** What somebody says about themselves counts for less than what they did. */
const TRUST: Record<string, number> = { claim: 0.7 };

export interface Fact {
  text: string;
  kind: 'work' | 'code' | 'pull request' | 'claim' | 'readme';
  /** How alike the requirement and the fact are: the cosine of their vectors. */
  cosine: number;
  /** BM25F. Zero when they don't share a word. */
  words: number;
  /** What the reranker says after reading both. */
  logit: number;
}

export const ASK = 'Build and test REST APIs';

export const FACTS: readonly Fact[] = [
  { text: 'README: “A template to build and test apps end to end, with REST in the name”', kind: 'readme', cosine: 0.74, words: 7.9, logit: -6.1 },
  { text: 'Claims service with 14 endpoints and contract tests', kind: 'code', cosine: 0.71, words: 2.2, logit: -1.7 },
  { text: 'Merged pull request: retries for an HTTP client', kind: 'pull request', cosine: 0.66, words: 0, logit: -3.6 },
  { text: 'Skills list: “REST APIs”', kind: 'claim', cosine: 0.69, words: 6.4, logit: -2.2 },
  { text: 'Intern: moved a nightly job behind an API', kind: 'work', cosine: 0.63, words: 3.1, logit: -2.9 },
];

/** Place in a ranking, from 1, or undefined for a fact that isn't in it. */
function places(score: (fact: Fact) => number): (number | undefined)[] {
  const order = FACTS.filter(fact => score(fact) > 0).sort((a, b) => score(b) - score(a));
  return FACTS.map(fact => order.indexOf(fact) + 1 || undefined);
}

/** Reciprocal rank fusion: only the places count, so it doesn't matter that the two scores can't be compared. */
export const fused = (...ranks: (number | undefined)[]) =>
  ranks.reduce<number>((sum, rank) => sum + (rank ? 1 / (RRF_K + rank) : 0), 0);

/** The reranker's answer as a number from 0 (no proof) to 1 (covers it). */
export const coverage = ({ logit, kind }: Pick<Fact, 'logit' | 'kind'>) =>
  Math.min(1, Math.max(0, (logit - LOGIT_LOW) / (LOGIT_HIGH - LOGIT_LOW))) * (TRUST[kind] ?? 1);

const meaning = places(fact => fact.cosine), words = places(fact => fact.words);

export const STAGES = [
  { name: 'Meaning', scores: FACTS.map(fact => fact.cosine), digits: 2 },
  { name: 'Words', scores: FACTS.map(fact => fact.words), digits: 1 },
  { name: 'Fusion', scores: FACTS.map((_, i) => fused(meaning[i], words[i])), digits: 4 },
  { name: 'Reranker', scores: FACTS.map(coverage), digits: 2 },
];
