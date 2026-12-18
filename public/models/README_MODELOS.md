# Modelos 3D Personalizados (`.fbx` o `.glb`)

Esta carpeta carga automáticamente tus modelos **`.fbx`** (ideal para Meshy / Tripo3D / Mixamo) o **`.glb`** sin cambiar código.

## Nombres de archivo detectados automáticamente

Coloca los archivos directamente aquí (`public/models/`):

| Archivo (elige `.fbx` o `.glb`) | Uso en el juego | Altura automática |
|---|---|---|
| `fake_jimmy.fbx` o `fake_jimmy.glb` | Boss Final: **Fake Jimmy** (conserva Escoba, Cacique y AXE en sus 3 fases!) | ~4.3 m |
| `rat_base.fbx` o `rat_base.glb` | Modelo base de las ratas jugadoras | ~1.45 m |

### Enemigos opcionales (agregar nombre en `manifest.json` si los usas)
- `enemy_roach.fbx` / `.glb`
- `enemy_ant.fbx` / `.glb`
- `enemy_moth.fbx` / `.glb`
- `enemy_rag.fbx` / `.glb`
- `miniboss_blender.fbx` / `.glb`
- `bollo_pan.fbx` / `.glb`

## Recomendación para tu descarga
- Formato: **`.fbx`** (incluye texturas embebidas y es compatible directo con **Mixamo** si quieres ponerle animaciones gratis).
- Origen: **Fondo** (pies en el suelo, tal como ya lo tienes seleccionado).
- Nota de rendimiento para Netlify: si el `.fbx` pesa más de 10–15 MB, luego puedes abrirlo en **Blender** y exportarlo como `.glb` con compresión para que tus amigos carguen al instante, pero para probar ya mismo **`.fbx` funciona directo**!
