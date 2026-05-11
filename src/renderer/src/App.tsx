import React, { useEffect, useState } from 'react'
import { TitleBar } from './components/Layout/TitleBar'
import { Sidebar } from './components/Layout/Sidebar'
import { ChatScreen } from './components/ChatScreen/ChatScreen'
import { Analytics } from './components/Analytics/Analytics'
import { Settings } from './components/Settings/Settings'
import { useChatStore } from './store/chat.store'
import { useProvidersStore } from './store/providers.store'
import { useIpcListeners } from './hooks/useIpcListeners'

type Screen = 'chat' | 'analytics' | 'settings'

export default function App(): React.ReactElement {
  const [screen, setScreen] = useState<Screen>('chat')
  const { loadConversations } = useChatStore()
  const { loadProviders } = useProvidersStore()

  useIpcListeners()

  useEffect(() => {
    loadProviders()
    loadConversations()
  }, [])

  return (
    <div
      className="flex flex-col h-screen overflow-hidden"
      style={{ background: '#0a0a0f', color: '#e2e2f0' }}
    >
      <TitleBar />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar activeScreen={screen} onScreenChange={setScreen} />

        <main className="flex-1 overflow-hidden">
          {screen === 'chat' && <ChatScreen />}
          {screen === 'analytics' && <Analytics />}
          {screen === 'settings' && <Settings />}
        </main>
      </div>
    </div>
  )
}
