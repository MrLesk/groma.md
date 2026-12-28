import { expect, test } from 'bun:test'

import { writes } from '../src/authoring.ts'
import { loadAnnotatedArchitecture } from '../src/core.ts'
import type { StructuralResult } from '../src/curate.ts'
import { draftTree, type TreePart } from '../src/viewers/web/draft/parts-tree.ts'
import { okfFixtureRoot, withFixture } from './helpers.ts'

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
