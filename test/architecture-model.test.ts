import assert from 'node:assert/strict'
import path from 'node:path'
import test from 'node:test'

import { buildArchitectureModel } from '../src/architecture-model.ts'
import { loadArchitecture } from '../src/architecture-reader.ts'
import { elementDocument, withRelationships, repositoryRoot } from './architecture-model-helpers.ts'

const validateRoot = path.join(repositoryRoot, 'test', 'fixtures', 'validate')

test('builds a frozen, serializable C4 graph deterministically', { concurrency: true }, async () => {
  const model = buildArchitectureModel((await loadArchitecture(validateRoot)).documents)
  const reloadedModel = buildArchitectureModel((await loadArchitecture(validateRoot)).documents)

  assert.deepEqual(model, reloadedModel)
  assert.ok(model.elements.length > 0 && model.relationships.length > 0)
  assert.ok(Object.isFrozen(model))
  assert.ok(Object.isFrozen(model.elements))
  assert.ok(Object.isFrozen(model.elements[0]))
  assert.ok(Object.isFrozen(model.relationships))
  assert.ok(Object.isFrozen(model.relationships[0]))
})

for (const { from, href } of [
  { from: 'its own folder', href: '../systems/platform/system.md#context' },
  { from: 'the bundle root', href: '/systems/platform/system.md#context' },
]) {
  test(`resolves a relationship link from ${from} to the target document stable id`, { concurrency: true }, () => {
    const source = elementDocument({
      id: 'architect',
      kind: 'actor',
      sourceFilename: 'groma/actors/architect.md',
    })
    const connected = withRelationships(source, [{
        sourceHref: 'architect.md',
        href,
        label: 'Readable platform name',
        description: 'Uses the platform',
        technology: 'Browser',
      }])
    const target = elementDocument({
      id: 'stable-platform-id',
      kind: 'system',
      sourceFilename: 'groma/systems/platform/system.md',
    })

    const model = buildArchitectureModel([target, connected])

    assert.deepEqual(model.relationships.map(row => [row.sourceId, row.targetId]), [['architect', 'stable-platform-id']])
  })
}

test('reads OKF tags from the top-level list and leaves an untagged element without the field', { concurrency: true }, () => {
  const tagged = elementDocument({
    id: 'orders',
    kind: 'system',
    sourceFilename: 'groma/systems/orders/system.md',
    tags: ['payments', 'legacy'],
  })
  const untagged = elementDocument({ id: 'buyer', kind: 'actor', sourceFilename: 'groma/actors/buyer.md' })

  const elements = buildArchitectureModel([tagged, untagged]).elements

  assert.deepEqual(elements.find(element => element.id === 'orders')!.tags, ['payments', 'legacy'])
  assert.equal('tags' in elements.find(element => element.id === 'buyer')!, false)
})

test('reads OKF fields that are empty, absent or a single value', { concurrency: true }, () => {
  const actor = (id: string, fields: { tags?: unknown; status?: unknown }) => {
    return elementDocument({ id, kind: 'actor', sourceFilename: `groma/actors/${id}.md`, ...fields })
  }

  const elements = buildArchitectureModel([
    actor('one-tag', { tags: 'late, unpaid' }),
    actor('empty-fields', { tags: '', status: '' }),
    actor('no-status', { status: null }),
  ]).elements

  const read = (id: string) => elements.find(element => element.id === id)!
  assert.deepEqual(read('one-tag').tags, ['late, unpaid'])
  assert.equal('tags' in read('empty-fields'), false)
  // OKF reads a missing status as stable, so an actor without one exists like any other.
  assert.equal(elements.length, 3)
})

test('orders equivalent unchanged trees deterministically', { concurrency: true }, () => {
  const system = elementDocument({
    id: 'z-system',
    kind: 'system',
    sourceFilename: 'groma/systems/z/system.md',
  })
  const other = elementDocument({ id: 'b-system', kind: 'system', sourceFilename: 'groma/systems/b/system.md' })
  const actor = elementDocument({
    id: 'a-actor',
    kind: 'actor',
    sourceFilename: 'groma/actors/a.md',
  })
  const connected = withRelationships(actor, [
      {
        sourceHref: 'a.md',
        href: '../systems/z/system.md',
        description: 'Second alphabetically',
        technology: 'Two',
      },
      {
        sourceHref: 'a.md',
        href: '../systems/b/system.md',
        description: 'First alphabetically',
        technology: 'One',
      },
    ])

  const first = buildArchitectureModel([system, other, connected])
  const second = buildArchitectureModel([connected, other, system])

  assert.deepEqual(first, second)
  assert.deepEqual(first.elements.map(element => element.id), ['a-actor', 'b-system', 'z-system'])
  assert.deepEqual(
    first.relationships.map(relationship => relationship.targetId),
    ['b-system', 'z-system'],
  )
})
