/**
 * The `files` page: a file browser with no file chosen yet.
 *
 * Its header spans the page: the workspace root's path, the tree's reload,
 * the search-bar toggle, and the directory actions. The pane's navigator fills the page below it and
 * stays shown, so the page draws no navigator toggle; picking a file leaves this page as
 * it is and opens the file in the column's other docked pane, splitting one off when
 * this pane stands alone (LOCAL PATCH)
 * (`FileNavigator`).
 */
import { selectSessionDirectory } from '@deepseek-ai/dsh-api-session-controller/client/directories'
import { resolveWorkspacePath } from '@deepseek-ai/dsh-util-workspace-path'
import { useCallback, useEffect, useRef } from 'react'
import type { TabId } from '@deepseek-ai/dsh-client-ui-dockkit/client'
import type { ReactNode } from 'react'
import type {} from '@deepseek-ai/dsh-client-ui-context-menu/client'
import type {
  InjectFace, PropsLocale, PropsRenderFactories, PropsRenderSlots, PropsRuntime, PropsStore,
} from '@deepseek-ai/dsh-client-ui-slots/client'
import {
  IconPauseOutlineRegular, IconPlayOutlineRegular, IconRefreshOutlineRegular, IconSearchOutlineRegular, PathLabel, Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { FilesInjected } from './face.ts'
import type {} from './FileNavigator.tsx'
import type {} from './locales.ts'
import type { createFilesStore } from './store.ts'
import css from './FilesBody.module.css'

/** The page's composed props: the tab it draws, its directory-actions seat, the pane records and the tree's face, and copy. */
export type FilesBodyProps =
  & PropsRuntime<'sidebar.right.pane.tab'>
  & PropsRenderSlots<'sidebar.right.tab.files.actions'>
  & PropsRenderFactories
  & PropsStore<ReturnType<typeof createFilesStore>>
  & InjectFace<FilesInjected>
  & PropsLocale<'sidebarFiles'>

/** LOCAL PATCH: a second click on the same file within this many milliseconds keeps its preview tab. */
const PREVIEW_KEEP_MS = 500

/**
 * The `files` page body.
 * @param props - composed slot props.
 * @returns the header above the pane's navigator, or the workspace line.
 */
export function FilesBody(props: FilesBodyProps): ReactNode {
  const {
    useTabInfo, sessionId, useSessions, useStore, actions, refresh, focus, placeBeside, reveal,
    setAutoRefresh, renderSlot, renderFactorySlot, t, useContextMenu, editorPane, openTabIds, openReplacing,
  } = props
  const { tab, panel } = useTabInfo()
  const { getTriggerProps } = useContextMenu()
  // LOCAL PATCH: a preview tab, as in editors. A click opens the file in place of the last file this page opened
  // with a click; clicking the same file again within PREVIEW_KEEP_MS keeps its tab. A file already open is revealed
  // where it is, and its tab is never replaced (the column replaces only for new content).
  const preview = useRef<{ tabId?: TabId | undefined; address?: string | undefined; at: number }>({ at: 0 })
  const onOpen = useCallback((address: string): void => {
    const last = preview.current
    const now = Date.now()
    if (last.address === address && now - last.at < PREVIEW_KEEP_MS) {
      preview.current = { at: 0 }
      return
    }
    const before = new Set(openTabIds?.() ?? [])
    const replaceTab = last.tabId !== undefined && before.has(last.tabId) && openReplacing !== undefined ? last.tabId : undefined
    // LOCAL PATCH: like an editor beside an explorer, the file opens in the other pane.
    const paneId = panel.isFloating ? undefined : editorPane?.(panel.id) ?? panel.id
    if (replaceTab !== undefined) openReplacing?.(address, replaceTab, paneId)
    else if (paneId === undefined) tab.actions.openResource(address)
    else tab.actions.openResource(address, { paneId })
    preview.current = { tabId: replaceTab, address, at: now }
    // The new tab lands once the replaced one has cleaned up; a reveal adds none and keeps the current preview.
    const settle = (): void => {
      if (preview.current.at !== now) return
      const added = (openTabIds?.() ?? []).find(id => !before.has(id))
      if (added !== undefined) preview.current = { ...preview.current, tabId: added }
    }
    setTimeout(settle, 0)
    setTimeout(settle, 250)
  }, [tab.actions, panel.id, panel.isFloating, editorPane, openTabIds, openReplacing])
  useEffect(
    () => tab.actions.bindCommands({ refresh: () => { refresh(panel.id) } }),
    [tab.actions, panel.id, refresh],
  )
  const cwd = useSessions(sessions => selectSessionDirectory(sessions, sessionId))
  // A directory link opens this page at that directory: the pane's tree expands
  // to it, marks its row, and scrolls it into view once, as a file tab's own
  // file is revealed once; another directory named later is revealed in turn.
  const target = tab.navigation.params?.path
  useEffect(() => {
    reveal(panel.id, target === undefined ? undefined : resolveWorkspacePath(cwd, target))
  }, [reveal, panel.id, cwd, target])
  // The setting belongs to a listed tree, so there is nothing to set before one.
  const autoRefresh = useStore((store) => {
    const tree = store.byPane[panel.id]?.tree
    return tree?.root === cwd ? tree?.autoRefresh : undefined
  })
  const searchBarOpen = useStore(store => store.byPane[panel.id]?.searchBarOpen) === true
  useEffect(() => cwd === undefined ? undefined : placeBeside(tab.id), [cwd, placeBeside, tab.id])

  if (cwd === undefined) {
    return (
      <div className={css.status} data-files-state="no-workspace">
        <p className={css.statusLine}>{t('noWorkspace')}</p>
      </div>
    )
  }
  const automatic = autoRefresh ?? true
  const navigator = renderFactorySlot('sidebar.files.navigator', { useTabInfo, page: true, onOpen })
  return (
    <div className={css.page} data-files-page>
      <div className={css.header}>
        <PathLabel path={cwd} className={css.path} data-files-path
          {...getTriggerProps({ kind: 'directory', value: { sessionId, path: cwd } })} />
        <span hidden>
          <button type="button" className={css.tool} aria-label={t('autoRefresh')}
            aria-pressed={automatic} disabled={autoRefresh === undefined} data-files-auto-refresh
            title={t(automatic ? 'autoRefresh.disable' : 'autoRefresh.enable')}
            onClick={() => { setAutoRefresh(panel.id, !automatic) }}>
            {automatic ? <IconPauseOutlineRegular /> : <IconPlayOutlineRegular />}
          </button>
        </span>
        <Tooltip label={t('reload')} shortcutKeys={tab.refreshShortcut?.keys} side="bottom" delayMs={500}>
          <button
            type="button"
            className={css.tool}
            aria-label={t('reload')}
            aria-keyshortcuts={tab.refreshShortcut?.aria}
            data-files-reload
            onClick={() => { refresh(panel.id) }}
          >
            <IconRefreshOutlineRegular />
          </button>
        </Tooltip>
        <Tooltip label={t('search.placeholder')} side="bottom" delayMs={500}>
          <button
            type="button"
            className={css.tool}
            aria-label={t('search.placeholder')}
            aria-expanded={searchBarOpen}
            data-files-search-toggle
            onClick={(event) => {
              if (searchBarOpen) {
                event.currentTarget.focus()
                actions.searchBarShown(panel.id, false)
              } else focus(panel.id)
            }}
          >
            <IconSearchOutlineRegular />
          </button>
        </Tooltip>
        <div className={css.externalActions}>
          {renderSlot('sidebar.right.tab.files.actions', { absolutePath: cwd })}
        </div>
      </div>
      <div className={css.content} data-files-content>{navigator}</div>
    </div>
  )
}
