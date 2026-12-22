import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCatalog } from '../../src/validators/catalog'
import { searchProblems } from '../../src/utils/search'
import { readJson } from '../setup/data'

const { problems } = parseCatalog(readJson('src/catalog.model.json'))
const ids = (found: readonly { id: string }[]) => found.map((problem) => problem.id)

test('no words and no category returns every problem in catalog order', () => {
  assert.deepEqual(ids(searchProblems(problems, '', null)), ids(problems))
})

test('a category narrows the list', () => {
  const tires = searchProblems(problems, '', 'tires')
  assert.ok(tires.length > 0)
  assert.ok(tires.every((problem) => problem.category === 'tires'))
})

test('every word must match, in any order, in any letter case', () => {
  assert.ok(ids(searchProblems(problems, 'TIRE flat', null)).includes('flat-tire'))
  assert.deepEqual(ids(searchProblems(problems, 'flat zzzz', null)), [])
})

test('a word people use but the name does not still finds the problem', () => {
  assert.ok(ids(searchProblems(problems, 'puncture', null)).includes('flat-tire'))
  assert.ok(ids(searchProblems(problems, 'jump start', null)).includes('dead-battery'))
  assert.ok(ids(searchProblems(problems, 'deer', null)).includes('animal-strike'))
})

test('a match in the name comes before a match only in the description', () => {
  const found = ids(searchProblems(problems, 'battery', null))
  assert.ok(found.indexOf('dead-battery') < found.indexOf('failing-alternator'))
})

test('a search and a category combine, and punctuation does not break the search', () => {
  assert.deepEqual(ids(searchProblems(problems, 'battery', 'weather')), [])
  assert.ok(ids(searchProblems(problems, 'flat, tire!', null)).includes('flat-tire'))
})

// What drivers type, in their own words, with a problem that must be in the results.
const TYPED: readonly (readonly [string, string])[] = [
  ["my car won't start", 'dead-battery'],
  ['won\u2019t start', 'dead-battery'],
  ['car not starting', 'dead-battery'],
  ['battery died', 'dead-battery'],
  ['clicking noise', 'dead-battery'],
  ['flat tyre', 'flat-tire'],
  ['tyre pressure', 'low-tire-pressure'],
  ['brake failure', 'soft-brake-pedal'],
  ['squeaky brakes', 'brake-noise'],
  ['grinding noise', 'brake-noise'],
  ['the engine overheated', 'engine-overheating'],
  ['smoke from engine', 'engine-overheating'],
  ['radiator leak', 'coolant-leak'],
  ['leaking oil', 'oil-pressure-light'],
  ['car stalled', 'failing-alternator'],
  ['engine died', 'failing-alternator'],
  ['stuck in gear', 'slipping-transmission'],
  ['car shaking', 'highway-shake'],
  ['headlights not working', 'bulb-out'],
  ['wipers not working', 'wipers-dead'],
  ['ac not working', 'ac-warm'],
  ['lost key', 'locked-out'],
  ['locked out', 'locked-out'],
]

for (const [typed, problem] of TYPED) {
  test(`"${typed}" finds ${problem}`, () => {
    assert.ok(ids(searchProblems(problems, typed, null)).includes(problem))
  })
}

test('brakes that do not work show the dangerous problem first', () => {
  assert.equal(ids(searchProblems(problems, 'brakes not working', null))[0], 'soft-brake-pedal')
})

test('a short whole word comes before a longer word that starts with it', () => {
  assert.equal(ids(searchProblems(problems, 'ac', null))[0], 'ac-warm')
})

test('a word inside another word is not a match', () => {
  assert.deepEqual(ids(searchProblems(problems, 'fire', null)), [])
})

test('words that say nothing about the problem do not match everything on their own', () => {
  assert.ok(searchProblems(problems, 'not working', null).length < problems.length / 2)
})
