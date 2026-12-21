import { lazy, Suspense, useEffect, useState } from 'react'
import { Background } from './components/Background'
import { Header } from './components/Header'
import { packetKey } from './crypto/keypacket'
import { fileMeta } from './lib/filetype'
import { hasKeyLink, parseKeyLink } from './methods/shared/link'
import type { FileMeta } from './methods/types'
import { MirageStage } from './components/MirageStage'
import { Home } from './screens/Home'
import { SendFlow } from './screens/send/SendFlow'
import { Receive } from './screens/receive/Receive'

const Mercury = lazy(() => import('./mercury/Mercury'))

type View = { name: 'home' } | { name: 'send'; file: File; meta: FileMeta & { head: Uint8Array }; n: number } | { name: 'receive'; key: Uint8Array | null; n: number }

/** Reads a key from #k=… once, then removes it from the address bar and history. */
function takeHashKey(): Uint8Array | null {
  if (!hasKeyLink(location.hash)) return null
  try {
    return packetKey(parseKeyLink(location.hash))
  } catch {
    return null
  } finally {
    history.replaceState(null, '', location.pathname + location.search)
  }
}

let n = 0
export default function App() {
  const [view, setView] = useState<View>(() => {
    const key = takeHashKey()
    return key ? { name: 'receive', key, n: n++ } : { name: 'home' }
  })
  useEffect(() => {
    const onHash = () => {
      const key = takeHashKey()
      if (key) setView({ name: 'receive', key, n: n++ })
    }
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  const home = () => setView({ name: 'home' })
  const key = view.name === 'home' ? 'home' : `${view.name}-${view.n}`
  return (
    <div className="relative min-h-screen">
      <Background />
      <div className="relative z-10">
        <Header onHome={home} right={view.name === 'home' ? null : undefined} />
        <MirageStage stepKey={key}>
          {view.name === 'home' && (
            <Home
              onFile={async (file) => setView({ name: 'send', file, meta: await fileMeta(file), n: n++ })}
              onReceive={() => setView({ name: 'receive', key: null, n: n++ })}
            />
          )}
          {view.name === 'send' && <SendFlow file={view.file} meta={view.meta} onExit={home} />}
          {view.name === 'receive' && <Receive initialKey={view.key} onExit={home} />}
        </MirageStage>
      </div>
      <Suspense fallback={null}>
        <Mercury />
      </Suspense>
    </div>
  )
}
