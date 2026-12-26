# Planning with a draft

A draft is one Markdown page that says what to build: new parts, changes to
parts that exist, their connections and flows. groma.md draws it over the
current map with dashed lines, so a person can see the plan before anyone writes
code. The records of existing parts stay as they are, and a scan never changes
a draft.

Write a draft when the user asks for a plan, also for a project without any
code. Read the current architecture first with `groma view --plain`, and the
C4 meanings in `groma agent-instructions`.

## Commands

| Command | Result |
| --- | --- |
| `groma draft <file>` | Stores the page as `<groma-root>/drafts/<draft-id>.md` and prints its ID and the IDs of its new parts. Without a file, it reads the page from standard input. A page with the ID or the title of a stored draft replaces that draft. |
| `groma view <draft-id>` | Prints the stored page. Change it and send the whole page back with `groma draft`. |
| `groma draft --approve <draft-id>` | Records that a person approved the page as it is stored. Run it only when the user says so. |
| `groma accept <part-id> <found...>` | Says which code is a drafted part. |
| `groma remove <draft-id>` | Drops the plan. What was built from it stays. |

A page with a mistake stores nothing. The command names every line at fault
and the form that works.

## The page

```markdown
---
title: Product reviews
---

Customers say what they think of a product, and the shop shows it beside the
product.

## Parts

- [API](api)
  - **Reviews** (component, TypeScript): Stores what customers say
- [Messages](messages): Asks for a review the day after the delivery
- ~~[Guest book](guest-book)~~
- **Spam check** (external system): Says whether a text is spam

## Connections

- [Web shop](web-shop) → Reviews (HTTP): Sends a review and shows the stars
- Reviews → Spam check (HTTPS): Asks about every text

## Flow: Write a review

1. [Customer](customer) → [Web shop](web-shop): Writes the review
2. [Web shop](web-shop) → Reviews: Sends it
```

The text above `## Parts` says what will be true when the draft is built. Any
other section, such as open questions, belongs to that text, so a line of the
plan under another heading is refused. Every section is optional.

| Line | Meaning |
| --- | --- |
| `**Reviews** (component, TypeScript): Stores what customers say` | A new part: its name in bold, its kind, its technology when it matters, and one sentence about it. |
| `[Messages](messages): Asks for a review` | A part that exists, named by its ID. The text says what changes about it. Without a text, the line only carries the lines below it. |
| `~~[Guest book](guest-book)~~` | A part that exists and goes away. |
| two more spaces | The part stands on the line above: a container on a system, a component on a container or in a group, a group on a container. |
| `> More about it` below a line | A longer text about a new part, in as many lines as it needs. |
| `Reviews → Spam check (HTTPS): Asks about every text` | A connection between components, people and external systems, with its technology and what it is for. `->` works too. |

The parentheses start with the kind: `person`, `external system`, `system`,
`container`, `component` or `group`. The technology follows it. People, systems
and external systems stand at the top level. An indented line without
parentheses is a container on a system and a component on a container.

A new part gets its ID from its name, and it keeps that ID once it is built.
The ID of a group starts with the ID of its container, such as `api-community`,
and always stands on its stored line. To rename a part of a stored draft, keep
its ID behind the new name: ``**Opinions** `reviews` (component)``.

Icons, colors and tags of new parts stand in the frontmatter by part ID. Do not
write `places`: it holds where a person put a part on the map, and a page sent
again without it moves nothing.

```yaml
groma:
  icons: {reviews: star}
  tags: {reviews: [community]}
```

Describe outcomes and responsibilities, at the level the user asked for. Do
not plan frameworks or file layouts unless a requirement forces them.

## Approval

After storing a page, tell the user what it plans and how to look at it:
`groma web`, then **Drafts** above the map. The user approves the whole page
there with **Approve**, or tells you to run `groma draft --approve <draft-id>`.
A later change to the plan needs a new approval, so send changes before building
goes on.

## Building an approved draft

1. Write the code. With Backlog.md, give each task the drafted parts it
   builds: `backlog task create "<title>" --ref reviews`.
2. Say which code a drafted part is:

   ```sh
   groma accept reviews src/reviews.ts src/review-rules.ts
   ```

   The command scans first when it does not know a file yet. The drafted part
   becomes a real one with its ID, name, text and look, and its line on the
   page says `(built)`. What the scan had called these files goes away. The
   surfaces it stands on are built with it.
3. A system or container that a scan found is accepted by its ID:
   `groma accept shop-worker <found-id>`. A person or an external system needs
   no code: `groma accept spam-check`.
4. Record the real connections of people, external systems and of components
   that no scan connects with `groma add relation`. A planned connection stays
   dashed until then.
5. A part that goes away is gone when its code is deleted, scanned and removed
   with `groma remove <id>`. Its line on the page then says `(gone)`.

Until you accept it, a drafted part stays on the map beside the building that
the scan found. The first scan of an empty project puts the code on the system
that an approved draft plans. A project that had no code when groma.md was set
up has no scanner yet: `groma scanner discover` names the ones its code needs,
and `groma plugin add <package>` turns one on.
