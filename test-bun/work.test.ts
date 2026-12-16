import assert from 'node:assert/strict'
import { test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'

import { resolveProjectTree } from '../src/project-discovery.ts'
import type { WorkItem, WorkSnapshot } from '../src/types.ts'
import { readTaskDiff } from '../src/viewers/source/diff.ts'
import { initialState, reduceViewer, type ViewerState } from '../src/viewers/tui/navigation.ts'
import { projectWorld } from '../src/viewers/tui/projection.ts'
import {
  toggleShownStatus,
  initialWorkFocus,
  moveWorkFocus,
  projectWork,
  reconcileWorkFocus,
  selectedWorkId,
  workGroups,
} from '../src/viewers/tui/work/model.ts'
import { mapViewportOf, mountProjects, navigationWorld, repositoryRoot, withFixture } from './helpers.ts'

const snapshot = (items: WorkItem[] = []): WorkSnapshot => ({
  statuses: ['To Do', 'In Progress', 'Done'],
  defaultStatus: 'To Do',
  items,
})

const item = (id: string, extra: Partial<WorkItem> = {}): WorkItem => ({
  id,
  title: id,
  status: 'In Progress',
  assignees: [],
  references: [],
  modifiedFiles: [],
  acceptanceCriteriaCompleted: 0,
  acceptanceCriteriaCount: 0,
  updatedAt: '2026-08-30T12:00:00Z',
  ...extra,
})

test.concurrent('live and completed task diffs read the mounted project’s own file in a shared checkout', async () => {
  await withFixture(path.join(repositoryRoot, 'test/fixtures/workspace'), async root => {
    const git = (...args: string[]) => execFileSync('git', [
      '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', ...args,
    ], { cwd: root })
    await mountProjects(root, ['./first'])
    const tree = await resolveProjectTree(root)
    const file = 'cart.ts'
    const local = path.join(root, 'first', file)
    await writeFile(path.join(root, file), 'parent\n')
    await writeFile(local, 'before\n')
    git('init', '--quiet')
    git('add', '.')
    git('commit', '-qm', 'Initial files')
    await writeFile(local, 'after\n')

    const active = item('first:TASK-1', { projectKey: 'first', title: 'Update cart', modifiedFiles: [file] })
    const working = await readTaskDiff(root, active, snapshot([active]), tree)
    git('commit', '-qam', 'TASK-1 - Update cart')
    const done = { ...active, status: 'Done' }
    const committed = await readTaskDiff(root, done, snapshot([done]), tree)
    for (const diff of [working, committed]) {
      const [change] = diff.files
      assert.equal(change?.file, file)
      assert.equal(change.status, 'modified')
      assert.deepEqual(change.hunks[0]?.lines.map(line => line.text), ['before', 'after'])
    }
  })
})

const beforeWork = () => ({
  focus: 'architecture' as const,
  panes: { hierarchy: true, details: true },
  detailsScroll: 0,
})

test.concurrent('Work orders default, active and terminal groups while selecting an expanded active task', () => {
  const work = snapshot([
    item('TASK-TODO', { title: 'Todo', status: 'To Do' }),
    item('TASK-DONE', { title: 'Done', status: 'Done' }),
    item('TASK-ACTIVE', { title: 'Active' }),
  ])

  assert.deepEqual(workGroups(work).map(group => group.status), ['To Do', 'In Progress', 'Done'])
  const model = { ...navigationWorld(), work }
  const first = initialWorkFocus(work, beforeWork())
  assert.equal(selectedWorkId(first), 'TASK-ACTIVE')
  // Down reaches Done, whose tasks start folded.
  const header = moveWorkFocus(model, first, 1)
  assert.deepEqual(header.selection, { state: 'status', status: 'Done' })
  assert.deepEqual(moveWorkFocus(model, header, 1).selection, header.selection)
})

test.concurrent('default-status work is mapped by default while its task group stays folded', () => {
  const work = snapshot([
    item('TASK-TODO', { status: 'To Do', references: ['cleft'] }),
    item('TASK-ACTIVE', { references: ['cright'] }),
  ])
  const model = { ...navigationWorld(), work }
  const focus = initialWorkFocus(work, beforeWork())
  const projection = projectWorld(model, {
    viewport: mapViewportOf({ width: 120, height: 36 }),
    currentId: 'observed:alpha',
  })
  const map = projectWork(model, projection, focus)

  assert.deepEqual(focus.expanded, ['In Progress'])
  assert.deepEqual(focus.shown, ['To Do', 'In Progress'])
  assert.deepEqual(map.corners.map(corner => [corner.taskId, corner.stage]).sort(), [
    ['TASK-ACTIVE', 'progress'],
    ['TASK-TODO', 'todo'],
  ])
})

test.concurrent('Work projection shares modified-file and reference touch meaning with the web', () => {
  const base = navigationWorld()
  const model = {
    ...base,
    elements: base.elements.map(element => element.id === 'cleft'
      ? { ...element, code: [{ file: 'src/cleft.ts', scanner: 'fixture' }] }
      : element),
    work: snapshot([item('TASK-1', {
      title: 'Change two containers',
      assignees: ['@codex'],
      references: ['cright'],
      modifiedFiles: ['src/cleft.ts'],
    })]),
  }
  const projection = projectWorld(model, {
    viewport: mapViewportOf({ width: 120, height: 36 }),
    currentId: 'observed:alpha',
  })
  const geometry = {
    items: projection.items.map(item => [item.key, item.cellBounds]),
    routes: projection.relationships.map(route => route.cellRoute),
  }
  const work = projectWork(model, projection, {
    selection: { state: 'selected', taskId: 'TASK-1' },
    before: beforeWork(),
    shown: ['In Progress'],
  })

  const corner = (elementId: string, selected: boolean) => ({ elementId, taskId: 'TASK-1', others: 0, stage: 'progress', selected })
  assert.deepEqual(projectWork(model, projection, undefined), {
    corners: [corner('observed:cleft', false), corner('observed:cright', false)],
    touched: new Set(),
  })
  assert.deepEqual([...work.touched].sort(), ['observed:cleft', 'observed:cright'])
  assert.deepEqual(work.corners, [corner('observed:cleft', true), corner('observed:cright', true)])
  assert.deepEqual({
    items: projection.items.map(item => [item.key, item.cellBounds]),
    routes: projection.relationships.map(route => route.cellRoute),
  }, geometry)
})

test.concurrent('Work refresh preserves a valid task, initializes delayed work, and clears a removed task', () => {
  const work = snapshot([item('TASK-1', { title: 'Live' })])

  const waiting = initialWorkFocus(undefined, beforeWork())
  const selected = reconcileWorkFocus(work, waiting)!
  assert.equal(selectedWorkId(selected), 'TASK-1')
  assert.equal(reconcileWorkFocus(work, selected), selected)

  const cleared = reconcileWorkFocus(snapshot(), selected)!
  assert.equal(cleared.selection.state, 'cleared')
  assert.equal(reconcileWorkFocus(snapshot(), cleared), cleared)
})

test.concurrent('a component task stands on its collapsed container at root and on its exact component inside', () => {
  const model = { ...navigationWorld(), work: snapshot([item('TASK-DEEP', { title: 'Deep', references: ['pleft'] })]) }
  const viewport = mapViewportOf({ width: 120, height: 36 })
  const root = projectWork(model, projectWorld(model, { viewport, currentId: 'observed:alpha' }), undefined).corners
  assert.deepEqual(root.map(corner => corner.elementId), ['observed:cleft'])
  const inside = projectWork(model, projectWorld(model, { viewport, level: 'components', currentId: 'observed:pmid' }), undefined).corners
  assert.deepEqual(inside.map(corner => corner.elementId), ['observed:pleft'])
})

test.concurrent('status toggles start with the default and without the final status and flip one status without moving the map', () => {
  const work = snapshot([
    item('TASK-ACTIVE', { title: 'Active', references: ['cleft'] }),
    item('TASK-DONE', { title: 'Done', status: 'Done', references: ['cright'] }),
  ])
  const model = { ...navigationWorld(), work }
  const first = initialWorkFocus(work, beforeWork())
  assert.deepEqual(first.shown, ['To Do', 'In Progress'])
  assert.deepEqual(toggleShownStatus(first, 'Done').shown, ['To Do', 'In Progress', 'Done'])
  assert.deepEqual(toggleShownStatus(toggleShownStatus(first, 'Done'), 'Done').shown, ['To Do', 'In Progress'])

  let state = reduceViewer(model, initialState(model), 'toggle-work')
  state = reduceViewer(model, state, 'down')
  assert.deepEqual(state.work?.selection, { state: 'status', status: 'Done' })
  const folded = reduceViewer(model, state, 'enter')
  assert.deepEqual(folded.work?.shown, ['To Do', 'In Progress'])
  assert.ok(folded.work?.expanded?.includes('Done'))
  const toggled = reduceViewer(model, folded, 'toggle-selection')
  assert.deepEqual(toggled.work?.shown, ['To Do', 'In Progress', 'Done'])
  assert.deepEqual([toggled.level, toggled.currentId, toggled.work?.selection], [state.level, state.currentId, state.work?.selection])
})

test.concurrent('the component Tasks tab walks related tasks and Enter opens the record', () => {
  const model = { ...navigationWorld(), work: snapshot([item('TASK-HERE', { title: 'Here', references: ['pmid'], acceptanceCriteriaCompleted: 1, acceptanceCriteriaCount: 3 })]) }
  let state: ViewerState = { ...initialState(model), currentId: 'observed:pmid', level: 'components', focus: 'details', detailsTab: 'tasks' }
  state = reduceViewer(model, state, 'down')
  state = reduceViewer(model, state, 'down')
  assert.equal(state.actionCursor, 'TASK-HERE')
  state = reduceViewer(model, state, 'enter')
  assert.deepEqual(state.taskRecord, { id: 'TASK-HERE', row: 0 })
  assert.equal(reduceViewer(model, state, 'dismiss').taskRecord, undefined)
})
