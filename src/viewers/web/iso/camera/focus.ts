import type { AnnotatedArchitectureModel, WorkItem } from '../../../../types.ts'
import { touchedElements } from '../../../../work/pins.ts'
import { draftFocus } from '../../draft/focus.ts'
import { flowFocus, type WebFlowRef } from '../../flow/state.ts'
import { selectedArchitecture, type Selection } from '../../selection.ts'
import type { LayeredScene } from '../projection/separation.ts'
import { fitArchitecture, fitHighlights, zoomLimits } from './camera.ts'
import type { createCameraSession } from './session.ts'

/** What the page shows now. */
interface Shown {
  scene: LayeredScene
  world: AnnotatedArchitectureModel
  selection: Selection
  flows: readonly WebFlowRef[]
  tasks: readonly WorkItem[]
}

/** Moves the camera to what a person opens. */
export function createCameraFocus(camera: ReturnType<typeof createCameraSession>, shown: () => Shown) {
  function onArchitecture(ids: readonly string[]): void {
    const { scene, world } = shown()
    camera.focus(frame => fitArchitecture(scene, world, ids, frame))
  }

  function onActiveTasks(): void {
    const { scene, world, tasks } = shown()
    const ids = tasks.flatMap(task => touchedElements(task, world))
    camera.focus(frame => fitHighlights(scene, ids, frame, zoomLimits(camera.fitted).max))
  }

  return {
    onArchitecture,
    onActiveTasks,
    /** Only explicit navigation changes the camera. Tags change emphasis in place. */
    onSelection(): void {
      const { world, selection, flows } = shown()
      if (selection.kind === 'task') onActiveTasks()
      else if (selection.kind === 'architecture') onArchitecture(selectedArchitecture(selection))
      else if (selection.kind === 'flow') onArchitecture(flowFocus(flows, world))
      else if (selection.kind === 'draft') onArchitecture([...draftFocus(selection, world)?.lit ?? []])
      else camera.refit()
    },
  }
}
