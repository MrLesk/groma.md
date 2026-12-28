import type { PluginSettings } from '../../plugins/settings-model.ts'
import type { ProjectProfile } from '../../project-profile.ts'
import type { Placement } from '../../sheet/types.ts'
import type { AnnotatedArchitectureModel, WorkSnapshot } from '../../types.ts'
import type { GitRevision } from '../../history/revisions.ts'

/**
 * Architecture meaning plus where Core places it on the shared sheet, used as input to the terminal layout. The routes
 * of that sheet are left out: the terminal finds its own, and finding both would hold up every key after a scan.
 */
export interface TerminalViewModel extends AnnotatedArchitectureModel {
  pluginSettings?: PluginSettings
  sheet: Placement
  /** groma/project.md, shown read-only under p. */
  project?: ProjectProfile
  work?: WorkSnapshot
  /** The read-only commit currently shown; absent for the live working tree. */
  revision?: GitRevision
}
