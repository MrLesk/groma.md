# Relationships and flows

A relationship states that a source uses a target. A flow orders existing
relationships into one scenario a human needs to understand. A flow is
supporting scenario knowledge over C4 relationships, not another C4 element or
container.

## Derived and authored relationships

Scanners return temporary source and operation evidence. Core applies the
[shared inference rules](https://github.com/MrLesk/Groma.md/blob/main/docs/relationship-inference.md#current-inference-rule)
and writes the interactions it selects under `Derived relationships` in
the source component document. Authored rows use `Relationships` in the source
element document. Exact file endpoints let rows follow their source ownership through combine and rescan; a detached
source waits in its old document until a scan assigns it an owner. It does not store raw dependency graphs or put every used
import on the map. The rules cover concretely supplied named callbacks, and
HTTP requests whose scanners report a certain endpoint match. Ordinary calls
and unresolved wiring need your interpretation.

Author the interactions the rules cannot see, including an HTTP call whose
scanner reports no facts or whose target is uncertain. For the same file pair,
current authored text takes precedence, and editing a derived row makes it
authored. Scans refresh evidence without rewriting or verifying authored rows.
Parents summarize the same claim; an aggregate path does not
establish a runtime workflow.

A connection or a flow that does not exist yet belongs on the page of a draft:
`groma agent-instructions draft`.

## Commands

| Command | Targets |
| --- | --- |
| `groma add relation <source> <target> --description <text> --technology <text>` | two endpoints; writes one current authored row per ordered pair |
| `groma edit relation <source> <target> [--new-source <file>] [--new-target <file>] [--description <text>] [--technology <text>]` | existing endpoints, including missing files |
| `groma remove relation <source> <target>` | a link to a virtual component, or a link with a missing or unowned file. A flow that uses it prevents removal. |
| `groma add flow <title> --overview <prose> --steps <markdown-table>` | the title of a new flow; its ID is the title in kebab case |
| `groma edit <flow-id> [--title <text>] [--description <text>] [--overview <prose>] [--steps <markdown-table>] [--add-tags <tags>] [--remove-tags <tags>]` | a flow ID |
| `groma remove <flow-id>` | a flow ID |

Between components, name a component that owns code by one of its exact
repository-relative source files and a virtual component by its ID. For
example, `groma add relation src/release.ts release-approval --description
'Requests approval' --technology 'Review form'` links the file to the virtual
component's document. When either endpoint is an actor or external system,
endpoints may be element IDs.

## Missing or unowned files

A scan follows confirmed Git renames. Run `groma lint` to see any remaining
broken links. For a file without an owner, check `groma view <file>`
and scan if the file is waiting for ownership. If a file was split, check
the new implementation before choosing a replacement.

Use the original pair when you run `groma edit relation <source> <target>`
and supply `--new-source` or `--new-target` for the end that moved. When the
interaction is gone, use `groma remove relation <source> <target>`. If a flow
still needs the old step, review it with `groma view <flow-id>` first.
Leave the row for review when you cannot confirm where the work moved.

## Relationship descriptions

`--description` is a short verb phrase for what the source does with the
target, usually two to five words: `Authorizes payments`, not `Sends the card,
amount, and currency to authorize a payment`. Start with the verb. Name
one purpose, without lists. Leave out what the map already shows: the
endpoints, where they live, and the mechanism, which `--technology` names. Put
further detail in the source element's overview or a flow step's Action.
Viewers list every description of the relationships they combine into one
pair, so each must stay short.

## Flow steps

Choose the exact ordered steps the human needs to understand. Do not include
every connection a component can reach. This example assumes actor
`requester`, and components `entry` and `worker` under container `api` in
system `service`. The directed relationships `requester -> entry` and
`entry -> worker` must already exist; a flow uses those collaborations and does
not create them.

```sh
groma add flow 'Submit a request' \
  --overview 'The requester submits work; entry delegates it to the worker.' \
  --steps '| From | To | Action |
| --- | --- | --- |
| [Requester](../actors/requester.md) | [Entry](../systems/service/containers/api/components/entry.md) | Submit work |
| [Entry](../systems/service/containers/api/components/entry.md) | [Worker](../systems/service/containers/api/components/worker.md) | Process the request |'
groma view submit-a-request
```

groma.md writes `<groma-root>/flows/submit-a-request.md`. Each step stores From,
To, and Action columns and links each endpoint to its C4 Markdown document.
Type any text for an endpoint link: groma.md stores the element's title as the
text and its ID as the link title, and keeps both current.
Links resolve relative to that flow document, not the shell's working
directory, and work the same under `groma/` and `.groma/`. Table order is
execution order, and each row must match an existing directed relationship.

An endpoint link may name the element ID instead of the document path, and
groma.md stores the same link the path gives:

```sh
groma edit submit-a-request --steps '| From | To | Action |
| --- | --- | --- |
| [Requester](requester) | [Entry](entry) | Submit work |
| [Entry](entry) | [Worker](worker) | Process the request |'
```

On a combined map, prefix a mounted element's ID with its project key,
as in `storefront-web::cartdrawer`. Actors and the opened root's own
elements keep their local IDs.

The browser groups a flow under the actor that starts its first step, so this
flow appears under Requester. In that actor's details, its flows appear
directly without repeating the actor heading.

## System mappings

When several projects name the same external system, select its record once
in the superproject. Use `groma project list` for the project keys. For example,
`groma project map stripe billing::stripe` shows every external named `stripe`
as Billing's Stripe, with all its arrows. If a client uses another ID, map
that ID to the same target. Equal IDs stay independent until mapped.

For an internal system, `groma project map payments billing::payments` hides
the clients' external placeholders and their coarse arrows. Use
`groma add relation` at the superproject root for the calls between files.

These commands keep the mappings in the superproject's `relationships.md`.
Run `groma project unmap payments` to remove one. Leave each child independent.
