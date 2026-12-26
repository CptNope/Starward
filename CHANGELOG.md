# Changelog

## Unreleased — Arks and temples

### Arks

- Dead colony ships more than five kilometres long, adrift at home and in about two in five other systems. Fly inside.
- Thirteen gates to thread: offset bulkheads, spinning blades, shutters and turning slots.
- Break four clamps to free the reactor, then outrun the fire to either end. The fire's speed is set by your own hull, so every ship has a fair chance.
- Pay goes up with the distance you keep from the fire. Twelve canisters to collect, and a note from somebody aboard.
- A Codex collection, a captain's order and Next up entries.
- New `tests/arks.mjs` and `tests/arks-test.py`, which flies the whole run in four hulls with the real controls.

### Precursor temples

- About half of all worlds have a **temple**: a stone gate, three sealed halls and a vault of stars. Nothing in there fights you.
- Four kinds of puzzle: steer a beam with mirrors, repeat the pillars' song, cross a floor that isn't all there, and line up dials that turn each other.
- Every puzzle can be solved, and you can ask for help at any sealed door for a small cut of the reward.
- The **star vault** shows your own galaxy overhead, and has one of twelve tablets the Precursors left behind.
- Halls stay open if you leave. The puzzles change every two hours of play.
- A Codex collection, a captain's order, Next up entries and a new line in the world survey.
- Fixed: accepting a duel with your hull already under 30% lost you the stake straight away.
- New `tests/temple.mjs`, which solves thousands of each puzzle, and `tests/temple-test.py`, which plays whole temples.

## 0.11.0 — 2026-12-25 — Gardens and sky isles

Float between islands above the clouds, and bring seeds home to grow at your base. Saves from 0.10.0 carry over.

### Gardens

- **Grow beds** for your base: six beds under the side windows, for 3 parts and 2 ore once you have solar. Plants keep growing while you travel.
- **Seeds** from ❀ plants in the wild and cave blooms below ground. Every world has four plants found nowhere else.
- Water them once to speed them up, or let posted crew do it. Cook the harvest for a 30-minute bonus or sell it, and keep the seed either way.
- **Cross** two plants to breed a hybrid with its own name, shape and colours. The same pair always gives the same one, and legendary plants only come from crossing.
- Two Codex collections, a captain's order and Next up entries.
- New `tests/garden.mjs` and `tests/garden-test.py`.

### Sky isles


- Ride an updraft from desert, jungle, volcanic, barren and crystal worlds to a chain of floating isles above the clouds. Every world now has a reef, a sky or both.
- **Glide:** jump into the wind to rise, then point where you want to go. Look down to dive, up to float. Fall, and the clouds set you back where you last stood.
- Five kinds of sky life: flocks, sail-backed drifters, puffs that bounce you, stormcrows, and a serpent you can ride right around the isles.
- Wind rings on the glide between isles, caches on the side isles, and a skystone on the crown with stormcrows guarding it.
- Two Codex collections, a captain's order, Next up entries and two new lines in the world survey.
- New `tests/sky.mjs` and `tests/sky-test.py`, which flies every hop on several worlds.

## 0.10.0 — 2026-12-25 — Always something to do

The biggest update so far. The war moves on its own, captains hail you, and every world now has caverns, wildlife, fishing, a skimmer and much more. Saves from 0.9.0 carry over.

### World surveys

- Every world has a checklist of up to ten things to do, from cataloguing its wildlife to helping its nomad camp. Find it under Missions while you're on a planet.
- Each finished line pays, and stays finished even after caverns and reefs refill. Finish them all to master the world for credits and Legendary or Mythic gear.
- A Codex collection for worlds mastered, and a Next up entry for the next line.
- New `tests/world-survey-test.py`.

### Lighter landings

- Props are drawn in fewer calls, and on Low and Medium people too far off to make out aren't drawn.
- `npm run docs` now holds the whole player guide, so regenerating it no longer drops sections.

### Reefs

- Dive. About three worlds in four have a blue hole near the pad, leading down to a reef of its own. Each kind of world has its own water, coral and sand.
- Swim freely: go where you look, rise with Space, sink with C. You have 80 seconds of air. Refill it at the surface or in a stream of bubbles. Under ice, only the hole you came down is open.
- Nine kinds of life in every reef: schools of that world's own fish, rays you can hold on to for a ride, glowing jellyfish, a giant that sings overhead and hunters in the trench. Meet them all for a bonus.
- Clams that open and shut on their pearls, a wreck with caches, veins, fossils and painted walls, and a great pearl in the trench that wakes the hunters when you take it.
- Two Codex collections, a captain's order and Next up entries. A reef refills after two hours of play.
- New `tests/reef.mjs` and `tests/reef-test.py`.

### Titans

- About a third of all worlds have a titan: a creature around 30 metres tall that walks a route of its own and can be seen from far off. There are three kinds, each with a fixed name, colour and size for its world.
- Leave one alone and it leaves you alone. Get close to study it, or climb onto its back for amber and the view.
- Shoot it and it fights. Break the glowing growths on its knees to bring it down, then strike the heart under its chest. It stamps, sends out shockwaves you can jump and throws boulders if you keep your distance.
- A beaten titan falls asleep and walks again after two hours of play. Running away ends the fight. No other planet event starts while you're fighting one.
- Two Codex collections, a captain's order and Next up entries.
- New `tests/titans.mjs` and `tests/titans-test.py`.

### Fishing

- Up to three fishing pools on every world, and one in every cavern. Cast, strike when the float goes under, and reel without snapping the line. Works on keyboard, mouse, gamepad and touch.
- Five fish and a legendary for each world, and three more underground. The legend bites only after you've caught the rest.
- Cook a catch for health and a 15-minute bonus, sell it, or let it go for XP.
- A catch card with a portrait of each fish, a Codex collection for legends, a captain's order and Next up entries.
- New `tests/fishing.mjs` and `tests/fishing-test.py`.

### Walk the station

- Every station now has a walkable concourse. Choose Walk the station while docked.
- A counter with a shopkeeper for each service, all working on foot. Pirate stations look and feel different.
- About twenty people from across the galaxy walking, sitting and talking. You can talk to or hire them.
- **Errands:** deliver a parcel, find something lost or ask around. A new one every half hour of play.
- **Rockfall**, a playable arcade cabinet with a record to beat on every station.
- A notice board, vending machine, musician, mascot, plaque and a great window showing the real system outside.
- Two new Codex collections, a captain's order and Next up entries.
- New `tests/concourse.mjs` and `tests/concourse-test.py`.

### The skimmer

- A rideable hover bike waits by your ship on every world. It boosts, hops, drifts and takes off over crests, on keyboard, gamepad and touch. X calls it from anywhere.
- **Dust runs:** a course of up to ten gates on most worlds, with bronze, silver and gold times. Each surface gold tunes the skimmer's top speed, up to 15%.
- **Starglass:** up to 24 shards in curving lines on every world, with a bonus for collecting them all.
- You can shoot while riding and ram hostile creatures. Calm animals scatter.
- New Codex collection, two captain's orders and Next up entries.
- New `tests/skimmer-test.py`, which rides a course on nine worlds.

### Caverns

- Every landing now has a cave mouth leading down to a walkable cavern: halls, side chambers and tunnels, with a heart chamber at the bottom. Each world's cavern has its own fixed shape.
- Three species per world that live only underground, plus veins, caches, cave blooms, fossils, painted walls, springs and the occasional lost spacer.
- A guardian sleeps beside the heartstone. Beat it to take the stone.
- What you take stays gone until the cavern refills, every two hours of play. Leaving and coming back does not reset it.
- Crew and pets follow you down. New Codex collection, captain's order and Next up entries.
- New `tests/cavern.mjs` checks 400 cavern layouts, and `tests/cavern-test.py` plays one through.

### Captains who hail you

- Ships now seek you out. A minute or two after you arrive, and every few minutes after that, one flies up and hails you.
- Twelve kinds of visitor with 37 choices between them, plus two who come back because of what you did: friends with gifts, and people you wronged with gunmen.
- **Duels** to 30% hull, where neither side can die. **Defectors** to protect from their old crew. **Contraband** that customs will search for.
- A new Codex collection, Captains met, a captain's order for answering hails, and a Next up entry while someone is calling.
- **Fixed:** the first hit on a derelict or an unaligned ship threw an error.
- New `tests/encounters-test.py`.

### Life in open space

- **Space creatures:** every system has two to four species of its own in open space: leviathans, void jellies, star rays, spark shoals and, in dangerous systems, lurkers. Scan them for the Xenobiologist track. Each peaceful herd has a gift.
- **Lurkers** wake within 1.3 km, bite and peel away. Targeting, lead markers and missiles work on them. Clearing a nest pays a bounty.
- **Curios:** three to five things adrift in every system (probe, wreck, monument, message buoy, smuggler cache, reef, comet), refreshed every two hours of play.
- **Ring races** in about two thirds of systems, with bronze, silver and gold times set for your own hull. Each medal pays once per course.
- Three new Codex collections, two new captain's orders, and Next up entries for all of it.
- **Fixed:** flying up to an open Void Rift gate froze the game, because the gate had no on-screen prompt.
- New `tests/space-life-test.py`.

### Bars and crew stories

#### Station bars
- Three drinks a night, each a 15-minute bonus. One at a time.
- Table talk: once a night, buy a real tip (a trade run at live prices, two undiscovered stars, or a Precursor clue).
- Burnout, a push-your-luck dice game for credits: five hands a night, tuned to about even for the best strategy.
- One patron a night has a favour that pays 35% over the mission board, plus gear.

#### Crew stories
- Each of the eight crew roles has its own three-chapter story, unlocked at 10, 25 and 40% trust from the Crew page.
- The last chapter is a showdown on the galaxy map. Finishing it makes that crew member loyal: full trust, double ship bonus and a new Codex collection, Crew stories finished.
- Next up shows when someone wants to talk and how a chapter is going.
- New `tests/cantina.mjs` and `tests/cantina-test.py`.

### Happenings on the surface

- Something happens a minute or two after you land, then every 2.5–4 minutes, while you're on foot:
  - **Meteor shower:** 4–6 stones land nearby. Chip each for ore, crystal and sometimes a relic.
  - **Crash landing:** a ship comes down 70–150 m away with two crates (one locked). Pirate scavengers arrive after 14 seconds.
  - **Apex predator:** a huge, named predator (e.g. *Vondsond the Quiet Death*) with five times the health hunts you. It drops Legendary or Mythic gear, biomatter and credits, and goes in a new Codex collection, Apex predators slain.
  - **Camp under attack:** four raiders hit the nomad camp. Clear them for credits, XP and a chance of gear.
  - **Lightning storm:** 75 seconds of thick air and telegraphed strikes. Standing on a strike hurts. Strikes leave fulgurite to collect for crystal.
- Running happenings show in Next up and as a HUD marker.
- New `tests/happenings-test.py`.

### Pets, nomad camps and background life

#### Pets
- Offer 2 Xeno Biomatter to a calm grazer, critter or territorial animal to tame it. Chances are 60%, 50% and 35%, plus 15% when sneaking.
- A pet gets a name, follows you, fights hostiles near you, sniffs out a point of interest every minute, and comes with you to every world. One at a time. If it's knocked out it's back on your next landing.

#### Nomad camps
- One per landing: tents, a campfire that fully restores you, a family of one species and a trader.
- The camp elder offers a job: hunt a predator pack or a rampaging colossus, harvest plants, catalogue a species, or find a missing scout guarded by predators. It pays credits, XP and often gear, and counts toward Contractor and contract orders.

#### Background life
- Bird flocks wheel overhead, fish school in the shallows of water worlds, and fireflies, spores, sparkles, embers, flurries or dust drift around you by biome. Visual only: it never changes gameplay or the world's layout.

#### Also
- Next up on a planet shows the camp job, a nearby animal you could tame, and your pet's status. The camp has a HUD marker.

### Planet life

Every landing is now full of life and things to do.

#### Ecologies
- Every world rolls its own roster of 4–7 alien species with generated names, body plans, sizes and colours: grazing herds, skittish critters, territorial brutes, pack predators and the occasional colossus.
- Neutral wildlife behaves like it: herds bolt when crowded or shot, critters flee, territorial animals charge when you get close (less when sneaking), and a colossus only fights back. Neutral animals show yellow on the radar.
- Species are catalogued when you get within 14 m, for a data bounty. New **Xenobiologist** career track (Moss paint, Biolume lighting, +15% personal shield).
- Hunting drops **Xeno Biomatter**, a new commodity. Existing system prices don't change.

#### Points of interest
- About a dozen per landing: harvestable plants, crashed escape pods (sometimes with a survivor), nests whose parents come back, monoliths, healing springs and survey cairns. They show on radar and as HUD markers as you get close.

#### Travelers
- People of every species roam the wilds: xenobiologists, hunters, prospectors, pilgrims and wandering traders, plus stranded spacers. Each has something to offer once per landing.

#### Also
- New captain's orders: hunt creatures, explore points of interest.
- Next up on a planet shows species left to catalogue, the nearest place to explore and travelers to talk to.
- New `tests/planet-life-test.py`.

### The Precursor trail and the Void Rift

#### Precursor trail
- Seven beacons hidden across the galaxy, found in order, each farther out than the last.
- The next one is a search ring on the galaxy map that tightens with clues from anomaly scans and resolved events. After three clues it points to one system.
- Attuning a beacon wakes Precursor wardens and tells part of the story. Each pays XP, credits and Epic-or-better gear.
- The third beacon opens the Void Rift; the seventh grants the Precursor key (+25% on banked essence).

#### Void Rift
- An endless ladder of tiers behind a gate in the third beacon's system. Each tier is a few waves of Voidborn with modifiers that stack as you go deeper: shielded, armored, swift, deadly, mending, swarm, elite.
- Kills and clears build void essence. After each tier, go deeper or leave. Leaving alive banks the essence as credits, parts and gear; dying inside loses it.
- Start at half your best tier. Your best tier and runs are saved.
- New Delver career track (Void paint, Rift lighting, +10% hull).

#### Also
- Next up shows the beacon search, the beacon to attune and the Rift. The galaxy map draws the search ring and the Rift.
- New `tests/precursor.mjs` and `tests/rift-test.py`.

### Service and rivals

#### Faction commissions
- Enlist at a station's new **Command** tab once your reputation is 25 or more. Factions at war with yours treat you as hostile.
- Earn merit from your faction's enemies (double on its fronts), its war contracts, events in its space and fronts decided its way.
- Seven ranks from Recruit to Admiral, then service stars. Each promotion pays a requisition and issues gear. War contracts for your faction pay 10% more per rank.
- Falling below 0 reputation with your faction gets you discharged.

#### Rivals and kill teams
- A pilot who kills you can become a rival, and so does a wanted ace who outlasts their event.
- Rivals track you down within 26 ly, stronger each time, with a wing. They can eject and return up to three times. The final kill pays a big bounty and Legendary or Mythic gear and goes in the Codex.
- Factions that hate you send kill teams into their space.

#### Captain's orders
- Three new orders every hour of play, from a pool of ten (pirates, kills, fronts, trade, landings, boarding, events, contracts, mining, new systems).
- Each order pays on completion. Finishing all three adds parts and a requisitioned item.

#### Market shortages
- A sixth galaxy event: a system's stations pay 2.2× for one commodity until their need is met. Buying it there is blocked.

#### Also
- Missions shows your orders and rivals. Next up adds rivals in the system, your rank and merit, and the closest order.
- New `tests/service.mjs`. `tests/world-test.py` now covers shortages, commissions, rivals and orders.

### Always something to do

The galaxy now keeps moving and always has something waiting for you.

#### Living war front
- Factions at war push into each other's border systems every war day (ten minutes of play). Fronts end in a capture, a repulse or a stalemate, and borders move on the galaxy map. Home systems never fall, and a long absence catches up at most a week.
- A captured system's stations change flags. Planets, stations and bases keep their layout because generation always uses the founding owner.
- Contested systems have both sides' fleets fighting at a ⚔ Front line marker, with reinforcements. Every ship you destroy pushes the front.
- War contracts (take or hold a system) on the boards of stations whose faction is fighting within 16 ly. Finishing one pushes the front by 30%.
- Fronts and war news in the Factions tab. Fronts on the galaxy map show a ring that fills as the attacker gains ground.

#### Galaxy events
- Four timed events always run near you, and new ones roll in every war day: pirate incursions (three waves), convoys under fire, crystal storms, derelict fleets and wanted aces with a guaranteed Legendary or Mythic drop.
- Events show on the galaxy map, in Missions and as HUD markers in-system. One that rolls in where you are starts straight away.

#### Endless progression
- Five new career tracks: Ace, Trader, Salvager, Warden and Cartographer, each with paint, cabin lighting and a rank-three ship bonus.
- Tracks keep going after rank three: every further step earns a renown star.
- Codex: hull classes defeated, gear tiers found, event types resolved, faction territories, biomes, aces and fronts. A finished collection is worth two stars.
- Renown adds contract pay and loot quality and gives you a title, from Spacer to Mythic captain.

#### Next up
- A captain's log under the system name always lists a few things worth doing nearby: the current event, contracts, war fronts, new worlds, skill points and the closest career rank. The full list is in Missions with map buttons. Press O to hide or show it. On phones it shows one line at the top of the screen.

#### Tests
- New `tests/war.mjs`, `tests/events.mjs`, `tests/renown.mjs` and `tests/world-test.py`.

## 0.9.0 — 2026-12-19 — Living worlds

The biggest update yet: planets you can live on, ships you can walk through, crews with faces and voices, enemies that hunt as squads, and a full soundscape.

- **Planets:** eight reworked biomes with weather, landmarks, hazards and climbable platforms. Visit walkable settlements with contract halls, clinics, bazaars and supplier kiosks, earn standing in each town, build a walk-in base on any planet, post crew there and run courier supply routes.
- **Ships:** walk all eight player hulls, from the Wayfarer's furnished cockpit, crew deck and fabricator to a dreadnought's reactor hall. Landing gear, ramps and machinery move, and paint, trim and cabin lights can be customized and unlocked through captain careers.
- **Crew and characters:** Blender-rigged characters with walking, sprinting, climbing, combat and defeat animations, new faces, hair, helmets and armor, and crews that eat, rest, work, talk and join you as an away team.
- **Combat:** stealth with suspicion meters, silent takedowns, decoys and sabotage; enemy squads that flank, ambush and call reinforcements; commander volleys; faction armor; weapon focus, recoil and bash; wildlife with telegraphed attacks.
- **Sound:** local ComfyUI sound effects for combat, wildlife, footsteps, biomes, weather, engines and settlements, positional audio with cover muffling, and 386 offline Kokoro voice lines with lip-synced portraits and alien vocal effects.

### Action sounds

- Add 12 ComfyUI effects for mining, caches, stealth, commander attacks, docking, entry and jumps.
- Follow nearby footsteps and radio calls in stereo. Muffle them behind cover and stop interrupted charges and calls.
- Time loot chimes to the reward display, weight hard landings and add cockpit warning chimes and a boarding seal.

### Flight visibility and performance

- Give each hull a distinct windscreen, fit the cockpit around touch controls and show urgent flight warnings above the radar.
- Improve chase framing, match exhaust to engine outlets and reveal hull panels and orbital rings in shadow.
- Batch distant traffic, refresh instrument screens independently and skip redundant resolution changes. Show draw, triangle and texture counts with FPS.
- Fix jumping and loading a save when the cockpit is the preferred view.

### Equipment fit and planetary atmosphere

- Keep boots planted while crouching and fit both hands to the equipped weapon. Move the free hand to the belt on reload.
- Match shot origins to barrel lengths and prevent a protruding muzzle from bypassing cover.
- Add terrain-aware atmospheric layers across eight biomes, with wind-driven shade, wet ground in rain and clearer stars on barren and crystal worlds.

### Patrols and HUD clarity

- Place decoy speakers within earshot of patrol routes and check deck access from the aisle.
- Send one listener per responding squad. Show when a patrol investigates, a sentry listens or nobody responds.
- Keep the decoy timer beside the objective so takedowns and exits stay visible. Compact the ship HUD on phones.
- Group rapid XP, credit and item pickups. Clear outdated travel notices when changing scenes.

### Cover and return visits

- Block shots, sightlines and third-person cameras with the solid parts of scattered terrain. Leave clearance above low cover.
- Keep opened surface caches, partial loot, mined seams and first-landing XP in the save. Restore ore and crystals on a later landing after ten game minutes.
- Retain casualties and unclaimed salvage when returning to the same disabled vessel in the current system.
- Apply the Hacking bonus once per original hostile ship cache item, with a 10% chance per rank.

### Stealth and sabotage

- Sneak past guards with quieter movement, a lowered stance, a suspicion meter and vision cones on the radar.
- Let patrols investigate footsteps, landings, shots, blasts and mining. Solid cover muffles noise.
- Add silent rear takedowns with witness checks, timed decoys and reinforcement relay sabotage.
- Add keyboard, controller and touch controls, update both guides and test planetary and boarding encounters.

### Enemy squads

- Add local patrols, shared sightings, flanking and timed ambushes on hostile decks and at planetary sites.
- Give defenders physical cover at raid camps and let them peek from behind barricades, fixtures and buildings.
- Let the player stop a radio call by hitting the caller or breaking sight. Responders come from the existing garrison.
- Add tactical warnings, guide entries and tests for squad decisions, deck paths and live encounters.

### Enemy variety

- Give six faction types distinct chest and shoulder armor. Show the combat style of nearby hostiles.
- Give aliens five movement patterns, with different firing rhythms and responses to cover.
- Equip hostile bridge captains and raid leaders with an interruptible Command Lance. Watch the gold health bar and dodge when the targeting beams turn red.
- Distinguish personal weapons by their trails and impacts. Include Blender fittings, a ComfyUI rifle, an offline viewer and encounter tests.

### Armor and field equipment

- Add four full-body armor variants, a matching first-person cuff and a modular ComfyUI backpack.
- Save the captain's material finish and faction insignia under Character → Appearance. Inspect the suit from the front and back.
- Show health-based scratches, scorching and warning lights on equipped armor. Preserve crew duty markings, stats and existing saves.
- Include the Blender source, expanded offline studio, equipment checks and roadmap.

### Faces and field helmets

- Bring the same character identity to conversations and on-foot scenes with new Blender head meshes, hair, markings and alien features.
- Add **Character → Appearance** with a saved look and a helmet preview. Equip the player and away team with four suit-specific helmet variants based on ComfyUI concept 3.
- Fix an empty suit slot breaking first-person glove rendering. Include the editable Blender project, offline studio and equipment checks.

### Animated conversations

- Show expressive species-specific portraits during crew conversations, station bar encounters, ship hails and conversations on foot.
- Match mouth movements to 264 Kokoro takes and layer stressed gestures over the Blender performances. Keep silent dialogue animated and honor reduced motion.
- Add a standalone dialogue studio and checks for lip timing, interruptions, hiring and missing audio.

### Kokoro voices

- Replace the Windows speech banks with 386 offline recordings from a dedicated ComfyUI speech node.
- Assign voices by personality and seed, vary line delivery and give the computer its own speaker.
- Add five alien vocal effects based on species anatomy and a separate effect strength control.

### Settlement ambience and voices

- Add district and building ambience, radio effects and computer tones made in ComfyUI.
- Voice NPC greetings, news, hails and crew conversations. Ask settlement staff for advice about their work.
- Add positional conversations, crew order acknowledgements and ship computer announcements. Include 200 offline Windows speech recordings, a voice volume control and playback checks.

### Wildlife and spatial combat audio

- Add 42 ComfyUI sounds for seven creature types, eight walking surfaces, shallow water and close combat.
- Place calls at living creatures, time swipes to attacks and vary injury and death sounds.
- Pan aiming warnings, incoming fire, nearby impacts and ship battles. Muffle shots through cover and play near misses along the actual projectile path.

### Environmental audio

- Add 24 local ComfyUI sounds for all eight biomes, weather, landmarks, engines and interior machinery.
- Blend drive sounds with throttle, speed and cruise. Muffle exterior noise in the cockpit and under shelter. Time boost, gear, touchdown, ramps and pressure doors to gameplay.
- Add a saved ambience and engine level under sound effects. Fade out when paused or hidden and load the five audio banks on demand.

### Combat and field HUD

- Give each personal weapon its own recoil and focus settings. Add focus controls for mouse, controller and touch.
- Separate pellets, resolve hits in distance order and check for cover between frames. Add impact sparks, directional reactions and a fresh warning when enemies reacquire you.
- Mix 12 locally generated ComfyUI effects with Web Audio. Keep sound available while the bank loads.
- Track the ship on a compass, show reload progress and incoming fire, and reduce overlapping world labels.

### Surface light and loot

- Cast nearby shadows on Medium and High, bend vegetation with the wind and reduce distant scenery work.
- Give mineral types distinct silhouettes, show the yield in the prompt and leave a spent rock bed after extraction.
- Prevent stale mining interactions from removing another seam. Keep closer interactions ahead of distant deposits.
- Project the next waiting reward above an open case and show the name of the final unclaimed item.

### Terrain, weather and architectural detail

- Pick out sand ripples, ice seams, raised crater rims and glowing fractures in the terrain. Watch sunlight move across the water.
- Break up slopes with layered rock, split columns and mineral seams in all eight biomes.
- Vary the clouds and visibility with passing gusts. Add rain, ash, solar halos and auroras, and screen precipitation under market and service roofs.
- Refine raider compounds, engrave the vault courts and add details to settlement streets and service bays.

### Planetary landmarks and settlement life

- Give every biome a distinctive skyline formation and lighting palette. Keep the sky and projected ground shadows aligned.
- Explore three ruin layouts with different approaches and cover around the original guarded vault.
- Add shop awnings, district goods, lit windows and street lamps. Watch residents run errands and service staff switch from work to conversation.

### Exploration polish

- Give all eight planetary surfaces distinctive ground detail, vegetation and atmospheric shading. Anchor minerals to their seams.
- Replace simple ruin pillars with weathered observatories, engraved stone cover and illuminated vaults.
- Animate field cases and relic seals. Guarantee an Uncommon or better equipment roll for locked caches and a Rare or better one for vaults.
- Keep items and relics that did not fit available in the open container during the current visit.

### Ship machinery

- Land on three folding struts and walk up the illuminated boarding ramp. Launch from the pad or the helm to see the doors close and the gear fold away.
- Drive cockpit levers and the roll indicator with flight inputs. Firing moves each equipped gun on its carriage.
- Open cabin partitions for passing crew, spin the bridge fans and animate the reactor collars on larger ships.
- Add editable rigid mechanisms and a ship viewer to the Starward Blender workflow.

### Terrain contacts and climbing

- Climb marked cargo platforms at landing pads, camps and ruins using Jump. The captain stows the weapon, braces on the rim and steps onto the deck.
- Adjust jointed legs and boots to the ground under each foot. Align wildlife, falls and companion knockdowns with slopes.
- Add Mantle to the eight Blender rigs and a terrain mode to the offline animation viewer.

### Wildlife

- Give all seven creature types distinct Blender movement cycles, attacks, flinches and deaths. Animals stop to feed, flyers glide and ruin guardians stand watch.
- Telegraph each strike for 0.4 seconds. Step out of reach, get behind the attacker or take cover to dodge it.
- Add a wildlife mode to the Blender skill and offline animation viewer.

### Living crew

- Add 72 Blender actions to the eight crew models, with seated meals, bunk rest, console work, repairs, inventory checks and conversation gestures.
- Bring the same tools and tablets to staffed shelters. Talk to a crew member in an animated close-up while the world stays paused.
- Add adjustable seats, open occupied berths and a crew mode for the offline animation viewer.

### Combat and defeat

- Add 104 Blender actions across the eight humanoid rigs. Weapons use compact, rifle and heavy grips, distinct recoil and timed magazine or power cell reloads.
- Bash a nearby hostile with F, RB or BASH. Swapping weapons cancels reloads, and armed enemies and companions now reload.
- Show hit reactions, forward and backward falls, recoverable crew knockdowns, wildlife collapse and a brief third-person view before respawn.

### Character rigs and movement

- Fit Blender armatures to eight crew models and blend eleven movement actions per character.
- Hold C to walk, release to jog and hold Shift to sprint. Jump, land, sidestep, turn and back up in third person.
- Match steps to resolved movement, keep gear attached during model loading and walk on the visible landing pad.

### Settlement standing

- Earn Registered, Trusted and Partner standing independently in each town. Track progress in Factions and on landing surveys.
- Find the supplier kiosk beside the contract hall to claim credits, parts, district supplies, ship servicing and Guild gold paint.
- Earn better delivery payouts and lower route purchase prices at Partner ports. Import retained work from older saves.

### Recurring supply routes

- Schedule a courier at each staffed shelter. Crews use locker stock and drill output, with optional capped purchases to cover shortages.
- Track the courier and roof beacon, manage routes from space and receive automatic payment and operator XP on arrival.
- Review the latest 50 deliveries and cancellations by planet and type, including supplier costs and net payments.

### Base crew and resupply

- Post a crew member inside a shelter. Choose faster drilling, medical treatment or faster courier flights. Talk to the worker and recall them when you return.
- Take district resupply orders from friendly settlements. Reserve goods in the local locker, launch a drone and follow its delivery to the issuing hall.
- Save settlement payments, cargo consumption, reputation, career progress and crew XP together. Abandon a shipment to release supplies.

### Planetary bases

- Open Bases with N to preview, rotate and build one walk-in shelter per planet. Return from the survey map and track your base on foot.
- Store gear and cargo locally. Upgrade to a 48-slot vault, add rooftop solar for faster shield recovery and collect ore from a powered drill.
- Save each build and transfer immediately. Recover construction parts by dismantling an empty shelter.

### Planetary settlements

- Visit trading settlements, research colonies and mining towns. Walk into the contract hall, clinic and workshop or browse gear at the bazaar.
- Follow markers to reset a relay, survey mineral seams or deliver supplies. Turn in work for credits, XP, faction reputation and a matching companion bonus.
- Added three ComfyUI settlement models, procedural fallbacks and a guaranteed starter port.

### Living crew and away teams

- Talk to crew on watch, check in after missions and track morale, trust and field promotions.
- Assign up to two recruits to landings and hostile boardings. Give them equipment and orders, then treat injuries in the field or at a station.
- Added two rigged ComfyUI specialists and a field pack with visible role and rank markings.

### Ship appearance and captain careers

- Preview and save separate hull paint, trim, cabin lights and brightness for each of the eight player classes. Rotate the fitted ship and try locked colors before earning them.
- Track unique biomes, equipment upgrades and completed contracts in Career. Each track unlocks paint, cabin lighting and a permanent ship perk.
- Landing surveys flag new biomes. Cabin gates use the ComfyUI Prism lamp with a procedural fallback.

### Player hulls and equipment

- Walk eight distinct player layouts, from the fighter’s two work areas to the dreadnought’s command center, reactor hall and supply hangar.
- Inspect weapons and systems beside the airlock. The racks, cockpit lamps, exterior mounts and parked ship reflect your equipment.
- Swap weapons on foot to change the model in both camera views. Gear upgrades add colored marks, barrel rings, sights and suit modules.
- Added three ComfyUI models with procedural alternatives on Low or when model downloads fail.

### Survey filters and hull transfers

- Upgrade the cabin survey lens to Scan II for two Void Crystals and four parts. Filter deposits without moving your landing marker.
- Preview shipyard purchases and captures. Transfers protect your crew, cargo and equipment, and show any captured weapons that will be left behind.
- Release late mouse capture requests when a menu is open so the controls stay clickable.

### Wayfarer

- Fly from a furnished cockpit with live instruments, radar, moving controls and canopies fitted to light craft, freighters and large bridges.
- Leave the helm in safe space, at a landed hatch or from the station menu. Visit the flight deck, crew quarters, cargo bay and airlock in either foot camera.
- Refine ore, fit a portable survey lens, make medkits and upgrade equipped gear through Rare at your own fabricator.
- Three new ComfyUI meshes add a pilot seat, control stick and bunk. Quick touch inputs now survive between frames.

### Ship interiors and coastal expeditions

- Follow marked routes to the Oceanic arch, cross a tidal surge or climb the dry ridge. The landing apron has new approach markings. Partially mined veins retain their ore for the current landing.
- Visit four ship layouts across eight hull classes. Follow numbered hatches and cyan airlock arrows, use cover, trade with a freighter quartermaster and explore damaged derelicts.
- Seven local ComfyUI models cover the ore vein, reinforced hatches, bridge consoles, cargo, lockers, reactors and fabricators. Low and offline fallback geometry keeps the same paths open.
- Contract derelicts now share the wreck behavior of signal derelicts.

### Planetary terrain

- All eight biomes have distinct terrain, with stable resource, site and encounter placement across graphics settings.
- Oceanic regions now have beaches, shallow shelves, dry paths to settlements and a mineable ore deposit beside a basalt arch. The detailed ComfyUI model loads on demand on Medium and High.
- Survey markers move to clear land and show the adjustment. Touchdown and launch now use the local pad elevation.
- Each biome has a new ComfyUI plant and rock formation, procedural fallback, ground details, a changing sky and wind-driven particles. The new models load by biome on Medium and High.
- Local hazard zones appear on the survey and warn you on foot. Active fields interrupt shield recovery. Time your route through pulsing hazards, walk around persistent fields or take shelter at the pad.
- Existing galaxy seeds keep their systems, planets and sites. Surface terrain and loot positions change with the new generator.

## 0.8.1 — 2026-12-16 — Real faces

### Fixed
- Engineers, scientists, medics, smugglers, merchants and captains no longer wear the old blocky species head (cones and boxes) on top of their new model: every character now has the model's own head and face.
- README and page images: the model gallery and the landing-pad shot show the new creatures and characters.

## 0.8.0 — 2026-12-16 — Detailed models

### Added
- Scouts, Fighters (two designs), Interceptors, Gunships, Corvettes, Freighters and Frigates now fly detailed, painted hulls made with a local ComfyUI image-to-3D pipeline (TRELLIS.2). The seed still picks the design, the hull tone and the faction colour that paints the accents and canopy, so no two ships look the same. Dreadnoughts got two new capital-ship hulls. All ten ship models together are about 3.2 MB.
- Creatures: beasts, raptors, scorpion crawlers, spiders, jellyfish floaters, winged flyers and ruin golems have detailed painted models that walk, charge and breathe with the same animation as before, bending smoothly at the joints. Each seed still tints their glowing markings.
- Characters: soldiers, gunners, pilots, engineers, scientists, medics, smugglers, merchants and captains (you included) wear detailed models in faction colours. Helmeted roles wear the model's helmet; everyone else keeps their species' own head (replaced by the model's own head in 0.8.1).
- Stations: all seven kinds (wheel, spire, citadel, shipyard, trade exchange, outpost and pirate asteroid base) have new detailed models (about 0.5–0.9 MB each), sized to match the old ones so docking works the same. Their lit windows and faction-coloured bays glow.
- All the models together are about 11 MB and load in the background after the title screen. The Low preset keeps the procedural models and skips the download, and anything that can't load falls back to procedural.

### Developer notes
- `scripts/game-ready-model.mjs` turns a raw TRELLIS GLB into a game model (simplify, orient, level, WebP, meshopt). See `docs/MODELS.md`.
- `tools/model-pipeline/`: the ComfyUI workflows (MOSS-Image concept, TRELLIS.2 image-to-3D), a standard-library ComfyUI client with a folder queue, Blender scripts to rig, animate and edit models, and links to every dependency. The folder is also a Claude skill. See `docs/MODELS.md`.
- New screenshots (space, capital ship, landing pad, docking) and `docs/images/hero-models.jpg`, made with `tests/gallery.js`.
- `tests/hero-compare.js` renders procedural and hero hulls side by side (`?cls=` for ships, `?station=` for stations).
- Stations, creatures and characters can take hero models too (manifest sets `stations`, `creatures`, `characters`). Creatures and characters use `heroRig`, which skins the model to the procedural joints (one bone per joint, weights blended near the seams) so the existing animation drives it without tearing.
- Hero materials are shared by nearby hull tones, so a long session doesn't keep making new ones.

## 0.7.1 — 2026-11-23 — Phone layout and fresh screenshots

### Fixed
- On short landscape phones the target panel sat under the BOOST, MSL, TARGET, USE and FIRE buttons. It now sits at the top centre of the screen, and messages appear at the bottom centre between your thumbs.

### Developer notes
- Every screenshot in the repository was retaken from the current build, so the README, the social preview image and the itch.io page show the current models and screens. New pictures: a hostile Dreadnought, the station bar, the Workshop and touch controls.

## 0.7.0 — 2026-11-23 — Player feedback

Changes made from feedback by **Rob Rastaban**, who played Starward and posted a detailed list of what annoyed him in the Indie Game Players & Developers group on Facebook. Thanks, Rob.

### Changed
- **Dogfights you can follow.** Enemy fighters fly at 80% of their hull's top speed (was 90%), ease off the throttle once they are in gun range and break away without boost, so a fight is a turning fight instead of a string of high-speed passes. Your own gunfire has a slightly generous hit box against ships, and with mouse aim the guns lock onto the lead marker from a little further off (about 9° instead of 6°). In simulated fights against a pirate fighter, a pilot steering with a stick went from about a minute on average, with one fight in eight unfinished after 90 seconds, to between 10 and 20 seconds with every fight won. With mouse aim the simulated times were about the same as before, roughly 20 seconds.
- **Automatic target lock.** With nothing locked, the nearest hostile is locked for you, so the lead marker and gun tracking are there as soon as a fight starts.
- **Missiles reload.** The rack reloads itself, about 90 seconds from empty to full whatever its size. Stations still restock it at once. The HUD shows the count, the capacity and the time to the next missile.
- **Landing.** You now have to fly close to a planet to land (420 m from the surface, was 900 m), and the prompt tells you how much further to go. Pressing **L** opens a survey map of the landing zone with outposts, pirate camps and ruins marked: click anywhere to choose where to set down, or pick a site from the list. The ship then dives into the atmosphere, and on the surface you watch it descend onto the pad before you step out. Any key skips the touchdown.
- **Tougher wildlife.** Creatures have more health, set by body plan: about one and a half times what they had for flyers, up to nearly four times for crawlers. Beasts and crawlers soak up fire, raptors and flyers are fast. Hurting one animal brings the rest of its pack, and a pack of three or more is led by a bigger alpha with more health and a harder bite, worth more XP and guaranteed loot. Ruin Guardians have about five times their old health. Health bars name the creature.
- **Jump away from a fight.** The jump drive is no longer blocked when hostiles are close. It takes 4 seconds to spool up instead, with a countdown, and then jumps.

### Fixed
- **Bar talk was unreadable.** What someone says at a station bar now appears in the bar panel under their name and stays there, instead of in a message behind the blurred menu.
- **Messages behind menus.** Any message that appears while a menu is open now sits above the menu at the bottom of the screen. Long messages stay up longer.

### Added
- The in-game About screen and the Player Guide link to the [Starward page on jeremyanderson.tech](https://jeremyanderson.tech/project/starward-threejs-space-sandbox-rpg/).

### Developer notes
- `tests/input-test.py` lands the way a player does on each device (keys, gamepad, touch) and has 146 checks, up from 126.

## 0.6.0 — 2026-11-22 — New models

Every model in the game was rebuilt. See them all in [docs/images/models.jpg](docs/images/models.jpg).

### Changed
- **Ships.** Each of the eight hull classes now has its own shape instead of one shape at eight sizes: slim scouts and interceptors, slab-armoured gunships with weapon pods, corvettes and frigates with a raised bridge and turrets, freighters hauling rows of containers, and a three-tiered Dreadnought with a command tower, hangar bays and six turrets.
- **Capital ship turrets are real.** A Dreadnought's shots now leave from the turrets you can see on its hull.
- **Cockpit view** puts the camera in your ship's own cockpit or on its bridge.
- **Stations.** Seven kinds, chosen by the station's name: Station (spinning wheel), Spire, Citadel, Dock (shipyard), Exchange (trade hub), Outpost and Haven (asteroid base). Wheels, spires and hubs turn slowly.
- **Creatures.** Six body plans (four-legged beasts, raptors, armoured crawlers and scorpions, spiders, floaters and flyers) with jointed legs, tails, wings and tentacles that move, and a lunge when they bite. Ruin Guardians are now stone golems with a glowing core.
- **Characters.** A second pass on the 0.3.1 rig: rounded limbs, layered armour, and gear by job. Soldiers and gunners wear full helmets, pilots a flight helmet and jetpack, engineers a hard hat and radio pack, medics white armour, merchants and scientists long coats, smugglers a hood and a single pauldron. Bosses get a crest and bigger pauldrons.
- Parked ships on landing pads idle their engines instead of burning at full glow.

### Performance
- Ships and stations still bake to two draw calls each. In a test scene with 8 creatures and 6 characters, the Low preset draws the same as before (130 draw calls against 128); High goes from 171 to 190 draw calls with the same frame time.
- On the Low preset, characters drop small plates, limbs use four sides instead of eight, and crawler legs move as two rigid sets.

### Developer notes
- New modules: `geo.js` (lofted hulls, wings, mirroring), `ships.js`, `stations.js`, `creatures.js`.
- The Player Guide generator now includes the 0.4.1 and 0.5.0 guide text that had only been edited into the generated file.

## 0.5.0 — 2026-11-21 — Better dogfights and views

### Changed
- **Mouse aim.** With the mouse captured, the mouse now moves an aim ring and your ship turns to follow it, instead of acting as a joystick that never re-centres. The old steering is still available under Pause → Controls.
- **An honest gun reticle.** In the chase view, the old crosshair only lined up with your guns at 200 m. The reticle now sits where your shots will actually go, at the range you're fighting at.
- **Guns lock onto the lead.** Guns swivel up to about 11° toward your aim, and lock onto the gold lead diamond when your aim is on it.
- **Aim assist on gamepad and touch.** The ship nudges itself toward a locked target's lead diamond when it's near the nose. Your own stick input always wins.
- In testing against a pirate fighter, a pilot with human reaction time went from winning 4 of 6 fights in about a minute to winning every fight in about 9 seconds with mouse aim, or 16 seconds with a stick.

### Added
- **Switch views everywhere.** On foot, on planets and while boarding, **V** (or R3 on a gamepad) now switches between third person and a new first-person view with your rifle in hand. In space, **V** cycles chase, cockpit and a new wide chase camera. Touch screens get a VIEW button. Your choice is remembered.

- **Play entirely on a gamepad.** Menus, stations, shops, the inventory, the galaxy map, the title screen and the death screen can now all be used with a controller: the D-pad or left stick moves a highlight, A selects, B goes back, and LB / RB switch tabs. On the galaxy map the D-pad picks stars, the triggers zoom and A engages the jump drive.
- In space, **B** on a gamepad targets whatever is ahead, and the **scroll wheel** sets throttle.
- Button prompts and the hint bar show the buttons for the device you're using: keys, gamepad buttons or USE on touch.

### Fixed
- The gold lead diamond lost its diamond shape when a target was locked.
- Having a gamepad plugged in, even unused, switched off mouse aim.
- Pressing Esc while flying freed the mouse but kept the game running, and the ship started steering toward the cursor. Losing mouse capture now pauses the game.
- With the mouse not captured, moving the cursor out of the window left the ship turning.
- After closing a menu in space, the mouse wasn't captured again.
- Pressing A or B to close a menu on a gamepad could also act in the game on the same frame.

## 0.4.1 — 2026-11-21 — Readable gunfights

### Changed
- **Enemies aim in before they shoot.** When a gunman spots you, or you step into its range, it raises its rifle and a glow builds at the muzzle for about a second before the first shot, with a soft rising whine. Hostiles glow red and allies glow blue. The glow stays readable at long range, and it flares as the shot fires. Thanks to Annagrace25 for the suggestion on itch.io.
- The Field Guide and Player Guide explain how to read the warning.

## 0.4.0 — 2026-11-21 — Soundtrack

### Added
- **An original soundtrack.** Seven instrumental tracks, one for each situation: *Starward* (title), *Drift* (flying), *Engage* (space combat), *Dreadnought* (capital-ship fights), *Dockside* (docked at a station), *Groundfall* (planet exploration) and *Breach* (boarding and fights on foot). Made with Suno.
- Music follows the action: it switches to combat when enemies engage you, to *Dreadnought* when a hostile capital ship is near, and back once things calm down. Tracks crossfade and pick up where they left off.
- Each track streams the first time it's needed, so the game still starts instantly. Tracks are level-matched so switching never jumps in volume.
- **Graphics & sound** settings: music and sound effects each have Off, Low, Medium and High, and the screen shows what's playing.

## 0.3.1 — 2026-11-21 — New character models

### Changed
- **Rebuilt characters.** Every captain, crew member and NPC now has a jointed rig: shoulders, elbows, hips and knees, a tapered chest with armor plates and shoulder pads, a glowing life-support pack, boots, gloves and a proper rifle held in the hand.
- **New animation.** Walking bends the knees and swings both arms against the stride, the hips bob and the torso twists, and characters breathe when standing still. Aiming raises the rifle with both hands and follows where you look up or down, with a small kick when firing. Sprinting lowers the rifle to a ready carry. Poses blend smoothly instead of snapping.
- Shots now leave from the rifle's barrel, for the player and NPCs.
- On the Low graphics preset, elbows and knees are folded into single segments to keep draw calls down.

### Fixed
- The player's right arm pointed backward toward the camera when aiming.
- Eyes were hidden inside the head on some species.

## 0.3.0 — 2026-11-20 — Living universe

### Added
- **Signals.** Random events in every system: distress calls (rescue freighters from pirates), ambushes, explorable derelicts, scannable anomalies and battles between factions at war. They appear as purple **?** markers and keep spawning while you fly.
- **Asteroid mining.** Belts have mineable rocks that drop ore, void crystals, rare relics and parts. Scavenger now boosts asteroid yields too.
- **Capital ships.** The Dreadnought hull class has six independent turrets, travels with escorts, and drops big loot. It prowls threat 4+ systems, can be boarded and claimed, and is rarely sold at shipyards.
- **Wingmen.** Up to two crew members fly escort ships in formation. They fight your targets, defend you, follow you through cruise and jumps, eject when shot down, and recover when you dock.
- **Workshop.** A new station tab. Salvage gear into parts, upgrade items a tier (new bonus, plus specials at Legendary and Mythic), or reforge their bonuses. Gear saved by earlier versions is upgraded automatically.
- Field Guide and Player Guide sections for all of the above.

### Fixed
- Dialog text was being rendered in Title Case.

## 0.2.0 — 2026-11-20

### Added
- In-game **Field Guide** (press **G**, or from the title and pause menus). It covers getting started, combat, damage types, boarding, planets, loot, skills, factions, trading, contracts, ships and crew, controls, and graphics. Its tables are built from the game data.
- **About** screen with the version, your universe seed, and links to [jeremyanderson.tech](https://jeremyanderson.tech/), booking a call, the live game, the source and bug reports.
- Title-screen credit line.
- Share preview tags (Open Graph, X/Twitter card, structured data), a description and a favicon.
- Docs: player guide (generated from game data with `npm run docs`), developer guide, contributing notes, issue templates and screenshots.

### Fixed
- Changing the universe seed on the New Game screen could throw an error.

## 0.1.1 — 2026-11-19

### Added
- **Adaptive quality.** Detects the device and picks a Low / Medium / High preset, adjusts resolution to hold the frame rate, and can drop a preset automatically. Pause → Graphics has the settings and an FPS counter.
- **Touch controls** for phones and tablets, plus touch-friendly map panning and pinch zoom, and a compact layout for short screens.
- Generous aim snapping for touch and gamepad on foot.
- GitHub Pages deploy workflow.

### Changed
- Planet and nebula textures generate a few rows per frame with an instant preview, so entering a system no longer freezes the game.
- Ships, stations, characters and creatures are baked into one or two draw calls each, bolts are instanced, and all particle effects are a single draw.
- Removed the logarithmic depth buffer, and bloom renders at reduced resolution (or is skipped on Low).
- The HUD only touches the DOM when values change.

## 0.1.0 — 2026-11-19

First playable build: a seeded galaxy with factions and species; space flight and combat; docking, stations, trading and shipyards; landing on planets; boarding and capturing ships; tiered procedural loot; 35 skills; crew; contracts; reputation; save and load.
