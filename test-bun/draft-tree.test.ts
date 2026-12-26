import { expect, test } from 'bun:test'

import { writes } from '../src/authoring.ts'
import { loadAnnotatedArchitecture } from '../src/core.ts'
import type { StructuralResult } from '../src/curate.ts'
import { draftFocus } from '../src/viewers/web/draft/focus.ts'
import { fitCamera } from '../src/viewers/web/iso/camera/camera.ts'
import { draftNames } from '../src/viewers/web/iso/painting/drafts.ts'
import { projectScene } from '../src/viewers/web/iso/projection/project.ts'
import { NESTED_POSE, OVERHEAD_POSE } from '../src/viewers/web/iso/view-motion/orbit.ts'
import { draftTree, type TreePart } from '../src/viewers/web/draft/parts-tree.ts'
import { okfFixtureRoot, sheetScene, withFixture } from './helpers.ts'

test.concurrent('at Fit the names in an open draft select their own components in perspective and from above', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const parts = ['Label', 'Dispatch', 'Tracking', 'Returns']
    const { id } = await writes.draft(root, `---
title: Shipping
---

## Parts

- [Api](api)
${parts.map(name => `  - **${name}** (component)`).join('\n')}
`) as StructuralResult
    const world = await loadAnnotatedArchitecture(root)
    const focus = draftFocus({ kind: 'draft', id }, world)!
    const sheet = sheetScene(world)
    for (const pose of [NESTED_POSE, OVERHEAD_POSE]) {
      const scene = projectScene(sheet, undefined, pose)
      const camera = fitCamera(scene.bounds, { width: 480, height: 360 })
      const names = draftNames(scene, focus.lit, camera.k).filter(item => item.tag === 'text')
      const titles = names.map(name => name.children).sort()
      expect(titles).toEqual([...parts].sort())
      for (const name of names) {
        const part = world.elements.find(element => element.id === name.attributes['data-id'])
        expect(part).toMatchObject({ title: name.children })
      }
    }
  })
})

const page = `---
title: Ratings
---

## Parts

- **Spam check** (external system)
- **Editor** (person)
- [Shop](shop)
  - **Backstage** (container)
    - **Report**
  - [Api](api): Takes ratings
    - **Badges** (component): Shows what a customer earned
    - [Commerce](api-commerce)
      - [Orders](orders) (built)
      - **Discounts**

## Connections

- [Orders](orders) → Badges: Awards one
`

/** The rows of the tree from top to bottom: how deep each one stands, how many parts inside are discovered, and its text. */
function rows(parts: readonly TreePart[], depth = 0): string[] {
  return parts.flatMap(({ id, inside, note, progress }) => [
    `${'  '.repeat(depth)}${id}${progress === undefined ? '' : ` ${progress.discovered}/${progress.asked}`}${note === undefined ? '' : `: ${note}`}`,
    ...rows(inside, depth + 1),
  ])
}

test.concurrent('the tree of a draft has each part once with its text, on its surface below the only system, and an approved one counts the discovered components', async () => {
  await withFixture(okfFixtureRoot, async root => {
    const { id } = await writes.draft(root, page) as StructuralResult
    const read = async () => {
      const world = await loadAnnotatedArchitecture(root)
      return rows(draftTree(world.drafts.find(draft => draft.id === id)!, world))
    }
    expect(await read()).toEqual([
      'api: Takes ratings', '  api-commerce', '    orders', '    discounts', '  badges: Shows what a customer earned',
      'backstage', '  report', 'editor', 'spam-check',
    ])

    await writes.approve(root, { id })
    expect(await read()).toEqual([
      'api 1/3: Takes ratings', '  api-commerce 1/2', '    orders', '    discounts', '  badges: Shows what a customer earned',
      'backstage 0/1', '  report', 'editor', 'spam-check',
    ])
  })
})
