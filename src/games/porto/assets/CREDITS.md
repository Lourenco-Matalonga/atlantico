# Porto: third-party assets

Everything in this folder is served from the game's own bundle. Nothing is loaded from a third-party host at run time.

## People (`people/*.glb`)

The eighteen figures (twelve passers-by `ped-*.glb`, six wardrobe outfits of the player `player-*.glb`) are built by
`scripts/build-people.mjs` from the MakeHuman base mesh and its bundled assets, then reduced, re-rigged to twenty bones,
packed onto one texture sheet each and compressed (meshopt geometry, WebP textures).

| What | Source | Author | Licence |
| --- | --- | --- | --- |
| Base mesh `hm08`, body-shape targets (age, gender, weight, muscle, height, proportions, ethnicity) | MPFB 2, <https://github.com/makehumancommunity/mpfb2> (`src/mpfb/data`) | The MakeHuman team: Data Collection AB, Joel Palmius, Jonas Hauquier and contributors | CC0 1.0 |
| `game_engine` skeleton and its vertex weights | MPFB 2, same repository (`src/mpfb/data/rigs/standard`) | The MakeHuman team | CC0 1.0 |
| Skins: `young_`/`middleage_`/`old_caucasian_male`/`_female`, `young_african_male`/`_female`, `young_asian_male`/`_female` | MakeHuman system assets pack, <http://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip> | The MakeHuman team | CC0 1.0 |
| Clothes: `male_casualsuit01`–`05`, `male_elegantsuit01`, `female_casualsuit01`–`02`, `female_elegantsuit01`, `female_sportsuit01`, `shoes01`–`06` | Same pack | The MakeHuman team | CC0 1.0 |
| Hair: `short01`–`04`, `bob01`–`02`, `long01`, `ponytail01`, `braid01`, `afro01` | Same pack | The MakeHuman team | CC0 1.0 |
| Eyes (`high-poly`, with the brown, blue-green, green, grey and dark irises), eyebrows `eyebrow001`–`009` | Same pack | The MakeHuman team | CC0 1.0 |

Licence checked at the source on 2026-12-23:

- MakeHuman `LICENSE.md`, section C, and MPFB `LICENSE.md`, section C: the bundled assets (base mesh, targets, rigs,
  skins, clothes, hair) are released under CC0 1.0 Universal.
- The asset files themselves carry the notice "explicitly released as CC0 in september 2020 … Copyright (C) 2020 Data
  Collection AB, Joel Palmius, Jonas Hauquier".
- CC0 1.0: <https://creativecommons.org/publicdomain/zero/1.0/>. No attribution is required; this file is given anyway.

Changes made here: figures posed and shaped by the build script; clothing prints removed and cloth converted to grey so
the game can dye it; trousers cut to shorts for two outfits; fingers folded onto the hands; meshes simplified to two
levels of detail.

Considered and not used: Microsoft Rocketbox avatars (MIT licence, not CC0 or CC-BY).

## Vehicles

No suitable CC0 or CC-BY set of unbranded, realistic cars was found at an official source, so the six vehicles are
modelled in code (`carBody.ts`, `vehicleMeshes.ts`). They carry no real make, badge or police insignia: the only
lettering is the generic words "TAXI", "POLÍCIA", "BANCO DO DOURO" and "PASTÉIS DE NATA".

## Everything else

Buildings, streets, bridges, textures, water and sky are generated in code from OpenStreetMap data and terrain tiles,
credited in the game's footer.
