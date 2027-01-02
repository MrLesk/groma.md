# Architecture Markdown contract

groma.md stores its architecture as an application profile inside an Open
Knowledge Format (OKF) v0.3 bundle. The bundle remains ordinary Markdown:
standard OKF fields describe each concept, the nested `groma` mapping carries
groma.md-only architecture metadata, and the body explains the concept.
A superproject can also store system mappings and cross-project relationships
in a supporting Markdown record.

groma.md supports this explicit architecture profile. It does not load an
unmarked, generic OKF bundle as a groma.md project.

## Bundle and project profile

The bundle root is the `groma/` or `.groma/` directory selected by
`groma init`. groma.md resolves that choice once and every architecture command
uses the same root. In the paths below, `<groma-root>` means that selected
directory. Its reserved `index.md` declares the OKF version and lists the
directory's immediate contents. A newly initialized bundle starts with:

```markdown
---
okf_version: "0.3"
---

# Contents

- [project.md](<project.md>)
```

Groma maintains this root index from the actual Markdown filenames and
subdirectories, sorted by name. Links are relative to the bundle root; the
index does not list itself or non-Markdown files. Initialization regenerates
the listing, and document writes and removals refresh it when a top-level
entry changes. Nested documents remain behind their directory link rather
than being repeated in the root index. Other directory indexes are optional
and are not generated or overwritten.

Regenerating the root index replaces its listing and keeps its frontmatter, so
a `title`, `description`, or `license` added for the bundle stays. groma.md
loads a bundle whatever `okf_version` it declares, and a new index declares 0.3.

groma.md 1.0 and earlier declared 0.2. Running `groma init` in such a project
changes the declaration to 0.3. Interactive setup asks before making this change.
Groma 1.0 cannot open the updated bundle. Update other readers before sharing it.
The records stay as they are, because groma.md
never wrote a field that the two versions read differently. No other command
changes a declared version, and `groma init` leaves versions other than 0.2
alone.

The index is OKF navigation, not a C4 element. Ordinary Markdown readers can
browse its links; Groma's architecture model still reads concept metadata.
`<groma-root>/project.md` identifies the application profile:

```markdown
---
type: Groma Project
title: Shop
description: Architecture of the shop service
groma:
  profile: architecture
---

The shop service accepts orders and tracks fulfilment.
```

`title` is required. `description` is an optional concise standard OKF field.
The normal Markdown body is the complete project overview, starts with prose,
and has no level-one heading copied from `title`.

Any other `index.md` or `log.md` in the bundle is reserved context Markdown,
never a concept, and the scanner never gives an element one of those names.

Markdown without a `type`, such as a `README.md`, is not a concept, and files
and folders whose names start with a dot are not part of the bundle. groma.md
leaves both out of the architecture. It refuses a document that has `groma`
metadata but no `type`, because that is a groma.md record missing a required
field.

## Local updates

Local CLI and web authoring operations and scanner reconciliation use the same
project lock. `GromaFileSystem.withAccess` waits up to five seconds to take it.
With the lock held, a writer advances the project's local write revision
before changing any records.

Readers use `GromaFileSystem.withRead`. A reader checks the lock and revision
around its read. It retries if the lock is active or the revision changes.
This catches a write that starts and finishes during the read. Reading uses
only filesystem read permissions, so commands such as `groma view --plain`
work in a read-only checkout. Nested storage calls share the current operation.
The write revision lives in the Git-ignored `.groma-state/` directory, outside
the bundle index. New write entry points use the shared `writes` API in
`src/authoring.ts`.

The lock covers reading the current architecture, checking the change, and
writing its result. Each file is replaced by renaming a completed temporary
file beside it. CLI edits overwrite only the requested fields on that latest
architecture; they take no original-value option. Web forms also compare the
original values of changed fields, returning a conflict before any write when
another edit changed one of them. An already-applied value succeeds.

Lock timeout and field conflicts make no architecture changes. Domain validation
and conflict checks are independent of storage.

This protects cooperating local Groma processes. Separate clones and direct
file editors do not share this boundary. Changes across several files are not
an all-or-nothing transaction after a process crash. A killed process can leave
`<groma-root>/.groma.lock`; remove it only after confirming its operation has
stopped. There is no automatic stale-lock recovery.

## One tree

Every C4 concept that exists lives in one tree under `<groma-root>`, with the
standard top-level `status: stable`. What does not exist yet has no concept
document. It stands on the page of a [draft](#drafts).

A virtual component is an ordinary `C4 Component` with no `groma.code`. Its
overview explains a responsibility the source does not show. Nothing else marks
it. A component whose last source file went away is virtual too.

groma.md does not invent `generated`, `verified`, source provenance, or other
human trust claims.

## Files and containment

Every C4 concept uses its canonical ownership path:

```text
actors/<actor-id>.md
externals/<system-id>.md
systems/<system-id>/system.md
systems/<system-id>/containers/<container-id>/container.md
systems/<system-id>/containers/<container-id>/components/<component-id>.md
systems/<system-id>/components/<component-id>.md
```

The path makes the architecture easy to browse and says which systems are
external, but `groma.id` and `groma.parent` are authoritative for identity and
containment. Every ID is unique in the tree, also among the parts that drafts
plan, and every parent must resolve. An external system has no containers.

| Type | Parent |
| --- | --- |
| `C4 Actor` | none |
| `C4 System` | none |
| `C4 Container` | a `C4 System` under `systems/` |
| `C4 Component` | a `C4 Container`, or its internal `C4 System` when the container is unidentified |

A component stored directly under its system has incomplete placement. This is
a groma.md application-profile rule, not another C4 containment level. Its Markdown
still carries its responsibility and source links. groma.md draws these components
in one **Unidentified container** group within that system. The group is derived
for display and is never stored as a container or treated as an application
boundary. Its detail panel explains the missing container.

## Concept frontmatter

Each C4 concept has these standard top-level fields:

| Field | Required | Meaning |
| --- | --- | --- |
| `type` | yes | Exactly `C4 Actor`, `C4 System`, `C4 Container`, or `C4 Component`. |
| `title` | yes | The readable concept name. |
| `description` | no | A concise standard OKF description. |
| `tags` | no | The standard OKF list of short strings that name cross-cutting categories. Text in place of the list is one tag. |
| `status` | no | `stable`: the concept exists. A missing or empty status means the same. groma.md always writes it and refuses other values, including the OKF value `deprecated`. |

groma.md-only fields live together under `groma`:

| Field | Required | Meaning |
| --- | --- | --- |
| `id` | yes | Stable lowercase kebab-case ID, unique in the tree. |
| `parent` | for containers and components | ID of the containing system or container. |
| `technology` | no | Free text naming implementation technology, comma-separated. |
| `color` | no | One named map color: `red`, `orange`, `yellow`, `blue`, `violet`, or `pink`. |
| `icon` | no | One named map icon, such as `database`; see [Icons](#icons). |
| `code` | no | Scanner-produced source evidence. |

Architecture IDs use lowercase Unicode words separated by hyphens. Each word
starts with a letter or digit and keeps its letters, digits, and combining
marks. For example, `Студент` receives `студент` and `Вход студента` receives
`вход-студента`. Elements, parent references, drafts, and flows use this same
Groma naming rule; it does not add an OKF or C4 requirement.

There is no `kind` field. The standard `type` carries the C4 type, and the
body does not repeat `title` as a level-one heading.

groma.md owns only the fields above. It tolerates other OKF metadata and unknown
concept types inside an explicitly marked groma.md package, and preserves
unowned fields during supported edits. It remains strict about its own nested
fields, C4 containment, and relationships. This preservation makes a groma.md
package usable by OKF tooling; it is not a generic OKF import contract.

A [group](#groups) of components is stored in its own record, not in a field
of its members. `groma edit --combine`
folds unique Code references from empty scan records into one component, and
`groma edit --parent` moves an empty scanned component without changing its
identity. Scanning can also complete a component's unidentified placement: positive
execution evidence can move it from its system into an application container.
This preserves its ID, source ownership and authored meaning, and rebases incoming
and outgoing Markdown links. An existing container assignment is never replaced.

The architecture model owns IDs. groma.md assigns an ID when it adds or drafts a
part or when a scan finds a previously unknown source. A drafted part keeps its
ID once it is built. Architecture IDs live in Markdown, not application source.

Core compares the batch of unowned source files before allocating component IDs.
It starts with the file stem. Collisions add source parent directories, nearest
first, then prefix the full candidate with the ID of the containing element.
For example, repeated build files can become `vue-build` and `react-build`.
Reserved document names and the command word `relation` use the same steps.

If all readable candidates still collide, core appends the first eight
hexadecimal digits of SHA-256 of the exact repository-relative source path,
including its extension. Matching hash prefixes grow until the IDs are unique.

A new scanned component ID fits in 160 UTF-8 bytes, including its hash suffix.
This leaves room for the Markdown extension and the temporary suffix used in a local
write. If a candidate needs shortening, core keeps whole Unicode characters
from the start of its readable part. When the candidate has no source-path hash,
it appends the first eight hexadecimal digits of SHA-256 of the full candidate.

Titles keep their readable names. An already owned source keeps its stored ID
on later scans, including when another scanner reports it.

### Tags

`tags` is the OKF field for categories that cut across the hierarchy, such as a
business area, an owning team, or a quality like `legacy`. It is authored
project vocabulary. Groma never derives tags from source and scans keep them.

```markdown
---
type: C4 Container
title: Checkout API
status: stable
tags:
  - payments
  - legacy
groma:
  id: checkout-api
  parent: shop
---
```

Any OKF reader sees the two categories. Groma reads the list on actors, systems,
external systems, containers, components, groups, and flows. `groma view <id> --markdown`
shows the record's own tags. A tag adds no C4 element, parent, or relationship.
An element, group or flow has no `groma.tags` field, and there is no separate tag
catalog.

`groma edit checkout-api orders --add-tags payments --remove-tags legacy`
adds and removes tags on both elements. A single element, group, or flow ID takes
the same options. They write `tags` in that record's front matter. Each record
keeps its other tags in order, with new tags at the end. Removing the last tag clears
the field. In the web map, **Edit** opens the same Tags field
([`tagsField`](../src/viewers/web/tags/tags-field.ts)) for one element or several.
Enter, a comma, or a suggestion adds a tag to all. A partial chip
shows how many carry it. Press its name to give it to all, or × on any chip to
take it from all. **Save** applies the changes. Edits take comma-separated
names, skip blanks and add each tag once. Groma reads any OKF list of non-empty strings.

#### Focusing on tags

Open **Tags** beside the web map's view switch to find, preview or focus a tag.
Choose a row or a details chip to highlight matches. Choose **not** to exclude
a tag from the matches. The × on a bar chip clears it.
[`selectByTags`](../src/tag-selection.ts) reads each element's own tags and those
of its system, container, and group. A flow's tags also count for both ends of
each of its steps, so a focused flow tag lights those elements. A flow itself
matches on its own tags.

- **any** matches an element or flow with at least one focused tag.
- **all** requires every focused tag to match the same element or the same flow.
  For an element, the tags of the flows whose steps end at it count beside its
  own. The switch appears with two or more.
- **not** excludes elements and flows with that tag from the matches. An
  excluded flow contributes no tags to its ends, so its ends can still match
  on their own. An excluded end stays dim even when a matching flow uses it.
  With only exclusions, all other elements and flows match.
  Parents of the lit elements stay as context.

In system `shop`, the `checkout-api` container carries `payments` and its
`refunds` component carries `internal`. In the `storefront` container, `cart`
carries `payments` and `catalog` has no tags. The `storefront-basket` group carries
`store-team` and lists `cart`. The `browse-cart` flow carries `shopping` and
has one step from `catalog` to `cart`.

| Focus | Matches |
| --- | --- |
| `payments` or `internal` | `checkout-api`, all its components, and `cart`. |
| `payments` and `internal` | Only `refunds`. Its container and system stay as context. |
| `payments`, not `internal` | `checkout-api`, its components except `refunds`, and `cart`. |
| Only not `internal` | Everything except `refunds`. |
| `store-team` | Only the group member `cart` lights, along with its zone. |
| `shopping` | `browse-cart` matches. Its ends `catalog` and `cart` light, along with their route. |
| `shopping` and `payments` | Only `cart`: it carries `payments` and the step of `browse-cart` ends at it. The flow carries one of the two tags, so it does not match. |

A link carries `tag=<tag>` for each focused tag, `match=all` for **all**, and
`not=<tag>` for each exclusion. For example,
`?tag=payments&not=internal` opens the third row.

The web map keeps the full architecture visible. Matching elements and their
parent systems and containers stay bright. A group stays bright if a member
matches, and a connection stays bright if both ends match. Other elements,
groups, connections and task pins dim in place. Tags leave the hierarchy,
selection and camera unchanged. Clearing the last tag removes the dimming.

#### Exporting a subset

`groma export --include-filter <tags> --exclude-filter <tags>` uses the same
selection to decide what a static export contains. Include keeps the lit elements
and their parents, including a tagged group's members and a tagged flow's step
ends. Exclude wins over include. Excluding a group's tag leaves out the group
and its members. A group is exported when one of its members is. Excluding a flow's tag
leaves out the flow and keeps its otherwise included ends. A relationship stays
when both ends stay, and a flow with no excluded tag stays when all its steps stay.

In the same example, `--include-filter payments --exclude-filter internal` exports:

| Part | Exported |
| --- | --- |
| `checkout-api` and its other components | Yes. |
| `refunds` | No. Exclude wins, although its container is included. |
| `cart` | Yes. |
| `shop` and `storefront` | Yes, as the parents of exported parts. |
| `catalog` | No. |
| A relationship from `cart` to a component of `checkout-api` | Yes: both ends are exported. |
| A relationship from `catalog` to `cart`, or to `refunds` | No: one end is absent. |
| A flow with a step over an absent relationship | No. |

### Colors

`groma.color` gives a concept one named color so the large parts of a map can be
told apart at a glance. It is Groma presentation metadata: it adds no C4 element,
parent, or relationship, and an ordinary Markdown or OKF reader still has the
title, description, body and links.

```yaml
groma:
  id: checkout-api
  parent: shop
  color: violet
```

The document stores only the name. Every UI theme says what each name looks
like, so one authored color reads well in Light, Dark and Blueprint, and a hex
value is never stored. No name is green, because green marks selection and lit
flows. [`src/colors.ts`](../src/colors.ts) holds the list.

`groma edit <id> --color violet` sets the color of an actor, system, external
system, container, component, or group, and an empty value removes it. In the web map
the Edit form offers the same names as its Color field. Nothing is
colored automatically, a color is not inherited by what the element contains,
and scans keep it. The color on a [group](#groups) record marks its zone, and each member keeps its own color.

### Icons

`groma.icon` gives a concept one named icon that says what kind of thing it is,
so a reader finds "the database" or "the web app" on the map without reading
names. Like a color it is Groma presentation metadata: it adds no C4 element,
parent, or relationship, and an ordinary Markdown or OKF reader still has the
title, description, body and links.

```yaml
groma:
  id: order-store
  parent: shop
  icon: database
```

The document stores only the name. A name is a generic kind of part that any
architecture can have, never a vendor, a product or a programming language.

Choose the icon for the area a part is about, not for what the part does to it.
A group named Map drawing takes `map`, not `palette`; an order service takes
`order`. What a part does is read by opening it. A part that is itself a
well-known kind of thing, such as a database or a queue, takes that thing's
icon. An activity such as `search` or `sync` fits only a part whose whole area
is that activity.

The names are listed in kinds. A kind only orders the list and is not stored:

| Kind | Names |
| --- | --- |
| people | `person`, `admin`, `developer`, `agent`, `team`, `guest`, `support`, `organization`, `face` |
| clients | `browser`, `mobile`, `desktop`, `terminal`, `chip`, `camera`, `laptop`, `display`, `device`, `router`, `pointer`, `vehicle` |
| compute | `service`, `server`, `worker`, `scheduler`, `cloud`, `function`, `pipeline`, `workflow`, `crate`, `sandbox`, `cluster`, `datacenter` |
| traffic | `gateway`, `route`, `globe`, `cdn`, `network`, `balancer`, `firewall`, `dns`, `vpn` |
| data | `database`, `cache`, `storage`, `backup`, `document`, `search`, `migration`, `disk`, `warehouse`, `table`, `directory`, `registry`, `log`, `feed`, `folder`, `index`, `vector`, `calendar`, `tree`, `history`, `copy` |
| messaging | `mail`, `queue`, `stream`, `notification`, `webhook`, `broker`, `chat`, `inbox`, `broadcast` |
| security | `lock`, `key`, `identity`, `certificate`, `shield`, `fingerprint`, `vault`, `policy` |
| watching | `chart`, `gauge`, `pulse`, `dashboard`, `bug`, `eye`, `radar`, `funnel`, `trace`, `alert`, `target` |
| tooling | `settings`, `plugin`, `integration`, `api`, `tools`, `blocks`, `repository`, `package`, `board`, `code`, `checklist`, `palette`, `form`, `edit`, `power`, `release`, `sync`, `download`, `cleanup`, `timer`, `wand`, `check`, `ticket`, `blueprint`, `upload`, `link`, `tag`, `book`, `test`, `diff` |
| ai | `model`, `ai` |
| media | `image`, `video`, `play`, `location`, `audio`, `translate`, `map`, `home`, `text`, `motion` |
| commerce | `payment`, `store`, `cart`, `order`, `money`, `discount`, `delivery`, `pos`, `inventory`, `bank`, `contract` |
| shapes | `layers`, `grid`, `cube`, `star`, `flag`, `trigger`, `core` |

[`src/icons.ts`](../src/icons.ts) holds the list, and `groma edit --help`
prints it. `groma edit <id> --icon database` sets the icon of an actor, system,
external system, container, component, or group, and an empty value removes it.
In the web map the Edit form offers the same names as its Icon field, kind by
kind. No icon is assigned automatically, an icon is not inherited by what the element contains, and scans
keep it. The icon on a [group](#groups) record stands before its zone's name, and each member keeps its own icon.

The [web map](viewers/web/index.md) draws each name as one small object that
lies on the map beside the element's name. The 2D view, the hierarchy and the
details look at the object from straight above; the tilted views look at the
same object from the map's angle, where its height shows. Plain terminal
output prints the name.

### Code references

`groma.code` is a list. Each entry contains only:

| Field | Required | Meaning |
| --- | --- | --- |
| `scanner` | yes | Scanner that found the reference. |
| `file` | yes | Exact repository-relative source file. |
| `symbol` | no | Relevant symbol or entry point; omitted when the complete file is useful. |

Multiple scanners may contribute references to one element. Code references
appear in details; they are not C4 concepts or another viewer level. Later scans
may refresh supported symbols, follow unambiguous 1-to-1 Git file renames in
place across `groma.code` and stored relationships, and remove deleted source
files once their owning scanner runs, while preserving curated file membership,
unowned metadata, and authored Markdown. The exact source path has one owner across
scanners. Separate scanner contributions do not create duplicate owners. Core
compares overlapping source-unit declarations to associate explicitly related
files on a fresh scan or attach new unowned members to an existing component.
Conflicting proposals retain established ownership and report a review
diagnostic. These declarations and review messages are temporary evidence, not
stored fields or another architecture level. Core also compares overlapping
operation claims at source locations; conflicting certain providers remain scan
diagnostics and cannot establish a derived relationship. Source offsets and
those conflict details are not stored in Code references.

Raw imports, call graphs, provider alternatives, and inference inputs stay in
memory during scanning. They are not Code-reference metadata. Core saves only
selected interactions in the relationship document. Reloads and exports use
those statements without running the scanner. Runtime footprint counts come
from distinct stored file interactions and are not written into Code references.

## Markdown body

Markdown before the first level-two section (`## ...`) of a C4 concept body
forms its long groma.md `overview`, including prose, inline formatting, links,
images from `assets/`, lists, blockquotes, tables, `###` through `######`
subheadings, and fenced code blocks. The overview may be empty, which is useful
for a concept created from scan evidence. A level-two section ends the leading
overview. Uploaded images and PDFs live in `<groma-root>/assets/`, which C4
concept loading ignores.

These level-two sections are supported:

- `## Requirements` states constraints the result must satisfy.
- `## Technology` explains implementation technology in prose.

Other named sections remain authored Markdown. groma.md preserves them when it
edits overview or owned metadata.

## Element links

Relationship rows, a flow's Steps and a group's Members name elements by
ordinary Markdown links. groma.md writes each of these links in one form:

```markdown
[Release approval](release-approval.md "release-approval")
```

The text is the element's title, so an ordinary Markdown or OKF reader sees the
names the map shows. The link title is the element's ID: Markdown viewers show
it on hover, and it is the ID that commands take. groma.md reads only the link
target; the text and the title carry no meaning for it. It writes them, and
writes them again in every record that links an element when
`groma edit <id> --title` or `--id` gives that element a new title or ID.
Only a link that names a member or an end of a row is written this way. A link
in a Description or Action cell or in prose is its author's text. So is a
reference-style link, and an inline link whose text has brackets of its own.
The form lives in [`src/element-links.ts`](../src/element-links.ts).

A hand-written link may also start with `/`. groma.md then resolves it from the
bundle root, so `/actors/buyer.md` names `<groma-root>/actors/buyer.md` in every
record. Any other target resolves from the folder of its record.

## System mappings

A superproject can say which system a local external ID represents on its
combined map. Each child describes the external system it uses and can be
opened on its own. Only the superproject needs to know where the other
repositories are.

For example, `landscape/` mounts `../payments` and several clients. The clients
know Payments and Stripe as external systems. The superproject has its own
description of Stripe. Its `landscape/groma/relationships.md` can contain

```markdown
---
type: Groma Relationships
title: Relationships
---

## System mappings

| External ID | Represents |
| --- | --- |
| `payments` | [Payments](../../payments/groma/systems/payments/system.md "payments::payments") |
| `stripe` | [Stripe](externals/stripe.md "stripe") |
```

A reader can follow each link to the system's description. Groma matches the
**External ID** to every external system with that local `groma.id` on this
map. Each ID has at most one row. Different IDs can link to the same system.
Without a row, equal external IDs in different repositories stay separate.

**Represents** links to an existing C4 system in the superproject or a mounted
project. The mapping adds no C4 element or interaction.

- **Internal system.** The map shows Payments and its contents. It omits the
  clients' placeholders and their coarse arrows. Add the actual calls between
  source files under `## Relationships` in the same record.
- **External system.** The map shows the linked Stripe once. Incoming and
  outgoing arrows use that system. If both ends become the same system, the
  arrow disappears. A flow that loses a step stays off this map.

Run these commands in `landscape/` to write the two rows. A new target for an
existing ID replaces its row. `groma project unmap stripe` removes just that row.
The children's documents and stored relationship endpoints stay unchanged.
A flow can name a shared system directly. If removing or changing a mapping
would leave such a step without a relationship, Groma names the flow and
keeps the mapping. A parent map that lacks that shared relationship omits the
flow. Opening the nested project still shows it.

```sh
groma project map payments payments::payments
groma project map stripe stripe
```

## Relationships

Authored and automatically derived outgoing relationships live in the source
C4 element document. A source file uses its owning component's document.
A source named by ID uses its own document. The rows use ordinary Markdown tables and
links inside the existing OKF concept. A superproject stores its cross-project
rows in `<groma-root>/relationships.md`, alongside any [system mappings](#system-mappings).
The rows add no separate concept, C4 element, parent, or map level.

For example, a component document may contain:

```markdown
## Relationships

| Source | Target | Description | Technology |
| --- | --- | --- | --- |
| [src/checkout-client.ts](../../../../../../src/checkout-client.ts) | [src/payment-endpoint.ts](../../../../../../src/payment-endpoint.ts) | Requests payment authorization | HTTPS |
| [src/release.ts](../../../../../../src/release.ts) | [Release approval](release-approval.md "release-approval") | Requests approval | Review form |
```

An endpoint that names a source file shows the file's repository-relative path.
One that names an element is an [element link](#element-links).
An actor document stores its outgoing concept-addressed declarations in the
same table, with links relative to that actor document. Both endpoints remain
explicit even when the source file belongs to the containing component.

Code-to-code declarations require exact repository-relative source files with
known component owners. They never use internal component, container, or
system IDs as endpoints. This includes interactions without imports, such as
an HTTP client and its endpoint. An actor or external-system declaration may
use element IDs on the command line and C4 concept links in the table.
A virtual component uses its ID on the command line and
a link to its document in the table. Between components, a component that owns
code is still named by an exact file. Each ordered endpoint pair has one authored row.
`Description` states the interaction; `Technology` states its mechanism or a
required constraint. Both cells are required and non-empty. A stored row may
name a file that currently has no component owner, for example after a detach:
the row stays in its previous document and stays off the map. Once a scan gives
that file an owner, it transfers the row into the new owner document and the
relationship joins the map again. Incoming rows stay with their own source;
their target file links continue to resolve through current ownership. An empty
former owner cannot be removed while it holds these waiting rows; scan first
to place live files, or repoint or remove stale rows when the file was deleted,
then remove the empty component.

`groma add relation <source> <target> --description <text>
--technology <text>` declares a current interaction. `groma edit relation`
changes its text, and `--new-source <endpoint>` or `--new-target <endpoint>`
repoints its endpoints when a file was split or moved outside Git rename
detection. The web Edit view addresses the displayed endpoint pair.
Relationship details distinguish derived interactions from authored rows. Editing
a derived interaction creates authored text for that exact endpoint pair.

An interaction that does not exist yet is a connection on the page of a
[draft](#drafts), never a row in this table.

`groma remove relation <source> <target>` removes a row whose file endpoint is
missing on disk or has no component owner, or a row with a virtual component as
an endpoint. A flow that currently
resolves through it blocks removal. Other rows between live owned
source files stay: the next scan would derive them again.

Once a virtual component takes source files through `groma edit <id> --combine`,
it is named by a file like any component that owns code. The combine is
therefore refused while a row between components names it by its document.
Remove those rows first and add them again with a source file afterwards.
Rows of actors and external systems keep naming it by its document.

Core writes selected current interactions under `## Derived relationships`,
using the same four columns. The derived Technology cell lists contributing
scanner IDs, separated by commas. This is groma.md application-profile meaning;
ordinary Markdown readers see the source links, interaction and its attribution.
A scan replaces only rows whose contributing scanners all supplied observations.
Rows depending on absent scanners, their endpoint Code references, and authored
sections remain intact. An empty observation set writes nothing. A failed scanner does not start reconciliation. Raw
source dependencies never become rows merely because their endpoints resolve.
The current [inference rules](relationship-inference.md#current-inference-rule)
cover concretely supplied named callbacks and certain HTTP requests; other
interactions may be authored. One derived row states every selected
interaction for its file pair, with statements separated by semicolons.

A current authored row takes precedence over a derived row for the same exact
file pair. Editing a derived row takes authorship of its text. Subsequent scans
may record the underlying derived interaction again, but the map uses the
current authored statement. This is authorship precedence, not a claim that the scanner verified
the authored description.

### Ownership and map projection

In groma.md's current profile, each source file has one component owner. This is
an application constraint, not a universal OKF or C4 rule. Many other files
may use it. A scan preserves curated membership and never follows dependencies
to claim ownership. Source ownership does not establish runtime placement.

Core projects file connections through their current owners. A file linked to a
virtual component connects its owner to that component on the map. Several file
pairs become one directed component connection while retaining their exact
endpoints and individual claims. Connections inside one component add no map self-link. Regrouping preserves
the stored claims and transfers outgoing rows into the surviving source owner; the next scan omits derived interactions whose providers
now have the same owner. Moving or
combining empty components changes this projection while preserving the exact
file endpoints and claim text. Document moves rebase outgoing links.

Relationship placement uses a lookup from each endpoint to its current owner.
A scan groups stored and refreshed rows by their destination document and only
rewrites documents whose relationship claims changed. It preserves authored
rows and rows from unavailable scanners, including temporarily unowned rows.
This ownership rule and the lifecycle sections belong to the Groma application
profile; OKF supplies readable links and C4 supplies the element boundaries.

At container and system levels, an interaction keeps its original statement.
A callback across assigned containers is still a source-code callback; it does
not establish a network request or inter-process boundary. Core does not invent
transitive edges or turn aggregated paths into executable workflows.

For two-way derived interactions between components, the map points toward
the direction with more distinct supporting file pairs. Equal counts keep
both directions visible. Details retain both directions and their counts.
Authored interactions keep their declared direction. This display rule does
not change the underlying interaction claims.

An ordinary Markdown reader can follow the file and concept links and read
each authored interaction. groma.md interprets ownership, authorship, and
the relationship sections to project the map. Source inventory and inferred
placement are not proof of cohesive C4 responsibilities; curated ownership
provides those boundaries.

## Flows

A relationship may carry a derived or authored interaction. A flow supplies
the scenario meaning and order; the existence of an interaction alone does
not establish execution order. A flow uses an
explicit, ordered subset of the directed relationships. It is an OKF concept with type `Groma Flow`, stored at
`<groma-root>/flows/<id>.md`. It is not a C4 element and has no parent,
Code references, footprint, or routes of its own. A flow may carry `tags` in
its front matter.

```markdown
---
type: Groma Flow
title: Place an order
description: Record a customer's order.
groma:
  id: place-order
---

The customer submits an order. Ordering checks the payment before recording it.

## Steps

| From | To | Action |
| --- | --- | --- |
| [Customer](../actors/customer.md "customer") | [Ordering](../systems/shop/containers/api/components/ordering.md "ordering") | Submit the order |
| [Ordering](../systems/shop/containers/api/components/ordering.md "ordering") | [Payments](../systems/shop/containers/api/components/payments.md "payments") | Authorize this payment |
```

`title`, a unique stable `groma.id`, overview prose, and the Steps table are
required. `description` is optional. From and To accept normal inline or
reference-style Markdown links to C4 documents. groma.md stores an inline one
as an [element link](#element-links), whatever text was typed. When authoring
steps with `--steps`, an inline link may name the element ID instead, such as
`[Entry](entry)`, or `[Cart](storefront-web::cartdrawer)` at a superproject
root; groma.md stores the same element link. Each row must resolve exactly
one existing directed relationship in the loaded revision. Missing endpoints,
missing relationships, and ambiguous endpoint pairs are errors.

Table order is execution order. A relationship may occur more than once.
Action explains what happens in this scenario; the relationship remains the
owner of the general collaboration and technology. Core never follows other
outgoing connections to extend a flow.

`groma add flow <title> --overview <prose> --steps <markdown-table>` authors a
record. The table may include Markdown link definitions. `groma edit <flow-id>`
accepts `--title`, `--description`, `--overview`, `--steps`, `--add-tags`, and `--remove-tags`.
`groma remove <flow-id>` removes it. A referenced relationship or endpoint
cannot be removed while a flow still uses it. Live, historical, and static
viewers all read these same records.
On a live current web map, the flow pane edits the title, description, overview, and tags.

## Groups

A group names components that belong together inside one container, such as
`Map painting` or `Scan lifecycle`. People and agents create groups; scanners
never do, and scans keep them. A group is an OKF concept with type
`Groma Group`, stored at `<groma-root>/groups/<id>.md`. It is not a C4 element
and not another containment level: it never becomes a parent, owns no Code
references, and is never a relationship end. The maps draw it as a zone around
its members. A group may carry `tags`, `groma.color`, and `groma.icon` in its front matter.
Click the zone on the web map to select the group and use **Edit** in its pane on a live current map.

```markdown
---
type: Groma Group
title: Order checks
description: What runs before an order is placed.
groma:
  id: api-order-checks
---

Both checks must pass before Ordering records an order.

## Members

- [Stock](../systems/shop/containers/api/components/stock.md "stock")
- [Fraud check](../systems/shop/containers/api/components/fraud-check.md "fraud-check")
```

`title` and a unique stable `groma.id` are required. `description` and the
overview prose are optional. The Members section holds one bullet list and
nothing else, and each bullet is one [element link](#element-links) to a
component document. An ordinary Markdown or OKF reader sees a titled page that
names its members as the map does. groma.md reads the link targets as
membership and applies these rules:

| Rule | Reason |
| --- | --- |
| Every member is a component: never an actor, a system, a container, or another group. | A zone is drawn around buildings on a container. |
| All members have the same container. A component whose container is unidentified cannot be a member. | One group draws one zone. |
| At most one group lists a component. | Zones do not overlap. |

A group that breaks a rule, or links to a document that does not exist, stops
the architecture from loading with an error that names the group file. A group
without members is valid and draws no zone.

The record is the only place that stores membership; a component document says
nothing about its group. Core resolves the links
([`resolveGroups`](../src/group-model.ts)) and gives every view the groups
and, on each member, the ID of its group: a view finds a group's members among
the elements whose `group` is that ID, as it finds children by `parent`.

groma 0.7 stored a group as a name in each member's `groma.group` field.
A read builds the equivalent group records in memory
([`upgradeGroupFields`](../src/group-upgrade.ts)). Components of one container
that name the same group become members of the record `groma add group` would
create. When its ID is already taken, the record gets the first free numbered
ID, such as `api-checks-2`. A container or a component without an identified
container loses the field without a group. An architecture write saves this
conversion by writing the group records and removing the old fields. This
also lets views of old Git revisions show their groups.

`groma add group <name> <component-id...>` creates a record and prints its ID:
the container's ID followed by the kebab-case name, so two containers can each
have a group of the same name. `--description` and `--overview` add its
meaning. When the container already has a group with exactly this title, the
components join that group instead, which is how Group in the web map adds
to an existing group. `groma edit <group-id>` accepts `--title`, `--description`,
`--overview`, `--add-tags`, `--remove-tags`, `--color`, and `--icon`. `groma edit <component-id> --group <group-id>` puts a component
in an existing group and takes it out of the group it was in; `--ungroup` only
takes it out. `groma remove <group-id>` deletes the record and leaves its
members in place. `groma view <group-id> --markdown` prints the record.

Other commands keep every group loadable and its Members list current:

| Command | Effect on groups |
| --- | --- |
| `groma remove <component-id>` | The component leaves its group. |
| `groma edit <component-id> --title <text>` | The member's link shows the new title. |
| `groma edit <id> --id <new-id>` | Member links follow the renamed component or container, and a renamed member's link carries the new ID. |
| `groma edit <container-id> --parent <system-id>` | Member links follow the components that move with their container. |
| `groma edit <component-id> --parent <container-id>` | The component leaves its group, which stays in its container. |
| `groma edit <id> --combine <component-id>` | Refused while a group lists the absorbed component. |

The group commands live in [`src/group.ts`](../src/group.ts). The effects in
the table live where each command is implemented: `leavingWrites` in that file
serves removal and moves, `relinkElement` in [`src/edit.ts`](../src/edit.ts)
serves a new title or ID, and
`groupWritesForMoves` in [`src/curate.ts`](../src/curate.ts) decides between
leaving and following.

## Drafts

A draft is one page that says what to build. It is an OKF concept with type
`Draft`, stored at `<groma-root>/drafts/<draft-id>.md`. The file name is its
immutable lowercase kebab-case ID.

```markdown
---
type: Draft
title: Product reviews
status: draft
groma:
  id: product-reviews
  icons: {reviews: star}
---

Customers say what they think of a product, and the shop shows it beside the
product.

## Parts

- [API](../systems/shop/containers/api/container.md "api")
  - **Reviews** (component, TypeScript): Stores what customers say
    > A review needs a rating. The text is optional.
- [Messages](../systems/shop/containers/messages/container.md "messages"): Asks for a review the day after the delivery
- ~~[Guest book](../systems/shop/containers/web/components/guest-book.md "guest-book")~~
- **Spam check** (external system): Says whether a text is spam

## Connections

- [Web shop](../systems/shop/containers/web/components/web-shop.md "web-shop") → **Reviews** (HTTP): Sends a review and shows the stars
- **Reviews** → **Spam check** (HTTPS): Asks about every text

## Flow: Write a review

1. [Customer](../actors/customer.md "customer") → [Web shop](../systems/shop/containers/web/components/web-shop.md "web-shop"): Writes the review
2. [Web shop](../systems/shop/containers/web/components/web-shop.md "web-shop") → **Reviews**: Sends it
```

An ordinary Markdown or OKF reader sees the outcome in prose, the parts as an
indented list, the connections as sentences, and links that lead to the records
of existing parts. The lines name C4 systems, containers, components and people.
The draft itself is no C4 element and no box on the map.

groma.md interprets the lines:

| Line | Meaning |
| --- | --- |
| indented below another line | The part stands on that part: a container on a system, a component on a container or in a group, a group on a container. |
| `**Reviews** (component, TypeScript): Stores …` | A new part with its kind, then its technology, and its description. The kinds are `person`, `external system`, `system`, `container`, `component` and `group`. A quote below the line is its overview. |
| `` **Opinions** `reviews` (component) `` | A new part whose ID does not follow from its name. |
| `` **Community** `api-community` (group) `` | A new group. Its ID starts with the ID of its container and stands on its stored line, so the group keeps it when the container gets another one. |
| `[Messages](…): Asks for …` | A part that exists, and what changes about it. Without a text, the line only carries the lines below it. |
| `~~[Guest book](…)~~` | A part that exists and goes away. |
| `[Reviews](…) (built)` | A part that the draft asked for and that exists by now. |
| `~~Guest book~~ (gone)` | A part that went away. |
| `A → B (HTTP): Sends …` | A planned connection between components, people and external systems, whether or not its ends exist. |
| `## Flow: …` | A planned flow. Each step leads over a connection that exists or that the page plans. |

Any other section is part of the prose, such as open questions. A page is
refused when a line of the plan stands there, because the map would not show it.

`status` is `draft` until a person approves the page and `stable` from then on.
A change to the plan sets it back to `draft`. A page without a status waits for
approval, although OKF reads it as stable: nobody approved it.

Beside `id`, the `groma` mapping can hold `icons`, `colors` and `tags`, which
give new parts their look by ID, and `places`, which holds where a person put a
part on the map: whole cells east and south of the corner of the surface it
stands on. A component in a group counts from its group, and a system from the
corner of today's map. All people share one island and all external systems
another. While only drafted parts stand on such an island, its own place stands
under `island:actors` or `island:external`.

A place is presentation: it says nothing about the architecture, and changing it
needs no new approval. A page that is sent again without places keeps the stored
ones, except the place of a part that it gives another surface.

`groma draft` takes a whole page and stores it in the form above. It also reads
what is shorter to write: an ID as the target of a link, such as `[API](api)`,
plain names in connections, and `->` for the arrow. A page with a line it cannot
read stores nothing.

A page is read against the parts that exist ([`src/drafts/`](../src/drafts)). No
planned part is copied into the tree before it is built, scans never write a page,
and other commands only follow renamed and moved parts in its links. When a
stored page does not fit any more, for example because its container is gone, the
architecture still loads: the draft keeps its title, names the lines at fault, and
plans nothing until its page is corrected. `groma accept` writes the record of a
part that was built and turns its line into a link with `(built)`.

groma 1.0.0 stored each drafted part as its own concept document with
`status: draft` and the ID of its draft in `groma.draft`, and planned connections
under `## Draft relationships`. A read turns them into pages in memory
([`upgradeDraftFiles`](../src/drafts/upgrade.ts)). Parts and connections that
named no draft go to the page `drafted-parts`. An architecture write saves this
conversion by writing the pages and removing the old documents and rows. This
also lets views of old Git revisions show their drafts.

## Component example

```markdown
---
type: C4 Component
title: Ordering
description: Order lifecycle coordinator
status: stable
groma:
  id: ordering
  parent: commerce-api
  code:
    - scanner: typescript
      file: packages/orders/src/orders-service.ts
      symbol: OrdersService
---

Owns the lifecycle of an order from placement through completion.

## Technology

TypeScript, NestJS, and PostgreSQL.

```

The live [groma.md system](../groma/systems/groma-md/system.md) and
[project record](../groma/project.md) are a complete package example.
