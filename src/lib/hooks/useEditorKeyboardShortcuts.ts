import { useEffect } from 'react'
import { useEditorStore } from '@/lib/store/editorStore'

// Shared between single-page mode (Canvas.tsx) and continuous-scroll mode
// (ContinuousCanvas.tsx) - reads editorStore.canvas fresh on every keypress
// rather than a locally-owned ref, so in continuous-scroll mode this always
// acts on whichever page canvas is currently focused (see
// designStore.focusPageCanvas), without either caller needing its own copy
// of this logic.
export function useEditorKeyboardShortcuts() {
  useEffect(() => {
    const isTypingTarget = (canvas: ReturnType<typeof useEditorStore.getState>['canvas']): boolean => {
      const active = document.activeElement
      if (active) {
        const tag = active.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA') return true
        if ((active as HTMLElement).isContentEditable) return true
      }
      // A Textbox in edit mode swallows Backspace as text deletion, not
      // object deletion - isEditing is the v7 signal for that (verified
      // against IText/ITextBehavior in node_modules/fabric).
      const activeObject = canvas?.getActiveObject() as unknown as { isEditing?: boolean } | undefined
      return !!activeObject?.isEditing
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      const store = useEditorStore.getState()
      const canvas = store.canvas
      if (!canvas) return
      if (isTypingTarget(canvas)) return

      const meta = e.metaKey || e.ctrlKey
      const key = e.key.toLowerCase()

      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault()
        store.deleteSelected()
        return
      }

      if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        const step = e.shiftKey ? 10 : 1
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
        store.nudgeSelected(dx, dy)
        return
      }

      if (meta && key === 'z') {
        e.preventDefault()
        if (e.shiftKey) {
          store.redo()
        } else {
          store.undo()
        }
        return
      }

      if (meta && key === 'y') {
        e.preventDefault()
        store.redo()
        return
      }

      if (meta && key === 'c') {
        store.copySelected()
        return
      }

      if (meta && key === 'v') {
        store.pasteClipboard()
        return
      }

      if (meta && key === 'd') {
        e.preventDefault()
        store.duplicateSelected()
        return
      }

      if (meta && key === 'g') {
        e.preventDefault()
        if (e.shiftKey) {
          store.ungroupSelected()
        } else {
          store.groupSelected()
        }
        return
      }

      if (e.key === 'Escape') {
        canvas.discardActiveObject()
        canvas.requestRenderAll()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])
}
