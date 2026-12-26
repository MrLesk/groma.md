const instructionDirectory = `## More instructions

Run groma instructions for human guides. Run groma agent-instructions for the index of agent guides.`

export const overview = `# Overview

Groma is this repository's architecture in Git: Markdown that people and agents can read, and one C4 world that its viewers can walk. Solid boxes exist. Dashed boxes are drafts. Groma is the only writer of files in the selected groma/ or .groma/ directory.

## How it works

\`\`\`text
source code ──scan──▶ groma|.groma/*.md ──view──▶ maps
                                 ▲
                    add · draft · edit · remove
\`\`\`

## Workflow

1. groma web — scan this repo and open the browser map.
2. groma view --plain prints the saved map without scanning. Add an ID to see parts and connections or numbered flow steps. Outside an interactive terminal, groma view and groma view <id> use plain text automatically. Use groma view <id> --markdown for the full record, or groma view <path> for a file's owner and connections.
3. groma scan — scan this repo. Prints ok, a short summary and any unresolved file links. Core creates one project-named system if none is declared and preserves existing architecture boundaries. Scanners report execution-entry facts; core uses them to create application containers and complete unidentified placement without changing existing container assignments, IDs, source ownership or authored meaning. Components with no identified container appear in an Unidentified container group inside their known system. Core also derives map connections from supported interactions and their current component owners.
4. Change the architecture through Groma, not by editing its files.
   - groma add — declare an actor, an external system, a virtual component, a flow, a relation, or a group; the scanner never sees those.
   - groma draft <file> — plan what does not exist yet. A draft is one Markdown page with its new parts, changes, connections and flows. groma view <draft-id> prints it back.
   - groma edit — retitle, rename an id, update meaning, technology or tags, group scan evidence, move an empty scanned component or a container with its meaning, combine empty scan records including systems, detach files from a component, or change the project record.
   - groma add relation, groma edit relation, groma remove relation — describe a file interaction, point it to a replacement or remove an obsolete link.
   - groma remove — take away an actor, an external, a virtual component or empty boundary, a relation, a group, or a whole draft.
5. groma draft --approve <draft-id> — approve a draft as it is stored. groma accept <part-id> <file...> — once its code is written, say which files are the drafted part.
6. groma lint — list broken file links and possible duplicate logic. Check Project review on the live map to repair a link. Saved architecture stays unchanged. Exit code 1 means findings or a scanner failure; 0 means no findings in the available evidence.

## Backlog tasks

If you use Backlog.md, run \`groma plugin add backlog\` once in each project where you want tasks on the standalone map. Skip this step if setup already added Backlog.

1. Use \`groma view <file>\` to find the component that owns a source file. Check its saved description with \`groma view <id> --plain\`.
2. Link planned work with \`backlog task create "<title>" --ref <id>\` or \`backlog task edit <task-id> --add-ref <id>\`. You can also use an exact project-relative source path.
3. Open \`groma web --no-scan\`, select the element and open Tasks. To edit the task alongside the map, use Architecture in \`backlog browser\`.

In a superproject, match checkout paths in \`groma project list\` and \`backlog workspace list\`. The keys can differ. Use \`groma --in <groma-key> view <id> --plain\` and \`backlog --project <backlog-key> task view <task-id> --plain\` for the same child. For root tasks, omit \`--in\` and use \`backlog --project .\`. Store the local element ID in the task.

## Rules of engagement

- Do not edit files under the selected Groma directory by hand.
- The architecture id is the kebab-case id in Markdown. Source code is evidence.
- A scan never changes a draft. A person approves it, and groma accept says what was built.
- Every id is unique, and each part has one file. The file moves only when a move, combine, or id rename changes the part's parent or id.

${instructionDirectory}`

export const authoring = `# Authoring

Say what must be true, not how to build it. Do not specify frameworks, file layouts, or implementation detail unless a requirement forces it.

- Person or outside system: groma add actor <name> --overview <markdown> [--description <text>], groma add external <name> [--technology <text>] --overview <markdown> [--description <text>]
- Virtual component, for a responsibility no source shows: groma add component <name> --parent <container-id> --overview <prose> [--description <text>] [--technology <text>]. It stays stable without code; the web map draws it as a flat plate. Code that exists is scanned and planned software is drafted.
- Draft: groma draft <file> stores a whole page: what will be true, the new parts, the parts that change or go away, their connections and flows. groma agent-instructions draft shows the form. To change a draft, print its page with groma view <draft-id> and send it again.
- Approve a draft: groma draft --approve <draft-id>. A later change to the plan needs a new approval.
- Accept a drafted part: groma accept <part-id> <found...>, with the source files or the ids of found parts that are this part. A person or an external system needs none. Its connections stay planned until groma add relation or a scan supplies them.
- Rename a part, id unchanged: groma edit <id> --title <text>
- Rename the id of a system, container, or component: groma edit <id> --id <new-id>. Its document and the documents under it move, and relationship rows and flow steps that link them follow.
- Technology of an element: groma edit <id> --technology <text>. Pass an empty value to remove it.
- OKF tags of an element, group or flow: groma edit <id> --add-tags <a,b> --remove-tags <c>. Several element ids take the same tag changes, color and icon.
- Map color of an element or group: groma edit <id> --color <name>, one of red, orange, yellow, blue, violet, pink. Pass an empty value to remove it.
- Map icon of an element or group: groma edit <id> --icon <name>; groma edit --help lists the names. Pass an empty value to remove it.
- Current long overview: groma edit <id> --overview <markdown>. Pass an empty value to clear it.
- Optional concise description: groma edit <id> --description <text>. Pass an empty value to remove it.
- Group components of one container: groma add group <name> <ids...> creates a group record and prints its id; a name the container already uses adds the components to that group. groma edit <group-id> --title, --description, --overview, --add-tags, --remove-tags, --color or --icon changes what the group says, how it is tagged and how its zone looks, and groma remove <group-id> deletes the record and leaves its members. One component: groma edit <id> --group <group-id> or --ungroup.
- Move an empty scanned component to another container, or a container with its components to another system: groma edit <id> --parent <container-id|system-id>
- Combine empty scanned systems, containers, or components into one: groma edit <target-id> --combine <source-id...>
- Current collaboration: groma add relation <source> <target> --description <prose> --technology <text>. One authored row per ordered endpoint pair, stored in the source element document. Between components, name a component that owns code by an exact source file and a virtual component by its ID. Actor and external-system declarations may use concept IDs.
- Reword it: groma edit relation <source> <target> [--description <prose>] [--technology <text>]
- Repair a broken link in Project review or use groma edit relation <source> <target> --new-source <file> or --new-target <file>. Keep the old pair as the first two arguments. Confirmed Git renames are handled by groma scan.
- Remove a collaboration with groma remove relation <source> <target>. A link with a missing or unowned file, or a link to a virtual component can be removed when no flow uses it.
- Project record: groma edit project [--title <text>] [--description <text>] [--overview <markdown>]
- Remove an actor, an external, a virtual component, an empty system/container, or a whole draft: groma remove <id>. For scanned components, delete the source files and run their scanner first to clear the Code references. Removal still refuses while flows use the element, other parts relate to it, it contains parts, or a draft names it.

Containers need a system parent. A component's parent can be its known system when its container is unidentified. An external system has no containers. Container moves preserve authored meaning and children; component moves and combines retain their restrictions on authored prose. Combines transfer outgoing rows and document moves rebase their links. Detached source rows wait in the old document until the next scan assigns an owner. Structural edits preserve file interactions and refuse changes that break concept-addressed relationships or flows. Scans refresh the Derived relationships section from supported operation evidence and preserve authored sections. Raw dependency graphs are not persisted. Current authored text takes precedence for the same file pair; editing a derived row takes authorship. Scans never verify authored text or change drafts.

${instructionDirectory}`

export const humanInstructionGuides = [
  {
    id: 'overview',
    title: 'Overview',
    description: 'what Groma is and how it works',
    content: overview,
  },
  {
    id: 'authoring',
    title: 'Authoring',
    description: 'plan and change architecture',
    content: authoring,
  },
] as const

export function humanInstructionGuide(id: string | undefined) {
  const selected = id ?? 'overview'
  return humanInstructionGuides.find(guide => guide.id === selected)
}
