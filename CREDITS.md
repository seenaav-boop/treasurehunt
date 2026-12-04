# Credits & Asset Provenance — Treasure Hunt: Wild Kingdoms

## Procedural 3D Models, Textures & Audio (Zero External Asset Dependencies)

All 3D geometry, textures, animations, and audio in **Treasure Hunt: Wild Kingdoms** are procedurally generated in-code so the application runs offline with zero external 404 dependencies:

- **Sculpted Human Explorers & 20 Animations (`src/player/HumanoidRig.ts`, `src/player/WeaponModels.ts`, `src/utils/textures.ts`)**:
  Procedurally sculpted anatomical human explorer and rival rigs using `THREE.LatheGeometry` limbs/torso, sculpted cranium/jaw, sclera/iris/pupil eyes with blinking eyelids and reactive eyebrows, nose, sculpted lips, ears, 4 hairstyles, 5-fingered articulated hands with weapon sockets (`wooden_sword`, `iron_sword`, `battle_axe`, `bow`, `crossbow`, `magic_staff`), layered explorer jackets, cargo trousers, boots, 3 backpack styles, and 4 accessories. Animated via `THREE.AnimationMixer` across 20 clips (`idle`, `walk`, `run`, `jump`, `fall`, `land`, `collect`, `crouch`, `climb`, `swim`, `slide`, `swing`, `openChest`, `puzzle`, `damage`, `victory`, `defeat`, `attackMelee`, `attackRanged`, `death`).
- **3 Playable Worlds, Guardian Boss, Puzzles, Secrets & Wildlife (`src/game/worlds/worldConfigs.ts`, `src/world/*`)**:
  Three selectable 240×240m worlds (*Mysterious Jungle*, *Sunlit Oasis Canyon*, *Obsidian Highlands*) with Rapier 3D `TrimeshCollider` terrain, instanced composite trees & boulders, wind-animated foliage, flowing rivers & waterfalls, 28-plank suspension bridge, Sentinel Guardian boss challenge, Camp Safe Zone armory, interactive rotating-ring & lunar sequence puzzles, hidden waterfall grotto & crouch-only underground vault, climbable vine walls, canyon rope swings, dynamic weather/earthquake/day-night cycle, and instanced birds/butterflies/critters.
- **PBR Surface Textures & IBL (`src/utils/textures.ts`, `src/effects/SceneEnvironment.tsx`)**:
  Procedurally painted HTML5 Canvas skin, woven fabric, terrain, rock, bark, plank, ruin, and water ripple maps (`SRGBColorSpace` for color maps, linear for data maps), paired with Three.js `RoomEnvironment` PMREM studio lighting and continuous day/night sun/moon sky interpolation.
- **Surface-Aware Spatial Web Audio (`src/audio/soundEngine.ts`)**:
  100% procedural Web Audio API synthesis (spatialized river/waterfall/wind/rain ambience, grass/stone/wood/water footsteps, low-stamina breathing, melee/ranged/magic weapon SFX, Guardian roars, coin/shop chimes, respawn chimes, chest opening, puzzle clicks, secret discovery fanfare, danger warnings, and rarity-scaled treasure chimes).

## Core Open-Source Libraries

- **React 19** (MIT)
- **Three.js** (MIT)
- **React Three Fiber & Drei** (MIT)
- **Rapier 3D Physics (`@react-three/rapier`)** (Apache-2.0 / MIT)
- **React Three Postprocessing** (MIT)
- **Zustand** (MIT)
- **Lucide React** (ISC)
- **Tailwind CSS** (MIT)
