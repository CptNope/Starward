// Generates docs/PLAYER_GUIDE.md from the live game data so the docs never drift.
// Run with: npm run docs
import { writeFileSync } from 'fs';
import { ECOLOGY } from '../src/ecology.js';
import { TIERS, DAMAGE_TYPES, BIOMES, HULL_CLASSES, SKILLS, SKILL_TREES, SPECIALS, NPC_ROLES, IDEOLOGIES, SHIP_WEAPONS, SHIP_MISSILES, PERSONAL_WEAPONS } from '../src/data.js';
import { COMMODITIES } from '../src/gen/items.js';
import { VERSION, LINKS } from '../src/guide.js';

const t = (head, rows) => `| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${rows.map(r => `| ${r.join(' | ')} |`).join('\n')}\n`;
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const dmgNote = { kinetic: 'Cheap and reliable, rips hull', energy: 'All-rounder, good on shields', ion: 'Strips shields; raises the chance to disable ships for boarding', plasma: 'Heavy, slow bolts', explosive: 'Area damage: missiles, flak, grenades' };

const md = `# Starward Player Guide

*Version ${VERSION}. This guide is generated from the game's data (\`npm run docs\`). The same guide is in the game: press **G**.*

**[▶ Play Starward](${LINKS.play})** · Made by **[Jeremy Anderson Tech](${LINKS.site})**

## Contents

1. [Getting started](#getting-started)
2. [Flying and combat](#flying-and-combat)
3. [Damage types](#damage-types)
4. [Weapons](#weapons)
5. [Boarding and capturing ships](#boarding-and-capturing-ships)
6. [Signals and events](#signals-and-events)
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
- **On a planet**, use the same controls at your landed hatch. **E**, gamepad **B** or **USE** still launches directly.
- **At a station**, choose **Cabin**. The aft hatch returns to the same station tab. Elsewhere it returns to your landing site or previous flight view.
- **Inside**, walk up to a fixture and press **E**, controller **B** or **USE**. The forward chair launches, undocks or resumes cockpit flight. The bunk opens your roster. The locker and cargo shelves open inventory. Saving aboard keeps your gear and upgrades. Loading resumes in space.

Every hull has its own layout. Look beside the aft hatch for Weapons and Engineering. Use either rack to inspect your loadout. The left cockpit lamps show reactor, engine, shield and plating tiers from the center out. The right lamps track gun slots. A dark lamp means the slot is empty or unavailable. Astrogation consoles open the galaxy map.

Open Hull paint & cabin lights at the fabricator or from Career while aboard. Choose Hull, Trim or Cabin. Rotate the ship with the arrows. Factory reset changes the preview. Apply saves the design for that hull class, and Cancel discards it. Diamonds mark locked colors you can preview.

Career tracks new landings in distinct biomes, successful equipment upgrades and completed contracts. Each track unlocks paint at rank one, cabin lighting at rank two and a ship bonus at rank three. Visit all eight biomes for +1 ly jump range, upgrade gear ten times for +10% energy regeneration, and finish eight contracts for two extra cargo units. These bonuses follow you between ships.

At your fabricator, two Raw Ore yield one part. Spend it on a survey lens to see gold circles around mineral areas on future surveys. The lens stays with you across ships. Once the lens is installed, spend two Void Crystals and four parts at the cabin fabricator to fit Scan II. Filter the survey by ore, crystals or relics without moving your landing marker. A circle can contain several deposits. Hazard warnings stay visible with every filter. One unit of Medical Supplies makes one medkit if your pack has room. Upgrade equipped gear through Rare at station prices. Visit a station to salvage, reforge or upgrade further.

## Damage types

${t(['Type', 'vs Shields', 'vs Hull', 'Notes'], Object.entries(DAMAGE_TYPES).map(([k, d]) => [`**${cap(k)}**`, `×${d.shield}`, `×${d.hull}`, dmgNote[k]]))}
A good loadout pairs an ion or energy gun (to drop shields) with a kinetic or explosive one (to finish the hull).

## Weapons

Every weapon is generated from one of these bases, then scaled by tier and level and given bonus stats. The numbers below are base values at level 1, Common tier.

**Ship guns**

${t(['Base', 'Type', 'Damage', 'Shots/s', 'Range'], SHIP_WEAPONS.map(w => [w.base, cap(w.dtype), w.dmg + (w.count ? ` × ${w.count}` : ''), w.rate, w.range]))}
**Missile launchers**

${t(['Base', 'Damage', 'Capacity', 'Range'], SHIP_MISSILES.map(w => [w.base, w.dmg + (w.count ? ` × ${w.count}` : ''), w.ammo, w.range]))}
**Personal weapons**

${t(['Base', 'Type', 'Damage', 'Shots/s', 'Magazine'], PERSONAL_WEAPONS.map(w => [w.base, cap(w.dtype), w.dmg + (w.count ? ` × ${w.count}` : ''), w.rate, w.mag]))}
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

${t(['Signal', 'What happens'], [['Distress call', 'A freighter under pirate attack. Save it for credits, XP, reputation with its faction and sometimes gear.'], ['Ambush', 'The distress call was bait. Pirates jump in around you.'], ['Derelict', 'An abandoned ship to explore (**E**) for extra caches. A few scavengers may be aboard. Scuttle it on the way out for parts.'], ['Anomaly', 'Fly within 300 m, press **E** and hold position for 5 seconds. Rewards: XP plus a relic, datachip, high-tier gear or parts.'], ['Battle', 'Two factions at war fighting it out. Watch, pick a side, or loot what is left.']])}
Signals aren't saved: every visit to a system rolls new ones.

## Asteroid mining

Systems with an asteroid belt have mineable rocks, marked **Asteroid field** on the HUD and shown as brown radar dots. Shoot them; kinetic and explosive weapons break rock fastest.

${t(['Rock', 'Drops'], [['Grey-brown', 'Raw Ore'], ['Glowing violet', 'Void Crystals'], ['Gold (rare)', 'Xeno Relics']])}
Fly through the cargo crate to collect it. Some rocks also give Workshop parts. **Scavenger** increases the yield.

## Capital ships

**Dreadnoughts** prowl dangerous systems (threat 4+), usually with escorts. They turn slowly, but six independent turrets track everything around them, and many carry missile racks. Stay mobile, strip shields with ion or energy weapons, and bring wingmen.

Each turret you see on the hull is a real gun: shots leave from the turrets, so the side facing you is the one shooting at you.

Their huge hull makes them hard to disable, but if you manage it you can board and claim one. Destroying one drops a pile of high-quality loot. A ⚠ marker shows where they are.

## Crew and away teams

Hire at station bars or talk to friendly travelers. In your cabin, approach a moving crew member or open Crew and choose Talk. Check in again after they earn field XP. Trust and morale improve their damage.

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

## Planets and exploration

Fly close to a planet (the prompt tells you how far you have to go) and press **L**. A **survey map** of the landing zone opens, with settlements, pirate camps and ruins marked. Click anywhere on it to choose where to set down, or pick a site from the list. Your ship then dives into the atmosphere and you watch it settle onto the pad; any key skips the touchdown. Terrain, props, outposts, wildlife and loot are all generated from the planet's seed.

On Oceanic worlds the two trails start at the centre of the survey. Follow single cyan beacons over the dry ridge or double amber beacons across the shorter tidal flats. The shortcut has a timed surge and hunting wildlife. Both routes end at the ore vein beside the basalt arch. If your hold fills up, the remaining ore stays in the vein for your next visit.

Orange survey circles mark local hazards. The on-foot HUD shows the distance, safe interval or exit warning. Active hazards interrupt shield recovery. Environmental Training reduces damage. The landing pad is sheltered.

${t(['Biome', 'Ambient hazard', 'Weather', 'Local hazard', 'Field advice'], BIOMES.map(b => { const e = ECOLOGY[b.id]; return [b.name, b.hazard || 'None', e.weather, e.danger, e.advice]; }))}
- **Faction settlements** have merchants, medics and engineers. Engineers and scientists can teach you a skill point.
- **Cover.** Use the solid part of a boulder as cover. Guards can see and shoot over low edges, and leaves offer no protection.
- **Revisiting a planet.** First landings earn discovery XP once per planet. Mined deposits and opened surface containers are recorded in your save, even if you return at another landing pad. Ore and crystal seams recover on the next landing at least ten minutes of game time after depletion. Relic deposits, vaults and other surface caches stay cleared. Partly collected rewards wait for you. Take loose battlefield drops before launching.
- **Pirate camps** are hostile and guard caches.
- **Alien ruins** hold relic vaults guarded by creatures. Relics sell for a fortune.
- **Deposits** of ore, void crystals and relics can be extracted into your cargo hold.
- **Locked caches** (red) need the Hacking skill.

Wildlife comes in many body plans: four-legged beasts, two-legged raptors, low armoured crawlers (some with a scorpion's stinger), spiders, drifting floaters and winged flyers. All of them bite at close range, so keep your distance. Beasts and crawlers soak up fire, raptors and flyers are fast, and hurting one animal brings the rest of its pack. A pack of three or more is led by a bigger, tougher **alpha** that is worth more XP and always drops loot. **Ruin Guardians** are stone golems with a glowing core, and the toughest things on any planet.

Walk back to your ship and press **E** to launch.

## Loot and gear

${t(['Tier', 'Power', 'Bonus stats'], TIERS.map(x => [`**${x.name}**`, `×${x.mult}`, x.affixes]))}
**Legendary and Mythic special effects:**

${SPECIALS.map(s => `- **${s.name}**: ${s.label.toLowerCase()}`).join('\n')}

**Ship slots:** up to 4 guns (depends on hull), missiles, shield, engine, reactor, plating.
**Personal slots:** primary, secondary, suit, personal shield, implant.

Item level follows the system you found it in. Hover any item for a comparison with what you have equipped. **Datachips** teach a skill rank instantly; **medkits** heal on foot (**H**). Inventory holds 40 items.

## Skills

You earn a skill point every level (two every fifth level). You can also get them from datachips, station training sims, and engineers or scientists on planets. There are ${SKILLS.length} skills across ${SKILL_TREES.length} trees; some need a rank in another skill first.

${SKILL_TREES.map(tree => `### ${tree}\n\n${t(['Skill', 'Ranks', 'Per rank', 'Requires'], SKILLS.filter(s => s.tree === tree).map(s => [`**${s.name}**`, s.max, s.desc, s.req ? `${SKILLS.find(x => x.id === s.req[0]).name} ${s.req[1]}` : '—']))}`).join('\n')}
## Factions and reputation

Seven factions share each galaxy. Each has an ideology, a home species, territory, and relations with the others. Factions at war fight on sight.

${t(['Ideology', 'Starting attitude'], IDEOLOGIES.map(i => [i.name, i.baseRep >= 10 ? 'Friendly' : i.baseRep <= -30 ? 'Hostile' : 'Neutral']))}
Reputation runs from −100 to +100:

${t(['Range', 'Standing'], [['−100 to −60', 'Nemesis'], ['−59 to −30', 'Hostile (attacks on sight)'], ['−29 to 9', 'Neutral'], ['10 to 39', 'Friendly'], ['40 to 74', 'Trusted'], ['75 to 100', 'Allied']])}
- Attacking or destroying a faction's ships costs reputation with them and their allies, and earns a little with their enemies.
- Completing contracts raises reputation with the faction that posted them.
- Diplomacy increases gains and reduces losses.

## Trading and economy

Each system sets its own prices. In the Commodity exchange, goods marked *cheap here* are worth buying and goods marked *in demand* are worth selling.

${t(['Commodity', 'Base price'], COMMODITIES.map(c => [c.name, `${c.base} cr`]))}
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
| Ore drill | 4 | 4 | Requires solar. Collect one ore per 90 seconds of play, up to eight |

The drill runs while you travel and stops when the hopper fills. Stored items stay on the planet through death, hull changes and reloads. Open Bases to locate the system. Fly to the marked planet, open its survey and choose **Land near my base**. To move house, empty the locker and collect the hopper before confirming dismantling. You get the construction parts back. Construction ore and uncollected drill output are lost.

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

${t(['Contract', 'What to do'], [['Bounty', 'A named ship and its escorts spawn when you arrive in the target system. Destroy it.'], ['Recover black box', 'Board the derelict and loot the recorder from its bridge.'], ['Courier run', 'Dock at the named station.'], ['Survey', 'Land on the named planet.'], ['Raid', 'Land on the named planet and defeat the warlord.']])}
Look for Settlement beside a planet name. Open the landing survey and pick a friendly square. Follow the cyan route to the Contracts hall, approach the terminal and press E, controller B or USE. Every starting system has a mercantile settlement on its first planet.

Use Track in Missions to follow a gold objective. Reset the workshop breaker before aligning the relay, scan both marked mineral sites without needing to mine, or bring supplies from your hold. Buy medical supplies and rations at a station. Collect payment at the original hall. Bring a healthy engineer, scout or medic within 12 m of the terminal for a one-part bonus on repairs, surveys or deliveries respectively. Offers refresh every ten minutes of game time. Accepted jobs carry over.

You can hold five contracts at once. Targets show as gold diamonds on the galaxy map and as ◆ markers in-system. Mission boards refresh over time. Bounty Hunter raises contract payouts.

## Ships and crew

${t(['Hull', 'Hull pts', 'Shield', 'Speed', 'Turn', 'Guns', 'Crew', 'Cargo', 'Price'], HULL_CLASSES.map(h => [`**${h.name}**`, h.hull, h.shield, h.speed, h.turn, h.slots, h.crew, h.cargo, `${h.price.toLocaleString('en-US')} cr`]))}
Every hull class has its own look. Scouts and interceptors are slim darts, gunships are flying slabs of armour with weapon pods, corvettes and frigates carry a raised bridge and turrets, freighters haul rows of cargo containers, and a Dreadnought is a three-tiered warship with a command tower. In the cockpit view you sit in your ship's own cockpit or on its bridge.

Buy hulls at station shipyards (your old ship is traded in for 45% of its price) or capture them by boarding. Dreadnoughts are rarely for sale.

Choose Review to compare costs, crew berths, cargo space, gun mounts and inventory before a purchase. Captures show the same capacity check at the airlock. If your crew, cargo or equipment will not fit, the transfer stops. Guns with no mount move to your inventory first. The preview tells you how many captured weapons will fit in the remaining slots.

**Crew** give passive bonuses that grow with their level. Leadership adds crew slots and strengthens bonuses.

${t(['Role', 'Crew bonus'], NPC_ROLES.map(r => [r.name, cap(r.crew.label)]))}
## Controls

### Keyboard and mouse: flying

${t(['Key', 'Action'], [['Mouse', 'Aim; the ship follows (click to capture)'], ['W / S · X', 'Throttle · all stop'], ['Scroll wheel', 'Throttle'], ['A / D · Q / E', 'Yaw · roll'], ['Shift · C', 'Boost · cruise'], ['Left mouse / Space', 'Guns'], ['Right mouse / F', 'Missile'], ['T · R', 'Cycle targets · target ahead'], ['E', 'Dock, board, hail'], ['L', 'Land'], ['V', 'Camera: chase, cockpit, wide'], ['B', 'Enter cabin when stopped'], ['M', 'Galaxy map']])}
### Keyboard and mouse: on foot

${t(['Key', 'Action'], [['WASD · Mouse', 'Move · look'], ['Left mouse', 'Fire'], ['R', 'Reload'], ['1 / 2', 'Switch weapon'], ['Hold C · Hold Shift', 'Sneak · sprint'], ['Space', 'Jump or climb a marked edge'], ['F', 'Weapon bash or prompted silent takedown'], ['E', 'Talk, loot, mine, use fixture or exit'], ['B', 'Enter cabin at landed hatch'], ['H', 'Medkit'], ['Q', 'Team orders'], ['V', 'First / third person']])}
### Menus

${t(['Key', 'Menu'], [['I / Tab', 'Inventory'], ['N', 'Bases'], ['K', 'Skills'], ['J', 'Missions'], ['M', 'Galaxy map'], ['G', 'Field Guide'], ['Esc / P', 'Pause']])}
### Touch

- **Left thumb:** steer (flying) or move (on foot).
- **Right thumb:** drag for throttle and roll (flying) or to look (on foot).
- Flight buttons include FIRE, MSL, BOOST, USE, TARGET and CRUISE. On foot, use FIRE, AIM, JUMP, USE, RELOAD, SWAP, HEAL, SPRINT, SNEAK and BASH.
- **Top right:** CABIN, VIEW (camera), MAP, GEAR, MENU.

### Gamepad (standard layout)

${t(['Input', 'Flying', 'On foot'], [['Left stick', 'Pitch / yaw', 'Move'], ['Right stick', 'Roll / throttle', 'Look'], ['RT · LT', 'Guns · missile', 'Fire'], ['LB', '—', 'Hold to sneak'], ['RB', 'Boost', 'Weapon bash or silent takedown'], ['A', 'Interact', 'Jump'], ['B', 'Target ahead', 'Interact'], ['X', '—', 'Reload'], ['Y', 'Target', 'Swap weapon'], ['L3', 'Cruise', 'Sprint'], ['R3', 'Camera', 'First / third person'], ['D-pad up', 'Cabin when stopped', 'Cabin at landed hatch'], ['D-pad down', '—', 'Medkit'], ['D-pad left', '—', 'Team orders'], ['Back · Start', 'Inventory · pause', 'Inventory · pause']])}
In menus, the D-pad or left stick moves the highlight, **A** selects, **B** goes back and **LB / RB** switch tabs. On the galaxy map the D-pad picks stars, the triggers zoom and **A** engages the jump drive.

## Graphics, saving and troubleshooting

- Listen for patrol footsteps and turn toward the radio squawk to find the guard calling for backup. A rising whine followed by a short tick means a commander has locked aim. Dodge or interrupt the shot.
- In cockpit view, a lower chime warns of low energy and a higher one warns of low shields. Gameplay cues stay audible when you turn down ambience and voices. Use the sound effects slider to adjust them.

- Starward picks a **Low / Medium / High** preset for your device and adjusts render resolution to hold the frame rate. Under **Pause → Graphics**, turn on **Show FPS** to see frame rate, quality preset, render scale, draw calls, triangle count and textures in use.
- Texture and terrain detail changes apply the next time you enter a system or land.
- Progress saves automatically in your browser (and when you dock or jump). Clearing site data erases it. Private browsing windows may not keep saves.
- **Choppy?** Switch to Low, turn glow (bloom) off, and close other heavy tabs.
- **Mouse won't steer on foot?** Click the game view to capture the mouse, and press **Esc** to release it.
- Found a bug? **[Open an issue](${LINKS.issues})** with your browser, device and what happened.

## About

Starward is made by **Jeremy Anderson** of **[Jeremy Anderson Tech](${LINKS.site})**, a software architect and WordPress engineer in Shrewsbury, Massachusetts, who builds websites, plugins, web apps and browser games.

- Starward on my site: **[how it is built and what is new](${LINKS.project})**
- Website: **[jeremyanderson.tech](${LINKS.site})**
- Want something like this built? **[Book a call](${LINKS.book})**
- Play: **[cptnope.github.io/Starward](${LINKS.play})**
- Source: **[github.com/CptNope/Starward](${LINKS.repo})**

Built with [three.js](${LINKS.three}). MIT License.
`;
writeFileSync(new URL('../docs/PLAYER_GUIDE.md', import.meta.url), md);
console.log('docs/PLAYER_GUIDE.md written');
