# Starward • From the helm to the shoreline

**Design and engineering plan for [v0.8.1](https://github.com/CptNope/Starward/tree/0d222862a91fa11e6b4910237f8226a552e55c02) · [main at 0d22286](https://github.com/CptNope/Starward/commit/0d222862a91fa11e6b4910237f8226a552e55c02)**

## Progress tracker

- [x] 0.9 · Keep terrain, resources and encounters consistent across quality settings
- [x] 0.9 · Shape all eight biomes and improve shorelines, survey and safe landing
- [x] 0.9 · Add a ComfyUI coastal arch, procedural fallback and ore landmark
- [x] 0.9 · Add a signature ComfyUI plant and rock formation to each biome
- [x] 0.9 · Add weather, local hazards, map warnings and shelter at the pad
- [x] 0.9 · Add coastal route choices, dry path checks, ore seams and landing pad details
- [x] 0.9 · Check landscape touch controls and reduce offscreen terrain on Low and Medium
- [ ] 0.9 · Validate sustained performance on physical phone hardware
- [x] 0.10 · Build a modular interior kit and distinct visiting ship layouts
- [x] 0.11 · Add a furnished cockpit and working instruments
- [x] 0.12 · Walk around the Wayfarer from orbit, a station or the landed hatch
- [x] 0.12 · Refine ore, fabricate medkits, upgrade equipped gear and persist a survey lens
- [x] 0.12 · Add advanced mineral filters and preview capacity changes before buying or claiming hulls
- [x] 0.13 · Give every owned hull a walkable layout with accessible crew, cargo and workshop stations
- [x] 0.13 · Show equipped weapons, ship systems and personal gear in flight, aboard ship and on foot
- [x] 0.13 · Preview and save paint, trim, lighting and brightness per hull class
- [x] 0.13 · Track distinct biome landings, equipment upgrades and contracts with nine career rewards
- [x] 0.14 · Give crew shipboard routines, conversations, morale and trust
- [x] 0.14 · Add companion ranks, field roles and transferable equipment
- [x] 0.14 · Deploy two crew on planets and hostile decks with orders, rescue and recovery
- [x] 0.15 · Replace faction outposts with named settlements, resident services and a starter port
- [x] 0.15 · Add local deliveries, relay repairs and field surveys with crew bonuses
- [x] 0.15 · Track surface objectives, save progress and prevent duplicate payments
- [x] 0.16 · Preview, rotate and place a walk-in shelter with protected landing and settlement zones
- [x] 0.16 · Save cargo and gear locally on each planet and return via the landing survey
- [x] 0.16 · Add a cargo vault, solar power and capped ore production with ComfyUI models
- [x] 0.17 · Post and recall a visible crew member at each shelter with engineering, dispatch and medical duties
- [x] 0.17 · Launch supply flights from base storage and pay once at the issuing hall
- [x] 0.17 · Add ComfyUI courier and freight meshes, Low fallbacks and flight recovery on reload
- [x] 0.18 · Schedule recurring settlement deliveries at staffed shelters and manage routes remotely
- [x] 0.18 · Draw from local stock and drill hoppers with optional capped purchases
- [x] 0.18 · Add a ComfyUI route beacon, visible return flights and a saved delivery history
- [x] 0.19 · Track standing independently per settlement and import retained delivery records
- [x] 0.19 · Add a ComfyUI supplier kiosk, one-time tier rewards, supplies and ship servicing
- [x] 0.19 · Unlock Partner pricing and Guild gold hull paint and trim
- [x] Animation 1 · Fit the eight humanoids in Blender and preserve equipment and muzzle sockets
- [x] Animation 2 · Blend idle, walking, jogging, sprinting, backing up, strafing, turning, jumping and landing
- [x] Animation 3 · Blend weapon grips, recoil, magazine and cell reloads, melee and hit reactions with movement
- [x] Animation 3 · Animate forward and backward deaths, player defeat, companion knockdown and wildlife collapse
- [x] Animation 4 · Seat crew for meals, animate bunk rest and give ship and base workers task-specific motions
- [x] Animation 4 · Animate speaking and listening in a paused crew conversation
- [x] Animation 5 · Give wildlife distinct gaits, feeding, flight and attack sequences
- [x] Animation 6 · Add per-foot terrain placement, hand contacts and climbing
- [x] Animation 7 · Animate landing gear, ramps, controls and ship machinery
- [x] Exploration polish · Refine all eight biomes, ruin sites and loot containers
- [x] Exploration polish · Vary ruin layouts, biome landmarks, lighting and settlement activity
- [x] Exploration polish · Terrain relief, natural rock formations, weather and architecture
- [x] Exploration polish · Moving foliage, local shadows, mineral extraction and cache feedback
- [x] Combat polish · Weapon response, cover, impacts, enemy reactions, sound and exploration HUD
- [x] Sound polish · Eight biome soundscapes, weather, ship engines, landing gear and interior machinery
- [x] Sound polish · Creature voices, distant wildlife, biome footsteps and spatial combat
- [x] Sound polish · Settlement districts, voiced conversations, crew chatter and ship announcements
- [x] Voice polish · Kokoro in ComfyUI, personality casting and adjustable alien voices
- [x] Dialogue polish · Animated close-ups, expressions, lip-sync and conversational gestures
- [x] Character art · Blender faces, hairstyles, markings and suit-specific helmets
- [x] Field equipment · Full-body suits, finishes, faction insignias, equipment packs and visible damage
- [x] Enemy variety · Faction armor, elite commanders, alien tactics and personal weapon effects
- [x] Enemy squads · Patrols, shared sightings, cover, coordinated ambushes and interruptible reinforcements
- [x] Stealth · Guard vision cones, noise investigation, silent takedowns, relay jamming and decoys
- [x] Polish 1 · Solid terrain cover, guard visibility, projectile impacts and camera clearance
- [x] Polish 2 · Persistent surface loot, mineral recovery, boarding casualties and Hacking rewards
- [x] Polish 3 · Patrol-aware speaker placement, investigation and stealth feedback
- [x] Polish 4 · Action prompts, decoy status, grouped rewards and touch layouts
- [x] Polish 5 · Crouch foot contact, weapon grips, reload reach and muzzle alignment
- [x] Polish 6 · Terrain-following weather, moving ground shade and night sky clarity
- [x] Polish 7 · Hull-specific windscreens, flight warnings, chase framing and engine exhaust
- [x] Polish 8 · Distant traffic rendering, instrument refresh, adaptive resolution and frame diagnostics
- [x] Sound polish · 12 ComfyUI effects, positional patrols, synchronized rewards and flight warnings
- [ ] 0.20 · Prototype settlement emergencies and time-limited relief contracts

Version numbers are planning targets. Check a box once its changes and tests are on this branch.

### First terrain pass

![The coastal arch on Leevzhalbesh-540 IV](images/oceanic-arch.jpg)

The new [surface generator](../src/surface.js) keeps gameplay independent of graphics quality. Across the STARWARD sample, all 2,210 deposits, 5,582 actor placements and the generated caches matched across presets. Mean underwater area on 84 Oceanic landing maps rose from 4.25% to 46.21%. The selected arch has a passable opening, a guaranteed ore seam and a Low-quality fallback. Chrome smoke tests covered the survey, off-center landing, return to space and mining on Low and Medium.

### Biome pass

![In-game views of all eight biomes](images/biome-fieldwork.jpg)

Every biome now has one combined plant and rock model, smaller surrounding details, a procedural fallback, weather and a local hazard. The [Field Guide](PLAYER_GUIDE.md) lists the risks and crossing tactics. [Model notes](MODELS.md#biome-formations) record the generation settings. The survey marks each field and moves the pad outside it. The on-foot display shows a proximity warning, an exit warning or a safe interval. Outcrops provide cover across graphics presets.

**Verification** — 763 zones checked on 64 seeded maps. All eight biomes passed the Chrome smoke tests on Low, Medium and High, including hazard warnings, shield loss, cover and model selection. Low requested no biome GLBs. The gallery uses close-up in-game cameras. Physical phone profiling is still pending.

### Coastal expedition and visiting ships

![Central pad, tidal crossing and basalt arch](images/coast-trails.jpg)

The central landing on Oceanic worlds starts two marked paths to one copper vein. Single cyan lights trace the dry ridge. Double amber lights cross a surge zone with tide hunters. The survey marks both paths. A full hold leaves uncollected ore in place until launch.

The collision audit probes actual pads, buildings, props and arch supports. It checks dry access to sites, caches and minerals on 154 sample planets and samples both trails every half metre on 84 Oceanic maps. At the same 844 × 390 landscape touch layout, limiting offscreen terrain reduced submitted triangles from 106,342 to 81,670 on the reference landing. The 45-frame software Chrome samples averaged 14 and 16 fps respectively. Those timings reflect the host and concurrent workloads. They do not establish handset performance.

![Visiting ship interiors](images/ship-interiors.jpg)

Light craft, freighters, military ships and dreadnoughts have distinct room sequences, floor markings and furnishings. Derelicts use damaged panels and emergency lighting. Follow cyan chevrons home. Freighter quartermasters open the shop. The [seven-model kit](MODELS.md#expedition-and-boarding-kit) includes an ore seam plus six interior fixtures. Visiting ships use a decorative fabricator. The one in your own cabin works.

**Verification** — 600 seeded layouts and occupant scenarios across all eight hull classes. Chrome tests cover both camera modes, trade, mission caches, leaving, claiming and scuttling, including procedural fallback with blocked model requests. Capture and salvage tests clear enemies programmatically.

### Wayfarer cockpit and crew deck

![Instrument panel over an Oceanic world](images/wayfarer-cockpit.jpg)

**0.11** — Cycle to the cockpit with V, R3 or VIEW. The left screen tracks shield, hull and the nearest planet or locked target. The right screen tracks speed, throttle, energy, missiles and drive mode. The radar sits in the center. The flight stick and throttle follow input. Light craft, freighters and large bridges use different canopy frames. The exterior returns for descent and chase views.

![Flight deck, crew deck, berth and work area](images/wayfarer-cabin.jpg)

**0.12** — Come to a full stop away from hostiles and press B, D-pad up or CABIN. The same controls work at the landed hatch. Station menus have a Cabin button. The forward chair returns to cockpit flight. The aft hatch returns to the same landing site, station tab or previous flight view. Flight and surface simulation pause until you return. The forward window shows a snapshot from the ship. The original compact layout remains aboard the fighter.

The [three new ComfyUI fixtures](MODELS.md#wayfarer-cockpit-and-living-quarters) join the existing ship kit. Crew currently aboard appear on the deck, and the cargo shelves fill with the hold. At the fabricator, turn two Raw Ore into a part, fit a one-part survey lens, make medkits or upgrade equipped gear through Rare. Gold circles mark mineral areas on subsequent surveys. The lens travels between hulls. Saves restore gameplay in space.

**Verification** — The [Chrome test](../tests/helm-test.py) checks the seat anchor through a roll, throttle travel, safe entry, crew, fixture access, the workbench, survey unlock, station return, surface state, launch, a hull purchase and reload. Low, Medium, High and blocked kit downloads passed. The test places the captain at fixtures, mocks the controller and isolates parked flight from random encounters. On Low the renderer reported 37 geometries and 8 textures after both the first and twentieth return. These counts do not measure total memory or physical phone performance.

### Mineral filters and ship transfers

**Scan II** — After fitting the survey lens, spend two Void Crystals and four parts at the cabin fabricator. Switch between All, Ore, Crystals and Relics on the landing map. The counter reports matching deposits. Each circle marks an approximate area, and several deposits can occupy the same sector. Filtering leaves the landing marker, routes and hazard boundaries intact. The upgrade persists across hull changes and reloads.

**Changing ships** — Choose Review in a shipyard to compare the net cost, credits, bunks, cargo, gun mounts and inventory. The boarding airlock shows the same capacity comparison before a claim. A transfer stops if your existing gear, crew or cargo would overflow. Guns from the old ship take priority over captured weapons. The airlock reports how many captured guns will be left behind.

**Verification** — The terrain audit matched 2,210 deposits across 154 planets on all three presets. The [transfer tests](../tests/refit.mjs) cover 56 purchases and 64 captures plus insufficient funds, full inventory, Leadership berths and scanner costs. The [Chrome test](../tests/refit-test.py) covers touch selection, save restoration, purchases and capture with simulated enemy clearance.

### Player hulls and equipment

![Eight walkable player interiors](images/owned-cabins.jpg)

**0.13** — Buying or claiming a ship selects its class layout. Each hull keeps the forward helm and aft hatch. Walk along the illuminated route or take either aisle around a central fixture. The hold fills as you collect cargo, and the roster determines who appears aboard.

| Hull | Deck length | What to look for |
|---|---:|---|
| Fighter | 20 m | Bunk opposite the fabricator, two work areas between helm and airlock |
| Scout | 24 m | Survey lab and galaxy chart by the bridge |
| Interceptor | 24 m | Forward weapon racks and an aft drive tunnel |
| Gunship | 28 m | Split armory around paired cartridges, barracks and magazine |
| Corvette | 28 m | Operations bay, engineering and paired cargo shelves |
| Freighter | 32 m | Walk around the loading platform and through the container hold to dispatch |
| Frigate | 36 m | Reactor gallery between the armory and repair bay |
| Dreadnought | 44 m | Command globe, paired fabrication stations, reactor hall and supply hangar |

**Try an upgrade.** Inspect Weapons beside the aft hatch. Upgrade a fitted gun at the fabricator, then check its label, colored marks and starboard cockpit lamp. The port lamps track the reactor, engine, shield and plating. The exterior changes in orbit and on the landing pad. Switch weapons on foot to see the new assembly in either camera. Suit, shield generator and implant upgrades show on the captain’s back.

The [three ComfyUI parts](MODELS.md#player-equipment) share mounts across weapon families. Length, width, sights, rings and lights reflect the weapon and its tier. This pass keeps damage calculations, firing origins and save data unchanged.

**Verification** — The [layout test](../tests/cabin-plan.mjs) reached 102 stations with the full player radius. The [Chrome test](../tests/cabin-test.py) covers all eight hulls on Low, Medium and High and with kit downloads blocked. It moves the captain to stations, fills holds and exercises equipment changes, the parked ship and launch. Screenshots use fixed cameras. Browser runs use software rendering.

### Ship appearance and career progression

![Fighter with Lagoon paint and Copper trim](images/ship-appearance.jpg)

**0.13** — At the cabin fabricator, choose **Hull paint & cabin lights**. You can also open it from **Career** while aboard. Rotate the fitted ship, pick separate hull and trim colors, then try the cabin lights at Dim, Normal or Bright. Each palette includes the factory setting, five starting colors and three career unlocks. Previewing a locked color shows the rank needed to apply it. Factory reset also requires Apply. Cancel or Esc discards the draft.

A saved finish belongs to the hull class. [View all eight painted hulls](images/hull-finishes.jpg). Buying or claiming a fighter restores the fighter design. Both active flight and the ship on the landing pad update when you apply paint. The [Prism 3 fixtures](MODELS.md#prism-cabin-lamp) share the aisle lighting. Warning colors, signs and equipment lamps retain their independent settings.

![Cabin lighting on landscape touch controls](images/ship-lighting.jpg)

**Career rewards** unlock automatically and follow the captain. The survey marks unvisited biomes. Repeat landings in a logged biome, failed upgrades and repeat contract turn-ins earn no additional progress. Older saves start with factory finishes and an empty log because they lack individual biome and work histories.

| Career | Earn progress by | First milestone | Second milestone | Final milestone |
|---|---|---|---|---|
| Pathfinder | Landing in distinct biomes | 1 · Lagoon paint | 3 · Aurora lighting | 8 · +1 ly jump range |
| Engineer | Upgrading equipment aboard or at a station | 1 · Copper paint | 4 · Foundry lighting | 10 · +10% energy regeneration |
| Contractor | Completing contracts | 1 · Iris paint | 3 · Orchid lighting | 8 · +2 cargo capacity |

**Verification** — [Career tests](../tests/career.mjs) cover rewards, old-save defaults, purchases and capture. [Browser tests](../tests/studio-test.py) passed on Low, Medium and High and with GLBs blocked. They exercise draft cancellation, previews, touch application, a parked ship, reload and trade-ins. They supply resources and a test contract. Touch and graphics checks used Chrome with software rendering.

### Living crew and away teams

![Crew assignments and field equipment](images/crew-roster.jpg)

**0.14** — Hire a traveler or recruit at a station bar. Open **Crew** to assign posts. The Wayfarer starts with one berth. Two companions need a second berth from Leadership or a larger hull. Crew on watch work at stations, break for meals, visit the bridge and rest in bunks. Check in between assignments to build trust. Wing pilots and companions still outside stay off the cabin deck.

**Field equipment** — Assign up to two healthy recruits to the away team before leaving the ship. Issue a personal weapon or suit from your inventory. Swapping returns the previous item to the pack. Return both items before dismissal. The [ComfyUI specialist models](MODELS.md#crew-specialists) share the character rig. Field packs show the role color and one mark per grade.

![Companions on a hostile deck](images/crew-boarding.jpg)

| Field role | Ability |
|---|---|
| Assault | Deals 30% more weapon damage than the other roles |
| Medic | Restores health to a wounded captain or companion within 8 m |
| Engineer | Boosts the captain’s personal shield within 8 m |
| Scout | Marks up to three nearby deposits or caches |

**Orders and recovery** — Press Q or D-pad left to cycle Follow, Hold position and Follow quietly. Choose an order directly in Crew on any device. Quiet stops companion gunfire. Teammates deploy on landings and hostile boardings. Peaceful visits keep them aboard. Use a medkit beside a downed companion to restore 45% health. A station treats all wounded crew. Saving and reloading returns to flight with injuries and issued gear intact.

**Progression** — Each healthy member earns 5 XP on contract completion. Within 45 m, active companions earn 6 XP per hostile defeated by the team, 18 for a boss, 5 per non-drop cache and 4 per depleted mineral deposit. Specialist, Veteran and Elite unlock at 30, 85 and 175 XP. Each grade adds 15% base health and 12% base damage. Trust and morale also affect field damage. An injury costs 20 morale. A check-in adds 6 trust and 5 morale once per field XP total.

**Verification** — [Simulation tests](../tests/crew.mjs) check 1,726 post-to-post routes, gear transfers, role limits, progression and recovery. The [Chrome test](../tests/crew-test.py) hires three crew with test funds, assigns two to the team and one to escort, advances the watch, checks support and revives, and isolates a boarding enemy to verify kill credit. It exercises Low, Medium, High and blocked model requests. Screenshots use fixed cameras. These tests use software rendering.

### Planetary settlements and local work

![The main avenue in Mica Field](images/settlement-square.jpg)

**0.15** — The first planet in the starting system has a mercantile settlement. For a quick tour with seed `STARWARD`, open the survey of Gamma Vruijuith I and select **Mica Field**. Follow the avenue to the Contracts hall. The workshop and clinic also have walk-in interiors. The [ComfyUI market, habitats and relay](MODELS.md#planetary-settlements) are exterior models. Talk to residents to trade, recruit, learn skills or get treatment. The central district shelters visitors from ambient exposure.

The survey uses squares for settlements, circles for pirate camps and diamonds for ruins. A red settlement is hostile and its terminal refuses work. Existing site rolls are preserved. The generator adds a starter settlement when the innermost planet needs one, which can change nearby terrain and resource placement on that world.

![The contracts terminal](images/settlement-board.jpg)

**Contracts** share the five-job limit with station missions. Choose **Track** in Missions for surface directions. Accepted jobs survive departure, reload and ten-minute shift changes. Return to the original terminal to hand in supplies and collect credits, XP and faction reputation. A paid job cannot pay again that shift. Completion advances Contractor and awards healthy crew 5 XP each.

| Job | How to complete it | Bring within 12 m at handoff for one extra part |
|---|---|---|
| Restock | Bring three rations to an exchange, one medical supply to a research colony or three raw ore to a mining town | Medic |
| Bring the relay online | Reset the workshop breaker, then align the dish behind the hall | Engineer |
| Survey the mineral band | Scan two marked sites in order, even if the minerals have already been mined | Scout |

**Verification** — [Rules tests](../tests/settlements.mjs) covered 96 starter systems and 44 settlement boards. The [terrain audit](../tests/terrain-audit.mjs) checked routes and quality consistency across 154 planets. [Browser tests](../tests/settlement-test.py) passed on Low, Medium, High and with kit downloads blocked. They use touch controls, supply a test engineer and cargo, move the captain to interaction points, reload during active work and verify payment at the correct settlement. The renderer used software graphics.

### Planetary bases

![A player-built shelter with solar panels and an ore drill on Gamma Vruijuith I](images/base-outside.jpg)

**0.16** — Bring eight Raw Ore, refine four into two parts in the cabin and land. Open **N → Bases → Preview placement**. Use the arrows to reposition the foundation, rotate the amber doorway and build on green. The planner checks dry ground, grade, protected sites, resources, hazards and occupants. It keeps both the current and fallback pads clear. One shelter is available per planet.

![Shelter interior with the upgraded vault, power display and bunks](images/base-inside.jpg)

Walk inside to avoid ambient exposure. Use **E**, controller **B** or **USE** to store cargo or unequipped gear. The vault expands 12 slots to 48. Solar doubles shield recovery indoors and powers a drill. Its separate hopper holds eight ore and advances with game time, including travel. [Module recipes](PLAYER_GUIDE.md#planetary-bases) and [model settings](MODELS.md#base-modules) are recorded alongside the code.

Every build and transfer saves immediately. A failed write cancels the change. The base directory identifies the system, and **Land near my base** returns to a clear pad. Storage stays on that planet. Empty it before dismantling to recover construction parts. The screenshots use in-game cameras on Medium.

**Checks** — [Base rules](../tests/bases.mjs) cover all eight biomes and [browser tests](../tests/base-test.py) exercise touch placement, blocked walls, upgrades, inventory, save failure, reload, re-entry and dismantling. The STARWARD terrain audit covered 154 planets, 2,210 deposits and 5,728 actor placements across the three presets.

### Crew posts and settlement resupply

![Courier and loaded pallet at a staffed base](images/resupply-courier.jpg)

**0.17** — Hire a healthy crew member and leave them on Ship duty. Open **N → Bases** inside a shelter. One person can work there, walk between stations and talk to the captain. They keep their ship berth and issued equipment. Their ship bonus pauses until you recall them inside the same shelter.

| Assignment | Effect |
|---|---|
| Engineer | A powered drill completes a cycle in 60 seconds instead of 90 and retains partial progress through shift changes |
| Medic | Recover 2 HP per second indoors after three seconds without a hit |
| Dispatcher | Halve the courier flight from 60 to 30 game seconds |

![Resupply manifest and local locker](images/resupply-dispatch.jpg)

Build a shelter, then accept one **Base resupply** order on that planet at a friendly hall. With seed `STARWARD`, Mica Field needs two medical supplies and three ore. Store those goods in the shelter. Any worker can launch the [ComfyUI courier](MODELS.md#settlement-resupply). The pallet follows the flight and the saved game clock restores its position on reload. The gold marker guides you back to the issuing hall.

![Freight delivered to Mica Field](images/resupply-delivery.jpg)

Goods remain reserved until payment. Abandon the order to unlock the worker and cargo. The receipt, consumption, credits, reputation, career progress and crew XP share one save. The operator receives 15 field XP in total. Other healthy members receive five. A nearby scout adds a part. Standard Restock work still uses ship cargo. See the [player guide](PLAYER_GUIDE.md#crew-posts-and-settlement-resupply).

**Checks** — [Rules tests](../tests/resupply.mjs) cover all three districts, assignment conflicts, drill timing, healing, cargo reservations and payout. The [browser test](../tests/resupply-test.py) hires a crew member, posts them, launches with touch controls, reloads during a shipment, checks the cabin, advances the game clock, simulates a save failure and collects payment before recall. Chrome passed on Low, Medium, High and with kit downloads blocked. Existing crew, shelter and settlement flows passed on Low. Captures use in-game cameras and supplied test resources. The terrain audit still covers 154 planets across three quality presets.

### Recurring supply routes

![Beacon 2 on a staffed shelter as the courier takes off](images/route-roof.jpg)

**0.18** — Open **N → Routes** inside a staffed shelter. Schedule one nearby friendly settlement per base, every 5, 10 or 20 minutes of game time. The [ComfyUI roof beacon](MODELS.md#route-beacon) signals scheduled departures in cyan, active flights in green, blocked routes in amber and pauses in grey. Manage routes across systems. Time stops in menus and outside the game.

![Mica Field departure planner with a full locker](images/route-plan.jpg)

The crew load the locker first and draw any remaining ore from the drill. **Stock only** is the default. An optional 250, 500 or 1,000 credit allowance covers shortfalls at 125% of standard price rounded up per unit. It never replenishes automatically. A shortage, missing worker, hostile port or manual order holds the courier. Departure consumes the load. Arrival automatically pays the captain and awards the worker 3 field XP. Pause lets a current flight finish. End the route between flights.

![Delivery history showing locker stock and supplier charges](images/route-history.jpg)

**Delivery history** stores the latest 50 runs, manual handoffs and cancellations. Filter by planet or type to compare costs and payments. With the STARWARD seed, the two illustrated Mica Field runs paid 820 credits and spent 302 on missing goods, leaving a net 518. See the [player guide](PLAYER_GUIDE.md#recurring-routes-and-delivery-history) for recipes and payouts.

**Checks** — [Route rules](../tests/routes.mjs) cover the shared wallet, shortfalls, manual priority, drill timing, failed saves, reloads, duplicate payments and the log limit. The [Chrome test](../tests/route-test.py) uses touch controls, supplied cargo and a simulated play clock to run two shipments, reload mid-flight, manage the route remotely and verify history. Chrome passed on Low, Medium, High and with model downloads blocked. The terrain audit covered 154 planets. Screenshots use the Medium preset and an in-game camera.

### Settlement standing and supplier services

![Kiosk 1 beside the Contracts entrance at Mica Field](images/supplier-kiosk.jpg)

**0.19** — Each settlement tracks standing separately from its faction. Manual base resupply earns 5 points, Restock earns 3, repairs and surveys earn 2, and recurring arrivals earn 1. Open **Factions** to compare towns. Use **Find kiosk** on the planet or follow the star beside the Contracts entrance. A gold star signals an unclaimed reward. Hostile towns refuse service.

| Tier | Points | One-time reward | Service |
|---|---:|---|---|
| Registered | 3 | 150 credits and 2 parts | Collect 2 medical supplies, 4 rations or 6 ore depending on district |
| Trusted | 8 | 350 credits and 4 parts | Restore the landed ship’s hull and reload missiles |
| Partner | 16 | 700 credits and 6 parts, plus Guild gold on first claim | 10% more delivery credits and standard-price route purchases |

![Supplier rewards and services](images/supplier-partner.jpg)

Collect each reward once per port. Supplies and ship servicing refresh each ten-minute game shift. Partner terms preserve the spending allowance and apply to new departures. An automatic Mica Field shipment pays 451 credits at Partner and costs 270 credits when purchased entirely from the supplier. See the [player guide](PLAYER_GUIDE.md#settlement-standing-and-supplier-kiosks) and [ComfyUI model settings](MODELS.md#supplier-kiosk).

![Guild gold applied to the Wayfarer in the appearance studio](images/supplier-gold.jpg)

Existing saves import paid deliveries still in the 50-entry history, plus repairs and surveys from each town’s latest retained shift. Earlier work outside those records cannot be reconstructed. New standings persist independently of the history limit.

**Checks** — [Rules tests](../tests/suppliers.mjs) cover town isolation, legacy imports, claims, capacity, shift resets, failed writes and pricing. [Chrome tests](../tests/supplier-test.py) passed on Low, Medium, High and with model downloads blocked. They supply test cargo and advance the clock to complete repeated Restock jobs. Medium also checks the appearance studio and reloads the applied finish. The terrain audit includes paths to the kiosks. Screenshots use Medium and in-game cameras.

**Next** — Playtest the Partner economy and profile busy settlements on a physical phone. Explore emergencies that create short-lived demand for local relief shipments.

### Character animation · Phases 1 and 2

![Third-person sprint on a frozen world's landing pad](images/character-sprint.jpg)

**Rigging.** The [Blender skill](../tools/starward-blender/SKILL.md) turns each of the eight existing ComfyUI characters into a textured, editable armature and a compressed GLB. Each has 15 joints, separate boots and wrists, and up to four bone weights per vertex. Players, away teams, ship and base crew, residents and enemies share clip data while retaining individual skeletons and clocks. Late model loads preserve the actor, gear and muzzle. Low and failed downloads use procedural bodies.

**Movement.** Hold C to walk on foot. Normal movement jogs and Shift sprints. Analog input, speed modifiers and collisions affect cadence. Aiming and crew tasks still control the upper body. The pad deck and its sloped edge now contribute to walking height. Gameplay speed, weapon stats and save data are unchanged.

**Verification.** [Rig checks](../tests/motion.mjs) load the eight shipped GLBs, validate all 88 clips and sample both planted boots at 30 Hz on a flat walk. They also check independent playback, 30/60 Hz timing, late loading, gear and Low. [Chrome movement checks](../tests/motion-test.py) exercise keyboard input, jumps, landings and blocked steps. Crew integration covers Low, Medium, High and missing files.

**Open work.** The fastest sideways, reverse and diagonal moves can still slide at the cadence cap. Check coat clearance during sharp turns. Profile crowded towns on a physical phone. Settlement relief work stays on the existing economy track.

### Combat and defeat · Phase 3

![The captain at melee contact in the animation viewer](images/combat-bash.jpg)

Phase 3 brought each of the eight characters to 24 actions. The [Blender skill](../tools/starward-blender/SKILL.md) adds 13 combat actions to the eleven movement clips. Compact, rifle and heavy grips use each character’s arm lengths. Two reload motions follow the current weapon timer. An interrupted reload cannot refill the next weapon. The on-foot [controls](PLAYER_GUIDE.md#keyboard-and-mouse-on-foot) include a close-range weapon bash.

Player defeat pulls the camera back for a 1.2-second fall and keeps the existing respawn penalty. NPCs stop fighting and award credit immediately. Their bodies stay for four seconds. A separate downed pose preserves crew rescue, and wildlife collapses using its existing procedural joints. Low and missing-model play retain procedural recoil, reloads, bashes, impacts and falls.

**Checks.** [Rig tests](../tests/motion.mjs) load all 192 actions, check the nine personal weapons, and measure floor contact after falls. [Chrome combat tests](../tests/combat-test.py) cover weapon swaps, melee, damage, death, cleanup and respawn on Medium and Low. [Crew tests](../tests/crew-test.py) check the downed pose and medkit rescue across all three presets and failed downloads.

**Remaining work.** Phase 6 aligns falls to the local slope. A body can still cross nearby props or span a sharp ridge. The first-person gun uses synchronized camera-space motion. Separate animated fingers, detachable magazines and ragdoll physics remain outside this pass.

### Living crew · Phase 4

![A crew conversation with Tala Venn](images/crew-conversation.jpg)

**On watch.** Crew sit, eat, drink, sleep, operate consoles, inspect stock and work on equipment. Nine new Blender actions per character bring the eight humanoids to 264 actions. Handheld food, mugs, tools and tablets follow the wrists. Base staff use the same station actions. The routines are visual and leave cargo, repair costs, shift timers and progression unchanged.

**In the cabin.** Two adjustable mess seats flank the flight deck. An occupied bunk opens onto a mattress and the upper berth lifts for clearance. Navigation uses the adjacent aisle during approach and departure. Tall prone characters are shortened slightly along the bunk to stay inside the frame. Rigid armor and packs remain part of the models.

![Meal break on the flight deck](images/crew-meal.jpg)

**Conversation.** Talk opens a close-up of the same crew design. A reply triggers hand and head gestures, followed by listening and nodding. The watch and world clocks stay paused. These are text-driven gestures without voice or lip sync.

**Verification.** The [rig checks](../tests/motion.mjs) cover the 33 original actions per character, loop closure, sleep contact, prop visibility and return to standing. [Cabin tests](../tests/crew.mjs) cover 1,726 routes and [layout checks](../tests/cabin-plan.mjs) cover 102 player stations on eight hulls. The [living crew](../tests/living-test.py) and [crew integration](../tests/crew-test.py) browser runs passed on Low, Medium, High and missing model downloads. Medium also passed settlement resupply with a posted engineer. See the [Blender workflow](../tools/starward-blender/SKILL.md) for the offline viewer.

**Follow-up.** Check prop contact for unusually tall species and performance in a full dreadnought on physical mobile hardware.

### Wildlife · Phase 5

![A crawler at the contact frame of its sting in the wildlife viewer](images/wildlife-studio.jpg)

The seven ComfyUI meshes now carry 50 Blender actions. Beasts charge, raptors bite, crawlers sting, spiders pounce, floaters reach with their tendrils and flyers dive. A ruin guardian keeps watch and slams both fists. Each body has its own flinch and fall.

Patrols alternate with feeding and rest. A flyer can glide between wingbeats. Once a creature gives chase, its gait follows actual movement after collisions. At close range it commits to a heading. The strike lands 0.4 seconds later if the target is still in reach, ahead and clear of cover. A miss leaves the rest of the second for recovery. Low and missing models use procedural animation on the same clock.

**Verification.** The [wildlife checks](../tests/wildlife.mjs) sample all seven rigs, check loop seams and flat ground contact, and test evasion at four frame rates. The [browser encounter](../tests/wildlife-test.py) exercises feeding, impact, dodging, pursuit, hit reactions, death and cleanup across Low, Medium, High and a blocked download. The [Blender skill](../tools/starward-blender/SKILL.md#wildlife) includes the offline viewer and editing instructions.

**Scope.** Feeding is a visual routine and flight follows the ground path.

### Terrain contacts and climbing · Phase 6

![The captain bracing on the amber edge of a cargo platform](images/terrain-studio.jpg)

**Try it.** Approach the centre of an amber-striped edge on the landing pad. Face the platform and press Jump when the Climb prompt appears. There are also platforms at camps and ruins where they fit. All four sides work. The two hands take weight on the rim, the leading boot plants on top and the trailing leg follows. Weapons stay lowered during the 1.2-second climb. Walk off to drop back to the ground.

**Ground contact.** The captain, away team and nearby humanoids with articulated legs sample the surface at each foot. The pelvis and knees adjust while the boots follow the slope. Ground wildlife tilts with the terrain. Falls and companion knockdowns use the local slope without moving the actor’s position for loot or rescue. All eight character rigs include a new Blender Mantle action. The procedural player retains the same controls and timing.

**Verification.** [Contact tests](../tests/contacts.mjs) check grip targets, the captain’s skinned mesh, slope alignment, rescue reset and blocked edges. [Browser tests](../tests/contacts-test.py) cover first and third person, all presets, missing character assets, stepping off, weapon suppression and defeat. The [terrain audit](../tests/terrain-audit.mjs) checked 154 planets in STARWARD across three presets. It caught an obstructed tidal shortcut before platform placement began reserving both coastal paths. [Open the Blender workflow](../tools/starward-blender/SKILL.md#terrain-contacts) to build the interactive preview.

**Limits.** Climbing is player-controlled on marked platforms. Other characters navigate around them. Ground wildlife follows the slope as a whole. Low uses simplified joints and rigid legs on distant or non-player models. Very sharp terrain changes, bulky equipment and unusual body proportions can still cause clipping. First person follows the ascent with the weapon stowed.

### Ship machinery · Phase 7

![Wayfarer with the gear loaded, aft hatch open and boarding ramp extended](images/machinery-studio.jpg)

**Landing and departure.** Three folding struts lower their footpads before touchdown. The pistons compress under load, the ramp slides out and lowers, and the aft hatch opens. Walk up the lit treads to board. Launching from the pad or cabin helm reverses the sequence. The existing skip controls work in either direction. The [player guide](PLAYER_GUIDE.md#planets-and-exploration) covers the controls.

**Moving parts.** The throttle, two-axis stick and roll indicator follow flight inputs. A shot moves the firing gun on its slide. Partition doors sense the captain and crew, bridge fans turn and the frigate and dreadnought reactor collars counter-rotate. The [editable Blender project](../tools/starward-blender/assets/machinery.blend) contains the twelve moving links. The [Blender skill](../tools/starward-blender/SKILL.md#ship-machinery) includes the offline viewer.

**Scope.** The eight hulls share one landing assembly. Parked models fit the pad while their flight dimensions, camera anchors and firing points stay intact. Cabin entry still uses the hatch interaction. The visual mechanisms have no effect on combat damage or ship statistics.

**Checks.** [Mechanical checks](../tests/machinery.mjs) sample all eight hulls on three model paths. [Browser checks](../tests/machinery-test.py) exercise control inputs, touchdown, walking up the ramp, boarding, pressure doors, ventilation and takeoff. [Cabin](../tests/cabin-test.py) and [helm](../tests/helm-test.py) tests cover refits, skipping launch and returning to flight.

### Exploration polish · Biomes, ruins and loot

![A desert observatory with a relic vault at the centre](images/observatory.jpg)

**Surface.** Each biome has its own ground patterns, from wind ripples and ice cracks to lava seams and crater rims. Clusters of smaller plants and stone, cloud cover, contact shadows and shoreline foam surround the existing ComfyUI formations. The walking surface uses the same height grid. Nearby decoration follows its own seeded stream and adds no obstacles.

**Ruins.** A broken observatory replaces the ten plain columns. Look for a brass meridian, engraved towers, ruined galleries and a purple diamond over the central vault. Stone cover retains the amber climbing marks. The guardian and vault rolls still use the original site stream.

![A locked field cache among desert formations](images/field-cache.jpg)

**Loot.** The [Blender cases](../tools/starward-blender/assets/caches.blend) have hinged lids or retracting seals. Locks show a red padlock. Ordinary rolls are unchanged. A generated locked cache includes at least one Uncommon equipment item and a vault includes at least one Rare equipment item. Full packs and holds leave the remainder at the container for the current visit. Retrying pays no duplicate mission credit, XP or cash.

**Review.** The [reward tests](../tests/caches.mjs) check tier floors, normal loot rolls and partial transfers. The [browser review](../tests/surface-test.py) covers eight seeded worlds, vaults, lock denial, retries and opening motions. Run the [route audit](../tests/terrain-audit.mjs) after editing ruin geometry. The [Blender workflow](../tools/starward-blender/SKILL.md#loot-containers) covers re-exporting the moving parts.

### Exploration polish · Landmarks, ruins and settlement life

![Eight biome landmarks from the game](images/biome-landmarks.jpg)

**Landmarks.** A separate seeded search places a distinctive formation near the original landing area. Shifting the pad leaves it in place. The search respects trails, camps, existing bases and resources. The [editable Blender scene](../tools/starward-blender/assets/landmarks.blend) contains eight silhouettes. All presets use the same geometry and central cover, including offline.

| World | Landmark |
|---|---|
| Desert | Sandstone hoodoos with eroded necks |
| Frozen | A fan of blue glacier fins |
| Jungle | A high canopy with hanging fruit |
| Volcanic | Basalt vents with incandescent rims |
| Toxic | A tower of luminous parasols |
| Barren | A tilted mesa streaked with metal |
| Oceanic | A branching coral crown above the shore rock |
| Crystalline | A cluster of split violet prisms |

**Light.** The sky disc, key light and terrain shadows follow a shared solar bearing. Each biome has its own sunlight, skylight and solar altitude. Medium and High add a rim light and reuse two local lights at nearby vaults and settlements.

![An avenue with a suspended violet crystal](images/processional-avenue.jpg)

**Ruins.** The observatory, processional avenue and crescent court have distinct approaches, overhead cover and silhouettes. Each still leads to the original central vault. Old site rolls for vaults and guardians are preserved.

![A settlement market with traders and street lighting](images/market-square.jpg)

**Town life.** Friendly staff check equipment and turn to greet visitors. Unarmed background residents walk between stops and pause for inspections. On Medium and High, two neighbours also chat. Market displays reflect the local economy. Service posts and quest interactions stay in place.

**Review.** Run the [terrain audit](../tests/terrain-audit.mjs) for routes and preset parity. Check [landmarks and ruins](../tests/surface-test.py) and [market routes and services](../tests/settlement-test.py) in the browser. The [Blender skill](../tools/starward-blender/SKILL.md#planetary-landmarks) covers editing the silhouettes.

### Exploration polish · Terrain relief, weather and architecture

![In-game views of dunes, glacial ice, lava and crystal fields](images/surface-relief.jpg)

**Ground and rock.** Fine surface relief catches sunlight at walking distance and fades into broader layers on hillsides. Water reflects the sky and sun, with foam around the shallows. Three rock variants per biome share the original boulder placements. Low shelves frame the existing ComfyUI formations. New geometry and shader detail leave the walking surface intact.

**Weather.** Gusts change the sky, fog and particle effects on the gameplay clock. Look for rain through jungle pollen, ocean squalls, drifting sand, snow halos, rising ash, sulfur haze, a band of dust on barren worlds and auroras over crystal fields. Service roofs and market canopies screen local precipitation. Hazard timings, damage and shelter benefits are unchanged.

![A desert compound with a beacon apron and shuttered loading bays](images/raider-compound.jpg)

**Architecture.** Pirate compounds have shuttered loading bays, signal dishes, refinery stacks and a service hub. Their original walls remain solid. Bronze scales, collars and recessed dials mark the ruins. Utility panels, recessed drains and illuminated medical crosses distinguish settlement services.

**Review.** Run [weathering checks](../tests/weathering.mjs) for geometry, roof bounds, weather continuity and batching. The [surface browser test](../tests/surface-test.py) checks shader compilation, clock playback, rocks, camps and loot. The [settlement browser test](../tests/settlement-test.py) checks weather inside and outside the hall along with the trade and contract loop.

### Exploration polish · Light, vegetation and loot

![Polar buildings casting shadows on the snow](images/polar-shadows.jpg)

**Lighting and movement.** On Medium and High, sunlight casts shadows from nearby buildings, rock, ships, characters and vegetation. Wind moves the procedural trees, bushes and smaller plants on the gameplay clock. The shadow pass uses the same bending motion. Low retains projected ground shading without a second camera. Distance filtering reduces the number of instances sent to the GPU without moving the original placements or collision boundaries.

![Ore, crystal, relic and a depleted bed](images/mineral-beds.jpg)

**Mining.** Veins sit on the slope and match the scanner colours. The prompt includes the available yield. Partial extraction chips the vein down and leaves the rest for another trip to the hold. The dark bed stays visible while depleted. Reusing a stale interaction cannot remove a second deposit or pay another reward.

**Containers.** When the inventory fills, the open case projects a symbol for the next waiting reward in its rarity colour. The prompt identifies a single remaining item by name and still lists pending relic cargo. Original loot rolls and inventory rules apply.

**Review.** The [lighting checks](../tests/surface-light.mjs) cover the shadow budget, model loading, wind and instance lists. The [surface review](../tests/surface-test.py) covers mining retries, residual loot and every biome. The [touch test](../tests/coast-touch.py) reports rendering cost on the coastal route.

### Combat polish · Handling, impacts and exploration HUD

![First-person combat in the desert ruins](images/field-combat.jpg)

**Weapons.** All nine personal weapons have individual camera impulses, recovery and focus settings. Hold right mouse, LT or AIM to steady the weapon. The reticle responds to movement, firing and focus. Magazine and power-cell reloads have different sound cues.

**Impacts.** Pellets travel independently. On-foot shots test intervening cover along each frame of flight and resolve the closest contacts first, including piercing rounds. Hits throw particles from the contact point. Armed hostiles check for cover and repeat their aim warning after losing sight. A short flinch slows a hostile's stride, with a recovery interval between reactions.

**Sound.** Twelve [local ComfyUI effects](../tools/combat-audio.json) cover weapon families, hard surfaces, shields, explosions, reloads and footsteps on metal. The [sound bank](../sfx/field.mp3) uses one request. Web Audio supplies additional layers and fallback effects. All cues respect the sound effects volume control.

**HUD.** The surface compass tracks the ship even behind the player. A segmented reticle, magazine strip, directional damage arc and hit readout sit beside the existing radar and hazard alerts. Nearby labels yield to the reticle and walls hide overhead bars.

**Review.** [Combat checks](../tests/feedback.mjs) exercise shot order, pellet isolation, focus, flinch timing, bearings and cue ranges. [Field tests](../tests/field-test.py) cover real shots, cover, touch layout and missing audio. [Input tests](../tests/input-test.py) exercise keyboard, gamepad and touch.

### Sound polish · From orbit to the crew deck

**Flight.** The drive blends idle, thrust and cruise with ship speed and throttle. Larger hulls run lower in pitch. Boost adds a short burst. Switch to the cockpit to hear the engine through the hull and the bridge fans in the foreground. Gear, touchdown and ramp sounds follow the landing animation, with retraction on launch.

**Planets.** Desert sand, ice winds, jungle calls, volcanic rumble, bubbling pools, barren tremors, ocean surf and crystal chimes form the eight local soundscapes. Rain and gusts follow the same fronts as the visible weather. Surf and pools get quieter uphill. Roofs and shelters muffle the sky. A parked ship, occupied settlement or ruin can be located by ear.

**Interiors.** Helm consoles, reactors and fabrication stations blend with ventilation as you walk past them on your own or a visiting ship. Pressure doors respond to player and crew movement. Wrecks retain a slow ventilation sound.

**Review.** The [24 ComfyUI takes](../tools/soundscapes.json) ship in five local banks. [Mix tests](../tests/soundscapes.mjs) cover all eight biomes and hulls, a missing bank and delayed decoding. The [browser test](../tests/soundscape-test.py) checks audible output, settings, cockpit changes, landing, launch and boarding.

### Sound polish · Wildlife and spatial combat

**Wildlife.** Seven body plans have individual calls, attack warnings and injury sounds. Death slows the injury cue and alphas have deeper voices. A swipe follows the attack animation through its contact frame even when the player dodges. Between encounters, living animals 24–235 metres away can call from their actual location. Nearby packs alternate where possible. Turning changes the stereo position during a call.

**Travel.** Each biome has two alternating boot sounds. A shallow crossing switches to splashes. Decks, landing pads, shelter floors and settlement centres retain metallic footsteps. Sprinting changes cadence, pitch and weight.

**Combat.** Hear where enemies are aiming, which side a shot passed and where it hit. Cover muffles reports and impacts. A near miss uses the part of the projectile path actually travelled. Kinetic rounds can ring against hard cover. In flight, nearby fire, shield impacts and blasts follow camera roll, with quieter high frequencies inside the cockpit.

**Review.** The [42 ComfyUI cues](../tools/wild-audio.json) occupy three new banks. [Audio checks](../tests/wild-audio.mjs) exercise surfaces, callers, cover, near misses and ship orientation. The [browser test](../tests/wild-audio-test.py) checks directional calls, attack timing, hits, death, footsteps, fallback sound and pausing.

### Sound polish · Voices and settlements

**On the ground.** Exchanges, research colonies and mining towns have different background sounds. Walk toward a bazaar, workshop, clinic, relay or freight berth to bring its machinery and activity into the foreground. Nearby residents trade short remarks. Ask **Any tips for a visitor?** for advice that depends on the resident’s job.

**Conversations.** Characters keep the same voice across greetings, news, ship hails, bar encounters, recruitment and crew conversations. A few lines use a shorter spoken version while the written dialogue retains generated names and cargo details. Crew portraits switch from talking to listening with the recorded line.

**On duty.** Working crew speak near their assigned equipment and exchange remarks during breaks. Away teams acknowledge orders and call out injuries and recoveries. The computer reports transitions, scans and threats. An urgent warning can interrupt idle chatter. Change **Voices & computer** under **Graphics & sound** without changing the ambient mix.

**Production and review.** The [12 ComfyUI effects](../tools/settlement-audio.json) include district loops, building sounds and communication tones. [200 offline speech recordings](../tools/voices.json) use two Windows character voices and a third for the computer. Run the [voice checks](../tests/comms.mjs) and [browser walkthrough](../tests/comms-test.py) to check timing, interruptions, muted dialogue and live settlement conversations.

### Voice polish · The Kokoro cast

**Recording.** The [Starward speech node](../tools/starward_speech) runs [Kokoro 82M](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) locally in ComfyUI. This pass replaces the Windows recordings above with 386 neural takes. Four voices cover 93 character lines each. Emma voices the 14 computer announcements. The game loads only the packed recordings it needs. Players need no speech software or cloud account.

**Performance.** Each character keeps a voice selected from their lead trait and seed. Eight delivery presets shape pacing and prosody during generation. The game applies subtle rate and tone differences for all twelve personalities. Alien physiology adds a second, modulated copy of the voice tuned to head shape. Change **Alien vocal effects** in Graphics & sound to reduce the effect or hear the clean voice.

**Review.** [Production instructions](DEVELOPMENT.md#settlement-and-voice-production) cover model checksums, a reusable [ComfyUI workflow](../tools/Starward-Speech.json), rendering and packing. [Voice tests](../tests/comms.mjs) check the cast and offsets. The [browser walkthrough](../tests/comms-test.py) plays a crew conversation and checks the two voice controls.

### Dialogue polish · Animated conversations

![A crew member answering a question aboard ship](images/dialogue.jpg)

**Face to face.** Crew check-ins, station bar introductions, conversations on foot and captain hails use close-ups. The portrait takes its suit and hand poses from the existing character rig. A separate face follows the species, eye count, horns and seed. The speaker can look tired after a hard run, smile at a check-in or scowl when a cargo demand turns hostile. Opening a conversation leaves the actual worker and their schedule in place.

**Timing.** All 66 direct dialogue lines have mouth cues for each of the four character voices. The ComfyUI speech model supplies phone durations. The [timing tool](../tools/mouth-cues.py) matches the recording trim and marks silence. Stressed syllables guide small nods, brows and hand gestures over the Blender Talk and Listen actions. The game follows the audio clock, waits through the chime and uses the same cues silently when sound is unavailable.

**Review.** Build the [offline dialogue studio](../tools/starward-blender/scripts/dialogue-preview.mjs) with the [production instructions](DEVELOPMENT.md#dialogue-animation). [Timing checks](../tests/expression.mjs) cover all 264 tracks and species layouts. The [browser test](../tests/expression-test.py) checks paired lines, hiring, threats and fallback playback. Background chatter and radio callouts stay in the world without opening a portrait.

### Character art · Faces and field equipment

![Captain appearance controls](images/appearance.jpg)

**Appearance.** Choose **Character → Appearance** to try five human hairstyles and five marking patterns, clear the markings or inspect either side of the equipped helmet. Apply saves the selection and updates the captain in active scenes. Cancel leaves the previous look in place. Existing characters derive their initial appearance from their seed.

**Characters.** Two [Blender sculpts](../tools/starward-blender/assets/heads.blend) support the species shapes, horns, fins, eyes, hair and paint. On duty, crew and other characters wear lighter versions of their conversation heads. Close-ups retain blinking, expressions and Kokoro mouth timing.

**Equipment.** The selected [Helmet 3](../tools/model-pipeline/helmet-prompts.json) shell has separate flight, combat, industrial and heavy plate fittings. Players and away teams wear helmets matched to their suits in the field. Removing a suit restores the saved head. The cabin and dialogue views keep faces visible.

![Exo-Rig with twin sensor posts](images/helmet.jpg)

**Review.** [Blender workflow](../tools/starward-blender/SKILL.md#heads-and-helmets) · [Geometry checks](../tests/appearance.mjs) · [Playthrough](../tests/appearance-test.py)

### Field equipment · Armor, markings and wear

![Full-body Exo-Rig in the Appearance screen](images/armor.jpg)

**Field suits.** The [Blender source](../tools/starward-blender/assets/armor.blend) supplies joint-mounted chest, belt, shoulder, forearm, hand, thigh, shin and boot sections. Flight Suit, Combat Armor, Exo-Rig and Vanguard Plate each have their own fittings. The captain, equipped away team and guards use the same joint system. **Character → Appearance** saves a finish and insignia, with front, back, close-up and full-body views.

**Materials and markings.** Choose ceramic, titanium, carbon weave or enamel, or let the suit choose. A faction's color and ideology determine the patch. Auto uses the captain's suit manufacturer where known. The player's [ComfyUI backpack](../models/kit-pack.glb) carries tier indicators for installed gear. Crew retain their duty and rank markings.

**Damage.** Scratches, exposed metal, scorch marks and warning lights follow the wearer's health. Shields absorb hits before they can mark armor. Healing clears the corresponding wear. No new durability resource or combat bonus is involved.

![Critical wear and rear equipment indicators in the offline studio](images/armor-back.jpg)

**Review.** [Production steps](MODELS.md#field-armor-and-equipment-packs) · [Joint and material checks](../tests/armor.mjs) · [Equipment and damage walkthrough](../tests/appearance-test.py)

### Enemy variety · Factions and commanders

![Pirate commander locking three shots on a frigate bridge](images/commander.jpg)

**Recognizing a threat.** Six [Blender armor sets](../tools/starward-blender/assets/regalia.blend) add faction details to the existing suits. Pirate spikes, scientific sensors and isolationist shields help identify a force at a distance. A nearby hostile's nameplate identifies its tactics. Humans hold rifle range. Aliens flank, rush, skirmish, take long shots or hold ground.

**Fighting a commander.** Hostile bridge captains and planetary raid bosses carry the [Command Lance](../models/kit-lance.glb). Amber beams track, red beams lock and a gold health bar calls out the dodge. Break sight or interrupt the wind-up. At half health, watch for three lanes beyond six metres. The usual mission, loot and recruitment rules still apply.

**Weapon effects.** Kinetic rounds spark, energy bolts streak blue, ion shots flicker violet, plasma leaves a green wake and explosives trail embers. The lance has a double trail and a single firing sound per volley.

**Review.** [Offline viewer and model pipeline](MODELS.md#faction-armor-and-command-lance) · [Tactics and geometry](../tests/opposition.mjs) · [Boarding and raid checks](../tests/opposition-test.py)

### Enemy squads · Patrols and reinforcements

![A defender calling for reinforcements at a frozen raid camp](images/squads.jpg)

**Patrols and contact.** Hostile camps, raids, settlements and ships organize defenders by site or room and faction. Patrols follow short routes between clear points. A sighting gives the squad a shared target, but each shooter needs a clear shot. After losing contact the squad searches the last reported position for six seconds before returning to patrol.

**Ambushes and cover.** A point defender holds the approach while others move wide. Regulars can hold their first shots for 2.25 seconds. A close rush or a hit disrupts the timing. Injured or reloading defenders look for a protected position with a clear firing edge. Raid camps have solid barricades where the terrain allows them.

**Radio calls.** A rising tone, gold caller label and countdown give the player 2.8 seconds to interrupt. A successful call commits existing reserves or sends up to two defenders from an adjacent ship compartment. Each ground squad or ship gets one attempt per visit. The bridge captain stays at the post. Clearing the deck still depends on the original roster.

**Review.** [Tactical decisions and deck paths](../tests/squads.mjs) · [Raid and boarding tests](../tests/squads-test.py) · [Player guide](PLAYER_GUIDE.md#boarding-and-capturing-ships)

### Stealth and sabotage

![A player behind a searching guard after a decoy sounds](images/stealth.jpg)

**Infiltration.** Hold C or LB, or tap SNEAK. The captain lowers their stance, footsteps get quieter and the away team holds fire. A 38-metre radar shows guard vision cones clipped against nearby cover. The HUD tracks suspicion, detection, searching and recent noise. Guards react to movement, hard landings, mining, bashes and gunfire even with audio muted.

**Silent attacks.** Approach a regular guard from behind and use the bash control when prompted. The contact frame checks awareness, facing, range and cover again. Witnesses investigate the site. The existing defeat, loot and crew credit systems still apply. Commanders and wildlife keep their normal encounters.

**Sabotage.** Violet speakers draw a patrol to a delayed sound. Amber relays disable pending and future calls on that channel for the current visit. Ground squads have separate channels. A ship shares one. Working at a post takes 1.25 seconds and can be interrupted by a hit, combat action or movement away.

**Review.** [Player guide](PLAYER_GUIDE.md#boarding-and-capturing-ships) · [Detection and sabotage checks](../tests/stealth.mjs) · [Raid and boarding walkthrough](../tests/stealth-test.py)

### Refinement 1 · Terrain and combat fairness

The ice boulder on Gamma Vruijuith I at (195.945, 55.797) stopped bodies while a chest-height shot crossed it. [Cover geometry](../src/cover.js) now samples the placed rock triangles into a 40 × 40 height field. Movement keeps the existing footprint with a finite top. Gunfire, sight, camera paths and sneak radar use the solid cover query. Guards check for a protected spot and a clear firing edge. Solid stems, prism cores and basalt arch piers block shots. Decorative foliage stays permeable.

**Checks.** [All 24 outcrop variants](../tests/cover.mjs) · [Original boulder and camera regression](../tests/exploration-test.py) · [Terrain audit](../tests/terrain-audit.mjs) across 154 STARWARD worlds, 2,210 deposits and 5,728 actor placements on three presets.

### Refinement 2 · Rewards and return visits

**Surface.** [Exploration records](../src/exploration.js) save only changes, keyed by planet and location. Unopened sites generate normally. Empty cases stay open. Partial cases retain the exact items and pending relic cargo. Discovery XP pays once per planet. A fully mined ore or crystal seam recovers on a landing at least 600 game seconds later. The scanner omits exhausted seams while mission survey coordinates remain available. Older saves begin tracking on their next visit.

**Boarding.** Reboarding the same ship retains casualties, cache contents and unclaimed drops. The encounter lives on the vessel until it leaves the simulation. Capture and scuttling still require clearing the deck. The existing Hacking perk now adds a 10% chance per rank of a bonus roll for each original item in a hostile ship cache. It leaves guaranteed items intact and excludes enemy drops.

**Checks.** [Save and reward tests](../tests/exploration.mjs) · [Old saves, changed pads, partial loot, depletion, recovery, retreat and capture](../tests/exploration-test.py).

### Refinement 3 · Patrols and decoys

[Speaker placement](../src/sabotage.js) checks the nearby patrol’s stops and the walks between them using the same wall attenuation as live hearing. Deck posts need a clear path from the central aisle. Placement favors the airlock side of the first hatch when reception permits. Larger rooms can put the speaker farther inside.

**Guard behavior.** Each responding squad sends one mobile listener, favoring the nearest guard on duty. Other guards watch or remain on reserve. Fixed sentries can turn toward the sound. Sight, damage reports and witnessed takedowns take priority. A speaker alone gives away its position without identifying the player or calling reinforcements.

**Hearing check.** The [seeded patrol test](../tests/decoys.mjs) covers 100 level-four ships in each of eight hull classes. The table counts layouts with no listener when the sound plays. All 800 layouts now have a mobile listener in the first squad at each sample.

| Time on patrol | Before | After |
| --- | ---: | ---: |
| At spawn | 235 | 0 |
| 5 seconds | 229 | 0 |
| 7 seconds | 211 | 0 |
| 10 seconds | 263 | 0 |

These are controlled hearing checks with an undetected player, 2.3 m guard height and 0.55 m radius. Timing, guard movement, casualties and detection can change the outcome during play. The [browser walkthrough](../tests/patrol-test.py) lands, launches, boards a scout, sneaks to the speaker and draws a moving guard from cover.

### Refinement 4 · HUD and controls

![A violet decoy timer, grouped rewards and a touch takedown prompt shown together](images/decoy-hud.jpg)

**Action priority.** The centre prompt shows active sabotage progress, a silent strike, a nearby interaction or a climb. A violet line in the objective panel counts down independently, then reports a patrol investigating, a listening sentry or no response. A live reinforcement warning stays visible above it.

**Notices.** Changing scenes clears stale notices and cancels delayed welcome tips. The latest milestone can cross a transition. A short burst of XP, credits and pickups shares one receipt. On foot, desktop shows up to two notices and small screens show one.

**Checks.** [Detection and response priority](../tests/stealth.mjs) · [Keyboard, controller and touch prompts](../tests/stealth-test.py) at 1280 × 760, 390 × 844, 844 × 390, 375 × 667 and 667 × 375.

### Refinement 5 · Animation and equipment fit

![Captain holding a longrifle while crouched on an ice-world landing pad](images/field-grip.jpg)

**Stance.** [Contact solving](../src/contacts.js) keeps the original footfalls as the hips move down and back. A forward lean is balanced at the shoulders to keep a raised weapon level. The lightweight suit gets ankle pivots so its rigid boots can follow sloped ground independently of the greaves.

**Equipment.** The existing Blender animations drive the trigger hand and recoil. The support hand tracks compact, rifle and heavy grips within each rig’s reach, moves to the belt on reload and releases during a bash or mantle. Player and away-team weapons use the barrel’s fitted muzzle. A [cover check](../tests/cover.mjs) keeps shots on the near side of a thin obstacle when a barrel crosses it.

**Checks.** [144 weapon and body combinations](../tests/fit.mjs) cover nine weapons on eight Blender roles and eight fallback configurations. The largest sampled vertical gap or penetration of the lowest boot during a crouch walk was under 5 cm at standard body scale on a flat floor. [Live crouch and reload](../tests/fit-test.py) checks the longrifle on all three presets. The runtime corrections reuse the existing clips and equipment assets.

### Refinement 6 · Biome atmosphere

![Mist settling between the ridges of a jungle valley](images/valley-mist.jpg)

**Weather.** One [instanced layer](../src/ground-air.js) adds windblown sand, spindrift, jungle mist, volcanic smoke, acid haze, regolith dust, shore spray or luminous crystal mist. A height texture fades the layer against terrain and water. It thins near the camera so the player can read nearby threats. The same weather clock drives passing shade and rain-darkened ground. Cloud edges respond to sunlight. Barren and crystal skies keep their stars at a fixed bearing, even at the map edge.

**Checks.** [Placement and disposal](../tests/ground-air.mjs) · [Surface rendering](../tests/surface-test.py) · [Hazards](../tests/biome-test.py). The STARWARD [terrain audit](../tests/terrain-audit.mjs) compared 154 worlds, 2,210 deposits and 5,728 actor placements across Low, Medium and High. Gameplay placement and hazard data matched across presets. Frame rates on physical phones remain to be measured.

### Refinement 7 · Ship presentation and cockpit

![Fighter at low hull integrity with a hostile ship locked over a ringed planet](images/flight-warning.jpg)

**Cockpit.** Each of the eight hull classes has a distinct windscreen. A warning above the radar prioritizes critical hull, depleted shields, low energy and low shields. The instrument cluster fits beside landscape controls or above portrait controls. Navigation labels leave space for the instruments and the reticle. Starting a jump or loading a save with cockpit mode selected now tolerates the brief interval before the new system has a player ship.

**Chase view.** The camera follows closer, backs out on narrow screens and clears the hull immediately on leaving the seat. [Engine sockets](../src/ships.js) fit the ten detailed hull variants. Procedural hulls retain their own outlet positions. Exhaust responds to throttle, boost and cruise. Reflected light reveals panel edges in shadow. Planets have a scattering rim and bands in their rings.

![Chase view of the fighter with three illuminated exhausts](images/flight-chase.jpg)

**Checks.** [Camera and input transitions](../tests/helm-test.py) · [Controls and jumping](../tests/input-test.py) · [Refits, scanner and capture](../tests/refit-test.py) · [Touch panel bounds and warnings](../tests/flight-test.py).

### Refinement 8 · Rendering and frame pacing

**Traffic.** Small distant ships share one [point batch](../src/flight-art.js). They enter below 3.5 projected pixels and return to full detail above 4.5 pixels to prevent flicker. Selected ships and wingmates retain full detail. Simulation, collision, weapons and targeting continue to use the original ships.

**Displays and resolution.** Each panel refreshes independently. Continuous readings can wait up to 80 ms. Target, drive, ammunition and warning changes bypass the timer. Adaptive quality ignores title screens, paused menus and loading stalls. The existing FPS counter includes draw calls, triangles and texture counts. [Automated checks](../tests/flight.mjs) exercise detail switching, loadout variants, alarm priority and resolution recovery.

**Fixed flight comparison.** The [Chrome fixture](../tests/flight-test.py) adds 16 distant fighters at 1280 × 720 with bloom disabled. Counts include the world and cockpit. The baseline is [382b672](https://github.com/CptNope/Starward/commit/382b6728cc230a4f05d0551f2039041c864f71d3).

| Preset | Draws before | Draws after | Triangles before | Triangles after |
| --- | ---: | ---: | ---: | ---: |
| Low | 97 | 33 | 26,976 | 11,024 |
| Medium | 79 | 36 | 100,614 | 22,454 |
| High | 85 | 42 | 102,954 | 24,794 |

During 120 speed changes over two simulated seconds the two canvases requested 24 texture updates combined, down from 240. Low retained the same geometry and texture counts after 20 cabin returns. Two paired Medium runs in Chrome with SwiftShader gave a 50 ms median frame interval on both builds. The 95th percentile fell from 66.7 to 50.1 ms in these short samples. These measurements cover a fixed view on a software renderer.

**Remaining validation.** Measure sustained frame times and memory on a physical phone and desktop GPU, including a crowded capital ship and a long planetary traversal. The 30 and 60 fps release targets remain unverified.

### Sound polish · Actions and warnings

**Exploration.** Ore and crystal extraction sound at the deposit when cargo is accepted. Relics use a lower crystal pitch. Caches and vaults have distinct mechanisms. The best collected item sounds once as the projection rises. Failed hacks, full holds and return pickups never replay a successful opening. Hard landings use the surface under the player.

**Stealth and combat.** Moving guards use directional footfalls. Listen for the caller, the decoy when it fires and the relay winding down when jammed. Successful takedowns have a quiet cloth impact. The command lance rises through its 1.46 second windup and ticks at lock. Breaking the charge or stopping a call cuts its sound. Distance, facing and cover affect the mix without changing detection.

**Flight.** Clamps, reentry and jumps have distinct effects. Boarding reuses the pressure door. Low energy and low shields use different pitches of the warning chime in cockpit view. A four-second cooldown and separate recovery thresholds prevent repeated warnings.

**Verification.** The [12 selected ComfyUI takes](../tools/action-audio.json) ship in three [indexed banks](../src/action-cues.js). [Action tests](../tests/action-audio.mjs) exercise interruption, positioning and warning priority. The [browser check](../tests/action-audio-test.py) covers extraction, cache timing and transfers with voices and ambience off. A headphone and phone-speaker listening pass remains useful for final balance.

**Backlog.** Settlement emergencies and relief contracts remain unstarted.

## Target trip

Fly the starter **Wayfarer** toward an Oceanic planet. Through the canopy, the survey identifies a pale beach below a split basalt arch. A longer route follows dry sand. A shortcut crosses exposed tidal flats where predators hunt. The same arch is visible during touchdown and points back toward the ship on foot.

Mine ore at the foot of the arch. At the hatch, choose **Enter cabin** or **Launch**. Inside, walk past a cargo rack that fills as you mine, refine ore into parts, and fit a survey upgrade at the bench. Sit at the helm. On the next approach, the console picks out a mineral-rich ridge that was invisible on the first survey. Hail a passing freighter and recognize the same bench tucked into a working cargo bay.

**Build this trip first.** It gives the terrain a purpose, makes the cockpit useful, and gives players a reason to come home. Keep the existing quick launch, chase cameras and station menus. All designs, costs and targets below are proposals.

## What the review uncovered

| Finding | Why it matters |
|---|---|
| **154 of 154** sampled planets moved the first generated deposit between Low and High. **74** also changed its commodity. | [Prop density consumes the same random sequence as later gameplay](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/ground.js#L42-L186). A graphics change can reroll a mining trip. |
| **4.25%** mean underwater coverage across 84 Oceanic landing maps, ranging from **0.19% to 11.16%**. | The eight [biomes](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/data.js#L150-L159) share a basic height formula. Oceanic uses the same relative sea level as Jungle and Toxic. The dominant experience can still be rolling dry hills. |
| The survey builds a center pad. Actual landing rebuilds the surface around the chosen spot. The globe uses a separate noise function. | [Survey](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/ui.js#L551-L595), [ground](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/ground.js#L42-L186) and [orbit](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/models.js#L373-L391) can disagree. The map should predict the shore, landmark and walk from the resolved pad. |
| The strongest listed ambient hazard drains 2.5 shield/s at baseline. Personal regeneration starts at 4/s after three seconds without a hit. | [Regen and damage](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/onfoot.js#L289-L291) make an undisturbed walk relatively safe. Give players visible danger zones with routes around them before raising damage. |
| Cockpit mode already exists. Friendly visits, disabled ships and derelicts already share an interior generator. | [The flight camera](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/space.js#L732-L749) has a seat position but no furnished cockpit. [Ship interiors](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/interior.js#L7-L106) have connected rooms, a bridge and an airlock. Most of the space lacks visual clues about each room's job. |
| The [Workshop](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/ui.js#L732-L735) already handles salvage, tier upgrades and reforging. | Extend those rules. The missing pieces are recipes that use mined cargo, an onboard location and persistent upgrades players can see. |

**Visual read.** In the [landing shot](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/docs/images/planet.jpg), the detailed captain, creatures and ship draw the eye against a bare pad and scattered cone trees. In the [boarding shot](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/docs/images/boarding.jpg), the airlock ring reads clearly but little indicates where the bridge is. Start with pad edges, silhouettes, doorway frames and directional lighting. They will be visible much more often than small clutter.

## Delivery order

| Change | What players get | Ready when |
|---|---|---|
| 1 · Stabilize worlds | Reliable survey and resource locations | Changing quality or moving the pad cannot reroll the map. |
| 2 · Oceanic showcase | One recognizable coast, two routes, one payoff | A player can find the ore and return by landmarks with markers hidden. |
| 3 · Ship spaces | A furnished visiting freighter and a Wayfarer cabin built from one kit | Walking, boarding combat, looting, claiming and leaving work with every GLB missing. |
| 4 · Working cockpit | A seated view with live instruments and a clear firing lane | Switching views preserves aim during boost, roll, descent and combat. |
| 5 · Home and workshop | Enter, craft, upgrade, fly, save and return | The upgrade changes the next survey. Visits never mint loot, heal for free or duplicate crew. |
| 6 · Expand | Seven more terrain treatments and all hull families | Each new world changes a route or decision. Each hull remains navigable on Low. |

Changes 1–2 are the first terrain release. Prototype 3–5 with simple geometry while art is being selected. Finish the whole trip before commissioning more models.

## 1 · Make the survey trustworthy

- **Extract a pure surface generator** from [ground.js](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/ground.js#L42-L186). Keep the existing planet IDs, generation order in [getSystem](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/gen/universe.js#L106-L125), site locations and 900 × 900 footprint. Generate a stable base height grid, sites, shore distance, slope, local moisture and landmarks once. Use a single sampling function for physics, map colors, spawn rules and mesh generation. Measure one shared grid on Low before adding render-only detail.
- **Separate random streams.** Preserve the old site sequence. Derive independent streams from the immutable planet seed for rocks, wildlife, deposits, caches, missions and dressing. Fork before consuming any random numbers. Keep collision-bearing objects on all tiers and thin only decorative instances. Roll each deposit/cache count once outside its loop. Today the loop condition rerolls the limit.
- **Choose the pad last.** Keep the existing ±380 limit and 62-unit site clearance. Check the pad footprint, player spawn, slope, water, hazards, landmarks and critical paths. Show the actual snapped marker and the reason it moved. Apply one local leveling patch at the resolved height. Update the ship, player, exit, camera and colliders to use that height. Existing buildings and pad coordinates assume zero. Leave distant terrain untouched.
- **Make the globe tell the same story.** Share each planet's palette, sea coverage and large-scale feature type with [planetTexture](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/models.js#L373-L391). Describe the current survey as a landing region. Exact globe-to-ground coordinates and continuous atmospheric flight can wait.
- **Regression check.** Compare stable IDs, positions, contents and colliders across all three presets, center and edge pads, and repeated loads. Include active raid missions. Preserve existing universe/system/planet IDs for old saves. Surface placements may change once when the new generator ships.

## 2 · Give each biome a shape and a decision

Start Oceanic with a curved coast, shallow shelf and a raised spine. Choose sea level from an elevation percentile, then validate the finished map. Try **35–55% water in the playable region**. Require a connected dry path from every accepted pad to required sites and at least one ore seam. Use a walkability grid expanded by player radius. If a map fails, adjust the channel or add a natural causeway, then use a known-safe fallback after bounded retries. Keep deep water out of the playable path until swimming exists.

| World | Terrain, landmark and local detail | Player decision |
|---|---|---|
| Oceanic | Split arch, scalloped beach, dark wet sand, low tide pools | Dry ridge or predator shortcut to shoreline ore |
| Volcanic | Broken caldera, black basalt columns, glowing flow channels | Time a vent crossing for rich ore or skirt the rim |
| Frozen | Glacial trough, blue ice fins, wind-scoured snow | Follow sheltered crystal cracks or take the exposed pass |
| Jungle | Layered canopy, root bridges, fern clearings, braided river | Use a ridge for visibility or search dense undergrowth for caches |
| Desert | Wind-aligned dune chains, sandstone spires and hardpan | Scout from a crest or approach a camp under cover |
| Barren | Overlapping impact craters, ejecta fans and a wreck silhouette | Descend for salvage or stay on the rim above ambushers |
| Toxic | Terraced pools, fungal shelves and visible vapor pockets | Spend protection to reach relics or stay on clean islands |
| Crystalline | Fractured plates, geode bowls, clustered shard spires | Mine an exposed vein or enter a guarded geode |

**Visual hierarchy.** Give each landing one horizon shape visible within Low's 160-unit draw distance from a recommended pad, a few mid-distance clusters, and ground detail around the player's feet. Blend by slope, elevation and wetness. Scatter by habitat, reserve sightlines and keep a clear path around the hatch. Add pad seams, approach lights and contact shadows. Reuse instancing for small props.

**Mechanical hierarchy.** Drive warnings, damage, AI avoidance and survey overlays from the same local hazard mask. Start with a visible warning, then pulses that interrupt regeneration inside severe zones. Preserve Survival resistance. Test an untrained captain, a trained captain and a depleted shield. Keep landings, exits and mandatory objectives safe.

## 3 · Build a room kit for other ships and yours

Keep the [five-unit grid and 5.2-unit ceiling](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/interior.js#L7-L106). Split layout, room purpose, prop sockets and occupant generation. Assign the airlock and bridge first. Reserve a traversable lane, door clearance, captain position and mission crate, then fill wall and floor sockets. Tiny layouts can combine stations along one wall. Use separate seeds for room dressing and occupants.

| Ship | Readable room sequence | What changes during a visit |
|---|---|---|
| Fighter, scout, interceptor | Seat → compact service alcove → hatch | A fold-down bench, wall locker and one crew station make small ships usable. |
| Freighter | Cargo lock → loading aisle → machine shop → bridge | Cargo colors mark trade bays. A peaceful quartermaster offers the existing shop. Stacks provide cover in a fight. |
| Gunship, corvette, frigate | Security checkpoint → armory → engineering → bridge | Reinforced ribs and shielded consoles create defensive positions. Keep flanking space. |
| Dreadnought | Hangar threshold → reactor gallery → command deck | Tall machinery and numbered sectors make the longer return journey readable. |
| Derelict variant | Apply to any layout | Dark panels, intermittent power, a breached conduit and emergency arrows lead to salvage and back. |

Use faction-tinted trim, large room glyphs and a consistent floor stripe back to the lock. Reserve cyan for usable stations, with shapes and labels for color accessibility. Give solid consoles and cover simple shared collision and shot blockers. The third-person camera also probes shot blockers. Test the route in both views after placing props. Keep friendly visits, combat, derelict loot and capture rules separate from the player cabin.

### First ComfyUI production batch

Use the [existing MOSS-Image → TRELLIS.2 workflow](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/docs/MODELS.md). Make four concept candidates per object, select by silhouette at game size, then generate one mesh. Build fitted floors, door holes, canopy rails and display surfaces in code or Blender. Generated meshes work best here as interchangeable details.

| Order | Object | Reuse and fit | Proposed triangle / texture ceiling |
|---|---|---|---|
| 1 | Split basalt arch | Coastal landmark, alternate rock material for Barren. Author the opening and collision explicitly. | 4,000 / 1024 |
| 2 | Exposed mineral seam | Snap onto rock faces. Tint ore and crystal separately. | 900 / 512 |
| 3 | Ribbed pressure bulkhead side | Mirror beside doors, repeat down corridors, retain clear opening. | 1,200 / 512 |
| 4 | Pilot console shell | Separate left and right control pods, also used on NPC bridges. | 3,500 / 1024 |
| 5 | Folding fabricator | Wall-mounted unit, movable tray and status light added in code. | 2,500 / 1024 |
| 6 | Stackable cargo rack | Fill slots from cargo level, reuse as freighter cover. | 1,500 / 512 |

**Example concept prompt**  
“Single compact wall-mounted starship fabricator, fold-down work tray, chunky chamfered off-white metal casing, dark recessed machinery, two teal enamel bands, one large blank rectangular display, readable at room distance, stylized low-poly hard surface, front three-quarter view slightly above, entire object centered with margin, soft even studio light, plain light grey background, no lettering, no room, no people.”

**Integration details.** [The optimizer](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/scripts/game-ready-model.mjs#L1-L12) recenters objects and normalizes their longest side. Restore size, pivot and facing from socket metadata. The current [hero loader](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/heroes.js#L11-L27) recognizes four sets, loads them together and keeps just the first mesh. Add opt-in environment and interior sets with lazy loading. For the first batch export one merged static mesh per object and attach screens and animations in code. Keep GLBs in the flat models directory for the [current build](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/package.json). Preserve shared geometry during disposal. Keep Low entirely procedural. Measure actual compressed bytes and target under 1.5 MB for the first six combined.

## 4 · Turn the existing camera into a cockpit

- Keep **V / R3 / touch View** and the saved three-view cycle. Use the existing [seat anchor](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/ships.js#L203-L217) for the world camera. Test a fixed seat transform during hard rolls, with modest visual shake confined to the dashboard. Hide the player's exterior and engine effects only in the seated view. Restore them on exit, descent cinematics, hull changes and respawn as appropriate.
- Draw close geometry in a separate cockpit scene and camera with its own near plane. The world camera spans 1 to 210,000. Keep its aiming ray and projection intact. Add a depth-cleared cockpit pass before output in the [composer](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/main.js#L90-L95) and the equivalent overlay on the direct render path. Test bright indicators with bloom on and off.
- Put shield and hull on the left, throttle and energy on the right, and survey information below the sightline. Use live HUD values and keep target lead, warnings and touch controls readable. Leave the central half of the screen clear. Prototype one fighter canopy, then a broad freighter windshield and a raised capital bridge.
- Reuse the console and seat geometry in the cabin. Interacting with the seat returns to flight through a short transition. The player should recognize the panel they just walked up to.

## 5 · Make the ship a home and the bench worthwhile

**Entry and return.** Create a dedicated player environment using [OnFootMode](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/onfoot.js#L84-L133) with interior camera settings and a separate home flag. Reuse [pushFoot / popFoot](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/main.js#L188-L248). Never call enemy boarding completion for the player's ship. Disable weapons, random loot and combat spawns inside. Show hired crew who are actually aboard. Use the same roster and inventory.

| Enter from | Return behavior |
|---|---|
| Landed hatch | Save the ground player's state and pause that scene. Exit to the same pad with depleted deposits and opened crates intact. Launch goes through the existing surface exit exactly once. |
| Station menu | Close the modal and remember the station and tab. Return to that menu without repeating docking rewards, healing or delivery checks. |
| Safe space | Allow leaving the seat when stopped, clear of combat, cruise, jump and descent. Pause space. Restore heading, clear throttle and velocity, and resume at the helm. |

Add nearby interactables to [findInteract](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/onfoot.js#L417-L429) with unobstructed reach. Keep hatch and bench prompts separated. Preserve the quick launch option. Sync HP, personal shield and equipped stats into any paused foot mode on return. The current resume only refreshes derived stats. Check memory with space, surface and cabin stacked.

**Bench progression.** Move the rules behind [Workshop buttons](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/ui.js#L732-L735) into shared functions that quote, validate and commit once. Reuse [item math](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/gen/items.js#L107-L137), then refresh live stats and save. Show the cost, resulting balance and effect before accepting. Prototype these prices and compare against actual loot and trade earnings.

| Action | Proposed cost | Result |
|---|---|---|
| Refine | 2 Raw Ore | 1 part. A normal 2–5 unit seam funds a first action. |
| Fit survey lens | 1 part, once | A visible console lens and approximate ore bands on future surveys. Guarantee one accessible starter seam. |
| Fabricate medkit | 1 Medical Supplies | One inventory medkit. Reject if inventory is full. |
| Upgrade equipped gear | Existing parts and credit quote | Allow through Rare aboard. Keep higher tiers and reforging at stations initially. |
| Improve survey lens | 2 Void Crystals + 4 parts | Add hazard boundaries and a mineral-type filter to the console. |

Keep basic danger warnings free. Never consume cargo on a failed craft. Prevent repeat clicks, partial charges, duplicate unlocks and salvaging equipped gear. If cargo space is limited, retain the uncollected part of the deposit. [Mining](../src/onfoot.js) retains partial yields across visits. Check for profitable buy–craft–sell loops and compare the first upgrade time with a station visit.

**Saves and ship changes.** Store portable unlocks on the player, give each active hull a stable cabin seed independent of rename, and derive furnishings from installed equipment. Initialize missing fields on [old saves](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/main.js#L125-L146). [Capture replaces the ship object](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/main.js#L250-L268) while [purchase changes its class](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/src/main.js#L278-L298). Run both through the same migration and capacity checks, preview lost bunks or excess cargo, and avoid silent losses. Keep the current return-to-space load behavior for the first release. Persist inventory and upgrades, never scene objects. Exact room resume and walking while the ship actively flies can follow later.

## Release checks

1. **World generation** — Run the audit below and expand it to all deposits, sites, required paths and several universe seeds. Test the same map after automatic quality reduction. Require zero cross-tier gameplay changes and no inaccessible critical objectives.
2. **End-to-end** — Extend [input-test.py](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/tests/input-test.py) for keyboard, controller and touch. Land off-center → partially mine → enter → craft → return to surface → launch → change view → hail → visit → leave. Repeat with a hostile capture, scuttle, death, purchase, rename, old save and reload.
3. **Visual checks** — Use [hero comparisons](https://github.com/CptNope/Starward/blob/0d222862a91fa11e6b4910237f8226a552e55c02/tests/hero-compare.js) plus fixed camera shots for orbit, survey, touchdown, shore, cockpit and bridge. Check at phone and desktop sizes, both foot cameras, procedural fallbacks, slow downloads and broken assets.
4. **Performance** — Record frame time, draw calls, geometry, texture counts and load time before and after on the same devices. Proposed gates are 30 fps on the chosen Low phone and 60 fps on the reference desktop, with no steady memory growth after 20 cabin transitions. Establish real baselines first.
5. **Documentation** — Update the Field Guide, input hints, generated player guide and model budgets. Verify both web and offline builds include the new assets.

### Run the terrain checks

Use Node 24 from the repository root after `npm ci`.

```sh
node tests/surface.mjs
node tests/ecology.mjs
node tests/deck.mjs
node tests/helm.mjs
node tests/refit.mjs
node tests/terrain-audit.mjs STARWARD
```

Run `python tests/biome-test.py` with Playwright and the built game served locally as described in [Development](DEVELOPMENT.md#testing). The ecology test covers all eight hazard profiles, resistance, pad shelter, actor avoidance, 64 seeded maps and formation placement. The browser test checks survey relocation, cover, shield loss, the HUD and model loading. Set `BIOME_TIERS=0,1,2` to include High.

The surface test checks mainland connectivity, safe landings, clearance and local leveling across three universes. The audit compares zones and formations as well as the earlier gameplay data. It builds ground environments with rendering stubbed out, neutral standing and no missions. It compares the generated deposits, cache locations, actors and sites across Low, Medium and High. It samples every Oceanic planet and the first ten of each other biome in system order. Ocean coverage uses 32,400 sample points per High-preset landing region and the local water level.

**Baseline** — The [original probe](https://github.com/CptNope/Starward/blob/9f6835847329db26504dd453dacb0edfd381cc04/tests/terrain-audit.mjs) measured v0.8.1. On Leevzhalbesh-540 IV, system 3, planet 3, seed 418529607, the first deposit was crystal on Low and ore on High. The coastal route generator places ore at (99.82, −74.09) on all three presets and the local water sample rose from 2.98% to 43.46%.
