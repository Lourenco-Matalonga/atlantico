# ATLÂNTICO — Scooter Porto & Surf Nazaré

Two real-time 3D Portuguese worlds playable directly in the browser on desktop and mobile — zero installs. Porto is the real city, built from open map data as you ride; Nazaré and every sound are generated in code. The only bundled 3D models are the people, made with [MakeHuman](http://www.makehumancommunity.org) (CC0).

**[Play Live →](https://lourenco-matalonga.github.io/atlantico/)**

---

## The Two Games

### 1. Scooter Porto
An open-world sandbox in the **whole real city of Porto**, from the Foz lighthouse to the Dragão, plus Vila Nova de Gaia and Matosinhos. Glide down from a drone orbit over the Douro, then drive, walk, steal and run from the police:
- **The real streets, built as you ride:** every OpenStreetMap road, building, park, shop and shoreline within reach is turned into 3D in a background worker and set on true elevation, at true scale. Streets, houses and vehicles are generated: no photos or satellite tiles
- **Street level first:** worn asphalt with markings and zebras, granite kerbs and pavements, *calçada portuguesa* in the old town, traffic lights that traffic obeys, lamps, trees, shop awnings with their real names, and blue-and-white street signs with the real ones
- **Six kinds of Porto façade:** azulejo and plaster houses with balconies and clay roofs, Aliados granite, modern Boavista, whitewashed Gaia lodges. Windows are recessed, reflect the sky, and have rooms behind them that light up at dusk
- **Find my street** (`M`): type any street in Porto, Gaia or Matosinhos and drop straight onto it. Names match instantly from a prepared index of about 9,000 streets; press `Enter` for an exact address from OpenStreetMap
- **Four Douro bridges** modelled on their real abutments and deck heights, including both decks of the **Ponte Dom Luís I**, over a river nobody can drive on
- **On foot or in 6 vehicles** (`E`): Vespa, supercar, classic taxi, superbike, armored cash van and PSP cruiser, each with its own handling, weight and sound, on real hills, with streets, lanes and steps levelled into them from kerb to kerb. Walls, cliffs, trees, lamp posts and other cars are solid. Steal them from live traffic that follows the real streets, or call one with `V`
- **Wardrobe** (`U`): 6 outfits, any top colour and 5 kinds of headgear, worn live on foot and in the saddle. Out of sight of the police, a new outfit sheds stars
- **Heists** (`G`): 5 golden rings across the city, plus the armored vans. Cash is saved between visits
- **Gear** (`1`–`4`, fire with `X` or a click): hands, 9 mm, SMG, and an EMP that stops a cruiser for 6 seconds
- **0–5 wanted stars:** up to 4 cruisers hunt along the streets. Stay 200 m ahead for 10 seconds, change clothes, or get cornered and pay €500
- **Nothing pops up over the road:** prompts are small corner pills, and passing one of the **8 landmarks** only chimes and ticks the counter. **Places** (`M`) jumps to any of them, or to 4 stops further afield
- **4 cameras** (`C`, and `F` for the drone): Chase, First person behind live handlebars or a dashboard, Wide, and a free Drone (drag, turn, tilt, pinch, then *Drop Here*), with 3 moods (*Golden*, *Noon*, *Dusk*). A drone that comes back to where it took off changes nothing: the chase is still on

Porto needs a network connection. Data: [OpenFreeMap](https://openfreemap.org) / OpenMapTiles / © OpenStreetMap contributors, [Mapzen terrain tiles](https://registry.opendata.aws/terrain-tiles/) on AWS, and [Nominatim](https://nominatim.org) for exact addresses. Nominatim's [usage policy](https://operations.osmfoundation.org/policies/nominatim/) forbids search-as-you-type, so it is only asked when the player submits a search. `node scripts/build-street-index.mjs` rebuilds the street index.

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

Built with **TypeScript**, **React 19**, **Three.js**, **Custom GLSL Shaders**, **WebAudio API**, **Vite 6**, and **Vitest**.
