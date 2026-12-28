import assert from 'node:assert/strict'
import { test } from 'bun:test'
import { execFileSync } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'

import { resolveProjectTree } from '../src/project-discovery.ts'
import type { WorkItem, WorkSnapshot } from '../src/types.ts'
import { readTaskDiff } from '../src/viewers/source/diff.ts'
import { initialState, reduceViewer, type ViewerState } from '../src/viewers/tui/navigation.ts'
import { litOf } from '../src/viewers/tui/navigation-lit.ts'
import { mapOf } from '../src/viewers/tui/map/map.ts'
import type { Zoom } from '../src/viewers/tui/map/zoom.ts'
import type { TerminalViewModel } from '../src/viewers/tui/model.ts'
import {
  toggleShownStatus,
  initialWorkFocus,
  moveWorkFocus,
  reconcileWorkFocus,
  selectedWorkId,
  taskMarks,
  workGroups,
  type WorkFocus,
} from '../src/viewers/tui/work/model.ts'
import { SCREEN, mountProjects, navigationWorld, repositoryRoot, withFixture } from './helpers.ts'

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

function gitIn(root: string) {
  return (...args: string[]) => execFileSync('git', [
    '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', ...args,
  ], { cwd: root, encoding: 'utf8' }).trim()
}

test.concurrent('active and completed task diffs use the mounted project’s file in a shared checkout', async () => {
  await withFixture(path.join(repositoryRoot, 'test/fixtures/workspace'), async root => {
    await mountProjects(root, ['./first'])
    const tree = await resolveProjectTree(root)
    const git = gitIn(root)
    const child = path.join(root, 'first', 'orders.ts')
    await writeFile(path.join(root, 'orders.ts'), 'parent\n')
    await writeFile(child, 'pending\n')
    git('init', '--quiet')
    git('add', 'orders.ts', 'first/orders.ts')
    git('commit', '-qm', 'Initial orders')
    await writeFile(child, 'paid\n')

    for (const status of ['In Progress', 'Done']) {
      if (status === 'Done') git('commit', '-qam', 'TASK-1 - Pay order')
      const task = item('first:TASK-1', { projectKey: 'first', title: 'Pay order', modifiedFiles: ['orders.ts'], status })
      const diff = await readTaskDiff(root, task, snapshot([task]), tree)
      const lines = diff.files[0]!.hunks.flatMap(hunk => hunk.lines)
      assert.deepEqual(lines.map(line => [line.kind, line.text]), [['removed', 'pending'], ['added', 'paid']])
    }
  })
})

test.concurrent('a task diff selects its squash commit and skips later changes with similar subjects', async () => {
  await withFixture(path.join(repositoryRoot, 'test/fixtures/source-view'), async root => {
    const git = gitIn(root)
    const file = 'src/orders.ts'
    const task = item('TASK-2', { title: 'Update orders', modifiedFiles: [file], status: 'Done' })
    git('init', '--quiet')
    git('add', file)
    git('commit', '-qm', 'Initial orders')
    git('commit', '--allow-empty', '-qm', 'TASK-2 - Update orders')
    const base = git('rev-parse', 'HEAD')
    await writeFile(path.join(root, file), 'paid\n')
    git('commit', '-qam', 'TASK-2 - Update orders (#42)')
    const revision = git('rev-parse', 'HEAD')
    git('commit', '--allow-empty', '-qm', 'TASK-2 - Update orders again (#43)')
    git('commit', '--allow-empty', '-qm', 'TASK-2 - Update orders (#later)')

    const diff = await readTaskDiff(root, task, snapshot([task]))
    assert.deepEqual(diff.source, { kind: 'commit', base, revision })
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

/** The task marks on the map at one zoom. */
function marksAt(model: TerminalViewModel, zoom: Zoom, focus?: WorkFocus) {
  return taskMarks(model, mapOf(model, zoom, SCREEN).layout, focus)
}

test.concurrent('default-status work is mapped by default while its task group stays folded', () => {
  const work = snapshot([
    item('TASK-TODO', { status: 'To Do', references: ['cleft'] }),
    item('TASK-ACTIVE', { references: ['cright'] }),
  ])
  const model = { ...navigationWorld(), work }
  const focus = initialWorkFocus(work, beforeWork())

  assert.deepEqual(focus.expanded, ['In Progress'])
  assert.deepEqual(focus.shown, ['To Do', 'In Progress'])
  assert.deepEqual(marksAt(model, 'containers', focus).map(mark => [mark.taskId, mark.stage]).sort(), [
    ['TASK-ACTIVE', 'progress'],
    ['TASK-TODO', 'todo'],
  ])
})

test.concurrent('work in progress is the mark of a place that has other tasks too', () => {
  const work = snapshot([item('TASK-TODO', { status: 'To Do', references: ['cleft'] }), item('TASK-ACTIVE', { references: ['cleft'] })])
  const marks = marksAt({ ...navigationWorld(), work }, 'containers')
  assert.deepEqual(marks.map(({ taskId, stage, others }) => [taskId, stage, others]), [['TASK-ACTIVE', 'progress', 1]])
})

test.concurrent('a task marks and lights the containers of its modified files and of its references', () => {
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
  const mark = (key: string, selected: boolean) => ({ key, taskId: 'TASK-1', others: 0, stage: 'progress' as const, selected })
  assert.deepEqual(marksAt(model, 'containers'), [mark('observed:cleft', false), mark('observed:cright', false)])

  const inWork = reduceViewer(model, initialState(model, SCREEN), 'toggle-work')
  assert.deepEqual(marksAt(model, 'containers', inWork.work), [mark('observed:cleft', true), mark('observed:cright', true)])
  assert.deepEqual([...litOf(model, inWork)!.involved], ['observed:cleft', 'observed:cright'])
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

test.concurrent('the task of a component stands on the box around it until a zoom draws the component', () => {
  const model = { ...navigationWorld(), work: snapshot([item('TASK-DEEP', { title: 'Deep', references: ['pleft'] })]) }
  const zooms: readonly Zoom[] = ['system', 'containers', 'components', 'close-up']
  assert.deepEqual(
    zooms.map(zoom => marksAt(model, zoom).map(mark => mark.key)),
    [['observed:alpha'], ['observed:cleft'], ['observed:pleft'], ['observed:pleft']],
  )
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

  let state = reduceViewer(model, initialState(model, SCREEN), 'toggle-work')
  state = reduceViewer(model, state, 'down')
  assert.deepEqual(state.work?.selection, { state: 'status', status: 'Done' })
  const folded = reduceViewer(model, state, 'enter')
  assert.deepEqual(folded.work?.shown, ['To Do', 'In Progress'])
  assert.ok(folded.work?.expanded?.includes('Done'))
  const toggled = reduceViewer(model, folded, 'toggle-selection')
  assert.deepEqual(toggled.work?.shown, ['To Do', 'In Progress', 'Done'])
  assert.deepEqual([toggled.zoom, toggled.currentId, toggled.work?.selection], [state.zoom, state.currentId, state.work?.selection])
})

test.concurrent('the component Tasks tab walks related tasks and Enter opens the record', () => {
  const model = { ...navigationWorld(), work: snapshot([item('TASK-HERE', { title: 'Here', references: ['pmid'], acceptanceCriteriaCompleted: 1, acceptanceCriteriaCount: 3 })]) }
  let state: ViewerState = { ...initialState(model, SCREEN), currentId: 'observed:pmid', zoom: 'components', focus: 'details', detailsTab: 'tasks' }
  state = reduceViewer(model, state, 'down')
  state = reduceViewer(model, state, 'down')
  assert.equal(state.actionCursor, 'TASK-HERE')
  state = reduceViewer(model, state, 'enter')
  assert.deepEqual(state.taskRecord, { id: 'TASK-HERE', row: 0 })
  assert.equal(reduceViewer(model, state, 'dismiss').taskRecord, undefined)
})
