import type { Problem } from '../@types/catalog'

/** Words that say nothing about the problem. A search may hold them without a problem having to. */
const FILLER = new Set(
  `a an the my our is are was it its i im has have and or of in on at to for from with when while
  car vehicle truck van not isnt doesnt working work noise sound broken`.split(/\s+/),
)
const ENDING = /(?:ing|ed|y|s)$/
const MIN_STEM = 4

const words = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/['\u2019]/g, '')
    .replace(/\btyre/g, 'tire')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)

/** "squeaky" and "squeaking" both look for "squeak". A short word is kept whole, so "gas" does not become "ga". */
const stem = (word: string): string => {
  const cut = word.replace(ENDING, '')
  return cut.length >= MIN_STEM ? cut : word
}

/** A word is found at the start of a word in the text, so a half-typed word matches but "fire" does not match "misfire". */
const holds = (text: readonly string[], word: string): boolean => text.some((candidate) => candidate.startsWith(stem(word)))

/**
 * Problems that match every word of the search and the chosen category. Filler words such as "my car" need not match, but a
 * problem that does match them comes first. Then come whole words ("ac" before "accident"), then name matches, with the
 * catalog's own order kept inside each group. With no search words the category alone decides.
 */
export function searchProblems(problems: readonly Problem[], query: string, category: string | null): Problem[] {
  const wanted = words(query)
  const inCategory = category ? problems.filter((problem) => problem.category === category) : [...problems]
  if (wanted.length === 0) return inCategory
  const telling = wanted.filter((word) => !FILLER.has(word))
  const required = telling.length > 0 ? telling : wanted
  return inCategory
    .flatMap((problem) => {
      const name = words(problem.name)
      const all = [...name, ...words(problem.summary), ...problem.keywords.flatMap(words)]
      if (!required.every((word) => holds(all, word))) return []
      const tiers = [
        wanted.every((word) => holds(all, word)),
        required.every((word) => all.includes(word)),
        required.every((word) => holds(name, word)),
      ]
      const rank = tiers.reduce((sum, met) => sum * 2 + (met ? 0 : 1), 0)
      return [{ problem, rank }]
    })
    .sort((a, b) => a.rank - b.rank)
    .map((match) => match.problem)
}
