# Starward Player Guide

*Version 0.11.0. This guide is generated from the game's data (`npm run docs`). The same guide is in the game: press **G**.*

**[▶ Play Starward](https://cptnope.github.io/Starward/)** · Made by **[Jeremy Anderson Tech](https://jeremyanderson.tech/)**

## Contents

1. [Getting started](#getting-started)
2. [Flying and combat](#flying-and-combat)
3. [Damage types](#damage-types)
4. [Weapons](#weapons)
5. [Boarding and capturing ships](#boarding-and-capturing-ships)
6. [Signals and events](#signals-and-events)
    - [Life in open space](#life-in-open-space)
    - [Planet life and the wilds](#planet-life-and-the-wilds)
    - [Bars and crew stories](#bars-and-crew-stories)
    - [Living galaxy: war and events](#living-galaxy-war-and-events)
7. [Asteroid mining](#asteroid-mining)
8. [Capital ships](#capital-ships)
9. [Crew and away teams](#crew-and-away-teams)
10. [Workshop and crafting](#workshop-and-crafting)
11. [Stations](#stations)
12. [Planets and exploration](#planets-and-exploration)
13. [Loot and gear](#loot-and-gear)
14. [Skills](#skills)
15. [Factions and reputation](#factions-and-reputation)
16. [Trading and economy](#trading-and-economy)
17. [Contracts](#contracts)
18. [Ships and crew](#ships-and-crew)
19. [Controls](#controls)
20. [Graphics, saving and troubleshooting](#graphics-saving-and-troubleshooting)
21. [About](#about)

## Getting started

You captain a small fighter in a galaxy generated from a seed. There's no script: pick a direction, take contracts, trade, explore planets, board ships, and grow your captain, ship and crew.

1. **Dock** at the station you start next to: fly close and press **E** (or tap **USE**). Check the **Mission Board** and the **Gear Market**.
2. **Spend your skill points** (**K**). Ship Weapons, Shield Harmonics and Flight Training are strong first picks.
3. **Take a nearby contract.** Surveys and courier runs are safe; bounties pay more.
4. **Open the galaxy map** (**M**), pick a star inside the dashed circle (your jump range) and engage the jump drive. With hostiles close the drive needs 4 seconds to spool up, so you can run from a fight if you survive the countdown.
5. **Land** on planets (**L**) to mine ore, open caches and find relics in alien ruins.

Danger and loot level rise the farther you travel from your starting system. Unclaimed space and pirate territory are the most dangerous and the most rewarding.

**Not sure what to do?** The **Next up** list under your system name always suggests a few things nearby: an event, a contract, a war front, a new world or the career rank you're closest to. The full list is in **Missions** (**J**), with map buttons. Press **O** to hide or show it.

**Seeds:** the same seed always builds the same galaxy, so you can share yours with friends. The About screen shows your current seed.

## Flying and combat

- Steer with the mouse. Click the view to capture it, then move the **gold ring** where you want to go and the ship turns to follow. Prefer the old steering, where the cursor works like a joystick? Switch it under **Pause → Controls**.
- **W / S** set throttle, **X** stops, **A / D** yaw, **Q / E** roll.
- **Boost** (**Shift**) burns energy. **Cruise** (**C**) crosses a system fast but can't start near hostiles and drops out when you're hit.
- **T** cycles targets (hostiles first); **R** targets whatever is ahead.
- The **blue reticle** shows where your guns will hit. Guns swivel toward your aim, and when your aim is on the **gold lead diamond** they lock onto it, so put the ring on the diamond and fire. On a gamepad or touch, the ship also nudges itself toward a locked target's diamond.
- **V** cycles the camera: chase, cockpit and a wide chase view.
- The nearest hostile is locked for you when nothing else is. **T** cycles targets and **R** picks whatever is ahead.
- Missiles (**right mouse** / **F**) home on your locked target. The rack reloads itself, about 90 seconds from empty to full, and stations restock it at once.
- Enemy fighters ease off the throttle once they are in gun range, and your own gunfire has a slightly generous hit box against ships.
- Shields regenerate after a few seconds without taking damage. Hull doesn't: repair it at a station or learn **Damage Control**.
- If your ship is destroyed you wake at the last station you docked at, minus 15% of your credits and your cargo.

### Cockpit and crew deck

Use **V**, **R3** or **VIEW** to cycle into the cockpit. The left panel shows shield, hull and the nearest planet's biome and range. Lock a ship to replace the planet readout with its name and range. Radar sits in the center. The right panel shows speed, throttle, energy, drive mode and missile count.

**Flight warnings.** Look above the radar for the most urgent issue. Hull integrity at 25% or less takes priority, followed by depleted shields, energy at 15% or less and shields at 20% or less. On compact screens, SHD means shield, THR means throttle and PWR means energy.

- **In space**, turn off cruise, cut throttle (**X**) and wait for a full stop clear of hostiles. Enter with **B**, **D-pad up** or **CABIN**.
- **On a planet**, use the same controls at your landed hatch. **E**, gamepad **B** or **USE** starts the launch sequence.
- **At a station**, choose **Cabin**. The aft hatch returns to the same station tab. Elsewhere it returns to your landing site or previous flight view.
- **Inside**, walk up to a fixture and press **E**, controller **B** or **USE**. The forward chair launches, undocks or resumes cockpit flight. The bunk opens your roster. The locker and cargo shelves open inventory. Saving aboard keeps your gear and upgrades. Loading resumes in space.

Every hull has its own layout. Look beside the aft hatch for Weapons and Engineering. Use either rack to inspect your loadout. The left cockpit lamps show reactor, engine, shield and plating tiers from the center out. The right lamps track gun slots. A dark lamp means the slot is empty or unavailable. Astrogation consoles open the galaxy map.

Open Hull paint & cabin lights at the fabricator or from Career while aboard. Choose Hull, Trim or Cabin. Rotate the ship with the arrows. Factory reset changes the preview. Apply saves the design for that hull class, and Cancel discards it. Diamonds mark locked colors you can preview.

Career has eight tracks. Each unlocks paint at rank one, cabin lighting at rank two and a ship bonus at rank three, and the bonuses follow you between ships.

| Track | Rank 3 goal | Bonus |
|---|---|---|
| Pathfinder | Land in all 8 biomes | +1 ly jump range |
| Engineer | Upgrade gear 10 times | +10% energy regeneration |
| Contractor | Finish 8 contracts | +2 cargo |
| Ace | Destroy or disable 120 hostile ships | +5% ship weapon damage |
| Trader | Sell 500 units of commodities | +4 cargo |
| Salvager | Board 25 ships or wrecks | +5% loot quality |
| Warden | Resolve 15 galaxy events or war contracts | +10% shield capacity |
| Cartographer | Discover 70 star systems | +20% radar range |
| Delver | Clear 25 Void Rift tiers | +10% hull |
| Xenobiologist | Catalogue 60 species | +15% personal shield |

**Renown.** Every track keeps going after rank three: each further step earns a renown star. Finishing a **Codex** collection (hull classes defeated, gear tiers found, event types resolved, faction territories entered, biomes, aces, fronts) is worth two more. Renown adds 1% contract pay and 0.4% loot quality per star (up to +50% and +15%) and moves your title from Spacer to Mythic captain.

At your fabricator, two Raw Ore yield one part. Spend it on a survey lens to see gold circles around mineral areas on future surveys. The lens stays with you across ships. Once the lens is installed, spend two Void Crystals and four parts at the cabin fabricator to fit Scan II. Filter the survey by ore, crystals or relics without moving your landing marker. A circle can contain several deposits. Hazard warnings stay visible with every filter. One unit of Medical Supplies makes one medkit if your pack has room. Upgrade equipped gear through Rare at station prices. Visit a station to salvage, reforge or upgrade further.

## Damage types

| Type | vs Shields | vs Hull | Notes |
|---|---|---|---|
| **Kinetic** | ×0.6 | ×1.3 | Cheap and reliable, rips hull |
| **Energy** | ×1.2 | ×0.9 | All-rounder, good on shields |
| **Ion** | ×1.9 | ×0.3 | Strips shields; raises the chance to disable ships for boarding |
| **Plasma** | ×1 | ×1.15 | Heavy, slow bolts |
| **Explosive** | ×0.75 | ×1.5 | Area damage: missiles, flak, grenades |

A good loadout pairs an ion or energy gun (to drop shields) with a kinetic or explosive one (to finish the hull).

## Weapons

Every weapon is generated from one of these bases, then scaled by tier and level and given bonus stats. The numbers below are base values at level 1, Common tier.

**Ship guns**

| Base | Type | Damage | Shots/s | Range |
|---|---|---|---|---|
| Pulse Laser | Energy | 9 | 7 | 1600 |
| Autocannon | Kinetic | 7 | 10 | 1400 |
| Railgun | Kinetic | 48 | 1.1 | 2600 |
| Ion Cannon | Ion | 14 | 3.5 | 1500 |
| Plasma Lance | Plasma | 22 | 2.4 | 1300 |
| Flak Projector | Explosive | 6 × 6 | 2.2 | 900 |

**Missile launchers**

| Base | Damage | Capacity | Range |
|---|---|---|---|
| Seeker Pod | 60 | 12 | 2400 |
| Swarm Rack | 18 × 4 | 10 | 2000 |
| Torpedo Tube | 220 | 4 | 3000 |

**Personal weapons**

| Base | Type | Damage | Shots/s | Magazine |
|---|---|---|---|---|
| Sidearm | Kinetic | 14 | 4 | 12 |
| Assault Rifle | Kinetic | 10 | 9 | 30 |
| SMG | Kinetic | 6 | 15 | 40 |
| Scattergun | Kinetic | 8 × 8 | 1.4 | 6 |
| Longrifle | Kinetic | 70 | 0.9 | 5 |
| Plasma Caster | Plasma | 24 | 2.5 | 10 |
| Ion Blaster | Ion | 12 | 5 | 20 |
| Beam Carbine | Energy | 9 | 8 | 28 |
| Grenade Launcher | Explosive | 55 | 0.9 | 4 |

Any weapon can also roll a different damage type, and higher tiers are more likely to.

## Boarding and capturing ships

Read the numbered signs above each hatch. Cyan floor arrows lead back to the airlock. Smaller craft have a service bay, freighters have a quartermaster in the hold, and patrol ships have a second passage for flanking. Follow the reactor gallery through a dreadnought to the command deck. Use racks as cover during combat. Derelicts run on emergency lighting.

When you knock out a ship, it sometimes ends up **disabled** (shown in gold) instead of destroyed. Ion damage and the **Disabling Strikes** skill make this much more likely.

1. Fly close, slow down, and press **E** to board.
2. Fight through the crew to the bridge, where the captain and a locked cache wait.
3. Return to the airlock and choose:
   - **Claim it.** It becomes your ship: your gear moves over and its guns go to your inventory.
   - **Scuttle it** for two pieces of gear, credits and XP.
   - **Leave** it adrift.

**Returning to a ship.** Leave a disabled ship and board the same vessel again to resume clearing it. Defeated crew stay down and unclaimed loot stays aboard while that vessel remains in the system. Jumping or loading a save rebuilds space traffic. Collect anything important first. Each Hacking rank gives each original item in a hostile ship cache a 10% chance to add a bonus item, up to 50% at rank five. Opening the cache settles all rolls.

**Sneaking past a patrol.** Hold **C** or **LB**, or tap **SNEAK** on touch. Sprinting cancels touch sneak. Your stance lowers, your steps quiet down and companions hold fire. The radar zooms to 38 metres. The shaded wedges estimate guard vision. Walls block sight and reduce hearing range. Stay out of the wedges and let the suspicion meter drain behind cover. A guard looking straight at you from close range can spot you immediately.

**Noise.** The HUD shows the reach of your last loud action in open space. Normal steps carry about 9 metres, sprinting 20 and gunfire at least 42. Hard landings, mining and weapon bashes can also draw attention. A searching squad investigates the source of the noise. Move away before it arrives.

**Silent takedowns.** Approach an unaware guard from behind with a weapon equipped. When the prompt appears, press **F**, **RB** or **BASH** and stay in reach through contact. If the guard turns, the takedown can miss. Witnesses will investigate. Commanders and wildlife are immune to silent takedowns.

**Sabotage.** While sneaking, look for colored squares on the radar. Approach a post and tap **E**, **B** or **USE**. Stay close and keep sneaking for 1.25 seconds. Taking a hit, firing, reloading or moving away interrupts the work.

- **Violet speaker** — The violet timer gives you three seconds to break sight. **Patrol investigating** means a guard is checking the speaker. Its squadmates can still spot you. **Sentry listening** means a guard heard it but stayed at their post. **No response** means the lure failed. Watch the cones before moving.
- **Amber antenna** — Jams the local squad's radio or the entire hostile ship's channel. It can stop a call in progress. Guards already dispatched stay in the fight.

Each post works once per visit. On ships, check both sides of the first hatch and the aisles in the first occupied room for the speaker. The relay is usually just past the hatch. Friendly ships and derelicts have no sabotage posts.

**Spotting enemy tactics.** At close range, read the role beside an enemy's name.

| Role | What to watch for |
| --- | --- |
| Rifleman | Holds medium range. Move when the muzzle brightens. |
| Flanker | Circles the fight. Keep one side protected. |
| Breacher | Rushes in and shoots faster up close. Leave room to back away. |
| Skirmisher | Sidesteps and fires in threes with fast weapons. Shoot during the pause. |
| Marksman | Backs away for a slower, more accurate shot. Break sight during the wind-up. |
| Sentinel | Holds ground, fires pairs with fast weapons and retreats to reload. |

**Facing a commander.** Look for twin illuminated posts and a gold health bar on hostile bridges and at raid camps. The Command Lance tracks you in amber. When the beams turn red and **Dodge** appears, the aim freezes for just over half a second. Step out of the marked lanes. At half health or below the commander can fire a fan of three shots beyond six metres.

Cover breaks the charge. A melee strike or a heavy hit that gets through the shield can interrupt it. After four discharges the commander has to change cells.

**Reading a gunfight.** An enemy's muzzle glows red during the wind-up. Allies glow blue. An ambush can delay the first volley while the wings move into position.

**Breaking an ambush.** Watch for a defender holding the middle while teammates move wide. Hit one of them to disrupt their timing or break sight and relocate. The squad searches the last reported position for about six seconds. Wounded or reloading defenders seek cover and peek around its edge.

**Stopping reinforcements.** Listen for a rising tone and look for the gold **Calling backup** label. Hit the caller or break their line of sight during the 2.8-second countdown. If the call gets through, watch the next hatch or the camp perimeter. Each ship or ground squad has one attempt. Reserves are already in the area and can be intercepted on patrol.

You can also **hail** friendly or neutral ships (**E** when close) to hear rumors, trade, visit aboard peacefully, or demand their cargo. Demanding is piracy: it costs reputation, and they may fight back. Your odds improve with Intimidation and level.

## Signals and events

Every system has **unknown signals**, shown as purple **?** markers and radar dots, and new ones appear while you fly. Get within about 2.5 km to find out what they are:

| Signal | What happens |
|---|---|
| Distress call | A freighter under pirate attack. Save it for credits, XP, reputation with its faction and sometimes gear. |
| Ambush | The distress call was bait. Pirates jump in around you. |
| Derelict | An abandoned ship to explore (**E**) for extra caches. A few scavengers may be aboard. Scuttle it on the way out for parts. |
| Anomaly | Fly within 300 m, press **E** and hold position for 5 seconds. Rewards: XP plus a relic, datachip, high-tier gear or parts. |
| Battle | Two factions at war fighting it out. Watch, pick a side, or loot what is left. |

Signals aren't saved: every visit to a system rolls new ones.

## Life in open space

Every system has its own species between the worlds. Follow a **Life signs** marker, fly close and press **E** to scan it (3 seconds). It counts toward the Xenobiologist track. Each herd then has one gift per visit.

| Creature | What it does |
| --- | --- |
| Leviathan | Shield and energy recharge within 700 m. Ride its wake to restore both, plus 35% hull. It sometimes carries a Precursor clue. |
| Void jelly | Sheds 2–4 Xeno Biomatter. |
| Star ray | Keep pace with the flock for 10 seconds for XP and full energy. |
| Spark shoal | Drops 2–4 Void Crystals. |
| Lurker | Nests in dangerous systems and attacks within 1.3 km. You can lock on to it. Clearing the nest pays a bounty and sometimes a relic. |

### Things adrift

Three to five curios drift in each system. New ones arrive every two hours of play. Fly within 330 m and press **E**.

| Curio | What you get |
| --- | --- |
| Survey probe | Credits, and one undiscovered star added to your map |
| Cold wreck | Parts, sometimes cargo or gear |
| Monument | XP and a Precursor clue |
| Message buoy | A message from someone, and XP |
| Smuggler cache | Good gear and credits. Outside your home system it may be a trap. |
| Space reef | 3–5 Xeno Biomatter |
| Comet | 2–4 Void Crystals |

### Hails

A minute or two after you arrive in a system, and every three to five minutes after that, a ship flies up and hails you. Fly within 900 m and press **E** to answer. They wait two and a half minutes. Nobody hails you in a fight, at a dock, in cruise, inside an ark or during a race.

| Who | What it's about |
| --- | --- |
| Refugee ship | Give food, medicine or credits, or rob them |
| Peddler | A small shop, or six parts for a mystery crate |
| Customs patrol | Open the hold, bribe them or lie. Munitions, relics and smuggled luxury goods are contraband. |
| Smuggler | Half-price luxury goods that customs will want, or a tip-off reward |
| Toll collectors | Pay, talk them down or fight |
| Defector | Protect them from pursuers, turn them in or stay out of it |
| Duellist | Fight to 30% hull. Nobody dies and your hull is repaired. |
| Drifting mind | Answer a riddle for good gear |
| Survey ship | Pays for deep-space species, shares charts |
| Travelling mechanic | Hull repairs in space, or free parts |
| Gambler | Three pods, one prize |
| Pilgrim ship | A bell, XP and sometimes a Precursor clue |

People remember you. Someone you helped may return at least twenty minutes of play later with a gift. Someone you robbed or betrayed may return with two gunmen.

### Arks

Dead colony ships, more than five kilometres long, and hollow from end to end. The home system always has one adrift, and about two in five other systems do. Look for **⬢ Ark** within 16 km, or in Next up. A new one drifts in every two hours of play.

**Going in.** Fly through the lit ring at either end. Cruise and outside fire can't reach you in there, and your wing waits outside. Thirteen gates stand in the way, six before the reactor and seven after it:

| Gate | How to pass |
|---|---|
| Bulkhead | One round hole, rimmed in green. It's rarely in the middle. |
| Blades | Two or three arms turning slowly. Go between them, away from the hub. |
| Shutter | Opens and closes every five seconds or so. The rim is green while it's safe. |
| Slot | A long gap that turns. The middle is always open. |

Hitting one bounces you back and costs a little shield. The **Gate** marker shows where to aim.

**The reactor.** Four clamps hold it, and they shoot back. Break them all, fly up to it and press **E**.

**Getting out.** Four seconds later it blows, and fire runs down the tunnel both ways. Its speed is a share of your own hull's, so a freighter has the same chance as a scout. If it catches you it burns your shield and most of your hull, but never the whole ship. Leave by either end.

**What it pays.** Credits, up to half as much again for the distance you keep from the fire, plus parts, XP and a good item. Twelve green canisters along the tunnel each give a part and credits, with a bonus for all of them. Somebody aboard also left a note.

### Ring races

About two thirds of systems have a course around their first world. Fly through the green gate to start, then take the gates in order. Cruise drive ends the run. Medal times are set for your own hull, so any ship can win gold. Each medal pays once per course, and a better medal pays the difference.

## Planet life and the wilds

Flocks wheel overhead, fish school in the shallows of water worlds, and fireflies, spores, embers or dust drift around you depending on the biome.

Every world has its own ecology: four to seven alien species with their own names, shapes and habits. Your radar shows hostile life in red, neutral animals in yellow and people in green.

| Temperament | Behaviour |
|---|---|
| Grazer | Moves in herds and bolts when you crowd it or open fire. |
| Critter | Small and quick; flees anything that comes close. |
| Territorial | Leaves you be until you get within about 10 m (6 m sneaking), then charges with its group. |
| Predator | Hunts in packs and attacks on sight. Packs of three have an alpha. |
| Colossus | Huge, slow and peaceful until you hurt it. Drops rare gear. |

**Xenobiology.** Get within 14 m of a living animal and your scanner catalogues its species for a data bounty. Logging species advances the **Xenobiologist** career. Hunting drops **Xeno Biomatter**, a commodity that sells at stations and pays best to wandering hunters.

### Points of interest

Each landing has around a dozen places to explore, marked on your radar and HUD as you get near:

| Place | What it does |
|---|---|
| ❀ Plants | Harvest for rations, medical supplies or biomatter, and often a seed. |
| ⬣ Escape pod | A sealed supply locker, and sometimes a survivor to rescue. |
| ◍ Nest | Eggs worth biomatter and sometimes a relic, but the parents come back. |
| ◬ Monolith | Restores you, grants XP and can give a Precursor clue. |
| ≋ Spring | Rest to restore health and shields, once a minute. |
| ⌂ Survey cairn | Marks every point of interest on your radar. |

### Pets

Walk up to a calm grazer, critter or territorial animal and press **E** to offer it 2 Xeno Biomatter. Critters take to you most easily (60%), then grazers (50%) and territorial animals (35%); sneaking adds 15%. A tamed pet gets a name, follows you, fights anything hostile near you, sniffs out a nearby point of interest every minute, and comes with you to every world you land on. You can keep one pet at a time. If it's knocked out, it's back on your next landing.

### Nomad camps

Every landing has a **⛺ nomad camp**: tents around a fire and a family of one species. Rest by the fire to restore health and shields. The **camp elder** has a job: hunt a predator pack or a rampaging colossus, harvest plants, catalogue a species, or find a missing scout. Do it and return to the elder for credits, XP and often gear. Camp jobs count toward the Contractor career and contract orders. One of the nomads trades.

### The skimmer

A hover bike waits beside your ship on every world. Press **E** next to it to ride.

| Action | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Steer | WASD, relative to the camera | Left stick | Left thumb |
| Boost (about 3 seconds) | Shift | L3 | SPRINT |
| Hop | Space | A | JUMP |
| Step off | E | B | USE |
| Call it to you | X | D-pad right | SKIMMER |

It drifts in turns and leaves the ground over a crest. You can shoot while riding. Hitting a hostile creature at speed hurts it, and calm animals scatter. Crew and pets catch up if you leave them far behind.

- **Dust runs:** start at the green arch near the pad and ride the gates in order. Each medal pays once per world, and a better medal pays the difference. Every surface gold adds 3% to the skimmer's top speed, up to 15%.
- **Starglass:** lines of glowing shards on every world. Each pays a little, and collecting them all pays a bonus and two Void Crystals. They grow back after up to two hours of play.

### World surveys

Every planet has a checklist of up to a dozen things to do. Open Missions (**J**) while you're on foot there to see it. Depending on the world it covers:

- cataloguing the wildlife, on the surface and underground
- the cavern's heartstone
- the reef's great pearl and everything that lives there
- the skystone and every wind ring
- the temple's star vault
- landing three kinds of its fish
- studying the titan
- a dust run medal
- all the starglass
- a job for the nomad camp

Each line pays once and stays finished, even after caverns and reefs refill. Finish them all to master the world for credits, XP and a Legendary or Mythic item.

### Precursor temples

About half of all worlds have a temple, marked **◈**. Press **E** at the gate to go in. You go alone, and nothing in there fights you. Three sealed halls stand in a line, each with one of four puzzles:

| Hall | What to do |
|---|---|
| Light | Turn the mirrors until the beam reaches the crystal. Some mirrors are only there to distract you. |
| Echo | Touch the listening stone, then touch the pillars in the order they played. Three notes, then four, then five. Each pillar has its own colour, sign and note. |
| Steps | Stand at the edge and watch which stones light up, then cross on those. A false stone puts you back at the edge and does no harm. |
| Dials | Point all five needles up. Turning a stone turns its neighbours too. |

**Help.** Press **E** at a sealed door and the temple brings you one step closer. You can ask as often as you like. Each time takes 8% off the vault's credits, up to 40%.

**The star vault** is behind the last door: your own galaxy hangs overhead, with systems you've visited shining brighter and a gold ring around where you are now. Take the tablet for credits, XP, a good item and often a Precursor clue, and open the two caches. There are twelve tablets, and you find them in order wherever you go.

Halls you've opened stay open if you leave. After two hours of play the temple shifts: the halls are the same but the puzzles are new.

### Sky isles

Desert, jungle, volcanic, barren and crystal worlds have an updraft, marked **⇧**. Press **E** to ride it to a chain of isles above the clouds. Your crew and pet wait below. Each world's isles keep the same shape for good.

**Flying.** Jump into a column of wind and your glider opens and lifts you. Press W to glide out. You fly where you look: down is fast and steep, up is slow and floaty. S brakes, A and D drift sideways, and Space (A on a gamepad, JUMP on touch) folds or opens the glider. Look well down to sink through an updraft when you want to land beside it.

**Falling.** The clouds set you back where you last stood, for a tenth of your health. They never finish you off.

What you'll find:

- **The crown.** The highest isle, with a skystone worth credits and a good item. Three stormcrows guard it. They dive one at a time, and their eyes turn red first. Once you have the stone, the crown can carry you back to the first isle.
- **Wind rings** on the glide between the main isles. Each gives a burst of speed, and flying them all pays a bonus.
- **Side isles** with caches. There are also veins, a fossil, a painted wall and a healing spring.
- **Sky life.** Five kinds, logged by getting close. Puffs bounce you high into the air, and you can hold on to the serpent for a ride right around the isles.

What you take grows back after two hours of play.

### Reefs

Ocean, jungle, frozen, toxic, desert and crystal worlds have a blue hole, marked **◉**. Walk up and press **E** to dive. Your crew and pet wait at the top. Each world's reef keeps the same shape for good: a bright shelf under the hole, sloping down to a dark trench.

**Swimming.** You swim where you look, so look down to dive. Space (A on a gamepad, JUMP on touch) rises and C (LB, SNEAK) sinks. Shift sprints.

**Air.** You have 80 seconds, and sprinting uses it 1.6 times as fast. It refills at the surface and in the streams of bubbles from vents, shown in pale blue on the radar. When it runs low, the nearest vent gets a marker. With no air left you lose health until you breathe. Under a frozen world the surface is solid ice, so only the vents and the hole you came down will do.

What you'll find:

- **Life.** Nine kinds in every reef. Five are the same fish that live in that world's pools. Swim close to log each one, and meet all nine for a bonus.
- **Rays.** Press E beside one to hold on. It circles the whole reef and comes up to breathe. Press E or Space to let go.
- **Clams.** They open for a few seconds at a time. Take the pearl while they're open, and empty every clam for a bonus.
- **The wreck.** Two caches lie around it. There are also veins, a fossil and a painted wall on the sea bed, and another cache in deep water.
- **The great pearl.** It sits in the trench, worth credits and a good item. Three hunters circle it. They charge one at a time, and their eyes turn red first, so swim sideways. You can shoot them, or slip in and out. Taking the pearl wakes any that are left.
- **Jellyfish** sting if you touch them.

Leave by the light at the entrance. What you take grows back after two hours of play.

### Titans

About a third of all worlds have a titan: a creature around 30 metres tall that walks a route of its own. You can see it from a long way off, and an orange marker shows you where it is. Each has its own name and always lives on the same world.

- **Study it.** Get within 48 m. This pays once per titan.
- **Climb it.** Press E at its feet. Take the amber growing on its back, enjoy the view, then press E again to climb down. The amber grows back after two hours of play.
- **Fight it.** It is peaceful until you shoot it. Its hide shrugs off nearly everything, so aim for the four glowing knees. When all four are broken it drops for 13 seconds and the heart under its chest opens. If it gets back up, two knees glow again.

In a fight, run out of the red rings before a foot or boulder lands. Jump the shockwave that follows a stamp, or be on the skimmer when it passes. Get more than 150 m away for a few seconds and the titan loses interest and heals. A beaten titan falls asleep, and walks again after two hours of play.

### Fishing

Every world has up to three pools, marked **≈**, and each cavern has one more. One is already marked when you land, and you'll spot the others as you explore.

1. Stand at the edge and press **E** to cast. Moving stops you.
2. Wait. When the float goes under, press **E** within about a second.
3. Hold **E**, **Space** or fire to reel. Let go when the fish runs, or the line snaps. Don't let it go slack for long, or the fish gets away.

| What to do with it | What you get |
| --- | --- |
| Cook it | Full health and a bonus for 15 minutes. It stacks with a bar drink. Rarer fish give a bigger bonus. |
| Sell it | Credits, more for rare and heavy fish |
| Let it go | XP |

Each world has five fish found nowhere else, plus a **legendary** one that bites only after you've caught the other five. Caverns have three of their own, including a legend. A first catch counts toward the Xenobiologist track. A pool goes quiet after six catches and recovers within half an hour of play. Being attacked makes you drop the line.

### Caverns

Every landing has one cave mouth, marked **◗** on the HUD and radar. Walk up and press **E** to climb down. Each world's cavern keeps the same shape for good: an entrance, several halls and side chambers joined by tunnels, and a heart chamber at the bottom.

| Find | What it does |
| --- | --- |
| Cave species | Three per world, found only underground. They count toward the Xenobiologist track. |
| Cave bloom | 1–3 Xeno Biomatter |
| Fossil | Credits and XP |
| Painted wall | XP, and sometimes a Precursor clue |
| Spring | Restores health and shields |
| Veins and caches | Ore, void crystals, sometimes a relic, and gear one level above the surface |
| Lost spacer | Sometimes someone needs rescuing |
| Heartstone | Credits, XP and good gear. You can't take it while the guardian lives. |

Crew and your pet come with you. To leave, return to the daylight at the entrance. Whatever you take stays gone for up to two hours of play, then the cavern fills again.

### Happenings

A minute or two after you land, and every few minutes after that, something happens:

| Happening | What to do |
|---|---|
| ☄ Meteor shower | Stones streak down nearby. Chip each meteorite for ore, crystal and sometimes a relic. |
| ⬣ Crash landing | A ship comes down hard. Loot its two crates before the scavengers arrive. |
| ☠ Apex predator | A huge, named hunter comes for you. Its trophy is Legendary or Mythic gear, biomatter and a Codex entry. |
| ⚔ Camp under attack | Raiders hit the nomad camp. Drive them off for the elder's thanks. |
| ϟ Lightning storm | The air thickens and lightning strikes around you. Step away from ground that starts to glow, then collect the fulgurite the strikes leave behind. |

### Travelers

People of every species roam between the sites. **Xenobiologists** pay for species you've catalogued on their world, **hunters** buy biomatter at 1.5×, **prospectors** point you to finds, **pilgrims** share lore and sometimes a Precursor clue, and **wandering traders** sell gear. Each helps once per landing.

## Bars and crew stories

Every station bar has a different night every ten minutes of play.

| At the bar | What you get |
|---|---|
| Drinks | Three on the menu, each a bonus for 15 minutes: ship damage, speed, personal damage, health, shield regeneration or loot quality. One at a time. |
| Table talk | Buy a round once a night for a real tip: a trade run with actual prices, two undiscovered stars, or a Precursor clue. |
| Burnout | Dice for credits. Roll as often as you dare; the highest total wins and past 15 you burn out. The house rolls to 12. Five hands a night. |
| A favour | One patron has a job that pays 35% over the board, plus gear. |

### Crew stories

Everyone who signs on is carrying something. At 10, 25 and 40% trust they'll tell you a chapter of it: open **Crew** and choose **Hear them out**. The first two chapters set the crew a goal; the third is a showdown marked on the galaxy map, which doesn't use up a contract slot. Finish it and they're **loyal** for good: full trust and double their ship bonus. Each finished story also goes in the Codex. If you abandon the showdown you can pick up the trail again.

Trust grows with field XP, and with checking in aboard your ship.

## Living galaxy: war and events

The galaxy moves on every ten minutes of play (a war day), whether you're watching or not.

### War fronts

Factions at war push into each other's border systems, and expansionist factions move into unclaimed space. A front is marked ⚔ on the galaxy map with a ring that fills as the attacker gains ground. It ends in a **capture** (the system and its stations change flags), a **repulse** or a **stalemate**. Faction home systems never fall.

In a contested system both sides' fleets are fighting at the **⚔ Front line** marker and keep reinforcing. Every ship you destroy pushes the front toward the other side. Stations of a faction fighting nearby post **war contracts** (see [Contracts](#contracts)). The **Factions** tab lists every front and the war news.

### Galaxy events

Four timed events are always running near you, and new ones roll in as old ones end or expire. They show on the galaxy map and in **Missions**.

| Event | What happens |
|---|---|
| ⚠ Pirate incursion | Three waves of raiders, the last with a heavy leader. |
| ◈ Convoy under fire | Three crippled freighters and two raider waves. Pay scales with how many freighters survive. |
| ✦ Crystal storm | A rich field of crystal and relic rocks. Break 8 for a parts bonus. |
| ✚ Derelict fleet | Lost wrecks guarded by scavengers. Board two of them. |
| ☠ Wanted ace | A tough named pirate and their wing. Always drops Legendary or Mythic gear. |
| ⬢ Market shortage | A system's stations are out of one commodity. Sell what they need there at 2.2× the market price. Nobody there sells it while the shortage lasts. |

Events pay credits, XP and reputation with the local power, count toward the **Warden** career and fill your **Codex**. Leave mid-event and it restarts when you come back, until it expires. A wanted ace who outlasts their event becomes your rival.

### Commissions

Open **Command** at a non-pirate station and enlist once your reputation with them is 25 or more. Every faction at war with them will treat you as hostile.

| Earn merit by | Merit |
|---|---|
| Destroying a ship of a faction at war with yours | 1 (2 in a system your faction is fighting over) |
| Finishing a war contract for your faction | 10 |
| Resolving an event in your faction's space | 5 |
| A front decided in your faction's favour after you fought there | 15 |

Ranks: Recruit, Ensign (15), Lieutenant (40), Commander (90), Captain (180), Commodore (320) and Admiral (500), then a service star every 200 merit. Each promotion pays a requisition and issues gear, and war contracts for your faction pay 10% more per rank. Drop below 0 reputation with them and you're discharged. You can resign at any of their stations, but you lose your merit.

### Rivals and kill teams

A pilot who kills you may become your **rival**, and so does a wanted ace you let get away. After a day they can jump in on you anywhere within 26 ly, stronger than before, with a wing. Bring them down and they may eject and swear revenge, coming back tougher each time. The third time is final, and pays a big bounty and Legendary or Mythic gear. **Missions** lists your rivals. In the space of a faction that hates you (reputation −35 or lower), expect kill teams.

### The Precursor trail

Seven Precursor beacons are hidden across the galaxy, each a little farther from your start. The next one shows on the galaxy map as a dashed **◬ search ring**. Scanning anomalies (60% of the time) and resolving events (30%) gives clues that shrink the ring; after three it points to one system. In that system, follow the ◬ marker, get within 400 m and press **E** to attune it for 8 seconds while Precursor wardens try to stop you. Each beacon pays XP, credits and Epic-or-better gear and tells more of the story. The third opens the **Void Rift**; the seventh gives you the Precursor key.

### The Void Rift

Fly into the ◉ gate and press **E**. Each tier is a few waves of Voidborn with stacking modifiers, and deeper tiers add more of them:

| Modifier | Effect |
|---|---|
| Shielded | +60% shields |
| Armored | +50% hull |
| Swift | +35% speed and turning |
| Deadly | +30% damage |
| Mending | Shields recover twice as fast |
| Swarm | 50% more ships, a little frailer |
| Elite | Every wave has a heavy leader |

Kills and cleared tiers build **void essence**. After each tier choose to go deeper or leave. Essence is banked as credits, parts and gear only when you leave alive, by choice or by flying to the edge of the pocket. Die inside and it's lost. The jump drive doesn't work inside. You can start a run at half your best tier. The Precursor key makes banked essence worth 25% more, and clearing tiers advances the **Delver** career.

### Captain's orders

Every hour of play you get three new orders, such as destroying pirates, selling cargo, landing on planets, boarding ships, resolving events, breaking asteroids or visiting new systems. Each pays on completion, and finishing all three adds parts and a requisitioned item. They're in **Missions** and in Next up.

## Asteroid mining

Systems with an asteroid belt have mineable rocks, marked **Asteroid field** on the HUD and shown as brown radar dots. Shoot them; kinetic and explosive weapons break rock fastest.

| Rock | Drops |
|---|---|
| Grey-brown | Raw Ore |
| Glowing violet | Void Crystals |
| Gold (rare) | Xeno Relics |

Fly through the cargo crate to collect it. Some rocks also give Workshop parts. **Scavenger** increases the yield.

## Capital ships

**Dreadnoughts** prowl dangerous systems (threat 4+), usually with escorts. They turn slowly, but six independent turrets track everything around them, and many carry missile racks. Stay mobile, strip shields with ion or energy weapons, and bring wingmen.

Each turret you see on the hull is a real gun: shots leave from the turrets, so the side facing you is the one shooting at you.

Their huge hull makes them hard to disable, but if you manage it you can board and claim one. Destroying one drops a pile of high-quality loot. A ⚠ marker shows where they are.

## Crew and away teams

Hire at station bars or talk to friendly travelers. In your cabin, approach a moving crew member or open Crew and choose Talk. Check in again after they earn field XP. Trust and morale improve their damage.

Watch the flight deck for seated meal breaks and check crew quarters for resting crew. Specialists use tools, tablets and controls aboard ship and at staffed shelters. These routines do not spend supplies or repair your equipment.

Choose **Talk** to see the speaker gesture and listen. Reading a reply pauses the game, including the crew member’s current task. Choose **Carry on** to return. You can also talk with a posted worker from inside their shelter.

Assign up to two healthy crew to Away team before landing or boarding. They join you on planets and hostile decks, and stay home on peaceful visits. A wing pilot must leave the wing to deploy. Issue weapons and suits from your pack. Return gear before dismissal.

Assault increases damage. Medics treat wounds and engineers recharge your shield within eight meters. Scouts mark nearby deposits and caches. Switch between Follow, Hold position and Follow quietly with Q, D-pad left or the Crew tab. Quiet stops team fire. Approach a fallen companion and use one medkit to revive them at 45% health. Dock for full treatment.

Field XP comes from nearby victories, unopened caches and fully mined deposits. Finished contracts reward the whole healthy crew. Promotions at 30, 85 and 175 XP increase health and damage.

### Wing pilots

Up to two healthy crew members off base duty can **fly as wingmen**. Open **Crew** (**I** → Crew) and choose **Wing pilot**.

- **Ships:** pilots fly interceptors, gunners and soldiers fly gunships, and everyone else flies fighters.
- **Behavior:** wingmen hold formation, attack whatever you're fighting, defend you, and keep up through cruise and jumps. Their kills count as yours.
- **Losses:** a wingman whose ship is destroyed ejects, and is ready again the next time you dock.

## Workshop and crafting

Every station has a **Workshop** that runs on **parts**. You get parts by salvaging gear you don't need (better and higher-level items give more), scuttling boarded ships and derelicts, mining, and scanning anomalies.

| Action | Effect |
|---|---|
| **Upgrade** | Raises an item one tier: stronger base stats, stronger bonuses, plus one new bonus. Weapons gain special effects at Legendary and Mythic. |
| **Reforge** | Re-rolls which bonuses an item has and how strong they are. |
| **Salvage** | Breaks an unequipped item down into parts. |

Equipped gear can be upgraded and reforged in place. Both cost parts plus some credits, and the cost rises with tier and level.

## Stations

A station's shape tells you what it is before you read its name: a **Station** is a spinning wheel, a **Spire** a tall needle of stacked decks, a **Citadel** an armoured fortress with gun bastions, a **Dock** a shipyard with a hull on the slip, an **Exchange** a trade hub with cargo on its docking arms, an **Outpost** a cluster of pressurised cans and solar wings, and a **Haven** a base dug into an asteroid.

### Walking the station

While docked, choose **Walk the station** to step off your ship. The concourse has a counter for every service in the station menu, and they all work on foot. The shipyard takes you back to your berth first. Weapons stay aboard. Return through the dock gate.

| On the concourse | What it does |
| --- | --- |
| Shop counters | Open that service. Pirate stations have no Command desk, and some stations have no shipyard. |
| Locals | Talk, trade with some, or hire them. The crowd changes every ten minutes of play. |
| Yellow **!** | A short errand: deliver a parcel, find something lost or ask three people a question. A new one comes up every half hour of play. An errand you accept waits for you. |
| Rockfall cabinet | An arcade game. Beating the station's record pays a prize once per station. |
| Notice board | Nearby systems. Reading it can add one to your map. |
| Vending machine | Medkits |
| Musician, mascot, plaque | For their own sake |
| Great window | The view from the station. Your first look counts toward the Codex. |

Off-duty crew may be sitting on the benches.

## Planets and exploration

Fly close to a planet (the prompt tells you how far you have to go) and press **L**. A **survey map** of the landing zone opens, with settlements, pirate camps and ruins marked. Click anywhere on it to choose where to set down, or pick a site from the list. Your ship then dives into the atmosphere and you watch it settle onto the pad; press Space, E, Enter, click, or use the jump or interaction button to skip after the first moment. Terrain, props, outposts, wildlife and loot are all generated from the planet's seed.

**Board or launch.** Once the struts settle and the ramp opens, walk up the lit treads at the stern. Use **B**, **D-pad up** or **CABIN** to enter. At the ship, **E**, controller **B** or **USE** launches directly. You can also take the helm inside. The hatch closes and the ramp retracts before liftoff. The same skip controls work on departure.

**Climb onto cover.** Look for a waist-high platform with amber stripes and cyan lights near the ship, at pirate camps or among ruins. Stand close to the middle of an edge and face it. When **Climb** appears, press **Space**, **A** on a controller or **JUMP** on touch. Your hands are busy for 1.2 seconds. Walk off the top to drop down. Jump works normally away from a marked edge.

On Oceanic worlds the two trails start at the centre of the survey. Follow single cyan beacons over the dry ridge or double amber beacons across the shorter tidal flats. The shortcut has a timed surge and hunting wildlife. Both routes end at the ore vein beside the basalt arch. If your hold fills up, the remaining ore stays in the vein for your next visit.

Orange survey circles mark local hazards. The on-foot HUD shows the distance, safe interval or exit warning. Active hazards interrupt shield recovery. Environmental Training reduces damage. The landing pad is sheltered.

| Biome | Ambient hazard | Weather | Local hazard | Field advice |
|---|---|---|---|---|
| Desert | None | Blowing sand | Scouring sand | Cross between gusts. Sand slows movement and strips shields. |
| Frozen | 2 | Snow flurries | Freezing mist | Skirt blue frost pockets. The cold slows your suit. |
| Jungle | None | Drifting pollen | Spore bloom | Wait for the golden spore clouds to disperse. |
| Volcanic | 5 | Rising embers | Lava vent | Watch the vents. Cross the dark crust between eruptions. |
| Toxic | 4 | Acid haze | Acid vapor | Avoid bright green vapor. It eats through shields continuously. |
| Barren | 1 | Regolith drift | Radiation leak | Walk around irradiated impact scars. The orange edge marks exposure. |
| Oceanic | None | Sea spray | Tidal surge | Watch the shallows. Surges slow you until the water recedes. |
| Crystalline | 2 | Prism motes | Resonance burst | Cross after the violet flash. Resonance bursts hit hard. |

- **Faction settlements** have merchants, medics and engineers. Engineers and scientists can teach you a skill point.
- **Cover.** Use the solid part of a boulder as cover. Guards can see and shoot over low edges, and leaves offer no protection.
- **Revisiting a planet.** First landings earn discovery XP once per planet. Mined deposits and opened surface containers are recorded in your save, even if you return at another landing pad. Ore and crystal seams recover on the next landing at least ten minutes of game time after depletion. Relic deposits, vaults and other surface caches stay cleared. Partly collected rewards wait for you. Take loose battlefield drops before launching.
- **Pirate camps** are hostile and guard caches.
- **Mining** shows how much you can extract. A partially worked seam still glows. A bare, dark bed is exhausted. Look for blue crystal tips or a brass ring around a violet relic.
- **Open cases** project a coloured symbol while rewards are waiting. Make space in your inventory for equipment or the cargo hold for a Xeno Relic, then return to the case.
- **Weather** can change visibility while you explore. Market awnings and service roofs keep rain off the screen. Watch your hazard indicator and marked field boundaries to judge exposure.
- **Landmarks** help you find the original landing area. Look for a coral crown on Oceanic worlds, for example, or a cluster of glowing parasols on Toxic worlds. A new landing point can put the landmark farther away.
- **Markets** display local goods under striped awnings. The merchant stays between the display counters. Passing residents are background characters.
- **Alien ruins** can be observatories, long avenues or crescent courts. Violet markings lead to a guarded vault. Follow the purple diamond. The vault holds two items, including at least one Rare or better piece of equipment, and a Xeno Relic for the cargo hold.
- **Deposits** of ore, void crystals and relics can be extracted into your cargo hold.
- **Locked caches** show a red padlock. Meet the displayed Hacking rank for at least one Uncommon or better piece of equipment. Locked relic vaults keep the higher vault guarantee.

If your pack or hold fills up, make room and use the open container again. Its prompt lists what remains. An empty case stays open and dims.

Wildlife comes in many body plans: four-legged beasts, two-legged raptors, low armoured crawlers (some with a scorpion's stinger), spiders, drifting floaters and winged flyers. You can watch them feed or glide from a distance. When one winds up to strike, you have **0.4 seconds** to get out of reach, slip behind it or take solid cover. It commits to a direction, so use the recovery after a miss to counterattack. Beasts and crawlers soak up fire, raptors and flyers are fast, and hurting one animal brings the rest of its pack. A pack of three or more is led by a bigger, tougher **alpha** that is worth more XP and always drops loot. **Ruin Guardians** are stone golems with a glowing core, and the toughest things on any planet.

Walk back to your ship and press **E** to launch.

## Loot and gear

### Customize your captain

Open **Character → Appearance**. Select **Hair** on a human captain or **Markings** on any species to cycle through the choices. Choose **None** to clear the markings. **Apply look** saves your changes. **Cancel** or Escape discards the preview.

With a suit equipped, select **Preview helmet** and **Turn around** to see the equipment and rear tier lights. Your captain wears the helmet automatically outside the home cabin. Away-team members use their issued suits. Conversations show uncovered faces.

| Equipped suit | Helmet fittings |
|---|---|
| Flight Suit | Compact ear units and rear fins |
| Combat Armor | Reinforced jaw guards and vent lights |
| Exo-Rig | Raised sensor posts and work lights |
| Vanguard Plate | Heavy brow plates and side shields |

Select **Full body** to inspect armor from head to toe. **Finish** cycles between the factory choice and ceramic, titanium, carbon weave or enamel. **Insignia** cycles between Auto, Independent and the factions in your universe. Auto uses the suit maker's faction when known. Independent removes the emblem. Your saved choices apply across suits. They have no effect on armor stats, reputation or allegiance.

The backpack shows suit tier in the middle. Side modules appear with a personal shield generator or implant. More illuminated bars mean higher item tiers. Away teams keep their own duty and rank markings.

The armor shows light wear at 80% health, deeper scoring at 50% and critical damage at 25%. The backpack status light changes from teal to yellow, orange and red. Shield-only hits leave the finish intact. Healing reduces the visible damage automatically.

### Equipment tiers

| Tier | Power | Bonus stats |
|---|---|---|
| **Scrap** | ×0.7 | 0 |
| **Common** | ×1 | 1 |
| **Uncommon** | ×1.22 | 1 |
| **Rare** | ×1.48 | 2 |
| **Epic** | ×1.8 | 3 |
| **Legendary** | ×2.2 | 4 |
| **Mythic** | ×2.75 | 5 |

**Legendary and Mythic special effects:**

- **Twinned**: +1 projectile per shot
- **Seeking**: projectiles seek targets
- **Detonating**: shots explode on impact
- **Piercing**: shots pierce through targets
- **Arcing**: hits arc to a nearby enemy
- **Desperate**: +50% damage below 30% shields

**Ship slots:** up to 4 guns (depends on hull), missiles, shield, engine, reactor, plating.
**Personal slots:** primary, secondary, suit, personal shield, implant.

Item level follows the system you found it in. Hover any item for a comparison with what you have equipped. **Datachips** teach a skill rank instantly; **medkits** heal on foot (**H**). Inventory holds 40 items.

## Skills

You earn a skill point every level (two every fifth level). You can also get them from datachips, station training sims, and engineers or scientists on planets. There are 35 skills across 7 trees; some need a rank in another skill first.

### Piloting

| Skill | Ranks | Per rank | Requires |
|---|---|---|---|
| **Flight Training** | 5 | +5% ship speed | — |
| **Evasive Maneuvers** | 5 | +7% turn rate | Flight Training 1 |
| **Afterburner Mastery** | 5 | +10% boost power, -6% boost drain | Flight Training 2 |
| **Astrogation** | 5 | +0.6 jump range | — |
| **Cruise Efficiency** | 3 | +15% cruise speed | Astrogation 1 |

### Gunnery

| Skill | Ranks | Per rank | Requires |
|---|---|---|---|
| **Ship Weapons** | 5 | +6% ship weapon damage | — |
| **Rapid Cycling** | 5 | +5% ship fire rate | Ship Weapons 1 |
| **Targeting Computers** | 5 | +2.5% ship crit chance | Ship Weapons 2 |
| **Ordnance** | 5 | +12% missile damage, +1 missile capacity | — |
| **Ion Specialist** | 3 | +15% ion & energy damage | Ship Weapons 3 |
| **Ballistics** | 3 | +8% projectile speed | — |

### Engineering

| Skill | Ranks | Per rank | Requires |
|---|---|---|---|
| **Hull Reinforcement** | 5 | +8% hull | — |
| **Shield Harmonics** | 5 | +8% shield capacity | — |
| **Fast Recharge** | 5 | +10% shield regen, -0.2s regen delay | Shield Harmonics 1 |
| **Capacitors** | 5 | +10% energy & energy regen | — |
| **Damage Control** | 5 | Repair 0.6 hull/s | Hull Reinforcement 2 |

### Combat

| Skill | Ranks | Per rank | Requires |
|---|---|---|---|
| **Firearms** | 5 | +6% personal weapon damage | — |
| **Trigger Discipline** | 5 | +5% personal fire rate | Firearms 1 |
| **Deadeye** | 5 | +3% personal crit chance | Firearms 2 |
| **Toughness** | 5 | +10% health | — |
| **Shield Discipline** | 5 | +10% personal shields | — |
| **Athletics** | 5 | +5% move speed, higher jumps | — |
| **Quick Hands** | 3 | -10% reload time | Trigger Discipline 1 |

### Tech

| Skill | Ranks | Per rank | Requires |
|---|---|---|---|
| **Hacking** | 5 | Open locked caches, +10% chance per rank of extra loot per item in hostile ship caches | — |
| **Salvaging** | 5 | +6% loot quality, +10% drop chance | — |
| **Scanning** | 5 | +15% radar range | — |
| **Disabling Strikes** | 3 | +20% chance ships are disabled (boardable) instead of destroyed | Hacking 1 |

### Social

| Skill | Ranks | Per rank | Requires |
|---|---|---|---|
| **Commerce** | 5 | Buy 4% cheaper, sell 4% higher | — |
| **Diplomacy** | 5 | +15% reputation gains, -10% losses | — |
| **Leadership** | 5 | +12% crew bonuses, +1 crew slot per 2 ranks | — |
| **Bounty Hunter** | 5 | +10% mission rewards | — |
| **Intimidation** | 3 | Better odds when demanding cargo | — |

### Survival

| Skill | Ranks | Per rank | Requires |
|---|---|---|---|
| **Field Medic** | 5 | +20% healing from medkits | — |
| **Environmental Training** | 5 | -15% hazard damage | — |
| **Scavenger** | 5 | +20% minerals from deposits and asteroids | — |

## Factions and reputation

Seven factions share each galaxy. Each has an ideology, a home species, territory, and relations with the others. Factions at war fight on sight.

| Ideology | Starting attitude |
|---|---|
| Militarist | Neutral |
| Mercantile | Friendly |
| Pirate | Hostile |
| Scientific | Friendly |
| Zealot | Neutral |
| Isolationist | Neutral |

Reputation runs from −100 to +100:

| Range | Standing |
|---|---|
| −100 to −60 | Nemesis |
| −59 to −30 | Hostile (attacks on sight) |
| −29 to 9 | Neutral |
| 10 to 39 | Friendly |
| 40 to 74 | Trusted |
| 75 to 100 | Allied |

- Attacking or destroying a faction's ships costs reputation with them and their allies, and earns a little with their enemies.
- Completing contracts raises reputation with the faction that posted them.
- Diplomacy increases gains and reduces losses.

## Trading and economy

Each system sets its own prices. In the Commodity exchange, goods marked *cheap here* are worth buying and goods marked *in demand* are worth selling.

| Commodity | Base price |
|---|---|
| Raw Ore | 30 cr |
| Void Crystals | 140 cr |
| Rations | 22 cr |
| Medical Supplies | 90 cr |
| Electronics | 120 cr |
| Munitions | 110 cr |
| Luxury Goods | 260 cr |
| Fuel Cells | 45 cr |
| Xeno Relics | 520 cr |
| Xeno Biomatter | 70 cr |

Cargo space depends on your hull. Mining on planets fills your hold for free, and Commerce lowers buy prices and raises sell prices.

## Planetary bases

Bring eight Raw Ore aboard. Refine four into two parts at the cabin fabricator and keep four in the hold. After touchdown open **Bases** with **N** or the menu and choose **Preview placement**. Arrows move the plan four metres. Rotate turns the amber doorway. Auto searches within 120 m of the captain. Build on a green footprint or cancel for free.

One shelter fits on each planet. Look for dry, level ground at least 62 m from the current pad and the centre of the survey. Leave space for trails, wildlife, hazard fields, settlements, formations and resources.

Walk inside to escape ambient exposure. Enemies can still enter. Press **E**, controller **B** or **USE** for storage and construction. Every unit of cargo or unequipped item takes one slot. Max moves as much as will fit. Construction and transfers save immediately in the current browser.

| Module | Parts | Raw Ore | Benefit |
|---|---:|---:|---|
| Field shelter | 2 | 4 | Protected interior and 12 storage slots |
| Cargo vault | 2 | 2 | Expand storage to 48 slots |
| Solar array | 3 | 2 | Double indoor shield recovery and power a drill |
| Grow beds | 3 | 2 | Requires solar. Six beds for growing seeds |
| Ore drill | 4 | 4 | Requires solar. Collect one ore per 90 seconds of play, up to eight |

The drill runs while you travel and stops when the hopper fills. Stored items stay on the planet through death, hull changes and reloads. Open Bases to locate the system. Fly to the marked planet, open its survey and choose **Land near my base**. To move house, empty the locker and collect the hopper before confirming dismantling. You get the construction parts back. Construction ore and uncollected drill output are lost.

### Grow beds

Every world has three plants of its own and a fourth in its cavern. Harvest ❀ plants and cave blooms to find their seeds. The first one you pick on a world always gives a seed.

Walk up to a bed and press **E** to plant, water or harvest. Beds keep growing while you travel, and **Next up** tells you when something is ready.

| Rarity | Grows in | Where it comes from |
|---|---:|---|
| Common | 8 min | The wild |
| Uncommon | 13 min | The wild, caverns and crossing |
| Rare | 20 min | The wild and crossing |
| Legendary | 30 min | Crossing only |

- **Water** a plant once to take a quarter off the time it has left. Crew posted at the base water whatever you plant.
- **Cook** a ripe plant for a bonus that lasts 30 minutes, twice as long as a fish. Only one meal counts at a time.
- **Sell** it for credits. Whether you cook or sell, you keep the seed.
- **Cross** it with a different ripe plant to breed a hybrid seed. The plant you started from is used up and the other stays in its bed. The same pair always makes the same hybrid. It's at least as rare as its better parent, sometimes a step rarer, and more often so when the parents come from different worlds.

Your pouch holds 18 kinds of seed. Dismantling a base puts its plants back in the pouch as seeds while there's room. The Codex keeps track of plants grown and hybrids bred.

### Crew posts and settlement resupply

Hire crew at a bar and leave a healthy crew member on Ship duty. Inside your shelter, press **N** and choose **Post** beside their name. Each shelter has one post. The worker keeps their berth and issued gear, leaves the ship and pauses their ship bonus. Talk, change duties or recall them inside that shelter.

| Post | Benefit |
|---|---|
| Dispatcher | Courier flight takes 30 seconds instead of 60 |
| Engineer | A powered drill produces one ore every 60 seconds. Changing duty preserves partial progress |
| Medic | Recover 2 HP per second indoors after three seconds without a hit |

1. Build a shelter and accept **Base resupply** in a friendly contract hall on that planet. You can have one such job per planet. Restock jobs still use the ship’s hold.
2. Deposit the listed supplies into the base locker. Buy goods at station markets or mine local ore. A research colony needs two medical supplies and three ore. An exchange needs four rations and three ore. A mining town needs six ore and one electronics unit.
3. Choose **Launch courier** inside your shelter. Any post can dispatch. Close menus to let game time advance. The operator stays on duty until the job is settled.
4. Follow the gold marker to the issuing hall and collect payment after arrival. The operator earns 15 field XP in total. Other healthy crew earn five. A scout within 12 m earns you a bonus part.

The locker reserves the shipment until payment. You can withdraw any excess. **Abandon** in Missions releases the reservation and cancels the job without a payout. Finish or cancel the contract and recall the worker before dismantling.

### Recurring routes and delivery history

Inside a staffed shelter, press **N → Routes**. Choose a friendly settlement on that planet, set the departure interval to 5, 10 or 20 game minutes, review the manifest and choose **Start route**. One route can run from each base. A manual resupply job gets priority. You can add a manual order between automatic flights.

**Stock only** is the default. Each run uses the locker, then mined ore from the hopper. To cover shortfalls, authorize up to 250, 500 or 1,000 credits in total. A supplier charges 125% of standard price rounded up per missing unit, or 100% at a Partner settlement. **Set allowance** replaces the remaining amount. Payments never refill the allowance. If the crew, goods, credits or budget are missing, the route waits without loading or spending.

| District | Manifest | Automatic payout |
|---|---|---:|
| Research colony | 2 Medical Supplies and 3 Raw Ore | 410 cr |
| Exchange | 4 Rations and 3 Raw Ore | 318 cr |
| Mining town | 6 Raw Ore and 1 Electronics | 440 cr |

Cargo and purchases leave at departure. On arrival, the operator earns 3 field XP and the captain receives payment automatically. A dispatcher takes 30 seconds, other crew take 60. The roof beacon is cyan when scheduled, green in flight, amber when blocked and grey when paused. Close menus to let game time pass. Leaving the game does not advance routes.

You can manage existing routes from any system. **Pause** leaves an active flight intact. Change the interval for future departures, or **End route** between flights before dismantling. Changing routes preserves the current departure cooldown.

**Delivery history** keeps the latest 50 recurring runs, base contracts, Restock handoffs and cancellations. Filter by type or use **History** on a route card to see deliveries for that planet. Times are elapsed game time. Net is the payout less supplier charges, excluding the value of your own stock.

### Settlement standing and supplier kiosks

Open **Factions** to see settlement standing. Each port keeps its own points, services and rewards. A friendly settlement starts at Visitor. Faction hostility blocks access even at a port where you are a Partner.

| Completed work | Standing |
|---|---:|
| Manual base resupply | 5 |
| Restock from the ship’s hold | 3 |
| Relay repair or mineral survey | 2 |
| Recurring delivery | 1 |

On the planet, choose **Find kiosk** in Factions or **Find supplier kiosk** at the board. Approach the terminal with a star on the left of the Contracts entrance and press **E**, controller **B** or **USE**. The star turns gold when you have an unclaimed reward.

| Tier | Points | One-time reward at this port | Service |
|---|---:|---|---|
| Registered | 3 | 150 cr and 2 parts | Free district supplies |
| Trusted | 8 | 350 cr and 4 parts | Restore the landed hull and refill missiles |
| Partner | 16 | 700 cr and 6 parts, plus Guild gold paint and trim on your first claim | 10% more credits on Restock, base resupply and recurring deliveries. Route purchases at standard price |

Claim each reward in order. Unlocks take effect at the threshold. Each ten-minute game shift allows one supply collection and one ship service per eligible port. Keep space for the whole shipment. Research colonies give two Medical Supplies, exchanges give four Rations and mining towns give six Raw Ore. Choose Guild gold at your cabin’s appearance studio after claiming the Partner reward.

An automatic run keeps the price and payout agreed at launch. New Partner terms apply to future flights, leaving the purchase allowance intact. Cancelling work gives no points. Older saves credit paid deliveries in retained history and repairs and surveys from the last saved local shift. They do not replay payment.

## Contracts

| Contract | What to do |
|---|---|
| Bounty | A named ship and its escorts spawn when you arrive in the target system. Destroy it. |
| Recover black box | Board the derelict and loot the recorder from its bridge. |
| Courier run | Dock at the named station. |
| Survey | Land on the named planet. |
| Raid | Land on the named planet and defeat the warlord. |
| War: take / hold | Destroy the named faction's ships in a contested system. Offered by stations whose faction is fighting on a front within 16 ly. Finishing one pushes the front hard. |

Look for Settlement beside a planet name. Open the landing survey and pick a friendly square. Follow the cyan route to the Contracts hall, approach the terminal and press E, controller B or USE. Every starting system has a mercantile settlement on its first planet.

Use Track in Missions to follow a gold objective. Reset the workshop breaker before aligning the relay, scan both marked mineral sites without needing to mine, or bring supplies from your hold. Buy medical supplies and rations at a station. Collect payment at the original hall. Bring a healthy engineer, scout or medic within 12 m of the terminal for a one-part bonus on repairs, surveys or deliveries respectively. Offers refresh every ten minutes of game time. Accepted jobs carry over.

You can hold five contracts at once. Targets show as gold diamonds on the galaxy map and as ◆ markers in-system. Mission boards refresh over time. Bounty Hunter raises contract payouts.

## Ships and crew

| Hull | Hull pts | Shield | Speed | Turn | Guns | Crew | Cargo | Price |
|---|---|---|---|---|---|---|---|---|
| **Scout** | 180 | 80 | 260 | 1.9 | 1 | 1 | 10 | 9,000 cr |
| **Fighter** | 260 | 120 | 230 | 1.7 | 2 | 1 | 12 | 18,000 cr |
| **Interceptor** | 220 | 140 | 300 | 2.1 | 2 | 1 | 8 | 26,000 cr |
| **Gunship** | 480 | 220 | 180 | 1.2 | 3 | 3 | 20 | 48,000 cr |
| **Corvette** | 620 | 300 | 170 | 1 | 3 | 4 | 30 | 75,000 cr |
| **Freighter** | 700 | 180 | 140 | 0.7 | 1 | 3 | 80 | 52,000 cr |
| **Frigate** | 1100 | 480 | 140 | 0.75 | 4 | 6 | 45 | 140,000 cr |
| **Dreadnought** | 4200 | 1800 | 95 | 0.38 | 4 | 12 | 120 | 950,000 cr |

Every hull class has its own look. Scouts and interceptors are slim darts, gunships are flying slabs of armour with weapon pods, corvettes and frigates carry a raised bridge and turrets, freighters haul rows of cargo containers, and a Dreadnought is a three-tiered warship with a command tower. In the cockpit view you sit in your ship's own cockpit or on its bridge.

Buy hulls at station shipyards (your old ship is traded in for 45% of its price) or capture them by boarding. Dreadnoughts are rarely for sale.

Choose Review to compare costs, crew berths, cargo space, gun mounts and inventory before a purchase. Captures show the same capacity check at the airlock. If your crew, cargo or equipment will not fit, the transfer stops. Guns with no mount move to your inventory first. The preview tells you how many captured weapons will fit in the remaining slots.

**Crew** give passive bonuses that grow with their level. Leadership adds crew slots and strengthens bonuses.

| Role | Crew bonus |
|---|---|
| Merchant | Better prices |
| Soldier | Personal damage |
| Pilot | Turn rate |
| Engineer | Shield regen |
| Gunner | Ship damage |
| Scientist | Loot quality |
| Medic | Health |
| Smuggler | Ship speed |

## Controls

### Keyboard and mouse: flying

| Key | Action |
|---|---|
| Mouse | Aim; the ship follows (click to capture) |
| W / S · X | Throttle · all stop |
| Scroll wheel | Throttle |
| A / D · Q / E | Yaw · roll |
| Shift · C | Boost · cruise |
| Left mouse / Space | Guns |
| Right mouse / F | Missile |
| T · R | Cycle targets · target ahead |
| E | Dock, board, hail |
| L | Land |
| V | Camera: chase, cockpit, wide |
| B | Enter cabin when stopped |
| M | Galaxy map |

### On-foot combat

Hold **right mouse**, **LT** or **AIM** to focus. Your view narrows, aiming slows and the weapon kicks less. Focus interrupts sprinting. Release to return to normal movement. The Longrifle has the tightest zoom.

The magazine strip turns amber when rounds run low and fills during reload. The arc around your reticle points toward incoming fire. Blue means your shield absorbed the hit. Orange means a shield break or health damage. Rapid hits on the same target add up briefly beside the reticle.

On a planet, the compass above your view marks your ship and its distance. Follow the arrow at either edge until the ship marker moves to the centre. Use the radar for nearby contacts.

When an armed enemy loses sight of you, they must aim again before firing. Watch for the growing muzzle glow and listen for the rising tone.

Press **F** on keyboard, **RB** on a gamepad or **BASH** on touch to strike with an equipped firearm. Face a nearby hostile and keep them in reach until contact. A swing hits one target and uses no ammunition. Cover blocks the blow. You cannot bash while reloading, in your cabin or during a peaceful visit.

Weapons use a compact, rifle or heavy grip. Beam Carbine, Ion Blaster and Plasma Caster use a power cell reload. Switching weapons interrupts a reload. Allies and armed enemies pause to reload after emptying a magazine.

First-person defeat briefly shows your character falling, then opens the respawn screen. Your view preference stays unchanged. Fallen away-team members can still be rescued with a medkit.

### Keyboard and mouse: on foot

Use **C + WASD** for a measured walk around the cabin or settlement. Release C to jog. On a controller or touch stick, tilt partway to walk. Use **V** to see the character in third person.

| Key | Action |
|---|---|
| WASD · Mouse | Move · look |
| Left mouse | Fire |
| Hold right mouse | Focus aim |
| R | Reload |
| F | Weapon bash or prompted silent takedown |
| 1 / 2 | Switch weapon |
| Hold C · Hold Shift | Sneak · sprint |
| Space | Jump or climb a marked edge |
| E | Talk, loot, mine, use fixture or exit |
| B | Enter cabin at landed hatch |
| H | Medkit |
| Q | Team orders |
| X | Call the skimmer |
| V | First / third person |

### Menus

| Key | Menu |
|---|---|
| I / Tab | Inventory |
| N | Bases |
| K | Skills |
| J | Missions |
| M | Galaxy map |
| O | Show or hide the Next up list |
| G | Field Guide |
| Esc / P | Pause |

### Touch

- **Left thumb:** steer (flying) or move (on foot).
- **Right thumb:** drag for throttle and roll (flying) or to look (on foot).
- Flight buttons include FIRE, MSL, BOOST, USE, TARGET and CRUISE. On foot, use FIRE, AIM, JUMP, USE, RELOAD, SWAP, HEAL, SPRINT, SNEAK, BASH and SKIMMER.
- **Top right:** CABIN, VIEW (camera), MAP, GEAR, MENU.

### Gamepad (standard layout)

| Input | Flying | On foot |
|---|---|---|
| Left stick | Pitch / yaw | Move |
| Right stick | Roll / throttle | Look |
| RT · LT | Guns · missile | Fire |
| LB | — | Hold to sneak |
| RB | Boost | Weapon bash or silent takedown |
| A | Interact | Jump |
| B | Target ahead | Interact |
| X | — | Reload |
| Y | Target | Swap weapon |
| L3 | Cruise | Sprint |
| R3 | Camera | First / third person |
| D-pad up | Cabin when stopped | Cabin at landed hatch |
| D-pad down | — | Medkit |
| D-pad left | — | Team orders |
| D-pad right | — | Call the skimmer |
| Back · Start | Inventory · pause | Inventory · pause |

In menus, the D-pad or left stick moves the highlight, **A** selects, **B** goes back and **LB / RB** switch tabs. On the galaxy map the D-pad picks stars, the triggers zoom and **A** engages the jump drive.

## Graphics, saving and troubleshooting

- Listen for patrol footsteps and turn toward the radio squawk to find the guard calling for backup. A rising whine followed by a short tick means a commander has locked aim. Dodge or interrupt the shot.
- In cockpit view, a lower chime warns of low energy and a higher one warns of low shields. Gameplay cues stay audible when you turn down ambience and voices. Use the sound effects slider to adjust them.

- Open **Pause → Graphics & sound** and adjust **Ambience & engines** to hear footsteps and combat more clearly. The sound effects volume applies to both groups. Music has its own volume.
- **Alien vocal effects** adjusts the extra resonance in alien voices. Turn it off to hear the same performances without the effect. Human characters and the ship computer are unaffected.
- **Talking to people** brings up a close-up during crew check-ins, station bar conversations, direct encounters and ship hails. The world pauses while you read. Use **Say that again** at the bar to replay an introduction and its rumor. Returning to the bar keeps the last exchange in writing.
- **Reduced motion** in your system or browser settings softens conversational gestures. Mouth movements continue with the sound off.
- **Voices & computer** sets speech volume relative to sound effects. Turn it off to read conversations silently. Procedural system names, faction names and trade details appear in full in the dialogue.
- Ask a resident **Any tips for a visitor?** for local advice. Crew talk while on watch and acknowledge orders in the field. The computer warns you about shield loss, critical hull damage and hazardous exposure.
- Distant calls come from living creatures. Turn toward a call until you hear it centred. When an animal winds up to attack, dodge before the swipe. Lowering ambience leaves nearby threats, footsteps and weapon sounds audible.
- A passing shot whistles on the side it missed. Listen for muffled gunfire behind cover. Boots change with the terrain and splash in shallow water.
- Switch to cockpit view for a quieter engine. On foot, listen for the ship's idle, the settlement crowd or the echo from a nearby ruin. Shelter muffles rain and wind.

- Starward picks a **Low / Medium / High** preset for your device and adjusts render resolution to hold the frame rate. Under **Pause → Graphics**, turn on **Show FPS** to see frame rate, quality preset, render scale, draw calls, triangle count and textures in use.
- Texture and terrain detail changes apply the next time you enter a system or land.
- Progress saves automatically in your browser (and when you dock or jump). Clearing site data erases it. Private browsing windows may not keep saves.
- **Choppy?** Switch to Low, turn glow (bloom) off, and close other heavy tabs.
- **Mouse won't steer on foot?** Click the game view to capture the mouse, and press **Esc** to release it.
- Found a bug? **[Open an issue](https://github.com/CptNope/Starward/issues/new)** with your browser, device and what happened.

## About

Starward is made by **Jeremy Anderson** of **[Jeremy Anderson Tech](https://jeremyanderson.tech/)**, a software architect and WordPress engineer in Shrewsbury, Massachusetts, who builds websites, plugins, web apps and browser games.

- Starward on my site: **[how it is built and what is new](https://jeremyanderson.tech/project/starward-threejs-space-sandbox-rpg/)**
- Website: **[jeremyanderson.tech](https://jeremyanderson.tech/)**
- Want something like this built? **[Book a call](https://jeremyanderson.tech/book-a-call/)**
- Play: **[cptnope.github.io/Starward](https://cptnope.github.io/Starward/)**
- Source: **[github.com/CptNope/Starward](https://github.com/CptNope/Starward)**

Built with [three.js](https://threejs.org/). MIT License.
