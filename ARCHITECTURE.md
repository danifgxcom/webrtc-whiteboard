# Arquitectura del Proyecto: WebRTC Whiteboard Colaborativa

## Tabla de Contenidos
1. [Visión General](#visión-general)
2. [Arquitectura del Frontend](#arquitectura-del-frontend)
3. [Arquitectura del Backend](#arquitectura-del-backend)
4. [Flujo de Comunicación](#flujo-de-comunicación)
5. [Tipos y Mensajes Compartidos](#tipos-y-mensajes-compartidos)

---

## Visión General

Este proyecto es una **pizarra colaborativa en tiempo real** que permite a múltiples usuarios dibujar, compartir pantalla, hacer llamadas de video/audio, y colaborar simultáneamente. Utiliza:

- **WebRTC** para comunicación peer-to-peer (P2P)
- **WebSockets** para señalización inicial
- **Konva.js** para renderizado del canvas
- **React** para la interfaz de usuario
- **Node.js + Express** para el servidor de señalización

### Estructura de Monorepo
```
webrtcidea/
├── packages/
│   ├── shared/       # Tipos TypeScript compartidos
│   ├── frontend/     # Aplicación React
│   └── backend/      # Servidor de señalización
├── pnpm-workspace.yaml
└── package.json
```

---

## Arquitectura del Frontend

### Estructura de Directorios
```
packages/frontend/
├── src/
│   ├── App.tsx                    # Componente principal refactorizado
│   ├── AppWithProviders.tsx       # Wrapper con Context Providers
│   ├── App.css                    # Estilos principales
│   ├── themes.css                 # Sistema de temas (light/dark/modern)
│   ├── contexts/                  # Context API (NEW)
│   │   ├── WebRTCContext.tsx      # WebRTC, signaling, networking
│   │   └── WhiteboardContext.tsx  # Drawing state, undo/redo
│   ├── components/                # Componentes React
│   │   ├── Whiteboard.tsx         # Canvas de dibujo (Konva)
│   │   ├── Toolbar.tsx            # Barra de herramientas (con secciones colapsables)
│   │   ├── AdvancedColorPicker.tsx # Selector de colores avanzado (NEW)
│   │   ├── AdvancedColorPicker.css # Estilos del color picker (NEW)
│   │   ├── ThemeSwitcher.tsx      # Cambio de tema
│   │   ├── PeerList.tsx           # Lista de peers conectados
│   │   ├── ZoomControls.tsx       # Controles de zoom
│   │   ├── ReactionPicker.tsx     # Selector de emojis
│   │   ├── FloatingReaction.tsx   # Reacción animada
│   │   ├── LaserPointerButton.tsx # Indicador de láser
│   │   ├── VideoGrid.tsx          # Grid de videos
│   │   ├── VideoTile.tsx          # Tile individual de video
│   │   ├── CallNotification.tsx   # Notificación de llamada
│   │   └── FileUpload.tsx         # Subida de archivos
│   ├── hooks/                     # Hooks personalizados
│   │   ├── useWebRTC.ts           # WebRTC core (usado internamente por WebRTCContext)
│   │   ├── useSignaling.ts        # WebSocket signaling (usado internamente por WebRTCContext)
│   │   ├── useCursors.ts          # Cursores colaborativos
│   │   ├── useScreenShare.ts      # Compartir pantalla
│   │   ├── useKeyboardShortcuts.ts # Atajos de teclado
│   │   ├── useZoomPan.ts          # Zoom y pan
│   │   ├── useLaserPointer.ts     # Puntero láser
│   │   ├── useReactions.ts        # Reacciones en tiempo real
│   │   └── useVideoAudio.ts       # Video/audio chat
│   ├── services/                  # Servicios de red
│   │   ├── signaling-client.ts    # Cliente WebSocket
│   │   └── webrtc-manager.ts      # Gestión RTCPeerConnection
│   └── utils/                     # Utilidades
│       └── throttle.ts            # Funciones de throttling
```

---

### Componentes Principales

#### 1. **App.tsx** - Componente Raíz
**Responsabilidades:**
- Gestionar el estado global de la aplicación con React hooks
- Coordinar todos los hooks personalizados
- Renderizar la estructura de la UI
- Distribuir mensajes WebRTC a los hooks correspondientes mediante router
- Sincronizar URL con roomId

**Estado Principal (useState):**
```typescript
// IDs únicos generados una sola vez en mount
const [peerId] = useState(() => generatePeerId());  // Lazy initialization
const [roomId] = useState(() => {
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get('room') || generateRoomId();
});

// Estado de herramientas de dibujo
const [selectedTool, setSelectedTool] = useState<DrawingTool>(DrawingTool.PEN);
const [selectedColor, setSelectedColor] = useState('#000000');
const [lineWidth, setLineWidth] = useState(5);
const [fontFamily, setFontFamily] = useState('Arial');
const [isPanMode, setIsPanMode] = useState(false);

// Historial de dibujo por peer (Map)
const [peerHistories, setPeerHistories] = useState<Map<string, PeerHistory>>(() => {
  const initialHistory = new Map([[peerId, { lines: [], pointer: -1 }]]);
  return initialHistory;
});
```

**Hooks React Nativos Utilizados:**

1. **useState**: Estado local del componente
   - Valores primitivos (tool, color, lineWidth)
   - Objetos complejos (peerHistories como Map)
   - Lazy initialization para valores costosos (peerId, roomId)

2. **useCallback**: Memoización de funciones para prevenir re-renders
   ```typescript
   // Función que se pasa a useWebRTC para obtener estado
   const getWhiteboardState = useCallback(() => {
     const serializableHistories: Record<string, SerializablePeerHistory> = {};
     peerHistories.forEach((history, pId) => {
       serializableHistories[pId] = history;
     });
     return serializableHistories;
   }, [peerHistories]);  // Solo se recrea si peerHistories cambia

   // Callback para manejar estado inicial recibido
   const onInitialStateReceived = useCallback((receivedState: Record<...>) => {
     setPeerHistories(prevPeerHistories => {
       const newPeerHistories = new Map(prevPeerHistories);
       // Merge estado recibido sin sobreescribir estado local
       for (const [pId, history] of Object.entries(receivedState)) {
         if (pId === peerId) continue;  // Nunca sobreescribir propio estado
         newPeerHistories.set(pId, history);
       }
       return newPeerHistories;
     });
   }, [peerId]);
   ```

3. **useRef**: Referencias mutables y acceso a elementos DOM
   ```typescript
   const whiteboardRef = useRef<WhiteboardRef>(null);
   // Usar: whiteboardRef.current?.someMethod()
   ```

4. **useMemo**: Memoización de cálculos costosos
   ```typescript
   // Calcular todas las shapes visibles de todos los peers
   const shapes = useMemo(() => {
     const allShapes: Shape[] = [];
     peerHistories.forEach((history) => {
       // Solo incluir shapes hasta el puntero actual (para undo/redo)
       allShapes.push(...history.lines.slice(0, history.pointer + 1));
     });
     return allShapes;
   }, [peerHistories]);  // Solo recalcular si peerHistories cambia
   ```

**Hooks Personalizados Utilizados:**

1. **useSignaling** - Conexión WebSocket al servidor de señalización
   ```typescript
   const { client, isConnected, peers, joinRoom, sendMessage, onMessage } =
     useSignaling(config.signalingServerUrl);

   useEffect(() => {
     if (isConnected) {
       joinRoom(roomId, peerId);  // Auto-join cuando conecta
     }
   }, [isConnected, joinRoom, roomId, peerId]);
   ```

2. **useWebRTC** - Gestión de conexiones P2P
   ```typescript
   const { manager, sendData, onDataReceived, addTrack, removeAllTracks } =
     useWebRTC({
       signalingClient: client,
       peerId,
       iceServers: config.iceServers,
       onDataChannelOpen: handleDataChannelOpen,
       onRemoteTrack: handleRemoteTrack,
       getWhiteboardState,      // Callback para sincronización
       onInitialStateReceived,  // Callback al recibir estado
     });
   ```

3. **useVideoAudio** - Llamadas de video/audio
4. **useCursors** - Cursores colaborativos
5. **useScreenShare** - Compartir pantalla
6. **useZoomPan** - Zoom/pan local (no sincronizado)
7. **useLaserPointer** - Puntero láser temporal
8. **useReactions** - Emojis flotantes
9. **useFileSharing** - Compartir archivos
10. **useKeyboardShortcuts** - Atajos de teclado

**useEffect para Gestión de Mensajes:**
```typescript
// Setup del router de mensajes WebRTC
useEffect(() => {
  if (!manager) return;

  // Handler centralizado para todos los mensajes de data channel
  onDataReceived((peerId: string, data: unknown) => {
    const message = data as WhiteboardMessage;

    // Router: Distribuir mensajes a los hooks correspondientes
    switch (message.type) {
      case WhiteboardMessageType.DRAW:
        handleRemoteShape((message as DrawMessage).shape);
        break;

      case WhiteboardMessageType.CURSOR_MOVE:
        handleRemoteCursor(message as CursorMoveMessage);
        break;

      case WhiteboardMessageType.CALL_REQUEST:
        handleCallRequest(message as CallRequestMessage);
        break;

      // ... otros casos ...
    }
  });

  return () => {
    // Cleanup si es necesario
  };
}, [manager, onDataReceived, handleRemoteShape, ...]);  // Dependencias
```

**Flujo de Datos Completo:**
```
1. Usuario dibuja → onDraw callback
   ↓
2. App.handleLocalDraw()
   ↓
3. useWhiteboard.addShape() → Actualiza estado local
   ↓
4. sendData({ type: DRAW, shape }) → Broadcast a peers
   ↓
5. WebRTC Data Channel → Red P2P
   ↓
6. Peer recibe → onDataReceived handler
   ↓
7. Router en App → handleRemoteShape()
   ↓
8. useWhiteboard.handleRemoteShape() → Actualiza estado
   ↓
9. shapes useMemo recalcula → Re-render
   ↓
10. Whiteboard muestra nueva shape
```

---

### Context API Refactor (Diciembre 2024)

**Motivación:** El componente `App.tsx` original contenía 646 líneas con toda la lógica de estado, WebRTC, y whiteboard mezclada. Esto violaba el principio de separación de responsabilidades y dificultaba el testing y mantenimiento.

**Solución:** Extracción de lógica en Context APIs especializados.

#### Arquitectura Resultante

```
AppWithProviders                  (Wrapper raíz)
├── WebRTCProvider               (P2P, signaling, networking)
│   └── WhiteboardProvider       (Drawing state, undo/redo)
│       └── AppContent           (UI + feature hooks)
```

#### WebRTCContext (`contexts/WebRTCContext.tsx`)

**Responsabilidades:**
- Gestión de identidad (peerId, roomId)
- Conexión WebSocket (signaling)
- Gestión de WebRTC connections (manager)
- Sincronización P2P con callbacks dinámicos

**API Pública:**
```typescript
interface WebRTCContextValue {
  // Identity
  peerId: string;
  roomId: string;

  // Signaling
  client: SignalingClient | null;
  isConnected: boolean;
  peers: Set<string>;
  joinRoom: (roomId: string, peerId: string) => void;
  sendMessage: (message: unknown) => void;
  onMessage: (handler: (message: unknown) => void) => void;

  // WebRTC
  manager: WebRTCManager | null;
  sendData: (data: unknown, peerId?: string) => void;
  onDataReceived: (handler: (peerId: string, data: unknown) => void) => void;
  addTrack: (track: MediaStreamTrack, stream: MediaStream) => Promise<void>;
  removeAllTracks: () => Promise<void>;

  // Dynamic callbacks (for whiteboard sync)
  setOnDataChannelOpen: (callback: ((peerId: string) => void) | undefined) => void;
  setOnRemoteTrack: (callback: ((peerId: string, stream: MediaStream) => void) | undefined) => void;
  setGetWhiteboardState: (callback: (() => Record<string, any>) | undefined) => void;
  setOnInitialStateReceived: (callback: ((state: Record<string, any>) => void) | undefined) => void;
}
```

**Características Clave:**
1. **Generación automática de IDs**: peerId y roomId se generan en el provider
2. **Callbacks dinámicos**: `setGetWhiteboardState` y `setOnInitialStateReceived` permiten que WhiteboardContext se conecte sin acoplamiento
3. **Encapsulación**: useSignaling y useWebRTC son internos, expone solo la API necesaria

**Uso:**
```typescript
const { peerId, sendData, isConnected, peers } = useWebRTCContext();
```

#### WhiteboardContext (`contexts/WhiteboardContext.tsx`)

**Responsabilidades:**
- Estado de herramientas de dibujo (tool, color, lineWidth, font)
- Historial por peer (undo/redo)
- Sincronización de estado entre peers
- Merge inteligente de historiales

**API Pública:**
```typescript
interface WhiteboardContextValue {
  // Drawing state
  selectedTool: DrawingTool;
  selectedColor: string;
  lineWidth: number;
  fontFamily: string;
  isPanMode: boolean;

  // Setters
  setSelectedTool: (tool: DrawingTool) => void;
  setSelectedColor: (color: string) => void;
  setLineWidth: (width: number) => void;
  setFontFamily: (font: string) => void;
  setIsPanMode: (isPan: boolean) => void;

  // History
  peerHistories: Map<string, PeerHistory>;
  setPeerHistories: React.Dispatch<React.SetStateAction<Map<string, PeerHistory>>>;

  // Computed
  shapes: Shape[];  // All visible shapes from all peers
  getWhiteboardState: () => Record<string, SerializablePeerHistory>;
  onInitialStateReceived: (receivedState: Record<string, SerializablePeerHistory>) => void;

  // Actions
  addShape: (shape: Shape, peerId: string) => void;
  undo: (peerId: string) => void;
  redo: (peerId: string) => void;
  updatePointer: (peerId: string, newPointer: number) => void;
  canUndo: (peerId: string) => boolean;
  canRedo: (peerId: string) => boolean;
}
```

**Características Clave:**
1. **Historial por peer**: Cada peer tiene su propio stack de undo/redo
2. **Merge inteligente**: Usa timestamps para resolver conflictos
3. **Protección local**: Nunca sobrescribe el historial del peer local
4. **Shapes computadas**: `useMemo` para calcular shapes visibles eficientemente

**Uso:**
```typescript
const {
  selectedTool,
  shapes,
  addShape,
  undo,
  redo
} = useWhiteboardContext();
```

#### AppContent (`App.tsx` refactorizado)

**Antes:** 646 líneas
**Después:** 492 líneas
**Reducción:** ~24% menos código en el componente raíz

**Nuevo Rol:**
- Orquestar feature hooks (useCursors, useScreenShare, useVideoAudio, etc.)
- Routing de mensajes WebRTC a los hooks correspondientes
- Conectar callbacks entre WebRTCContext y WhiteboardContext
- Renderizar UI components

**Código Clave - Conectar Contextos:**
```typescript
function AppContent() {
  const { sendData, setGetWhiteboardState, setOnInitialStateReceived } = useWebRTCContext();
  const { getWhiteboardState, onInitialStateReceived, addShape, undo } = useWhiteboardContext();

  // Connect whiteboard callbacks to WebRTC
  useEffect(() => {
    setGetWhiteboardState(() => getWhiteboardState);
    setOnInitialStateReceived(() => onInitialStateReceived);
  }, [setGetWhiteboardState, setOnInitialStateReceived, getWhiteboardState, onInitialStateReceived]);

  // Feature hooks continue to work without changes
  const { peerCursors, sendCursorPosition } = useCursors(sendData, peerId);
  const { startScreenShare, stopScreenShare } = useScreenShare(sendData, addTrack, removeAllTracks, peerId);
  // ... etc
}
```

#### Beneficios del Refactor

**1. Separación de Responsabilidades**
- Networking (WebRTC) separado de lógica de negocio (Whiteboard)
- Cada contexto tiene una responsabilidad clara y única

**2. Testabilidad**
- Contextos son testeables independientemente
- Mocking más fácil en tests de componentes
- 72/72 tests siguen pasando después del refactor

**3. Reusabilidad**
- WebRTCContext puede reutilizarse en otros proyectos P2P
- WhiteboardContext es agnóstico de la capa de red

**4. Mantenibilidad**
- Código más fácil de leer y navegar
- Cambios en networking no afectan whiteboard y viceversa
- Menos props drilling

**5. Performance**
- Context API solo re-renderiza componentes que usan valores cambiados
- useMemo y useCallback optimizan renders

---

#### 2. **Whiteboard.tsx** - Canvas de Dibujo
**Tecnología:** Konva.js (librería de canvas React)

**Responsabilidades:**
- Renderizar todas las shapes (líneas, rectángulos, texto, etc.)
- Capturar eventos de mouse (mousedown, mousemove, mouseup)
- Aplicar transformaciones (zoom, pan)
- Renderizar cursores de otros usuarios
- Renderizar punteros láser
- Manejar dibujo en progreso

**Props:**
```typescript
interface WhiteboardProps {
  shapes: Shape[];                    // Todas las shapes a renderizar
  selectedTool: DrawingTool;          // Herramienta actual
  drawingStyle: DrawingStyle;         // Color, grosor, etc.
  onDraw: (shape: Shape) => void;     // Callback al terminar dibujo
  peerCursors: Map<string, CursorState>; // Cursores de peers
  peerLasers?: Map<string, LaserPointer>; // Punteros láser
  zoomTransform?: ZoomPanState;       // Estado de zoom/pan
  onWheel?: (e) => void;              // Evento de rueda
  onPanStart?, onPanMove?, onPanEnd?  // Eventos de pan
  onLaserPointer?: (x, y) => void;    // Callback Shift+Click
  isPanMode?: boolean;                // Modo pan activo
}
```

**Conversión de Coordenadas:**
```typescript
// Stage coordinates → Canvas coordinates (para almacenar)
const canvasPos = {
  x: (stagePos.x - transform.x) / transform.scale,
  y: (stagePos.y - transform.y) / transform.scale
};

// Canvas coordinates → Stage coordinates (para renderizar)
// Aplicado automáticamente por Konva Stage props: scaleX, scaleY, x, y
```

**Layers de Konva:**
```jsx
<Stage>
  <Layer>
    {/* Todas las shapes (dibujos) */}
    {shapes.map(shape => <ShapeComponent shape={shape} />)}
  </Layer>
  <Layer>
    {/* Cursores de peers */}
    {Array.from(peerCursors.values()).map(...)}
  </Layer>
  <Layer>
    {/* Punteros láser */}
    {Array.from(peerLasers?.values() ?? []).map(...)}
  </Layer>
</Stage>
```

---

#### 3. **Toolbar.tsx** - Barra de Herramientas
**Responsabilidades:**
- Mostrar herramientas disponibles (Pen, Eraser, Line, Rectangle, etc.)
- Indicar herramienta seleccionada
- Permitir cambio de herramienta
- Mostrar atajos de teclado en tooltips
- Gestionar estado de colapso/expansión de secciones

**Herramientas de Dibujo:**
- **Pen** (P): Dibujo libre estándar
- **Marker**: Trazo semi-transparente (60% opacity, 1.5x width)
- **Spray**: Aerógrafo con partículas aleatorias
- **Calligraphy**: Trazo caligráfico (2x width, lineCap square)
- **Eraser** (E): Borrador
- **Line** (L): Líneas rectas
- **Text** (T): Insertar texto con selector de fuente

**Herramientas de Formas:**
- **Rectangle** (R): Rectángulos (borde)
- **Rectangle Filled**: Rectángulos rellenos
- **Ellipse**: Elipses (borde)
- **Ellipse Filled**: Elipses rellenas

**Características Avanzadas:**

1. **Advanced Color Picker** (Diciembre 2024):
   - 5 paletas predefinidas: Basic, Material, Pastel, Earth, Neon
   - Historial de colores recientes (localStorage, máx. 10)
   - Picker personalizado con sliders RGB y HSL
   - Input hexadecimal
   - Componente colapsable

2. **Brush Settings** (Diciembre 2024):
   - Selector de tamaño con slider (1-50px) y preview en tiempo real
   - Selector de forma del pincel: Round, Square, Flat/Chisel
   - Aparece contextualmente solo con herramientas de brush (PEN, ERASER, SPRAY, MARKER, CALLIGRAPHY)
   - Preview visual del tamaño y forma actual
   - Estado de forma persistido en localStorage

3. **Secciones Colapsables** (Diciembre 2024):
   - Cada sección (Drawing Tools, Shapes, Color, History, Actions) puede colapsarse
   - Estado persistido en localStorage
   - Indicadores visuales (▶/▼)
   - UX profesional similar a Photoshop/Figma

**Estructura de Secciones:**
```typescript
type SectionName = 'drawing-tools' | 'shapes' | 'color' | 'width' | 'history' | 'actions';

// Estado gestionado con useState + localStorage
const [collapsedSections, setCollapsedSections] = useState<Set<SectionName>>();
```

---

#### 4. **AdvancedColorPicker.tsx** - Selector de Colores Avanzado (Diciembre 2024)

**Responsabilidades:**
- Proporcionar múltiples métodos de selección de color
- Gestionar paletas predefinidas
- Mantener historial de colores recientes
- Conversiones entre formatos RGB, HSL y Hex

**Características:**

1. **5 Paletas Predefinidas:**
   ```typescript
   const PRESET_PALETTES = {
     basic: ['#000000', '#FFFFFF', '#FF0000', ...], // 8 colores básicos
     material: ['#F44336', '#E91E63', ...],          // Material Design
     pastel: ['#FFB3BA', '#FFDFBA', ...],            // Tonos pastel
     earth: ['#8B4513', '#A0522D', ...],             // Tonos tierra
     neon: ['#FF006E', '#FB5607', ...]               // Colores neón
   };
   ```

2. **Historial de Colores Recientes:**
   - Almacenamiento en localStorage
   - Máximo 10 colores
   - Los colores nuevos se añaden al principio
   - Duplicados se eliminan automáticamente

3. **Picker Personalizado:**
   - **Sliders RGB**: Control individual de Rojo, Verde, Azul (0-255)
   - **Sliders HSL**: Control de Matiz, Saturación, Luminosidad
   - **Input Hexadecimal**: Entrada manual de código hex (#RRGGBB)
   - **Vista previa**: Muestra el color actual en tiempo real

4. **Funciones de Conversión:**
   ```typescript
   function hexToRgb(hex: string): { r: number; g: number; b: number } | null
   function rgbToHex(r: number, g: number, b: number): string
   function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number }
   function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number }
   ```

5. **UI Colapsable:**
   - El picker personalizado puede mostrarse/ocultarse
   - Botón "Custom Picker" para toggle
   - Reduce espacio cuando no se necesita

**Integración:**
```typescript
// En Toolbar.tsx
<AdvancedColorPicker
  selectedColor={selectedColor}
  onColorChange={onColorChange}
/>
```

---

#### 5. **Whiteboard.tsx** - Canvas de Dibujo
**Tecnología:** Konva.js (librería de canvas React)

**Responsabilidades:**
- Renderizar todas las shapes (líneas, rectángulos, texto, etc.)
- Capturar eventos de mouse (mousedown, mousemove, mouseup)
- Aplicar transformaciones (zoom, pan)
- Renderizar cursores de otros usuarios
- Renderizar punteros láser
- Manejar dibujo en progreso

**Nuevos Brush Types (Diciembre 2024):**

La aplicación ahora incluye 3 tipos de brush avanzados además del Pen estándar, y todos soportan customización de forma (BrushShape):

1. **Marker (Marcador)**:
   ```typescript
   const shapeBrush = shape.style.brushShape || BrushShape.ROUND;
   const lineCap = shapeBrush === BrushShape.ROUND ? 'round' : 'square';
   const lineJoin = shapeBrush === BrushShape.ROUND ? 'round' :
                    shapeBrush === BrushShape.SQUARE ? 'miter' : 'bevel';
   const strokeWidth = shapeBrush === BrushShape.FLAT ?
                      shape.style.lineWidth * 3 : shape.style.lineWidth * 1.5;

   <Line
     points={shape.points}
     stroke={shape.style.color}
     strokeWidth={strokeWidth}
     tension={0.5}
     lineCap={lineCap}
     lineJoin={lineJoin}
     opacity={0.6}  // Semi-transparente
   />
   ```
   - Trazo semi-transparente (60% opacity)
   - 1.5x el ancho configurado (3x con forma FLAT)
   - Ideal para resaltar
   - Soporta las 3 formas de pincel

2. **Spray (Aerógrafo)**:
   ```typescript
   // Renderizado con partículas deterministas
   const seededRandom = (seed: number) => {
     const x = Math.sin(seed) * 10000;
     return x - Math.floor(x);
   };

   // 5 partículas por punto del trazo
   for (let i = 0; i < points.length - 1; i += 2) {
     const x = points[i];
     const y = points[i + 1];
     for (let j = 0; j < 5; j++) {
       const seed = shapeIdHash + i * 1000 + j;
       const offsetX = (seededRandom(seed) - 0.5) * lineWidth * 2;
       const offsetY = (seededRandom(seed + 1) - 0.5) * lineWidth * 2;
       // Renderizar círculo en (x + offsetX, y + offsetY)
     }
   }
   ```
   - Efecto de aerosol con partículas aleatorias
   - **Random determinista**: Usa seed basado en shape.id + índice de punto
   - Previene que las partículas se muevan en re-renders
   - Opacity variable por partícula (0.3-0.7)

3. **Calligraphy (Caligrafía)**:
   ```typescript
   const shapeBrush = shape.style.brushShape || BrushShape.FLAT; // Default FLAT
   const lineCap = shapeBrush === BrushShape.ROUND ? 'round' : 'square';
   const lineJoin = shapeBrush === BrushShape.ROUND ? 'round' :
                    shapeBrush === BrushShape.SQUARE ? 'miter' : 'bevel';
   const strokeWidth = shapeBrush === BrushShape.FLAT ?
                      shape.style.lineWidth * 2.5 : shape.style.lineWidth * 2;

   <Line
     points={shape.points}
     stroke={shape.style.color}
     strokeWidth={strokeWidth}
     tension={0.3}
     lineCap={lineCap}
     lineJoin={lineJoin}
   />
   ```
   - Trazo caligráfico con puntas configurables
   - 2x el ancho configurado (2.5x con forma FLAT)
   - Por defecto usa forma FLAT (ideal para caligrafía)
   - Ideal para títulos y énfasis

4. **Pen y Eraser**:
   ```typescript
   const shapeBrush = shape.style.brushShape || BrushShape.ROUND;
   const lineCap = shapeBrush === BrushShape.ROUND ? 'round' : 'square';
   const lineJoin = shapeBrush === BrushShape.ROUND ? 'round' :
                    shapeBrush === BrushShape.SQUARE ? 'miter' : 'bevel';
   const strokeWidth = shapeBrush === BrushShape.FLAT ?
                      shape.style.lineWidth * 2.5 : shape.style.lineWidth;

   <Line
     points={shape.points}
     stroke={shape.style.color}
     strokeWidth={strokeWidth}
     tension={0.5}
     lineCap={lineCap}
     lineJoin={lineJoin}
     globalCompositeOperation={
       shape.type === DrawingTool.ERASER ? 'destination-out' : 'source-over'
     }
   />
   ```
   - Soporte completo para las 3 formas de pincel
   - El borrador usa 'destination-out' para borrar píxeles

**Brush Shapes:**

Las formas del pincel afectan el aspecto de los trazos mediante propiedades de Konva:

- **ROUND (Redondo)**:
  - `lineCap: 'round'` - Extremos redondeados
  - `lineJoin: 'round'` - Uniones suaves
  - `strokeWidth: normal` - Sin modificación
  - Efecto: Trazos suaves y orgánicos

- **SQUARE (Cuadrado)**:
  - `lineCap: 'square'` - Extremos cuadrados
  - `lineJoin: 'miter'` - Uniones afiladas
  - `strokeWidth: normal` - Sin modificación
  - Efecto: Trazos con esquinas precisas

- **FLAT (Plano/Cincel)**:
  - `lineCap: 'square'` - Extremos cuadrados
  - `lineJoin: 'bevel'` - Uniones biseladas
  - `strokeWidth: 2.5-3x` - Mucho más ancho
  - Efecto: Pincel plano tipo marcador o pincel caligráfico

**Props:**
```typescript
interface WhiteboardProps {
  shapes: Shape[];                    // Todas las shapes a renderizar
  selectedTool: DrawingTool;          // Herramienta actual
  drawingStyle: DrawingStyle;         // Color, grosor, etc.
  onDraw: (shape: Shape) => void;     // Callback al terminar dibujo
  peerCursors: Map<string, CursorState>; // Cursores de peers
  peerLasers?: Map<string, LaserPointer>; // Punteros láser
  zoomTransform?: ZoomPanState;       // Estado de zoom/pan
  onWheel?: (e) => void;              // Evento de rueda
  onPanStart?, onPanMove?, onPanEnd?  // Eventos de pan
  onLaserPointer?: (x, y) => void;    // Callback Shift+Click
  isPanMode?: boolean;                // Modo pan activo
}
```

**Conversión de Coordenadas:**
```typescript
// Stage coordinates → Canvas coordinates (para almacenar)
const canvasPos = {
  x: (stagePos.x - transform.x) / transform.scale,
  y: (stagePos.y - transform.y) / transform.scale
};

// Canvas coordinates → Stage coordinates (para renderizar)
// Aplicado automáticamente por Konva Stage props: scaleX, scaleY, x, y
```

**Layers de Konva:**
```jsx
<Stage>
  <Layer>
    {/* Todas las shapes (dibujos) */}
    {shapes.map(shape => <ShapeComponent shape={shape} />)}
  </Layer>
  <Layer>
    {/* Cursores de peers */}
    {Array.from(peerCursors.values()).map(...)}
  </Layer>
  <Layer>
    {/* Punteros láser */}
    {Array.from(peerLasers?.values() ?? []).map(...)}
  </Layer>
</Stage>
```

---

#### 6. **VideoGrid.tsx** - Grid de Videos
**Responsabilidades:**
- Mostrar video local y videos de peers
- Layout responsive basado en número de participantes
- Delegar renderizado de cada video a VideoTile

**Layout:**
```css
.video-grid-1 { grid-template-columns: 1fr; }          /* 1 video */
.video-grid-2 { grid-template-columns: repeat(2, 1fr); } /* 2 videos */
.video-grid-3 { grid-template-columns: repeat(2, 1fr); } /* 3 videos */
.video-grid-4 { grid-template-columns: repeat(2, 1fr); } /* 4 videos */
```

---

#### 5. **VideoTile.tsx** - Tile de Video Individual
**Responsabilidades:**
- Renderizar elemento `<video>` con autoPlay
- Mostrar label del peer
- Indicadores de audio/video activo
- Diferenciar video local (sin audio para evitar eco)

**Indicadores:**
```typescript
const audioIcon = audioEnabled ? '🎤' : '🔇';
const videoIcon = videoEnabled ? '📹' : '📷';
```

---

#### 6. **CallNotification.tsx** - Notificación de Llamada Entrante
**Responsabilidades:**
- Mostrar notificación con animación de entrada
- Indicar tipo de llamada (video/audio)
- Botones Accept/Reject
- Mostrar ID del peer que llama

**UI:**
```
┌─────────────────────────────────┐
│ 📞  Incoming 📹 Video Call      │
│     From Peer abc12345...       │
│                                 │
│     [✕ Reject]  [✓ Accept]     │
└─────────────────────────────────┘
```

---

#### 7. **ThemeSwitcher.tsx** - Cambio de Tema
**Responsabilidades:**
- Permitir selección entre 3 temas: Light, Dark, Modern
- Persistir tema en localStorage
- Aplicar tema al documento

**Temas Disponibles:**
```typescript
type Theme = 'light' | 'dark' | 'modern';

// light: Tema claro clásico
// dark: Tema oscuro (fondo #1E1E1E)
// modern: Inspirado en Microsoft Teams (fondo blanco, morado Teams)
```

**Implementación:**
```typescript
useEffect(() => {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
}, [theme]);
```

---

### Hooks Personalizados

#### 1. **useSignaling.ts** - Conexión WebSocket
**Propósito:** Gestionar la conexión WebSocket al servidor de señalización y coordinar el descubrimiento de peers.

**Uso de Hooks de React:**

**useState - Estado del hook:**
```typescript
const [isConnected, setIsConnected] = useState(false);
const [peers, setPeers] = useState<Set<string>>(new Set());
```

**useRef - Referencia persistente al client:**
```typescript
// El client debe persistir entre renders pero no causa re-renders
const clientRef = useRef<SignalingClient | null>(null);
```

**useEffect - Conexión y Cleanup:**
```typescript
useEffect(() => {
  let didCancel = false; // Bandera para prevenir state updates después de unmount

  // Solo crear client si no existe (importante para React Strict Mode)
  if (!clientRef.current) {
    const newClient = new SignalingClient(url);
    clientRef.current = newClient;

    // Registrar handlers de eventos
    newClient.on(SignalingMessageType.PEER_JOINED, (message) => {
      if (!didCancel) {  // Solo actualizar si el componente sigue montado
        const peerJoinedMsg = message as PeerJoinedMessage;
        setPeers((prev) => new Set(prev).add(peerJoinedMsg.payload.peerId));
      }
    });

    newClient.on(SignalingMessageType.PEER_LEFT, (message) => {
      if (!didCancel) {
        const peerLeftMsg = message as PeerLeftMessage;
        setPeers((prev) => {
          const newSet = new Set(prev);
          newSet.delete(peerLeftMsg.payload.peerId);
          return newSet;
        });
      }
    });

    // Conectar al servidor
    newClient.connect()
      .then(() => {
        if (!didCancel) {
          setIsConnected(true);
        }
      })
      .catch((error) => {
        if (!didCancel) {
          console.error('Failed to connect:', error);
          setIsConnected(false);
        }
      });
  }

  // Cleanup function
  return () => {
    didCancel = true;  // Prevenir state updates después de cleanup
    if (clientRef.current) {
      clientRef.current.disconnect();
      clientRef.current = null;
    }
    setIsConnected(false);
    setPeers(new Set());
  };
}, [url]);  // Solo volver a conectar si URL cambia
```

**useCallback - Callbacks memoizados:**
```typescript
// Solo recrear función si isConnected cambia
const joinRoom = useCallback((roomId: string, peerId: string) => {
  if (clientRef.current && isConnected) {
    clientRef.current.joinRoom(roomId, peerId);
  } else {
    console.warn('Attempted to join before connected');
  }
}, [isConnected]);

const sendMessage = useCallback((message: any) => {
  clientRef.current?.send(message);
}, []);
```

**Manejo de React Strict Mode:**
En desarrollo, React Strict Mode monta, desmonta y remonta componentes para detectar bugs. El hook maneja esto correctamente con:
- `clientRef` para persistir el client entre renders
- Bandera `didCancel` para ignorar actualizaciones asíncronas después de unmount
- Verificación `if (!clientRef.current)` para no crear clientes duplicados

**API:**
```typescript
interface UseSignalingResult {
  client: SignalingClient | null;
  isConnected: boolean;
  peers: Set<string>;
  joinRoom: (roomId: string, peerId: string) => void;
  leaveRoom: (roomId: string, peerId: string) => void;
  sendMessage: (message: any) => void;
  onMessage: (handler: (message: any) => void) => void;
}
```

---

#### 2. **useWebRTC.ts** - WebRTC Core
**Propósito:** Gestionar todas las conexiones WebRTC peer-to-peer.

**Responsabilidades:**
- Conectar al servidor de señalización
- Crear RTCPeerConnections con todos los peers
- Manejar ICE candidates
- Gestionar data channels para mensajes
- Gestionar media streams (video/audio/screen)
- Cleanup al desmontar

**API:**
```typescript
interface UseWebRTCReturn {
  peerId: string;
  peers: Peer[];
  sendData: (data: unknown) => void;           // Broadcast a todos
  sendDataToPeer: (peerId: string, data: unknown) => void;
  addTrack: (track: MediaStreamTrack, stream: MediaStream) => Promise<void>;
  removeAllTracks: () => Promise<void>;
  onDataReceived: (callback: (data: unknown) => void) => void;
  onRemoteTrack: (callback: (peerId: string, stream: MediaStream) => void) => void;
}
```

**Arquitectura Interna:**
```typescript
// Gestiona SignalingClient (WebSocket) y WebRTCManager (RTCPeerConnections)
const signalingClient = new SignalingClient(signalingServerUrl);
const webrtcManager = new WebRTCManager(signalingClient);

// Cuando un peer se conecta:
webrtcManager.createPeerConnection(peerId) → RTCPeerConnection
  → onicecandidate → send to signaling
  → ondatachannel → setup data channel
  → ontrack → remote media stream
```

**Flujo de Mensajes:**
```
App.sendData(message)
  ↓
useWebRTC.sendData()
  ↓
webrtcManager.sendData() → for each peer:
  ↓
peerConnection.dataChannel.send(JSON.stringify(message))
  ↓ (network)
Peer receives → webrtcManager.onDataReceived
  ↓
useWebRTC callback → App.onDataReceived
  ↓
Router en App → Hook correspondiente
```

---

#### 2. **useWhiteboard.ts** - Historial de Dibujo
**Propósito:** Gestionar el historial de dibujo con soporte para undo/redo.

**Estructura de Datos:**
```typescript
// Historial separado por peer
const peerHistories = new Map<string, {
  lines: Shape[],    // Array de todas las shapes
  pointer: number    // Índice actual (para undo/redo)
}>();
```

**API:**
```typescript
interface UseWhiteboardReturn {
  shapes: Shape[];                          // Todas las shapes visibles
  addShape: (shape: Shape) => void;         // Añadir nueva shape
  handleRemoteShape: (shape: Shape) => void; // Shape de peer
  undo: () => void;                         // Deshacer local
  redo: () => void;                         // Rehacer local
  canUndo: boolean;
  canRedo: boolean;
  handleRemoteUndoRedo: (message: UndoRedoPointerUpdateMessage) => void;
}
```

**Lógica de Undo/Redo:**
```typescript
// Undo
historyPointer--; // Retroceder puntero
broadcast({ type: UNDO_REDO_POINTER_UPDATE, newHistoryPointer });

// Redo
historyPointer++; // Avanzar puntero
broadcast({ type: UNDO_REDO_POINTER_UPDATE, newHistoryPointer });

// Calcular shapes visibles
shapes = peerHistories.flatMap(({ lines, pointer }) =>
  lines.slice(0, pointer + 1) // Solo hasta el puntero
);
```

---

#### 3. **useCursors.ts** - Cursores Colaborativos
**Propósito:** Mostrar la posición del cursor de cada peer en tiempo real.

**Estado:**
```typescript
const [peerCursors, setPeerCursors] = useState<Map<string, CursorState>>(new Map());

interface CursorState {
  peerId: string;
  x: number;
  y: number;
  visible: boolean;
  color: string; // Color único por peer
}
```

**Throttling:**
```typescript
// Throttle a 16ms (~60fps) para no saturar la red
const throttledSendCursor = throttle((x, y, visible) => {
  sendData({
    type: WhiteboardMessageType.CURSOR_MOVE,
    peerId, x, y, visible
  });
}, 16);
```

**Colores de Cursores:**
```typescript
// Asignar color único por peer basado en hash del ID
const assignColor = (peerId: string) => {
  const colors = ['#FF5722', '#2196F3', '#4CAF50', '#FFC107', '#9C27B0'];
  const hash = peerId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return colors[hash % colors.length];
};
```

---

#### 4. **useScreenShare.ts** - Compartir Pantalla
**Propósito:** Permitir compartir pantalla y recibir pantallas de peers.

**API:**
```typescript
interface UseScreenShareReturn {
  isSharing: boolean;
  peerScreens: Map<string, MediaStream>;
  startScreenShare: () => Promise<void>;
  stopScreenShare: () => void;
  handleScreenShareStart: (message: ScreenShareStartMessage) => void;
  handleScreenShareStop: (message: ScreenShareStopMessage) => void;
  handleRemoteScreenStream: (peerId: string, stream: MediaStream) => void;
}
```

**Implementación:**
```typescript
const startScreenShare = async () => {
  // Capturar pantalla
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { displaySurface: 'monitor' },
    audio: false
  });

  // Añadir track a todas las conexiones P2P
  for (const track of stream.getTracks()) {
    await addTrack(track, stream);
  }

  // Broadcast inicio
  sendData({
    type: WhiteboardMessageType.SCREEN_SHARE_START,
    peerId
  });

  setIsSharing(true);
  screenStreamRef.current = stream;

  // Auto-stop cuando usuario termina
  stream.getVideoTracks()[0].onended = () => stopScreenShare();
};
```

**Diferenciación Video vs Screen:**
```typescript
// En handleRemoteTrack del App.tsx:
const isScreenShare = videoTrack.getSettings().displaySurface !== undefined;
if (isScreenShare) {
  handleRemoteScreenStream(peerId, stream);
} else {
  handleRemoteVideoStream(peerId, stream);
}
```

---

#### 5. **useKeyboardShortcuts.ts** - Atajos de Teclado
**Propósito:** Proporcionar atajos de teclado para herramientas y acciones.

**Atajos:**
```typescript
// Herramientas
P → Pen
E → Eraser
L → Line
R → Rectangle
T → Text

// Acciones
Ctrl+Z → Undo
Ctrl+Y / Ctrl+Shift+Z → Redo
Space (hold) → Pan mode (cursor cambia a "grab")

// Zoom (con useZoomPan)
+ → Zoom in
- → Zoom out
0 → Reset zoom (1:1)
```

**Protección de Inputs:**
```typescript
// Ignorar atajos cuando usuario escribe texto
const isInputActive = (e: KeyboardEvent) => {
  const target = e.target as HTMLElement;
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.isContentEditable
  );
};

if (isInputActive(e)) return; // No procesar atajo
```

---

#### 6. **useZoomPan.ts** - Zoom y Pan
**Propósito:** Canvas infinito con zoom y pan local (no sincronizado).

**Estado:**
```typescript
interface ZoomPanState {
  scale: number;   // 0.1 - 5.0
  x: number;       // Offset X
  y: number;       // Offset Y
}

const [transform, setTransform] = useState<ZoomPanState>({
  scale: 1,
  x: 0,
  y: 0
});
```

**API:**
```typescript
interface UseZoomPanReturn {
  transform: ZoomPanState;
  zoomIn: () => void;
  zoomOut: () => void;
  resetZoom: () => void;
  handleWheel: (e: WheelEvent) => void;
  startPan: (x: number, y: number) => void;
  updatePan: (x: number, y: number) => void;
  endPan: () => void;
  stageToCanvas: (x: number, y: number) => Point;
  canvasToStage: (x: number, y: number) => Point;
}
```

**Zoom con Rueda del Ratón:**
```typescript
const handleWheel = (e: WheelEvent) => {
  e.preventDefault();

  // Determinar dirección
  const delta = e.deltaY > 0 ? -0.1 : 0.1;

  // Calcular nuevo scale
  const newScale = Math.max(0.1, Math.min(5, transform.scale + delta));

  // Zoom hacia posición del puntero (no hacia centro)
  const pointer = { x: e.clientX, y: e.clientY };
  const newX = pointer.x - (pointer.x - transform.x) * (newScale / transform.scale);
  const newY = pointer.y - (pointer.y - transform.y) * (newScale / transform.scale);

  setTransform({ scale: newScale, x: newX, y: newY });
};
```

---

#### 7. **useLaserPointer.ts** - Puntero Láser
**Propósito:** Puntero temporal para presentaciones que se auto-oculta.

**API:**
```typescript
interface UseLaserPointerReturn {
  peerLasers: Map<string, LaserPointer>;
  isLocalLaserActive: boolean;
  showLaser: (x: number, y: number) => void;
  hideLaser: () => void;
  handleLaserMessage: (msg: LaserPointerMessage) => void;
}

interface LaserPointer {
  peerId: string;
  x: number;
  y: number;
  visible: boolean;
}
```

**Auto-hide:**
```typescript
const showLaser = (x: number, y: number) => {
  // Limpiar timeout anterior
  if (laserTimeoutRef.current) {
    clearTimeout(laserTimeoutRef.current);
  }

  // Broadcast
  sendData({
    type: WhiteboardMessageType.LASER_POINTER,
    peerId, x, y, visible: true
  });

  setIsLocalLaserActive(true);

  // Auto-hide después de 2.5s
  laserTimeoutRef.current = setTimeout(() => {
    hideLaser();
  }, 2500);
};
```

**Activación:**
- **Shift + Click** en el Whiteboard
- Automático desde indicador UI

---

#### 8. **useReactions.ts** - Reacciones en Tiempo Real
**Propósito:** Emojis flotantes que aparecen y se animan hacia arriba.

**API:**
```typescript
interface UseReactionsReturn {
  activeReactions: Reaction[];
  sendReaction: (emoji: string, x: number, y: number) => void;
  handleReactionMessage: (msg: ReactionMessage) => void;
}

interface Reaction {
  id: string;
  peerId: string;
  emoji: string;
  x: number;
  y: number;
  timestamp: number;
}
```

**Auto-cleanup:**
```typescript
const sendReaction = (emoji: string, x: number, y: number) => {
  const reaction: Reaction = {
    id: uuidv4(),
    peerId, emoji, x, y,
    timestamp: Date.now()
  };

  // Broadcast
  sendData({
    type: WhiteboardMessageType.REACTION,
    ...reaction
  });

  // Añadir localmente
  setActiveReactions(prev => [...prev, reaction]);

  // Auto-remove después de 3s (duración de animación CSS)
  setTimeout(() => {
    setActiveReactions(prev => prev.filter(r => r.id !== reaction.id));
  }, 3000);
};
```

**Emojis Disponibles:**
```typescript
const emojis = ['👍', '❤️', '😂', '🎉', '👏', '🔥'];
```

---

#### 9. **useVideoAudio.ts** - Video/Audio Chat
**Propósito:** Gestionar llamadas de video/audio con señalización.

**API:**
```typescript
interface UseVideoAudioReturn {
  localStream: MediaStream | null;
  peerStreams: Map<string, PeerMediaStream>;
  isAudioEnabled: boolean;
  isVideoEnabled: boolean;
  isCallActive: boolean;
  incomingCall: IncomingCall | null;
  requestCall: () => Promise<void>;
  stopCall: () => Promise<void>;
  acceptCall: () => Promise<void>;
  rejectCall: () => void;
  toggleAudio: () => void;
  toggleVideo: () => void;
  addPeerStream: (peerId: string, stream: MediaStream) => void;
  handleCallRequest: (msg: CallRequestMessage) => void;
  handleCallAccept: (msg: CallAcceptMessage) => void;
  handleCallReject: (msg: CallRejectMessage) => void;
  handleCallEnd: (msg: CallEndMessage) => void;
}
```

**Flujo de Llamada:**
```
Peer A: requestCall()
  ↓
  1. Broadcast CALL_REQUEST
  2. Start local stream (getUserMedia)
  3. Add tracks to all peer connections

Peer B: handleCallRequest()
  ↓
  Display CallNotification → User clicks Accept/Reject

If Accept:
  ↓
  1. Broadcast CALL_ACCEPT
  2. Start local stream
  3. Add tracks to peer connections

Peer A: handleCallAccept()
  ↓
  (Ya tiene stream iniciado, no hace nada)

Both peers now have:
  - Local stream rendering
  - Remote streams from ontrack events
```

**Configuración de MediaStream:**
```typescript
const stream = await navigator.mediaDevices.getUserMedia({
  video: {
    width: 640,
    height: 480
  },
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true
  }
});
```

---

### Servicios

#### 1. **signaling-client.ts** - Cliente WebSocket
**Propósito:** Conectar al servidor de señalización para descubrimiento de peers.

**Responsabilidades:**
- Conectar al servidor WebSocket
- Enviar/recibir mensajes de señalización (offer, answer, ice-candidate)
- Notificar eventos: peer-joined, peer-left, offer, answer, ice-candidate
- Reconectar automáticamente si se pierde conexión

**API:**
```typescript
class SignalingClient extends EventEmitter {
  constructor(serverUrl: string, roomId: string);

  connect(): Promise<void>;
  disconnect(): void;
  sendOffer(targetPeerId: string, offer: RTCSessionDescriptionInit): void;
  sendAnswer(targetPeerId: string, answer: RTCSessionDescriptionInit): void;
  sendIceCandidate(targetPeerId: string, candidate: RTCIceCandidateInit): void;

  // Eventos emitidos:
  on('connected', (peerId: string) => void);
  on('peer-joined', (peerId: string) => void);
  on('peer-left', (peerId: string) => void);
  on('offer', (fromPeerId, offer) => void);
  on('answer', (fromPeerId, answer) => void);
  on('ice-candidate', (fromPeerId, candidate) => void);
}
```

**Mensajes WebSocket:**
```typescript
// Cliente → Servidor
{ type: 'join', roomId: string }
{ type: 'offer', targetPeerId: string, offer: RTCSessionDescriptionInit }
{ type: 'answer', targetPeerId: string, answer: RTCSessionDescriptionInit }
{ type: 'ice-candidate', targetPeerId: string, candidate: RTCIceCandidateInit }

// Servidor → Cliente
{ type: 'welcome', peerId: string, existingPeerIds: string[] }
{ type: 'peer-joined', peerId: string }
{ type: 'peer-left', peerId: string }
{ type: 'offer', fromPeerId: string, offer: RTCSessionDescriptionInit }
{ type: 'answer', fromPeerId: string, answer: RTCSessionDescriptionInit }
{ type: 'ice-candidate', fromPeerId: string, candidate: RTCIceCandidateInit }
```

---

#### 2. **webrtc-manager.ts** - Gestión RTCPeerConnection
**Propósito:** Crear y gestionar RTCPeerConnections con múltiples peers de forma robusta, evitando reconexiones innecesarias y manejando correctamente la renegociación.

**Responsabilidades:**
- Crear y **reutilizar** RTCPeerConnection para cada peer
- Configurar ICE servers (STUN)
- Gestionar data channels
- Gestionar media tracks (video/audio)
- Negociación y **renegociación** SDP (offer/answer) de forma segura
- Cleanup de conexiones
- Prevenir errores de "ICE restart" con validación de estados
- Manejar ICE candidates obsoletos

**API:**
```typescript
interface WebRTCManagerConfig {
  signalingClient: SignalingClient;
  peerId: string;
  iceServers: RTCIceServer[];
  onDataChannelOpen?: (peerId: string) => void;
  onRemoteTrack?: (peerId: string, stream: MediaStream) => void;
}

class WebRTCManager {
  constructor(config: WebRTCManagerConfig);

  // Métodos públicos
  async createOffer(remotePeerId: string): Promise<void>;
  async handleOffer(remotePeerId: string, offer: RTCSessionDescriptionInit): Promise<void>;
  async handleAnswer(remotePeerId: string, answer: RTCSessionDescriptionInit): Promise<void>;
  async handleIceCandidate(remotePeerId: string, candidate: RTCIceCandidateInit): Promise<void>;

  sendData(data: unknown, peerId?: string): void;  // Broadcast o envío específico
  async addTrack(track: MediaStreamTrack, stream: MediaStream): Promise<void>;
  async removeAllTracks(): Promise<void>;

  getPeerConnection(peerId: string): RTCPeerConnection | undefined;
  getDataChannel(peerId: string): RTCDataChannel | undefined;
  closePeerConnection(peerId: string): void;
  closeAllConnections(): void;
}
```

**Mejoras Implementadas (2024):**

**1. Reutilización de Conexiones:**
```typescript
private createPeerConnection(remotePeerId: string): RTCPeerConnection {
  // ✅ Verificar si ya existe una conexión activa
  const existingPc = this.peerConnections.get(remotePeerId);
  if (existingPc && existingPc.connectionState !== 'closed' &&
      existingPc.connectionState !== 'failed') {
    console.log(`Reutilizando conexión existente para ${remotePeerId}`);
    return existingPc; // Reutilizar para renegociación
  }

  // Solo crear nueva si no existe o está cerrada
  const pc = new RTCPeerConnection({ iceServers: this.config.iceServers });
  // ... configuración ...
}
```

**2. Validación de Estados en Negociación:**
```typescript
async handleOffer(remotePeerId: string, offer: RTCSessionDescriptionInit) {
  const pc = this.createPeerConnection(remotePeerId);

  // ✅ Prevenir negociaciones simultáneas
  if (pc.signalingState !== 'stable' && pc.signalingState !== 'have-remote-offer') {
    console.warn(`Ignorando offer, estado: ${pc.signalingState}`);
    return;
  }

  await pc.setRemoteDescription(offer);
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  // ... enviar answer ...
}

async handleAnswer(remotePeerId: string, answer: RTCSessionDescriptionInit) {
  const pc = this.peerConnections.get(remotePeerId);

  // ✅ Solo aceptar answer en el estado correcto
  if (pc.signalingState !== 'have-local-offer') {
    console.warn(`Ignorando answer, estado: ${pc.signalingState}`);
    return;
  }

  await pc.setRemoteDescription(answer);
}
```

**3. Manejo Robusto de ICE Candidates:**
```typescript
async handleIceCandidate(remotePeerId: string, candidate: RTCIceCandidateInit) {
  const pc = this.peerConnections.get(remotePeerId);

  // ✅ Verificar que remote description esté configurada
  if (!pc.remoteDescription) {
    console.warn('Remote description no configurada, ignorando ICE candidate');
    return;
  }

  try {
    await pc.addIceCandidate(new RTCIceCandidate(candidate));
  } catch (error) {
    // ✅ Ignorar silenciosamente errores "Unknown ufrag" (candidatos obsoletos)
    if (error.message.includes('Unknown ufrag')) {
      console.debug('Ignorando ICE candidate obsoleto');
    } else {
      console.error('Error añadiendo ICE candidate:', error);
    }
  }
}
```

**Configuración de RTCPeerConnection:**
```typescript
const pc = new RTCPeerConnection({
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
});

// Handlers de eventos
pc.onicecandidate = (event) => {
  if (event.candidate) {
    // Enviar ICE candidate al peer remoto vía signaling
    this.config.signalingClient.send({
      type: SignalingMessageType.ICE_CANDIDATE,
      from: this.config.peerId,
      to: remotePeerId,
      payload: event.candidate.toJSON()
    });
  }
};

pc.ondatachannel = (event) => {
  // Configurar data channel cuando el peer remoto lo crea
  this.setupDataChannel(remotePeerId, event.channel);
};

pc.ontrack = (event) => {
  // Recibir media stream (video/audio) del peer remoto
  if (this.config.onRemoteTrack && event.streams[0]) {
    this.config.onRemoteTrack(remotePeerId, event.streams[0]);
  }
};

pc.onconnectionstatechange = () => {
  console.log(`Estado de conexión: ${pc.connectionState}`);
  if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
    this.closePeerConnection(remotePeerId);
  }
};
```

**Flujo de Negociación SDP:**
```typescript
// 1. Peer A inicia conexión:
async createOffer(remotePeerId: string) {
  const pc = this.createPeerConnection(remotePeerId);  // Nueva conexión
  const dataChannel = pc.createDataChannel('data');     // Crear data channel
  this.setupDataChannel(remotePeerId, dataChannel);

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  // Enviar offer vía signaling
  this.config.signalingClient.send({
    type: SignalingMessageType.OFFER,
    from: this.config.peerId,
    to: remotePeerId,
    payload: offer
  });
}

// 2. Peer B recibe offer y responde:
async handleOffer(remotePeerId: string, offer: RTCSessionDescriptionInit) {
  const pc = this.createPeerConnection(remotePeerId);  // Nueva conexión
  await pc.setRemoteDescription(offer);

  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);

  // Enviar answer vía signaling
  this.config.signalingClient.send({
    type: SignalingMessageType.ANSWER,
    from: this.config.peerId,
    to: remotePeerId,
    payload: answer
  });
}

// 3. Peer A recibe answer:
async handleAnswer(remotePeerId: string, answer: RTCSessionDescriptionInit) {
  const pc = this.peerConnections.get(remotePeerId);
  await pc.setRemoteDescription(answer);
  // ✅ Conexión P2P establecida
}

// 4. Renegociación (añadir video/audio):
async addTrack(track: MediaStreamTrack, stream: MediaStream) {
  this.peerConnections.forEach(async (pc, peerId) => {
    // Verificar que el track no exista ya
    const trackExists = pc.getSenders().some(s => s.track?.id === track.id);
    if (!trackExists) {
      pc.addTrack(track, stream);

      // Crear nueva offer (renegociación)
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      // Enviar nueva offer
      this.config.signalingClient.send({
        type: SignalingMessageType.OFFER,
        from: this.config.peerId,
        to: peerId,
        payload: offer
      });
    }
  });
}
```

**Prevención de Problemas Comunes:**

1. **Error "ICE restart"**: Evitado reutilizando conexiones existentes en lugar de crear nuevas
2. **Error "Unknown ufrag"**: Ignorado silenciosamente, son ICE candidates obsoletos
3. **Negociaciones simultáneas**: Prevenidas verificando `signalingState` antes de procesar offers/answers
4. **Pérdida de tracks**: Verificamos que tracks no existan antes de añadirlos

---

### Utilidades

#### **throttle.ts** - Funciones de Throttling
```typescript
// Throttle con requestAnimationFrame (ideal para UI)
export function throttleRAF<T extends (...args: any[]) => void>(fn: T): T {
  let rafId: number | null = null;
  return ((...args: any[]) => {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(() => {
      fn(...args);
      rafId = null;
    });
  }) as T;
}

// Throttle con timeout (ideal para red)
export function throttle<T extends (...args: any[]) => void>(
  fn: T,
  delay: number
): T {
  let lastCall = 0;
  return ((...args: any[]) => {
    const now = Date.now();
    if (now - lastCall >= delay) {
      lastCall = now;
      fn(...args);
    }
  }) as T;
}

// Debounce (retrasar hasta que deje de llamarse)
export function debounce<T extends (...args: any[]) => void>(
  fn: T,
  delay: number
): T {
  let timeoutId: NodeJS.Timeout;
  return ((...args: any[]) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  }) as T;
}
```

---

## Arquitectura del Backend

### Estructura de Directorios
```
packages/backend/
├── src/
│   ├── index.ts              # Entry point
│   ├── server.ts             # Express + HTTP server
│   ├── signaling-server.ts   # WebSocket signaling
│   ├── file-upload.ts        # Gestión de archivos
│   └── types.ts              # Tipos TypeScript
├── uploads/                  # Archivos subidos (gitignore)
└── package.json
```

---

### Componentes del Backend

#### 1. **index.ts** - Entry Point
**Responsabilidades:**
- Inicializar servidor HTTP
- Inicializar servidor de señalización WebSocket
- Manejar errores no capturados
- Graceful shutdown

```typescript
import { createServer } from './server';
import { SignalingServer } from './signaling-server';

const PORT = process.env.PORT || 3001;
const httpServer = createServer();

const signalingServer = new SignalingServer(httpServer);
signalingServer.start();

httpServer.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, closing server...');
  httpServer.close(() => {
    signalingServer.stop();
    process.exit(0);
  });
});
```

---

#### 2. **server.ts** - Express + HTTP Server
**Responsabilidades:**
- Configurar Express con CORS
- Servir archivos estáticos (frontend build)
- Endpoints para subida de archivos
- Endpoints para descarga de archivos

**Endpoints:**
```typescript
// POST /api/upload
// Multipart form-data con archivo
// Response: { fileId, fileName, fileSize, fileType, url }

// GET /api/files/:fileId
// Descarga de archivo por ID
// Response: Stream del archivo

// GET /api/health
// Health check
// Response: { status: 'ok' }
```

**Configuración CORS:**
```typescript
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true
}));
```

**Servir Frontend:**
```typescript
// En producción, servir build del frontend
app.use(express.static(path.join(__dirname, '../../frontend/dist')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../../frontend/dist/index.html'));
});
```

---

#### 3. **signaling-server.ts** - Servidor de Señalización WebSocket
**Propósito:** Facilitar el descubrimiento de peers y la negociación SDP para WebRTC.

**Responsabilidades:**
- Gestionar conexiones WebSocket
- Asignar IDs únicos a cada peer
- Gestionar rooms (salas)
- Retransmitir mensajes de señalización entre peers
- Notificar cuando peers se unen/salen

**Estructura de Datos:**
```typescript
// Mapa de conexiones WebSocket
const connections = new Map<string, {
  ws: WebSocket,
  peerId: string,
  roomId: string
}>();

// Mapa de rooms
const rooms = new Map<string, Set<string>>(); // roomId → Set<peerId>
```

**Mensajes WebSocket:**
```typescript
// Cliente → Servidor
interface JoinMessage {
  type: 'join';
  roomId: string;
}

interface OfferMessage {
  type: 'offer';
  targetPeerId: string;
  offer: RTCSessionDescriptionInit;
}

interface AnswerMessage {
  type: 'answer';
  targetPeerId: string;
  answer: RTCSessionDescriptionInit;
}

interface IceCandidateMessage {
  type: 'ice-candidate';
  targetPeerId: string;
  candidate: RTCIceCandidateInit;
}

// Servidor → Cliente
interface WelcomeMessage {
  type: 'welcome';
  peerId: string;
  existingPeerIds: string[];
}

interface PeerJoinedMessage {
  type: 'peer-joined';
  peerId: string;
}

interface PeerLeftMessage {
  type: 'peer-left';
  peerId: string;
}

interface RelayedOfferMessage {
  type: 'offer';
  fromPeerId: string;
  offer: RTCSessionDescriptionInit;
}

interface RelayedAnswerMessage {
  type: 'answer';
  fromPeerId: string;
  answer: RTCSessionDescriptionInit;
}

interface RelayedIceCandidateMessage {
  type: 'ice-candidate';
  fromPeerId: string;
  candidate: RTCIceCandidateInit;
}
```

**Flujo de Señalización:**
```
1. Cliente se conecta vía WebSocket
   ↓
2. Servidor asigna peerId único (UUID)
   ↓
3. Cliente envía { type: 'join', roomId: 'room123' }
   ↓
4. Servidor responde:
   - { type: 'welcome', peerId: 'abc...', existingPeerIds: ['def...', 'ghi...'] }
   - Notifica a otros peers: { type: 'peer-joined', peerId: 'abc...' }
   ↓
5. Cliente crea RTCPeerConnections con existingPeerIds
   ↓
6. Negociación SDP:
   - Cliente A → Servidor: { type: 'offer', targetPeerId: 'B', offer: ... }
   - Servidor → Cliente B: { type: 'offer', fromPeerId: 'A', offer: ... }
   - Cliente B → Servidor: { type: 'answer', targetPeerId: 'A', answer: ... }
   - Servidor → Cliente A: { type: 'answer', fromPeerId: 'B', answer: ... }
   ↓
7. ICE Candidates:
   - Cliente A → Servidor: { type: 'ice-candidate', targetPeerId: 'B', candidate: ... }
   - Servidor → Cliente B: { type: 'ice-candidate', fromPeerId: 'A', candidate: ... }
   ↓
8. Conexión P2P establecida, comunicación directa sin servidor
```

**Implementación:**
```typescript
class SignalingServer {
  private wss: WebSocketServer;
  private connections = new Map<WebSocket, { peerId: string, roomId: string }>();
  private rooms = new Map<string, Set<string>>();

  constructor(httpServer: http.Server) {
    this.wss = new WebSocketServer({ server: httpServer });
  }

  start() {
    this.wss.on('connection', (ws: WebSocket) => {
      const peerId = uuidv4();

      ws.on('message', (data) => {
        const message = JSON.parse(data.toString());
        this.handleMessage(ws, peerId, message);
      });

      ws.on('close', () => {
        this.handleDisconnect(ws, peerId);
      });
    });
  }

  private handleMessage(ws: WebSocket, peerId: string, message: any) {
    switch (message.type) {
      case 'join':
        this.handleJoin(ws, peerId, message.roomId);
        break;
      case 'offer':
        this.relayToPeer(message.targetPeerId, {
          type: 'offer',
          fromPeerId: peerId,
          offer: message.offer
        });
        break;
      case 'answer':
        this.relayToPeer(message.targetPeerId, {
          type: 'answer',
          fromPeerId: peerId,
          answer: message.answer
        });
        break;
      case 'ice-candidate':
        this.relayToPeer(message.targetPeerId, {
          type: 'ice-candidate',
          fromPeerId: peerId,
          candidate: message.candidate
        });
        break;
    }
  }

  private handleJoin(ws: WebSocket, peerId: string, roomId: string) {
    // Guardar conexión
    this.connections.set(ws, { peerId, roomId });

    // Añadir a room
    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, new Set());
    }
    const room = this.rooms.get(roomId)!;
    const existingPeerIds = Array.from(room);
    room.add(peerId);

    // Enviar welcome
    ws.send(JSON.stringify({
      type: 'welcome',
      peerId,
      existingPeerIds
    }));

    // Notificar a otros
    this.broadcastToRoom(roomId, {
      type: 'peer-joined',
      peerId
    }, peerId); // Excluir al que se unió
  }

  private handleDisconnect(ws: WebSocket, peerId: string) {
    const connection = this.connections.get(ws);
    if (!connection) return;

    const { roomId } = connection;

    // Remover de room
    const room = this.rooms.get(roomId);
    if (room) {
      room.delete(peerId);
      if (room.size === 0) {
        this.rooms.delete(roomId);
      }
    }

    // Notificar a otros
    this.broadcastToRoom(roomId, {
      type: 'peer-left',
      peerId
    });

    this.connections.delete(ws);
  }

  private relayToPeer(targetPeerId: string, message: any) {
    for (const [ws, conn] of this.connections.entries()) {
      if (conn.peerId === targetPeerId) {
        ws.send(JSON.stringify(message));
        break;
      }
    }
  }

  private broadcastToRoom(roomId: string, message: any, excludePeerId?: string) {
    for (const [ws, conn] of this.connections.entries()) {
      if (conn.roomId === roomId && conn.peerId !== excludePeerId) {
        ws.send(JSON.stringify(message));
      }
    }
  }
}
```

---

#### 4. **file-upload.ts** - Gestión de Archivos
**Propósito:** Permitir subida y descarga de archivos (imágenes, PDFs) en la pizarra.

**Responsabilidades:**
- Configurar multer para multipart/form-data
- Validar tipos de archivos
- Generar IDs únicos para archivos
- Almacenar archivos en disco
- Servir archivos para descarga

**Configuración Multer:**
```typescript
import multer from 'multer';
import path from 'path';

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const fileId = uuidv4();
    const ext = path.extname(file.originalname);
    cb(null, `${fileId}${ext}`);
  }
});

const fileFilter = (req: any, file: any, cb: any) => {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and PDF are allowed.'));
  }
};

export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10 MB
  }
});
```

**Endpoint de Subida:**
```typescript
app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const fileId = path.parse(req.file.filename).name;
  res.json({
    fileId,
    fileName: req.file.originalname,
    fileSize: req.file.size,
    fileType: req.file.mimetype,
    url: `/api/files/${fileId}`
  });
});
```

**Endpoint de Descarga:**
```typescript
app.get('/api/files/:fileId', (req, res) => {
  const { fileId } = req.params;
  const uploadDir = path.join(__dirname, '../uploads');

  // Buscar archivo con ese fileId
  const files = fs.readdirSync(uploadDir);
  const file = files.find(f => f.startsWith(fileId));

  if (!file) {
    return res.status(404).json({ error: 'File not found' });
  }

  const filePath = path.join(uploadDir, file);
  res.sendFile(filePath);
});
```

---

## Flujo de Comunicación

### 1. Establecimiento de Conexión WebRTC

```
┌─────────┐                    ┌──────────────┐                    ┌─────────┐
│ Peer A  │                    │   Signaling  │                    │ Peer B  │
│         │                    │    Server    │                    │         │
└────┬────┘                    └──────┬───────┘                    └────┬────┘
     │                                │                                 │
     │  1. WebSocket connect          │                                 │
     ├───────────────────────────────>│                                 │
     │                                │                                 │
     │  2. join { roomId: 'abc' }     │                                 │
     ├───────────────────────────────>│                                 │
     │                                │                                 │
     │  3. welcome { peerId, [] }     │                                 │
     │<───────────────────────────────┤                                 │
     │                                │                                 │
     │                                │  4. WebSocket connect           │
     │                                │<────────────────────────────────┤
     │                                │                                 │
     │                                │  5. join { roomId: 'abc' }      │
     │                                │<────────────────────────────────┤
     │                                │                                 │
     │  6. peer-joined { peerId: B }  │                                 │
     │<───────────────────────────────┤                                 │
     │                                │                                 │
     │                                │  7. welcome { peerId, [A] }     │
     │                                ├────────────────────────────────>│
     │                                │                                 │
     │  8. Create RTCPeerConnection(B)│                                 │
     │  9. createOffer()              │                                 │
     │ 10. setLocalDescription()      │                                 │
     │                                │                                 │
     │ 11. offer { target: B, ... }   │                                 │
     ├───────────────────────────────>│                                 │
     │                                │                                 │
     │                                │ 12. offer { from: A, ... }      │
     │                                ├────────────────────────────────>│
     │                                │                                 │
     │                                │ 13. Create RTCPeerConnection(A) │
     │                                │ 14. setRemoteDescription(offer) │
     │                                │ 15. createAnswer()              │
     │                                │ 16. setLocalDescription()       │
     │                                │                                 │
     │                                │ 17. answer { target: A, ... }   │
     │                                │<────────────────────────────────┤
     │                                │                                 │
     │ 18. answer { from: B, ... }    │                                 │
     │<───────────────────────────────┤                                 │
     │                                │                                 │
     │ 19. setRemoteDescription()     │                                 │
     │                                │                                 │
     │ 20. ICE candidates exchange    │                                 │
     │<──────────────────────────────>│<───────────────────────────────>│
     │                                │                                 │
     │ 21. ✅ P2P connection established                                │
     │<═══════════════════════════════════════════════════════════════>│
     │                                │                                 │
     │ 22. Data Channel messages      │                                 │
     │<═══════════════════════════════════════════════════════════════>│
     │ (Drawing, cursor, laser, etc.) │                                 │
     │                                │                                 │
```

---

### 2. Flujo de Mensajes de Dibujo

```
User draws on canvas
  ↓
Whiteboard.handleMouseUp()
  ↓
Create Shape object
  ↓
onDraw(shape)
  ↓
App.handleLocalDraw(shape)
  ↓
useWhiteboard.addShape(shape) → Add to local history
  ↓
sendData({ type: DRAW, shape })
  ↓
useWebRTC.sendData()
  ↓
webrtcManager.sendData() → for each peer:
  ↓
dataChannel.send(JSON.stringify({ type: DRAW, shape }))
  ↓ (network P2P)
Peer receives → dataChannel.onmessage
  ↓
webrtcManager.emit('data', { type: DRAW, shape })
  ↓
useWebRTC callback → App.onDataReceived({ type: DRAW, shape })
  ↓
Router en App → handleRemoteShape(shape)
  ↓
useWhiteboard.handleRemoteShape(shape) → Add to remote peer history
  ↓
shapes state updated → Whiteboard re-renders → Shape visible
```

---

### 3. Flujo de Llamada de Video

```
User clicks "📹 Call" button
  ↓
requestCall()
  ↓
1. Broadcast { type: CALL_REQUEST, from: peerId, hasVideo, hasAudio }
2. Start local stream (getUserMedia)
3. Add all tracks to all peer connections
  ↓ (network)
Peer receives CALL_REQUEST
  ↓
handleCallRequest(message)
  ↓
setIncomingCall({ from, hasVideo, hasAudio })
  ↓
CallNotification component renders
  ↓
User clicks "✓ Accept"
  ↓
acceptCall()
  ↓
1. Broadcast { type: CALL_ACCEPT, from: peerId }
2. Start local stream
3. Add all tracks to peer connections
4. Clear incoming call notification
  ↓ (network)
Original caller receives CALL_ACCEPT
  ↓
handleCallAccept()
  ↓
(Already has stream started, do nothing)
  ↓
Both peers have:
- Local stream rendering in VideoGrid
- Waiting for ontrack events...
  ↓
RTCPeerConnection.ontrack fires
  ↓
webrtcManager.emit('remote-track', track, stream, fromPeerId)
  ↓
useWebRTC → handleRemoteTrack(fromPeerId, stream)
  ↓
Check if screen share or video/audio
  ↓
If video/audio → addPeerStream(fromPeerId, stream)
  ↓
peerStreams Map updated → VideoGrid re-renders → Remote video visible
```

---

## Tipos y Mensajes Compartidos

### Paquete Shared

**Archivo:** `/packages/shared/src/types/whiteboard.ts`

Este paquete contiene todos los tipos TypeScript compartidos entre frontend y backend:

#### Enums
```typescript
export enum DrawingTool {
  PEN = 'pen',
  ERASER = 'eraser',
  LINE = 'line',
  RECTANGLE = 'rectangle',
  RECTANGLE_FILLED = 'rectangle-filled',
  ELLIPSE = 'ellipse',
  ELLIPSE_FILLED = 'ellipse-filled',
  TEXT = 'text',
  SELECT = 'select',
  // Nuevos brush types (Diciembre 2024)
  SPRAY = 'spray',
  CALLIGRAPHY = 'calligraphy',
  MARKER = 'marker',
}

export enum BrushShape {
  ROUND = 'round',   // Trazos suaves y redondeados
  SQUARE = 'square', // Esquinas afiladas
  FLAT = 'flat',     // Pincel plano/cincel (más ancho)
}


export enum WhiteboardMessageType {
  DRAW = 'draw',
  UNDO_REDO_POINTER_UPDATE = 'undo-redo-pointer-update',
  INITIAL_STATE = 'initial-state',
  REQUEST_INITIAL_STATE = 'request-initial-state',
  FILE_AVAILABLE = 'file-available',
  CURSOR_MOVE = 'cursor-move',
  SCREEN_SHARE_START = 'screen-share-start',
  SCREEN_SHARE_STOP = 'screen-share-stop',
  LASER_POINTER = 'laser-pointer',
  REACTION = 'reaction',
  CALL_REQUEST = 'call-request',
  CALL_ACCEPT = 'call-accept',
  CALL_REJECT = 'call-reject',
  CALL_END = 'call-end',
}
```

#### Shapes
```typescript
export interface Point {
  x: number;
  y: number;
}

export interface DrawingStyle {
  color: string;
  lineWidth: number;
  opacity: number;
  fill?: string;
  fontFamily?: string;
  fontSize?: number;
  brushShape?: BrushShape; // Forma del pincel (Diciembre 2024)
}

export interface BaseShape {
  id: string;
  type: DrawingTool;
  style: DrawingStyle;
  createdBy: string;
  createdAt: number;
}

export interface PathShape extends BaseShape {
  type: DrawingTool.PEN | DrawingTool.ERASER | DrawingTool.SPRAY | DrawingTool.CALLIGRAPHY | DrawingTool.MARKER;
  points: number[]; // [x1, y1, x2, y2, ...] formato Konva
}

export interface LineShape extends BaseShape {
  type: DrawingTool.LINE;
  start: Point;
  end: Point;
}

export interface RectangleShape extends BaseShape {
  type: DrawingTool.RECTANGLE | DrawingTool.RECTANGLE_FILLED;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EllipseShape extends BaseShape {
  type: DrawingTool.ELLIPSE | DrawingTool.ELLIPSE_FILLED;
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
}

export interface TextShape extends BaseShape {
  type: DrawingTool.TEXT;
  x: number;
  y: number;
  text: string;
}

export type Shape =
  | PathShape
  | LineShape
  | RectangleShape
  | EllipseShape
  | TextShape;
```

#### Mensajes WebRTC
```typescript
export interface DrawMessage {
  type: WhiteboardMessageType.DRAW;
  shape: Shape;
}

export interface UndoRedoPointerUpdateMessage {
  type: WhiteboardMessageType.UNDO_REDO_POINTER_UPDATE;
  targetPeerId: string;
  newHistoryPointer: number;
}

export interface InitialStateMessage {
  type: WhiteboardMessageType.INITIAL_STATE;
  peerHistories: Record<string, SerializablePeerHistory>;
}

export interface RequestInitialStateMessage {
  type: WhiteboardMessageType.REQUEST_INITIAL_STATE;
  fromPeerId: string;
}

export interface FileAvailableMessage {
  type: WhiteboardMessageType.FILE_AVAILABLE;
  fileId: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  fromPeerId: string;
  uploadedAt: number;
}

export interface CursorMoveMessage {
  type: WhiteboardMessageType.CURSOR_MOVE;
  peerId: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface ScreenShareStartMessage {
  type: WhiteboardMessageType.SCREEN_SHARE_START;
  peerId: string;
}

export interface ScreenShareStopMessage {
  type: WhiteboardMessageType.SCREEN_SHARE_STOP;
  peerId: string;
}

export interface LaserPointerMessage {
  type: WhiteboardMessageType.LASER_POINTER;
  peerId: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface ReactionMessage {
  type: WhiteboardMessageType.REACTION;
  peerId: string;
  emoji: string;
  x: number;
  y: number;
  id: string;
  timestamp: number;
}

export interface CallRequestMessage {
  type: WhiteboardMessageType.CALL_REQUEST;
  from: string;
  hasVideo: boolean;
  hasAudio: boolean;
}

export interface CallAcceptMessage {
  type: WhiteboardMessageType.CALL_ACCEPT;
  from: string;
}

export interface CallRejectMessage {
  type: WhiteboardMessageType.CALL_REJECT;
  from: string;
}

export interface CallEndMessage {
  type: WhiteboardMessageType.CALL_END;
  from: string;
}

export type WhiteboardMessage =
  | DrawMessage
  | UndoRedoPointerUpdateMessage
  | InitialStateMessage
  | RequestInitialStateMessage
  | FileAvailableMessage
  | CursorMoveMessage
  | ScreenShareStartMessage
  | ScreenShareStopMessage
  | LaserPointerMessage
  | ReactionMessage
  | CallRequestMessage
  | CallAcceptMessage
  | CallRejectMessage
  | CallEndMessage;
```

---

## Resumen de Tecnologías

### Frontend
- **React 18** - Framework UI
- **TypeScript** - Type safety
- **Konva.js** - Canvas rendering
- **React Konva** - Konva bindings para React
- **WebRTC API** - Comunicación P2P
- **WebSocket API** - Señalización inicial
- **Vite** - Build tool
- **pnpm** - Package manager

### Backend
- **Node.js** - Runtime
- **Express** - HTTP server
- **ws** - WebSocket server
- **multer** - File upload
- **TypeScript** - Type safety
- **uuid** - ID generation

### Protocolos
- **WebRTC** - Video, audio, data channels P2P
- **WebSocket** - Señalización y descubrimiento
- **STUN** - NAT traversal (Google STUN servers)
- **HTTP/HTTPS** - API REST, file upload/download

---

## Características Implementadas

### Core Features
✅ Dibujo colaborativo en tiempo real
✅ Undo/Redo por peer
✅ Cursores colaborativos
✅ Arquitectura P2P escalable

### Herramientas de Dibujo
✅ **Pen** - Dibujo libre estándar
✅ **Marker** - Trazo semi-transparente (Diciembre 2024)
✅ **Spray** - Aerógrafo con partículas aleatorias (Diciembre 2024)
✅ **Calligraphy** - Trazo caligráfico (Diciembre 2024)
✅ **Eraser** - Borrador
✅ **Line** - Líneas rectas
✅ **Text** - Insertar texto con selector de fuente

### Herramientas de Formas
✅ **Rectangle** - Rectángulos (borde y relleno)
✅ **Ellipse** - Elipses (borde y relleno)

### Sistema de Colores
✅ **Advanced Color Picker** (Diciembre 2024)
  - 5 paletas predefinidas (Basic, Material, Pastel, Earth, Neon)
  - Historial de colores recientes (localStorage)
  - Sliders RGB y HSL
  - Input hexadecimal

### UI/UX
✅ **Toolbar con secciones colapsables** (Diciembre 2024)
✅ Sistema de temas (Light, Dark, Modern)
✅ Atajos de teclado
✅ Zoom y Pan (local, no sincronizado)

### Colaboración
✅ Puntero láser (Shift+Click)
✅ Reacciones en tiempo real (emojis flotantes)
✅ Video/Audio chat con señalización (accept/reject)
✅ Compartir pantalla
✅ Subida y descarga de archivos

### Arquitectura
✅ **Context API refactor** (Diciembre 2024)
  - WebRTCContext para networking
  - WhiteboardContext para estado de dibujo
  - Separación de responsabilidades
  - Mejor testabilidad y mantenibilidad

---

## Próximas Mejoras Sugeridas

- [ ] Herramienta SELECT para mover/editar shapes
- [ ] Persistencia de pizarra en base de datos
- [ ] TURN server para NAT traversal completo
- [ ] Autenticación de usuarios
- [ ] Chat de texto
- [ ] Grabación de sesiones
- [ ] Exportar pizarra como imagen/PDF
- [ ] Capas (layers) para organizar dibujos
- [ ] Modo presentación
- [ ] Integración con servicios cloud (Google Drive, Dropbox)

---

**Fin de la Documentación de Arquitectura**
