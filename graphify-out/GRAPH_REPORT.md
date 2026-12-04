# Graph Report - Switchear Frond  (2026-12-04)

## Corpus Check
- 61 files · ~42,033 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 38 file(s) not represented in the graph (top: .xml 13, .css 13, (none) 4)
- WARNING: 38 of 134 files seen (28%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 318 nodes · 660 edges · 23 communities (12 shown, 11 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 3 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `91b5dbb3`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- dependencies
- Header.jsx
- GroupedMessagingService.java
- Inicio.jsx
- react
- AppLock.jsx
- main.jsx
- ExampleInstrumentedTest.java
- scripts
- gen-nebula.mjs
- devDependencies
- package.json
- vite
- WhatsAppManager.jsx
- @capacitor/app
- vercel.json

## God Nodes (most connected - your core abstractions)
1. `Header()` - 31 edges
2. `react` - 24 edges
3. `Inicio()` - 15 edges
4. `GroupedMessagingService` - 13 edges
5. `scripts` - 13 edges
6. `AuthFlow()` - 12 edges
7. `getActiveToken()` - 12 edges
8. `AppLock()` - 10 edges
9. `formatMessageTime()` - 9 edges
10. `removeSession()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `Header()` --calls--> `NewConversationModal()`  [EXTRACTED]
  src/components/Header.jsx → src/components/chat/NewConversationModal.jsx
- `Header()` --calls--> `AddMemberModal()`  [EXTRACTED]
  src/components/Header.jsx → src/components/chat/AddMemberModal.jsx
- `Header()` --calls--> `CreateGroupModal()`  [EXTRACTED]
  src/components/Header.jsx → src/components/chat/CreateGroupModal.jsx
- `Header()` --indirect_call--> `getStoredTheme()`  [INFERRED]
  src/components/Header.jsx → src/themes.js
- `Header()` --calls--> `ContactModal()`  [EXTRACTED]
  src/components/Header.jsx → src/components/chat/ContactModal.jsx

## Import Cycles
- 2-file cycle: `src/App.jsx -> src/components/AuthFlow.jsx -> src/App.jsx`

## Communities (23 total, 11 thin omitted)

### Community 0 - "dependencies"
Cohesion: 0.14
Nodes (14): dependencies, axios@^1.18.1, @capacitor/android@^8.5.0, @capacitor/cli@^7.6.8, @capacitor/local-notifications@^8.3.1, @capacitor/push-notifications@^8.1.2, lucide-react@^1.21.0, react@^19.2.6 (+6 more)

### Community 1 - "Header.jsx"
Cohesion: 0.06
Nodes (44): ContactModal(), WORKSPACES, ContextMenu(), WORKSPACES, DeleteContactConfirmModal(), EmojiPicker(), EMOJIS, GroupInfoPanel() (+36 more)

### Community 3 - "Inicio.jsx"
Cohesion: 0.17
Nodes (22): lucide-react, CreateGroupModal(), WORKSPACES, Inicio(), NotificationPermissionScreen(), instance, requestAppLockOnSessionExit(), ensurePushListeners() (+14 more)

### Community 4 - "react"
Cohesion: 0.15
Nodes (20): react, AccountSessions(), AuthFlow(), BlockedAccountSupport(), requestSupport(), storageKey(), AddMemberModal(), NewConversationModal() (+12 more)

### Community 5 - "AppLock.jsx"
Cohesion: 0.19
Nodes (22): react-router-dom, App(), AppLock(), getInitialPhone(), UNCHECKED_PHONE, UnlockScreen(), EMPTY_FIELDS, SecuritySettings() (+14 more)

### Community 6 - "main.jsx"
Cohesion: 0.13
Nodes (7): @capacitor/core@^8.5.0, react-dom@^19.2.6, @capacitor/core, react-dom, DEFAULT_THEME, getStoredTheme(), THEMES

### Community 8 - "scripts"
Cohesion: 0.15
Nodes (13): scripts, android, android:dev, android:prod, build, build:dev, build:prod, dev (+5 more)

### Community 10 - "gen-nebula.mjs"
Cohesion: 0.13
Nodes (14): FILES, out, SRC, TEXT, toLight(), walk(), convert(), FILES (+6 more)

### Community 17 - "devDependencies"
Cohesion: 0.19
Nodes (13): devDependencies, eslint@^10.3.0, @eslint/js@^10.0.1, eslint-plugin-react-hooks@^7.1.1, eslint-plugin-react-refresh@^0.5.2, globals@^17.6.0, @types/react@^19.2.14, eslint (+5 more)

### Community 18 - "package.json"
Cohesion: 0.18
Nodes (10): @capacitor/camera@^8.2.2, @capacitor/keyboard@^8.0.5, @types/react-dom@^19.2.3, name, private, type, version, @capacitor/camera (+2 more)

### Community 19 - "vite"
Cohesion: 0.29
Nodes (6): vite-plugin-pwa@^1.3.0, vite@^8.0.12, @vitejs/plugin-react@^6.0.1, vite, vite-plugin-pwa, @vitejs/plugin-react

### Community 20 - "WhatsAppManager.jsx"
Cohesion: 0.32
Nodes (5): socket.io-client@^4.8.3, socket.io-client, normalizeMode(), WhatsAppManager(), socket

## Knowledge Gaps
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `dependencies`, `Header.jsx`, `Inicio.jsx`, `AppLock.jsx`, `main.jsx`, `package.json`, `WhatsAppManager.jsx`?**
  _High betweenness centrality (0.187) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `Header()` (e.g. with `handleClickOutside()` and `getStoredTheme()`) actually correct?**
  _`Header()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Why does `scripts` connect `scripts` to `package.json`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `Header.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06078316773816481 - nodes in this community are weakly interconnected._
- **Why does `Header()` connect `Header.jsx` to `Inicio.jsx`, `react`, `AppLock.jsx`, `main.jsx`, `WhatsAppManager.jsx`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `GroupedMessagingService.java` be split into smaller, more focused modules?**
  _Cohesion score 0.09080841638981174 - nodes in this community are weakly interconnected._