---
id: m-7
title: "The Planning Update"
---

## Description

Plan architecture on the map before it exists. A person draws parts, pastes a page or asks an agent for one. The person approves the draft, Backlog.md tasks build it, and the map shows how far it is.

A draft is one page of text. Drawing, pasting, an agent's answer, an approval and a Git diff are all that same page. An empty project can start with a draft of the whole product.

Decisions that hold for every task:

- One draft is one page under groma/drafts/. Dropping a plan deletes one file. No other architecture file changes until something is built.
- A part stays where a person puts it. Places are cells on the surface it stands on and carry no meaning: without them the plan is the same.
- The map makes room for a draft and never rearranges today's parts for it.
- A person approves a whole draft. Any later change to the plan asks again.
- Only a discovered part is drawn full: a scan found its code, and groma accept confirmed it. A drafted part is dashed. An approved one has a solid foundation. Walls rise with the ticked criteria of its task, never up to the roof.
- Drafts have no color of their own. Blue, amber and red belong to comparisons, green to the selection.
- Every drafted box is a C4 element. There are no free shapes.
- Backlog.md owns milestones, tasks and subtasks. Groma stores none of them.

Temporary flows, parts and visuals that agents show only to explain something are outside this milestone.
