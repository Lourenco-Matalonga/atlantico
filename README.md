# ATLÂNTICO — Scooter Porto & Surf Nazaré

Two real-time 3D Portuguese worlds playable directly in the browser on desktop and mobile — zero installs, zero bundled 3D asset files. Porto is the real city, streamed as open map data; Nazaré and every sound are generated in code.

**[Play Live →](https://lourenco-matalonga.github.io/atlantico/)**

---

## The Two Games

### 1. Scooter Porto
An open-world sandbox in the **whole real city of Porto**, from the Foz lighthouse to the Dragão, plus Vila Nova de Gaia and Matosinhos. Glide down from a drone orbit over the Douro, then drive, walk, steal and run from the police:
- **Real map, real hills:** satellite imagery draped over true elevation (drawn 1.25× taller), every OpenStreetMap building at its real footprint and height, and a one-tap **Map 3D** style
- **Street-level detail:** buildings around you get façades with windows, balconies, azulejos and tiled roofs, lit up at dusk. The façade pattern is generated, not photographed
- **Four Douro bridges** modelled on their real abutments and deck heights, including both decks of the **Ponte Dom Luís I**
- **On foot or in 6 vehicles** (`E`): Vespa, supercar, classic taxi, superbike, armored cash van and PSP cruiser, each with its own handling, weight and sound, on real hills and between walls you slide along. Steal them from live traffic that follows the real streets, or call one with `V`
- **Wardrobe** (`U`): 6 outfits, any top colour and 5 kinds of headgear, worn live on foot and in the saddle. Out of sight of the police, a new outfit sheds stars
- **Heists** (`G`): 5 golden rings across the city, plus the armored vans. Cash is saved between visits
- **Gear** (`1`–`4`, fire with `X` or a click): hands, 9 mm, SMG, and an EMP that stops a cruiser for 6 seconds
- **0–5 wanted stars:** up to 4 cruisers hunt along the streets. Stay 200 m ahead for 10 seconds, change clothes, or get cornered and pay €500
- **Nothing pops up over the road:** prompts are small corner pills, and passing one of the **8 landmarks** only chimes and ticks the counter. **Places** (`M`) jumps to any of them, or to 4 stops further afield
- **3 cameras:** Chase, Wide, and a free Drone (drag, pinch, tilt, fly, then *Drop Here*), with 3 moods (*Golden*, *Noon*, *Dusk*)

Porto needs a network connection. Data and imagery: [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) (Esri, Maxar, Earthstar Geographics), [OpenFreeMap](https://openfreemap.org) / OpenMapTiles / © OpenStreetMap contributors, and [Mapzen terrain tiles](https://registry.opendata.aws/terrain-tiles/) on AWS. Check Esri's terms before any commercial use.

### 2. Surf Nazaré
Tow in behind a safety jet-ski at **Praia do Norte** beneath the **Fort of São Miguel Arcanjo & Farol da Nazaré** lighthouse and drop down 15 m to 30 m Atlantic canyon walls:
- **Synchronized ocean shader & physics:** custom GLSL vertex/fragment ocean shader with translucent sunlit emerald crests, curling hollow barrel canopy, and deterministic wave math verified against the shader by automated tests
- **3 swell sizes & 3 weather moods:** Classic 15 m, Nazaré 22 m, and World-Record 30 m Giant across *Golden*, *Storm*, and *Glassy* conditions
- **An A-frame that breaks both ways:** pick **left** (toward the lighthouse) or **right** (down the open wall) on the rope with `A`/`D`, drop in with `Space`, and change your mind until the peak throws
- **Big-wave surf loop:** jet-ski tow-in, gravity-driven drops, bottom turns, snaps and cutbacks on either wall, and barrels where the surfer tucks automatically (`Shift` grabs the rail for more points)
- **3 camera modes:** Chase, Barrel FPV, and Cliffside Heli-Cam

---

## Mobile & Desktop First
- Responsive multi-touch virtual joystick and thumb pads (`pointerId`-tracked) in both portrait and landscape
- Adaptive quality scaling (`Auto` / `High` / `Performance`) and automatic DPR downscaling on constrained GPUs
- Zero-asset procedural **WebAudio** engine (four kinds of motor + calçada rumble + horns + sirens + gunshots + Portuguese guitar chimes; Atlantic swell roar + barrel resonance + rail spray)
- Persistent local progress for cash, outfit, discovered landmarks, distance ridden, biggest waves, longest barrels, and high scores

---

## Development

```bash
pnpm install
pnpm dev       # local dev server (accessible on LAN for phone testing)
pnpm test      # Vitest unit, simulation & shader-parity tests
pnpm check     # TypeScript strict typecheck
pnpm build     # production build (dist/)
```

Built with **TypeScript**, **React 19**, **Three.js**, **MapLibre GL JS**, **Custom GLSL Shaders**, **WebAudio API**, **Vite 6**, and **Vitest**.
