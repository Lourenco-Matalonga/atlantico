# ATLÂNTICO — Scooter Porto & Surf Nazaré

Two real-time 3D Portuguese worlds playable directly in the browser on desktop and mobile — zero installs, zero external 3D asset files, procedural WebGL graphics and WebAudio soundscapes.

**[Play Live →](https://lourenco-matalonga.github.io/atlantico/)**

---

## The Two Games

### 1. Scooter Porto
Glide down from a cinematic drone flyover over the Douro River onto Porto's terraced cobblestone streets and ride across both decks of the iconic **Ponte Dom Luís I**:
- **8 discoverable Porto landmarks:** Cais da Ribeira, Ponte Dom Luís I (Lower & Upper Decks), Sé do Porto, Estação de São Bento, Torre dos Clérigos, Livraria Lello, and Caves de Gaia
- **Realistic terraced hills & scooter physics:** hill-grade climb/descent speed, lean-into-turn banking, boost, kerb hop, wall sliding, and river rescue
- **Living city:** Dom Luís I Metro, Tram 22, Gaia Cable Car, Rabelo boats on the Douro, seagulls, pedestrians, and 3 lighting moods (*Golden Hour*, *Atlantic Noon*, *Blue Hour Dusk*)
- **Pastel de Nata Express:** optional 4-stop timed delivery sprint across the city
- **3 camera modes:** Dynamic Chase, First-Person Handlebar, and Free-Fly Drone (drop in anywhere)

### 2. Surf Nazaré
Tow in behind a safety jet-ski at **Praia do Norte** beneath the **Fort of São Miguel Arcanjo & Farol da Nazaré** lighthouse and drop down 15 m to 30 m Atlantic canyon walls:
- **Synchronized ocean shader & physics:** custom GLSL vertex/fragment ocean shader with translucent sunlit emerald crests, curling hollow barrel canopy, and deterministic wave math verified against the shader by automated tests
- **3 swell sizes & 3 weather moods:** Classic 15 m, Nazaré 22 m, and World-Record 30 m Giant across *Golden*, *Storm*, and *Glassy* conditions
- **Authentic big-wave surf loop:** jet-ski tow-in with release timing bar, gravity-driven drops, rail-carving bottom turns with rooster-tail spray, deep tucked barrel rides, and wipeout recovery
- **3 camera modes:** Chase, Barrel FPV, and Cliffside Heli-Cam

---

## Mobile & Desktop First
- Responsive multi-touch virtual joystick and thumb pads (`pointerId`-tracked) in both portrait and landscape
- Adaptive quality scaling (`Auto` / `High` / `Performance`) and automatic DPR downscaling on constrained GPUs
- Zero-asset procedural **WebAudio** engine (scooter motor + calçada rumble + horn + Portuguese guitar chimes; Atlantic swell roar + barrel resonance + rail spray)
- Persistent local progress for discovered landmarks, delivery times, biggest waves, longest barrels, and high scores

---

## Development

```bash
pnpm install
pnpm dev       # local dev server (accessible on LAN for phone testing)
pnpm test      # 76 Vitest unit & shader-parity tests
pnpm check     # TypeScript strict typecheck
pnpm build     # production build (dist/)
```

Built with **TypeScript**, **React 19**, **Three.js**, **Custom GLSL Shaders**, **WebAudio API**, **Vite 6**, and **Vitest**.
