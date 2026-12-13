import assert from 'node:assert/strict'

import { test } from 'bun:test'

import type { WorkItem, WorkSnapshot } from '../src/types.ts'
import { createPinLayout } from '../src/viewers/web/work/pin-layout.ts'
import { elementWorkGroups, pinsOf } from '../src/work/pins.ts'
import { box, worldOf } from './helpers.ts'

const unit = { x: 0, y: 0, width: 1, height: 1 }

const pinWorld = () => worldOf([
  box('shop', 'system', unit),
  box('api', 'container', unit, { parent: 'observed:shop', code: [{ scanner: 'ts', file: 'src/api.ts' }] }),
  box('vault', 'container', unit, { parent: 'observed:shop', code: [{ scanner: 'ts', file: 'src/vault.ts' }] }),
])

function item(id: string, extra: Partial<WorkItem> = {}): WorkItem {
  return {
    id,
    title: `Work ${id}`,
    status: 'In Progress',
    assignees: ['@codex'],
    references: ['api'],
    modifiedFiles: [],
    acceptanceCriteriaCompleted: 1,
    acceptanceCriteriaCount: 3,
    updatedAt: '2026-08-30T12:00:00Z',
    ...extra,
  }
}

test.concurrent('a pin stands on the element holding the last modified file, else on the first referenced element', () => {
  const world = pinWorld()
  const pins = pinsOf([
    item('TASK-2', { references: ['api'], modifiedFiles: ['src/api.ts', 'README.md', 'src/vault.ts'] }),
    item('TASK-3', { references: ['not-an-id', 'src/vault.ts'] }),
    item('TASK-4', { references: ['nothing', 'https://example.test/src/api.ts'], modifiedFiles: ['docs/x.md'] }),
  ], world, 'Done')
  assert.deepEqual(pins.map(pin => [pin.taskId, pin.elementId]), [
    ['TASK-2', 'observed:vault'],
    ['TASK-3', 'observed:vault'],
  ])
})


test.concurrent('an element receives default, intermediate, and terminal work groups only when tasks touch it', () => {
  const world = pinWorld()
  const work: WorkSnapshot = {
    statuses: ['Ready', 'Building', 'Review', 'Shipped'],
    defaultStatus: 'Ready',
    items: [
      item('TASK-1', { status: 'Ready', references: ['src/api.ts'] }),
      item('TASK-2', { status: 'Review', modifiedFiles: ['src/api.ts'], references: [] }),
      item('TASK-3', { status: 'Shipped', references: ['api'] }),
      item('TASK-4', { status: 'Building', references: ['vault'] }),
    ],
  }

  assert.deepEqual(elementWorkGroups(work, 'observed:api', world).map(group => [
    group.stage,
    group.items.map(task => task.id),
  ]), [
    ['todo', ['TASK-1']],
    ['progress', ['TASK-2']],
    ['done', ['TASK-3']],
  ])
  assert.deepEqual(elementWorkGroups(work, 'observed:shop', world), [])
})

test.concurrent('every assignee and task pair gets one ordered pin with task progress', () => {
  const world = pinWorld()
  const pins = pinsOf([
    item('TASK-10', { assignees: ['@luna'], status: 'Done', acceptanceCriteriaCompleted: 4, acceptanceCriteriaCount: 4 }),
    item('TASK-9', { assignees: ['@codex', '@claude'] }),
  ], world, 'Done')
  assert.deepEqual(pins.map(pin => pin.key), ['@codex TASK-9', '@claude TASK-9', '@luna TASK-10'])
  assert.deepEqual(pins.map(pin => [pin.done, pin.total, pin.status, pin.terminal]), [
    [1, 3, 'In Progress', false],
    [1, 3, 'In Progress', false],
    [4, 4, 'Done', true],
  ])
})

test.concurrent('the configured default-status pin is marked as future draft work', () => {
  const world = pinWorld()
  const pins = pinsOf([
    item('TASK-12', { status: 'To Do' }),
    item('TASK-13', { status: 'In Progress' }),
    item('TASK-14', { status: 'Done' }),
  ], world, 'Done', 'To Do')
  assert.deepEqual(pins.map(pin => [pin.taskId, pin.draft]), [
    ['TASK-12', true],
    ['TASK-13', false],
    ['TASK-14', false],
  ])
})

test.concurrent('an unassigned mapped task gets one generic task pin', () => {
  const world = pinWorld()
  const pins = pinsOf([item('TASK-11', { assignees: [] })], world, 'Done')
  assert.deepEqual(pins.map(pin => [pin.key, pin.assignee, pin.taskId]), [['task TASK-11', null, 'TASK-11']])
})

test.concurrent('nearby and shared anchors leave each task label and badge selectable between the map controls', () => {
  const area = { left: 420, right: 750, top: 125, bottom: 620 }
  const place = createPinLayout(area)
  const heads = [
    { x: 537, y: 322, width: 61, height: 56 },
    { x: 549, y: 320, width: 61, height: 56 },
    { x: 537, y: 322, width: 78, height: 58 },
    { x: 427, y: 320, width: 94, height: 56 },
  ].map(({ x, y, width, height }) => {
    const { offset, rise } = place({ x, y }, { width, height })
    const center = x + offset
    const bottom = y - rise
    return { left: center - width / 2, right: center + width / 2, top: bottom - height, bottom }
  })
  for (const head of heads) {
    assert.ok(head.left >= area.left && head.right <= area.right)
    assert.ok(head.top >= area.top && head.bottom <= area.bottom)
    for (const other of heads) {
      if (other === head) continue
      assert.ok(head.right <= other.left || other.right <= head.left || head.bottom <= other.top || other.bottom <= head.top)
    }
  }
})
