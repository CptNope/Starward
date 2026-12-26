// In-game Field Guide + About. Tables are built from the live game data so they never drift.
import { ECOLOGY } from './ecology.js';
import { TIERS, DAMAGE_TYPES, BIOMES, HULL_CLASSES, SKILLS, SKILL_TREES, SPECIALS, NPC_ROLES, IDEOLOGIES } from './data.js';
import { COMMODITIES } from './gen/items.js';

export const VERSION = '0.11.0';
export const LINKS = {
  site: 'https://jeremyanderson.tech/',
  book: 'https://jeremyanderson.tech/book-a-call/',
  play: 'https://cptnope.github.io/Starward/',
  itch: 'https://cptnope.itch.io/starward',
  devlog: 'https://cptnope.itch.io/starward/devlog',
  project: 'https://jeremyanderson.tech/project/starward-threejs-space-sandbox-rpg/',
  repo: 'https://github.com/CptNope/Starward',
  issues: 'https://github.com/CptNope/Starward/issues/new',
  docs: 'https://github.com/CptNope/Starward/blob/main/docs/PLAYER_GUIDE.md',
  three: 'https://threejs.org/',
};
const a = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const table = (head, rows) => `<div class="scroll"><table class="tbl"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;

export const GUIDE = [
  { id: 'start', title: 'Getting started', html: () => `
    <p>You captain a small fighter in a galaxy generated from a seed. There is no script: pick a direction, take contracts, trade, explore planets, board ships and grow your captain, ship and crew.</p>
    <ol class="steps"><li><b>Dock</b> at the station you start next to (fly close, press <kbd>E</kbd> / <kbd>USE</kbd>). Look at the <b>Mission Board</b> and the <b>Gear Market</b>.</li>
    <li><b>Spend your skill points</b> (<kbd>K</kbd>). Ship Weapons, Shield Harmonics and Flight Training are strong first picks.</li>
    <li><b>Take a nearby contract</b>. Surveys and courier runs are safe; bounties pay more.</li>
    <li><b>Open the galaxy map</b> (<kbd>M</kbd>), pick a star inside the dashed circle and engage the jump drive. With hostiles close the drive needs 4 seconds to spool up, so you can run from a fight if you survive the countdown.</li>
    <li><b>Land</b> on planets: fly close, press <kbd>L</kbd> and pick a spot on the survey map. Mine ore, open caches and find relics in alien ruins.</li></ol>
    <p class="muted">Danger and loot level rise the farther you travel from your starting system. Unclaimed space and pirate territory are the most dangerous — and the most rewarding.</p>
    <p><b>Not sure what to do?</b> The <b>Next up</b> list under your system name always suggests a few things nearby: an event, a contract, a war front, a new world or the career rank you're closest to. The full list is in Missions (<kbd>J</kbd>), with map buttons. Press <kbd>O</kbd> to hide or show it.</p>` },
  { id: 'flight', title: 'Flying & combat', html: () => `
    <p>Steer with the mouse: with the mouse captured, move the <b>gold ring</b> where you want to go and the ship turns to follow it (prefer the old cursor-as-joystick steering? switch it under <b>Pause → Controls</b>). Set throttle with <kbd>W</kbd>/<kbd>S</kbd>, roll with <kbd>Q</kbd>/<kbd>E</kbd>. <b>Boost</b> (<kbd>Shift</kbd>) burns energy; <b>cruise</b> (<kbd>C</kbd>) crosses a system fast but can't be used near hostiles and drops out when you're hit.</p>
    <h4>At the helm</h4>
    <p>Press <kbd>V</kbd>, R3 or VIEW to sit in the cockpit. On the left, check shield, hull and the nearest planet’s biome and distance. A lock switches the readout to your target. Radar sits between the panels. On the right, watch speed, throttle, energy, drive mode and missiles. The warning above the radar shows the most urgent problem. Critical hull takes priority over depleted shields or low power.</p>
    <h4>Walk your ship</h4>
    <p>Turn off cruise, cut throttle with <kbd>X</kbd> and wait for a full stop clear of hostiles. Press <kbd>B</kbd>, D-pad up or CABIN. Use the same control at your landed ship or choose Cabin at a station. At a landed hatch <kbd>E</kbd> still launches immediately.</p>
    <p>Use <kbd>E</kbd>, controller B or USE near a fixture. The forward chair flies the ship. The aft hatch returns to your landing site, station tab or previous flight view. The locker and cargo rack open inventory. The bunk opens the crew roster. Saving aboard restores you in space.</p>
    <p>Every hull has its own layout. Look beside the aft hatch for Weapons and Engineering. Use either rack to inspect your loadout. The left cockpit lamps show reactor, engine, shield and plating tiers from the center out. The right lamps track gun slots. A dark lamp means the slot is empty or unavailable. Astrogation consoles open the galaxy map.</p>
    <h4>Arks</h4>
    <p>Some systems have a dead colony <b>⬢ ark</b> adrift, more than five kilometres long. Fly in at either end. Thread the <b>gates</b>: holes in bulkheads, spinning blades, shutters that open and close, and turning slots. Cut the throttle with <kbd>S</kbd> when you need to; hitting one bounces you back and hurts. Green canisters on the way are worth parts and credits.</p>
    <p>In the middle, shoot the four <b>clamps</b> off the reactor, fly up to it and press <kbd>E</kbd>. You have four seconds before it blows. Get out of either end ahead of the <b>fire</b>. It runs at a share of your own ship's speed, so any hull can make it. Getting burnt costs you most of your hull, but it never destroys you. The more room you leave behind you, the better the pay.</p>
    <h4>Life and things adrift in space</h4>
    <p>Every system has its own species living in open space. Follow <b>Life signs</b> markers, fly close and press <kbd>E</kbd> to scan one for the Xenobiologist track. Each herd then has a gift: a <b>leviathan</b>'s wake restores shield, energy and some hull; <b>void jellies</b> shed biomatter; <b>spark shoals</b> drop void crystals; and <b>star rays</b> let you join the flock if you keep pace for 10 seconds. <b>Lurkers</b> nest in dangerous systems and attack ships within 1.3 km. Clear the whole nest for a bounty.</p>
    <p>Three to five <b>curios</b> drift in every system: probes, wrecks, monuments, message buoys, smuggler caches, reefs and comets. New ones arrive every two hours of play.</p>
    <p><b>Hails.</b> A minute or two after you arrive in a system, and every few minutes after that, a ship flies up and calls you. Press <kbd>E</kbd> within 900 m to answer. You might meet refugees, a smuggler, customs, a defector on the run, a duellist or a ship that asks riddles. People remember: anyone you help may return with a gift, and anyone you rob may return with friends. If customs asks, munitions, relics and smuggled luxury goods are contraband.</p>
    <p><b>Ring races.</b> Fly through the green gate to start the clock, then take the gates in order. Cruise ends the run. Medal times are set for your own hull, so any ship can win gold. Each medal pays once per course.</p>
    <h4>Appearance and career</h4>
    <p>Open Hull paint &amp; cabin lights at the fabricator or from Career while aboard. Choose Hull, Trim or Cabin. Rotate the ship with the arrows. Factory reset changes the preview. Apply saves the design for that hull class, and Cancel discards it. Diamonds mark locked colors you can preview.</p>
    <p>Career has eight tracks. Each unlocks paint at rank one, cabin lighting at rank two and a ship bonus at rank three, and the bonuses follow you between ships:</p>
    <ul class="cols"><li><b>Pathfinder</b> — land in all 8 biomes: +1 ly jump range</li><li><b>Engineer</b> — upgrade gear 10 times: +10% energy regeneration</li><li><b>Contractor</b> — finish 8 contracts: +2 cargo</li><li><b>Ace</b> — destroy or disable 120 hostile ships: +5% ship weapon damage</li><li><b>Trader</b> — sell 500 units of commodities: +4 cargo</li><li><b>Salvager</b> — board 25 ships or wrecks: +5% loot quality</li><li><b>Warden</b> — resolve 15 galaxy events or war contracts: +10% shield capacity</li><li><b>Cartographer</b> — discover 70 star systems: +20% radar range</li><li><b>Delver</b> — clear 25 Void Rift tiers: +10% hull</li><li><b>Xenobiologist</b> — catalogue 60 species: +15% personal shield</li></ul>
    <p><b>Renown.</b> Every track keeps going after rank three: each further step earns a renown star. Finishing a <b>Codex</b> collection (hull classes defeated, gear tiers found, event types resolved, faction territories, biomes, aces, fronts) is worth two more. Renown adds 1% contract pay and 0.4% loot quality per star (up to +50% and +15%) and moves your title from Spacer to Mythic captain.</p>
    <p>The nearest hostile is locked for you when nothing else is. Cycle targets with <kbd>T</kbd> (or <kbd>R</kbd> for whatever is ahead). The <b>blue reticle</b> shows exactly where your guns will hit. Guns swivel toward your aim, and when your aim is on the <b>gold lead diamond</b> they lock onto it, so put the ring on the diamond and fire. On a gamepad or touch, the ship also nudges itself toward a locked target's diamond. Missiles (<kbd>RMB</kbd>/<kbd>F</kbd>) home on your locked target. The rack reloads itself, about 90 seconds from empty to full, and stations restock it at once.</p>
    <p>Shields regenerate after a few seconds without taking damage. Hull doesn't — repair it at a station, or learn <b>Damage Control</b>.</p>
    <p>If your ship is destroyed you wake at the last station you docked at, minus some credits and your cargo.</p>` },
  { id: 'damage', title: 'Damage types', html: () => `
    <p>Every weapon deals one of five damage types. Match the type to the job:</p>
    ${table(['Type', 'vs Shields', 'vs Hull', 'Notes'], Object.entries(DAMAGE_TYPES).map(([k, d]) => [`<b style="color:${hex(d.color)};text-transform:capitalize">${k}</b>`, `×${d.shield}`, `×${d.hull}`,
      { kinetic: 'Cheap and reliable, rips hull', energy: 'All-rounder, good on shields', ion: 'Strips shields; raises the chance to disable ships for boarding', plasma: 'Heavy, slow bolts', explosive: 'Area damage; missiles, flak, grenades' }[k]]))}
    <p class="muted">A good loadout pairs an ion or energy gun (to drop shields) with a kinetic or explosive one (to finish the hull).</p>` },
  { id: 'boarding', title: 'Boarding & capturing ships', html: () => `
    <p>When you knock out a ship it sometimes ends up <b>disabled</b> (shown in gold) instead of destroyed. Ion damage and the <b>Disabling Strikes</b> skill make this much more likely.</p>
    <p>Fly close, slow down, and press <kbd>E</kbd> to board. Inside, fight through the crew to the bridge, where the captain and a locked cache wait.</p>
    <p>Leave a disabled ship and board the same vessel again to resume clearing it. Defeated crew stay down and unclaimed loot stays aboard while that vessel remains in the system. Jumping or loading a save rebuilds space traffic. Collect anything important first. Each Hacking rank gives each original item in a hostile ship cache a 10% chance to add a bonus item, up to 50% at rank five. Opening the cache settles all rolls.</p>
    <p><b>Stealth.</b> Hold C or LB, or tap SNEAK. Your crew hold fire. The radar zooms in and shows approximate sight cones. Cover lowers suspicion. Footsteps, hard landings, mining and gunfire send patrols to the sound. Relocate while they search.</p>
    <p><b>Silent takedowns.</b> Sneak up behind a guard and press F, RB or BASH when prompted. Stay in reach. Witnesses can investigate. Commanders and wildlife resist takedowns.</p>
    <p><b>Sabotage.</b> Sneak up to a colored radar square and tap E, B or USE. Keep sneaking nearby for 1.25 seconds. Violet speakers sound after three seconds. Break sight and watch the violet timer. A patrol can send one guard while others watch. A listening sentry stays put. If there’s no response, check the cones before moving. Amber antennas disable reinforcement calls for the rest of the visit.</p>
    <p><b>Reading a gunfight.</b> A red muzzle warns of enemy fire. Allies glow blue. A commander's amber beams turn red when the aim locks. Sidestep the marked lanes.</p>
    <p><b>Ambushes.</b> Watch for a defender holding the middle while others move wide. They can delay their first shots to fire together. Break sight and move away from your last position. Expect wounded or reloading enemies to peek around cover.</p>
    <p><b>Reinforcements.</b> Hit the defender marked <b>Calling backup</b> before the timer expires, or break the caller's line of sight. If the call gets through, watch the next hatch or the camp perimeter. The reserves are already on patrol.</p>
    <p>Read the numbered signs above each hatch. Cyan floor arrows lead back to the airlock. Smaller craft have a service bay, freighters have a quartermaster in the hold, and patrol ships have a second passage for flanking. Follow the reactor gallery through a dreadnought to the command deck. Use racks as cover during combat. Derelicts run on emergency lighting.</p>
    <p>When the ship is clear, head back to the airlock and choose:</p>
    <ul><li><b>Claim it</b> — it becomes your ship (your gear moves over; its guns go to your inventory).</li><li><b>Scuttle it</b> — salvage two pieces of gear, credits and XP.</li><li><b>Leave</b> — it stays adrift.</li></ul>
    <p>You can also <b>hail</b> friendly or neutral ships (<kbd>E</kbd> when close) to hear rumors, trade with them, visit aboard peacefully or demand their cargo. Demanding is piracy: it costs reputation, and they may fight back.</p>` },
  { id: 'signals', title: 'Signals & events', html: () => `
    <p>Every system has <b>unknown signals</b> (purple <b>?</b> markers and radar dots), and new ones appear while you fly. Get within about 2.5 km to find out what they are:</p>
    <ul><li><b>Distress call</b> — a freighter under pirate attack. Save it for credits, XP, reputation with its faction and sometimes gear.</li>
    <li><b>Ambush</b> — the distress call was bait. Pirates jump in around you.</li>
    <li><b>Derelict</b> — an abandoned ship you can explore (<kbd>E</kbd>) for extra caches. A few scavengers may be aboard. Scuttle it on the way out for parts.</li>
    <li><b>Anomaly</b> — fly within 300 m, press <kbd>E</kbd> and hold position for 5 seconds to scan it. Rewards: XP plus a relic, datachip, high-tier gear or parts.</li>
    <li><b>Battle</b> — two factions at war fighting it out. Watch, pick a side, or loot what's left.</li></ul>
    <p>Signals are never saved: every visit to a system rolls new ones.</p>` },
  { id: 'wildlife', title: 'Planet life & the wilds', html: () => `
    <p>Flocks wheel overhead, fish school in the shallows of water worlds, and fireflies, spores, embers or dust drift around you depending on the biome.</p>
    <p>Every world has its own ecology: four to seven alien species with their own names, shapes and habits. Your radar shows hostile life in red, neutral animals in yellow and people in green.</p>
    <ul><li><b>Grazers</b> move in herds and bolt when you crowd them or open fire.</li><li><b>Critters</b> are small and quick, and flee anything that comes close.</li><li><b>Territorial</b> animals leave you be until you get within about 10 m (6 m sneaking), then charge with their group.</li><li><b>Predators</b> hunt in packs and attack on sight. Packs of three have an alpha.</li><li>A <b>colossus</b> is huge, slow and peaceful until you hurt it, and drops rare gear.</li></ul>
    <p><b>Xenobiology.</b> Get within 14 m of a living animal and your scanner catalogues its species for a data bounty. Logging species advances the <b>Xenobiologist</b> career. Hunting drops <b>Xeno Biomatter</b>, a commodity that sells at stations and pays best to wandering hunters.</p>
    <h4>Points of interest</h4>
    <p>Each landing has around a dozen places to explore, marked on your radar and HUD as you get near:</p>
    <ul><li><b>❀ Plants</b> — harvest for rations, medical supplies or biomatter.</li><li><b>⬣ Escape pods</b> — a sealed supply locker, and sometimes a survivor to rescue.</li><li><b>◍ Nests</b> — eggs worth biomatter and sometimes a relic, but the parents come back.</li><li><b>◬ Monoliths</b> — restore you, grant XP and can give a Precursor clue.</li><li><b>≋ Springs</b> — rest to restore health and shields, once a minute.</li><li><b>⌂ Survey cairns</b> — mark every point of interest on your radar.</li></ul>
    <h4>Pets</h4>
    <p>Walk up to a calm grazer, critter or territorial animal and press <kbd>E</kbd> to offer it 2 Xeno Biomatter. Critters take to you most easily and territorial animals least; sneaking helps. A tamed pet gets a name, follows you, fights anything hostile near you, sniffs out a nearby point of interest every minute, and comes with you to every world you land on. You can keep one pet at a time. If it's knocked out, it's back on your next landing.</p>
    <h4>Nomad camps</h4>
    <p>Every landing has a <b>⛺ nomad camp</b>: tents around a fire and a family of one species. Rest by the fire to restore health and shields. The <b>camp elder</b> has a job: hunt a predator pack or a rampaging colossus, harvest plants, catalogue a species, or find a missing scout. Do it and return to the elder for credits, XP and often gear. One of the nomads trades.</p>
    <h4>Walking the station</h4>
    <p>When you're docked, choose <b>Walk the station</b> to step onto the concourse. Every service in the menu has a counter there. Meet the locals, who come from every species in the galaxy, and look for the yellow <b>!</b> near the dock gate for a quick errand. Beat the <b>Rockfall</b> arcade record for a prize, read the notice board, tip the musician, pet the mascot and look out of the great window. Weapons stay on your ship.</p>
    <h4>World surveys</h4>
    <p>Every planet has a checklist of things to do. Open <b>Missions</b> (<kbd>J</kbd>) while you're there to see it. Each line pays once and stays finished, even when the world refills. Finish them all to <b>master</b> the world for a big reward.</p>
    <h4>Precursor temples</h4>
    <p>About half of all worlds have a <b>◈ temple</b>. Press <kbd>E</kbd> at the gate to go in alone. Nothing in there fights you. Three sealed halls each hold a puzzle:</p>
    <ul><li><b>Light</b> · turn the mirrors until the beam reaches the crystal.</li><li><b>Echo</b> · touch the listening stone, then repeat what the pillars play. It gets longer twice.</li><li><b>Steps</b> · stand at the edge and watch which stones light up, then cross on those. A false stone puts you back at the edge and does no harm.</li><li><b>Dials</b> · point every needle up. Each stone turns its neighbours too.</li></ul>
    <p>Stuck? Press <kbd>E</kbd> at the sealed door to ask for <b>help</b>. It costs a little of the reward. Behind the last door is the <b>star vault</b>, with your own galaxy overhead and a <b>tablet</b> to read. There are twelve in all.</p>
    <h4>Sky isles</h4>
    <p>Many worlds have an <b>⇧ updraft</b> near the pad. Press <kbd>E</kbd> to ride it to the isles above the clouds. Jump into a wind column to rise, then press <kbd>W</kbd> to glide out. You fly where you look: <b>down</b> is fast and steep, <b>up</b> is slow and floaty, and <kbd>S</kbd> brakes. <kbd>Space</kbd> folds or opens the glider. Look well down to sink through an updraft. If you fall, the clouds set you back where you last stood, for a little health.</p>
    <p>Follow the updrafts to the highest isle and take the <b>skystone</b>. Stormcrows guard it, and their eyes turn red before they dive. Fly through the <b>wind rings</b>, bounce on puffs, and press <kbd>E</kbd> beside the serpent to ride it.</p>
    <h4>Reefs</h4>
    <p>Most worlds have a <b>◉ blue hole</b> near the pad. Press <kbd>E</kbd> to dive. You swim where you look; <kbd>Space</kbd> rises and <kbd>C</kbd> sinks. You go alone, with 80 seconds of <b>air</b>, and sprinting uses it faster. Breathe at the surface or in a stream of bubbles. Under ice, only the hole you came down is open.</p>
    <p>Swim close to each kind of creature to log it. Hold on to a <b>ray</b> with <kbd>E</kbd> for a tour of the reef. Take <b>pearls</b> from clams while they're open, search the wreck, and look for the <b>great pearl</b> in the trench. Hunters circle it: when one's eyes turn red it's about to charge, so swim sideways. Jellyfish sting.</p>
    <h4>Titans</h4>
    <p>Some worlds have a <b>titan</b>, a creature around 30 metres tall walking a route of its own. It's peaceful. Get within 48 m to study it, or press <kbd>E</kbd> at its feet to climb onto its back, where amber grows.</p>
    <p>Shoot it and you have a fight. Break the <b>glowing knees</b> to bring it down, then hit the <b>heart</b> under its chest before it gets back up. Run out of the red rings and jump the shockwaves; you can also shoot from the skimmer. Get well away and it loses interest. A beaten titan sleeps for two hours of play.</p>
    <h4>Fishing</h4>
    <p>Look for <b>≈ pools</b> on every world, and one in each cavern. Press <kbd>E</kbd> at the water to cast. When the float goes under, press <kbd>E</kbd> again. Then hold <kbd>E</kbd> to reel, and let go while the fish is running or the line will snap. Cook your catch for health and a 15-minute bonus, sell it, or let it go for XP. Every world has five fish of its own, and a <b>legend</b> that only bites once you've caught the rest.</p>
    <h4>The skimmer</h4>
    <p>A hover bike waits by your ship on every world. Press <kbd>E</kbd> beside it to ride, <kbd>Shift</kbd> to boost, <kbd>Space</kbd> to hop and <kbd>E</kbd> to step off. <kbd>X</kbd> calls it to you from anywhere. You can shoot while riding, and hitting a hostile creature at speed hurts it. Calm animals get out of the way.</p>
    <p><b>Dust runs</b> start at the green arch near the pad. Ride the gates in order for a bronze, silver or gold medal. Each surface gold adds 3% to the skimmer's top speed, up to five times. <b>Starglass</b> floats in curving lines across every world. Collect it all for a bonus. It grows back after two hours of play.</p>
    <h4>Caverns</h4>
    <p>Every landing has a <b>◗ cavern</b> mouth, always marked. Press <kbd>E</kbd> to climb down. Three species live there and nowhere else, along with veins, caches, cave bloom, fossils and painted walls. At the bottom a <b>guardian</b> sleeps beside the <b>heartstone</b>. Beat it and take the stone for credits and good gear. Your crew and pet come with you. Leave by the rope of daylight at the entrance. What you take grows back after two hours of play.</p>
    <h4>Happenings</h4>
    <p>A minute or two after you land, and every few minutes after that, something happens:</p>
    <ul><li><b>☄ Meteor shower</b> — stones streak down nearby. Chip each meteorite for ore, crystal and sometimes a relic.</li><li><b>⬣ Crash landing</b> — a ship comes down hard. Loot its two crates before the scavengers arrive.</li><li><b>☠ Apex predator</b> — a huge, named hunter comes for you. Its trophy is Legendary or Mythic gear, biomatter and a Codex entry.</li><li><b>⚔ Camp under attack</b> — raiders hit the nomad camp. Drive them off for the elder's thanks.</li><li><b>ϟ Lightning storm</b> — the air thickens and lightning strikes around you. Step away from ground that starts to glow, then collect the fulgurite the strikes leave behind.</li></ul>
    <h4>Travelers</h4>
    <p>People of every species roam between the sites. <b>Xenobiologists</b> pay for species you've catalogued on their world, <b>hunters</b> buy biomatter at 1.5×, <b>prospectors</b> point you to finds, <b>pilgrims</b> share lore and sometimes a Precursor clue, and <b>wandering traders</b> sell gear. Each helps once per landing.</p>` },
  { id: 'bars', title: 'Bars & crew stories', html: () => `
    <p>Every station bar has a different night every ten minutes of play.</p>
    <ul><li><b>Drinks</b> — three on the menu, each a bonus for 15 minutes (ship damage, speed, personal damage, health, shield regeneration or loot quality). One at a time.</li><li><b>Table talk</b> — buy a round once a night for a real tip: a trade run with actual prices, two undiscovered stars, or a Precursor clue.</li><li><b>Burnout</b> — dice for credits. Roll as often as you dare; the highest total wins and past 15 you burn out. The house rolls to 12. Five hands a night.</li><li><b>A favour</b> — one patron has a job that pays 35% over the board, plus gear.</li></ul>
    <h4>Crew stories</h4>
    <p>Everyone who signs on is carrying something. At 10, 25 and 40% trust they'll tell you a chapter of it: open <b>Crew</b> and choose <b>Hear them out</b>. The first two chapters set the crew a goal; the third is a showdown marked on the galaxy map, which doesn't use up a contract slot. Finish it and they're <b>loyal</b> for good: full trust and double their ship bonus. Each finished story also goes in the Codex. If you abandon the showdown you can pick up the trail again.</p>
    <p class="muted">Trust grows with field XP, and with checking in aboard your ship.</p>` },
  { id: 'galaxy', title: 'Living galaxy: war & events', html: () => `
    <p>The galaxy moves on every ten minutes of play (a war day), whether you're watching or not.</p>
    <h4>War fronts</h4>
    <p>Factions at war push into each other's border systems, and expansionist factions move into unclaimed space. A front is marked ⚔ on the galaxy map with a ring that fills as the attacker gains ground. It ends in a <b>capture</b> (the system and its stations change flags), a <b>repulse</b> or a <b>stalemate</b>. Faction home systems never fall.</p>
    <p>In a contested system both sides' fleets are fighting at the <b>⚔ Front line</b> marker and keep reinforcing. Every ship you destroy pushes the front toward the other side. Stations of a faction fighting nearby post <b>war contracts</b>: destroy a number of the enemy's ships in the contested system for a big payout and a large push. The <b>Factions</b> tab lists every front and the war news.</p>
    <h4>Galaxy events</h4>
    <p>Four timed events are always running near you; new ones roll in as old ones end or expire. They show on the galaxy map and in Missions.</p>
    <ul><li><b>⚠ Pirate incursion</b> — three waves of raiders, the last with a heavy leader.</li><li><b>◈ Convoy under fire</b> — three crippled freighters and two raider waves. Pay scales with how many freighters survive.</li><li><b>✦ Crystal storm</b> — a rich field of crystal and relic rocks. Break 8 for a parts bonus.</li><li><b>✚ Derelict fleet</b> — lost wrecks guarded by scavengers. Board two of them.</li><li><b>☠ Wanted ace</b> — a tough named pirate and their wing. Always drops Legendary or Mythic gear.</li></ul>
    <ul><li><b>⬢ Market shortage</b> — a system's stations are out of one commodity. Sell the units they need there at 2.2× the market price. Nobody there will sell you any while it lasts.</li></ul>
    <p>Events pay credits, XP and reputation with the local power, count toward the <b>Warden</b> career and fill your <b>Codex</b>. Leave mid-event and it restarts when you come back, until it expires. A wanted ace who outlasts their event becomes your rival.</p>
    <h4>Commissions</h4>
    <p>Open <b>Command</b> at a non-pirate station and enlist once your reputation with them is 25 or more. Every faction at war with them will treat you as hostile. Earn <b>merit</b> by destroying their enemies' ships (double in a system they're fighting over), finishing their war contracts (+10), resolving events in their space (+5) and deciding fronts in their favour (+15). Ranks run Recruit, Ensign, Lieutenant, Commander, Captain, Commodore and Admiral, then service stars. Each promotion pays a requisition and issues gear, and war contracts for your faction pay 10% more per rank. Drop below 0 reputation with them and you're discharged. You can resign at any of their stations, but you lose your merit.</p>
    <h4>Rivals and kill teams</h4>
    <p>A pilot who kills you may become your <b>rival</b>, and so does a wanted ace you let get away. After a day they can jump in on you anywhere within 26 ly, stronger than before, with a wing. Bring them down and they may eject and swear revenge, coming back tougher each time. The third time is final, and pays a big bounty and Legendary or Mythic gear. Missions lists your rivals. In the space of a faction that hates you, expect kill teams.</p>
    <h4>The Precursor trail</h4>
    <p>Seven Precursor beacons are hidden across the galaxy, each a little farther from your start. The next one shows on the galaxy map as a dashed <b>◬ search ring</b>. Scanning anomalies and resolving events gives clues that shrink the ring; after three it points to one system. In that system, follow the ◬ marker, get within 400 m and press <kbd>E</kbd> to attune it for 8 seconds. Precursor wardens wake to stop you. Each beacon pays XP, credits and Epic-or-better gear and tells more of the story. The third opens the <b>Void Rift</b>; the seventh gives you the Precursor key.</p>
    <h4>The Void Rift</h4>
    <p>Fly into the ◉ gate and press <kbd>E</kbd>. Each tier is a few waves of Voidborn with stacking modifiers (shielded, armored, swift, deadly, mending, swarm, elite), and deeper tiers add more of them. Kills and cleared tiers build <b>void essence</b>. After each tier choose to go deeper or leave. Essence is banked as credits, parts and gear only when you leave alive, by choice or by flying to the edge of the pocket. Die inside and it's lost. You can start a run at half your best tier. The Precursor key makes banked essence worth 25% more, and clearing tiers advances the <b>Delver</b> career.</p>
    <h4>Captain's orders</h4>
    <p>Every hour of play you get three new orders, such as destroying pirates, selling cargo, landing on planets, boarding ships, breaking asteroids or visiting new systems. Each pays on completion, and finishing all three adds parts and a requisitioned item. They're in Missions and in Next up.</p>` },
  { id: 'mining', title: 'Asteroid mining', html: () => `
    <p>Systems with an asteroid belt have mineable rocks, marked <b>Asteroid field</b> on your HUD and shown as brown radar dots. Shoot them; kinetic and explosive weapons break rock fastest.</p>
    <ul><li><b>Grey-brown rocks</b> drop Raw Ore.</li><li><b>Glowing violet rocks</b> drop Void Crystals.</li><li><b>Gold rocks</b> are rare and drop Xeno Relics.</li></ul>
    <p>Fly through the cargo crate to collect it. Some rocks also give parts for the Workshop. The <b>Scavenger</b> skill increases the yield. Sell ore where it's in demand.</p>` },
  { id: 'capital', title: 'Capital ships', html: () => `
    <p><b>Dreadnoughts</b> prowl dangerous systems (threat 4+), usually with escorts. They turn slowly, but six independent turrets track everything around them, and many carry missile racks. Each turret you see on the hull is a real gun: shots leave from the turrets, so the side facing you is the one shooting at you.</p>
    <p>Stay mobile, strip shields with ion or energy weapons, and bring wingmen. Their huge hull makes them hard to disable, but if you manage it you can board and claim one. Destroying one drops a pile of high-quality loot. A ⚠ marker shows where they are.</p>` },
  { id: 'wingmen', title: 'Crew and away teams', html: () => `
    <h4>Life aboard and on expeditions</h4>
    <p>Hire at station bars or talk to friendly travelers. In your cabin, approach a moving crew member or open Crew and choose Talk. Check in again after they earn field XP. Trust and morale improve their damage.</p>
    <p>Assign up to two healthy crew to Away team before landing or boarding. They join you on planets and hostile decks, and stay home on peaceful visits. A wing pilot must leave the wing to deploy. Issue weapons and suits from your pack. Return gear before dismissal.</p>
    <p>Assault increases damage. Medics treat wounds and engineers recharge your shield within eight meters. Scouts mark nearby deposits and caches. Switch between Follow, Hold position and Follow quietly with Q, D-pad left or the Crew tab. Quiet stops team fire. Approach a fallen companion and use one medkit to revive them at 45% health. Dock for full treatment.</p>
    <p>Field XP comes from nearby victories, unopened caches and fully mined deposits. Finished contracts reward the whole healthy crew. Promotions at 30, 85 and 175 XP increase health and damage.</p>
    <h4>Wing pilots</h4>
    <p>Any two crew members can <b>fly as wingmen</b>. Open <b>Crew</b> (<kbd>I</kbd> → Crew) and choose <b>Wing pilot</b>. They launch in their own ships and hold formation beside you. Pilots fly interceptors, gunners and soldiers fly gunships, and everyone else flies fighters.</p>
    <p>Wingmen attack whatever you're fighting, defend you from anything hostile, and keep up through cruise and jumps. Their kills count as yours. If a wingman's ship is destroyed they eject; they're patched up and ready again the next time you dock.</p>` },
  { id: 'workshop', title: 'Workshop & crafting', html: () => `
    <p>At your cabin fabricator, refine two Raw Ore into one part. Fit a survey lens for one part to see gold mineral zones on future landing maps. The lens travels with you between hulls. Once the lens is installed, spend two Void Crystals and four parts at the cabin fabricator to fit Scan II. Filter the survey by ore, crystals or relics without moving your landing marker. A circle can contain several deposits. Hazard warnings stay visible with every filter. Turn one Medical Supplies unit into a medkit or upgrade equipped gear through Rare. Visit a station for higher tiers, salvaging and reforging.</p>
    <p>Every station has a <b>Workshop</b>. It runs on <b>parts</b>, which you get by:</p>
    <ul><li><b>Salvaging</b> gear you don't need. Better and higher-level items give more parts.</li><li>Scuttling boarded ships and derelicts.</li><li>Mining rocks and scanning anomalies.</li></ul>
    <p>Spend parts (and some credits) to:</p>
    <ul><li><b>Upgrade</b> an item one tier: stronger base stats, stronger bonuses, plus one new bonus. Weapons gain special effects at Legendary and Mythic.</li><li><b>Reforge</b> an item to re-roll which bonuses it has and how strong they are.</li></ul>
    <p>Equipped gear can be upgraded and reforged in place. Unequip an item before salvaging it. You can turn a weapon you love into a Mythic.</p>` },
  { id: 'planets', title: 'Planets & exploration', html: () => `
    <p>Fly close to a planet (the prompt tells you how far you have to go) and press <kbd>L</kbd>. A <b>survey map</b> of the landing zone opens, with settlements, pirate camps and ruins marked. Click anywhere on it to choose where to set down, or pick a site from the list, then your ship dives into the atmosphere and you watch it settle onto the pad. Every planet is generated from its seed: terrain, props, outposts, wildlife and loot.</p>
    <p>Wildlife comes in many body plans: four-legged beasts, two-legged raptors, low armoured crawlers (some with a scorpion's stinger), spiders, drifting floaters and winged flyers. All of them bite at close range, so keep your distance. Beasts and crawlers soak up fire, raptors and flyers are fast, and hurting one animal brings the rest of its pack. A pack of three or more is led by a bigger, tougher <b>alpha</b> that is worth more XP and always drops loot. <b>Ruin Guardians</b> are stone golems with a glowing core, and the toughest things on any planet.</p>
    <p>On Oceanic worlds the two trails start at the centre of the survey. Follow single cyan beacons over the dry ridge or double amber beacons across the shorter tidal flats. The shortcut has a timed surge and hunting wildlife. Both routes end at the ore vein beside the basalt arch. If your hold fills up, the remaining ore stays in the vein for your next visit.</p>
    <p>First landings earn discovery XP once per planet. Mined deposits and opened surface containers are recorded in your save, even if you return at another landing pad. Ore and crystal seams recover on the next landing at least ten minutes of game time after depletion. Relic deposits, vaults and other surface caches stay cleared. Partly collected rewards wait for you. Take loose battlefield drops before launching.</p>
    <p>Use the solid part of a boulder as cover. Guards can see and shoot over low edges, and leaves offer no protection.</p>
    <p>Orange circles on the survey mark local hazards. Watch for a distance warning and a countdown on foot. Active fields block shield recovery. Environmental Training reduces damage. Return to the pad for shelter.</p>
    ${table(['Biome', 'Air', 'Local hazard'], BIOMES.map(b => [`<span class="sw" style="background:${hex(b.ground[0])}"></span> ${b.name}`, b.hazard || 'Clear', `<b>${ECOLOGY[b.id].danger}</b> · ${ECOLOGY[b.id].advice}`]))}
    <ul><li><b>Faction settlements</b> have merchants, medics and engineers. Engineers and scientists can teach you a skill point.</li><li><b>Pirate camps</b> are hostile and guard caches.</li><li><b>Alien ruins</b> hold relic vaults guarded by creatures; relics sell for a fortune.</li><li><b>Deposits</b> of ore, void crystals and relics can be extracted into your cargo hold.</li><li><b>Locked caches</b> (red) need the Hacking skill.</li></ul>
    <p>At your ship, press <kbd>B</kbd> to enter the cabin or <kbd>E</kbd> to launch.</p>` },
  { id: 'loot', title: 'Loot & gear', html: () => `
    <p>Gear comes in seven tiers. Higher tiers roll more bonus stats, and Legendary and Mythic weapons also roll special effects.</p>
    ${table(['Tier', 'Power', 'Bonus stats'], TIERS.map(t => [`<b style="color:${t.color}">${t.name}</b>`, `×${t.mult}`, t.affixes]))}
    <p><b>Special effects:</b> ${SPECIALS.map(s => `<b>${s.name}</b> — ${s.label.toLowerCase()}`).join('; ')}.</p>
    <p><b>Ship slots:</b> up to 4 guns (by hull), missiles, shield, engine, reactor, plating. <b>Personal slots:</b> primary, secondary, suit, personal shield, implant.</p>
    <p>Item level follows the system you found it in. Hover any item for a comparison against what you have equipped. <b>Datachips</b> teach a skill rank instantly; <b>medkits</b> heal on foot (<kbd>H</kbd>).</p>` },
  { id: 'skills', title: 'Skills', html: () => `
    <p>You earn a skill point every level (two every fifth level). You can also get them from datachips, station training sims and some planet-side NPCs. ${SKILLS.length} skills across ${SKILL_TREES.length} trees; some need a rank in another skill first.</p>
    ${SKILL_TREES.map(t => `<h4>${t}</h4><ul class="cols">${SKILLS.filter(s => s.tree === t).map(s => `<li><b>${s.name}</b> <span class="muted">(${s.max})</span> — ${s.desc}</li>`).join('')}</ul>`).join('')}` },
  { id: 'factions', title: 'Factions & reputation', html: (g) => `
    <p>Seven factions share the galaxy, each with an ideology, a home species, territory and relations with the others. Factions at war fight on sight — you'll often fly into battles that have nothing to do with you.</p>
    ${table(['Ideology', 'Starting attitude'], IDEOLOGIES.map(i => [i.name, i.baseRep >= 10 ? 'Friendly' : i.baseRep <= -30 ? 'Hostile' : 'Neutral']))}
    <p>Reputation runs from −100 to +100. At <b>−30 or below</b> a faction is hostile. Attacking or destroying a faction's ships costs reputation with them and their allies, and earns a little with their enemies. Completing contracts raises reputation with the faction that posted them. The <b>Factions</b> tab shows where you stand.</p>
    ${g && g.U ? `<p class="muted">This galaxy: ${g.U.factions.map(f => `<span style="color:${hex(f.color)}">${f.name}</span>`).join(', ')}.</p>` : ''}` },
  { id: 'trade', title: 'Trading & economy', html: () => `
    <p>Each system sets its own prices. In the Commodity exchange, goods marked <span class="up">cheap here</span> are worth buying and goods marked <span class="down">in demand</span> are worth selling.</p>
    ${table(['Commodity', 'Base price'], COMMODITIES.map(c => [c.name, `${c.base} cr`]))}
    <p>Cargo space depends on your hull. Freighters carry the most. Mining on planets fills your hold for free. Commerce lowers buy prices and raises sell prices.</p>` },
  { id: 'bases', title: 'Planetary bases', html: () => `
    <h2>Build a field shelter</h2>
    <p>Bring eight Raw Ore. Use the cabin fabricator twice to turn four ore into two parts. Keep the remaining four ore in the hold. After touchdown open <b>Bases</b> with <kbd>N</kbd> or the menu. Choose Preview placement. Arrows move four metres, Rotate turns the amber doorway and Auto finds a nearby site. Build on green. Cancel costs nothing.</p>
    <p>Each planet supports one shelter. Keep 62 m clear of the active pad and central landing area. Move to open ground if the planner cannot find a dry, level site within 120 m.</p>
    <p>Follow the marker inside for protection from ambient exposure. Hostiles can still enter. Use <kbd>E</kbd>, controller B or USE to reach the locker. Each unit of cargo or unequipped item takes one of 12 slots. Max moves what fits. Transfers and construction save immediately in this browser.</p>
    <ul><li><b>Vault</b> · 2 parts and 2 ore expand the locker to 48 slots.</li>
    <li><b>Solar</b> · 3 parts and 2 ore double shield recovery inside.</li>
    <li><b>Drill</b> · After solar, spend 4 parts and 4 ore. Collect one ore per 90 seconds of play, or 60 with an engineer, up to eight. The drill runs while you travel.</li></ul>
    <h2>Grow beds</h2>
    <p>With solar running, 3 parts and 2 ore add six beds. Harvest ❀ plants in the wild and cave blooms below ground to find seeds; every world has three plants of its own and one more in its cavern. Walk up to a bed and press <kbd>E</kbd> to plant, water or harvest.</p>
    <ul><li>Plants take 8 to 30 minutes of play and keep growing while you travel. Watering once takes a quarter off the time left. Posted crew water for you.</li>
    <li><b>Cook</b> a ripe plant for a bonus that lasts 30 minutes, or <b>sell</b> it. You always keep the seed.</li>
    <li><b>Cross</b> two different ripe plants to breed a hybrid. The same pair always gives the same one, and it can be rarer than both parents. Legendary plants only come from crossing.</li></ul>
    <p>Open Bases to find the system. Fly to the planet marked Base and choose <b>Land near my base</b>. Storage stays on that world, even after death. Empty the locker and collect the hopper before dismantling. Only parts are refunded.</p>` },
  { id: 'resupply', title: 'Base crew & resupply', html: () => `
    <p>Hire crew in a bar and leave a healthy member on Ship duty. Inside your shelter press <kbd>N</kbd>, choose Post and select one duty. They keep their berth and gear, and their ship bonus pauses. Talk to them or recall them here.</p>
    <ul><li><b>Dispatcher</b> · Cut flight time from 60 to 30 seconds.</li>
    <li><b>Engineer</b> · A powered drill produces one ore every 60 seconds.</li>
    <li><b>Medic</b> · Recover 2 HP per second in the shelter after three seconds without a hit.</li></ul>
    <p>Build a shelter to unlock <b>Base resupply</b> in friendly contract halls on the same planet. Accept one order, store the requested goods in the base locker, then choose <b>Launch courier</b>. Any posted worker can send it. Standard Restock contracts still draw from the ship’s hold.</p>
    <p>Follow the gold marker back to the issuing hall. Close menus to advance time. Payment consumes the reserved cargo and awards 15 XP to the operator. Bring a scout within 12 metres for a bonus part. Abandon in Missions to free the goods. Resolve the shipment before recalling the operator or dismantling the shelter.</p>` },
  { id: 'routes', title: 'Routes & history', html: () => `
    <p>Inside a staffed shelter, press <kbd>N</kbd> and open <b>Routes</b>. Pick a friendly settlement and an interval of 5, 10 or 20 game minutes. Check the load and choose <b>Start route</b>. One courier serves each base. A manual order goes first.</p>
    <p>The crew use locker goods, then ore from the drill. <b>Stock only</b> spends no credits. To buy shortfalls at 125% of standard price rounded up per unit (100% at Partner), allow 250, 500 or 1,000 credits across all departures. Set allowance replaces the remaining limit. It never refills on its own.</p>
    <p>The courier waits for a full load and enough credits. The roof beacon shows cyan for scheduled, green for flying, amber for blocked and grey for paused. Each run uses 30 seconds with a dispatcher or 60 with another worker. Close menus to advance time. Routes keep working while you travel.</p>
    <p>Pause remotely to stop future departures. A flight already out will finish. End the route between flights. Each arrival pays automatically and grants 3 field XP to the operator.</p>
    <p><b>Delivery history</b> lists the latest 50 runs, handoffs and cancellations. Filter by type or choose History on a route for its planet. Net subtracts supplier spending from payments.</p>` },
  { id: 'standing', title: 'Settlement standing', html: () => `
    <p>Each settlement tracks your work independently. Earn 5 points for a base shipment, 3 for a Restock delivery, 2 for a repair or survey and 1 for an automatic run. Cancellations earn nothing. Faction hostility still closes local services.</p>
    <p>Open <b>Factions</b> to see your progress. Choose <b>Find kiosk</b> on the planet, or use the contract board to locate the star beside the hall entrance. Gold means a reward is ready. Approach the screen and press E, controller B or USE.</p>
    <ul><li><b>Registered · 3 points.</b> Claim 150 credits and 2 parts. Collect a free district shipment for your hold each shift.</li>
    <li><b>Trusted · 8 points.</b> Claim 350 credits and 4 parts. Service your landed ship to restore the hull and reload missiles.</li>
    <li><b>Partner · 16 points.</b> Claim 700 credits, 6 parts and access to Guild gold hull paint and trim. Deliveries pay 10% extra and the route supplier charges standard prices.</li></ul>
    <p>Claim rewards once per tier at the settlement that granted them. Services unlock automatically and reset each ten-minute shift. Make sure your hold has room for the full allotment.</p>` },
  { id: 'contracts', title: 'Contracts', html: () => `
    <ul><li><b>Bounty</b> — a named ship and its escorts spawn when you arrive in the target system. Destroy it.</li><li><b>Recover black box</b> — board a derelict and loot the recorder from its bridge.</li><li><b>Courier run</b> — dock at the named station.</li><li><b>Survey</b> — land on the named planet.</li><li><b>Raid</b> — land on the named planet and defeat the warlord.</li></ul>
    <h4>Local work</h4>
    <p>Look for Settlement beside a planet name. Open the landing survey and pick a friendly square. Follow the cyan route to the Contracts hall, approach the terminal and press E, controller B or USE. Every starting system has a mercantile settlement on its first planet.</p>
    <p>Use Track in Missions to follow a gold objective. Reset the workshop breaker before aligning the relay, scan both marked mineral sites without needing to mine, or bring supplies from your hold. Buy medical supplies and rations at a station. Collect payment at the original hall. Bring a healthy engineer, scout or medic within 12 m of the terminal for a one-part bonus on repairs, surveys or deliveries respectively. Offers refresh every ten minutes of game time. Accepted jobs carry over.</p>
    <h4>War contracts</h4>
    <p>When a station's faction is fighting on a front within 16 ly, its board offers up to two war contracts: <b>take</b> or <b>hold</b> a system by destroying the named enemy's ships there. Progress shows on the contract and in Next up. Finishing one pushes the front hard.</p>
    <p>You can hold five contracts at once. Targets show as gold diamonds on the galaxy map and ◆ markers in-system. Mission boards refresh over time.</p>` },
  { id: 'ships', title: 'Ships & crew', html: () => `
    ${table(['Hull', 'Hull pts', 'Shield', 'Speed', 'Guns', 'Crew', 'Cargo', 'Price'], HULL_CLASSES.map(h => [`<b>${h.name}</b>`, h.hull, h.shield, h.speed, h.slots, h.crew, h.cargo, h.price.toLocaleString()]))}
    <p>Every hull class has its own look. Scouts and interceptors are slim darts, gunships are flying slabs of armour with weapon pods, corvettes and frigates carry a raised bridge and turrets, freighters haul rows of cargo containers, and a Dreadnought is a three-tiered warship with a command tower. In the cockpit view you sit in your ship's own cockpit or on its bridge.</p>
    <p>Buy hulls at station shipyards (your old ship is traded in) or capture them by boarding. Choose Review to compare costs, crew berths, cargo space, gun mounts and inventory before a purchase. Captures show the same capacity check at the airlock. If your crew, cargo or equipment will not fit, the transfer stops. Guns with no mount move to your inventory first. The preview tells you how many captured weapons will fit in the remaining slots.</p>
    <p><b>Stations.</b> A station's shape tells you what it is before you read its name: a <b>Station</b> is a spinning wheel, a <b>Spire</b> a tall needle of stacked decks, a <b>Citadel</b> an armoured fortress with gun bastions, a <b>Dock</b> a shipyard with a hull on the slip, an <b>Exchange</b> a trade hub with cargo on its docking arms, an <b>Outpost</b> a cluster of pressurised cans and solar wings, and a <b>Haven</b> a base dug into an asteroid.</p>
    <p><b>Crew</b> off base duty give passive bonuses that grow with their level: ${NPC_ROLES.map(r => `${r.name.toLowerCase()} → ${r.crew.label}`).join(', ')}. Hire them in station bars or recruit them on planets and aboard friendly ships.</p>` },
  { id: 'controls', title: 'Controls', html: () => `
    <h4>Keyboard & mouse — flying</h4>${table(['Key', 'Action'], [['Mouse', 'Steer (click to capture)'], ['W / S · X · wheel', 'Throttle · all stop · throttle'], ['A / D · Q / E', 'Yaw · roll'], ['Shift · C', 'Boost · cruise'], ['LMB / Space · RMB / F', 'Guns · missile'], ['T · R', 'Cycle targets · target ahead'], ['E · L', 'Dock / board / hail · land'], ['V · M', 'Camera (chase, cockpit, wide) · galaxy map'], ['B', 'Enter cabin when stopped or at landed hatch']])}
    <h4>On foot</h4>${table(['Key', 'Action'], [['WASD · Mouse', 'Move · look'], ['LMB · R · 1/2', 'Fire · reload · swap'], ['Space · Shift', 'Jump · sprint'], ['C · F', 'Sneak · bash or silent takedown'], ['E · H', 'Interact · medkit'], ['Q', 'Team orders'], ['X', 'Call the skimmer'], ['V', 'First / third person']])}
    <h4>Menus</h4><p>I / Tab inventory · K skills · J missions · M map · G guide · Esc / P pause</p>
    <h4>Touch</h4><p>Left thumb steers (flying) or moves (on foot). Right thumb drags for throttle and roll, or to look. Buttons cover fire, missiles, boost, use, target and cruise, or jump, reload, swap, heal, sprint, sneak and bash. CABIN, VIEW, MAP, GEAR and MENU are top right.</p>
    <h4>Gamepad</h4><p>Sticks fly / move and look · RT fire · LT missile · RB boost / bash · LB sneak · A interact (flying) / jump (on foot) · B target ahead (flying) / interact (on foot) · Y target / swap · X reload · L3 cruise / sprint · R3 camera · D-pad up cabin · D-pad down medkit · D-pad left orders · Back inventory · Start pause.</p><p>In menus, the D-pad or left stick moves the highlight, A selects, B goes back and LB / RB switch tabs. On the galaxy map the D-pad picks stars, the triggers zoom and A engages the jump drive.</p>` },
  { id: 'graphics', title: 'Graphics & performance', html: (g) => `
    <p>Starward picks a quality preset for your device and then watches the frame rate. When frames drop it lowers render resolution first, and drops a preset only if that isn't enough.</p>
    <p>Change it under <b>Pause → Graphics</b>: Auto, Low, Medium or High, plus glow (bloom) and an FPS counter with draw, triangle and texture counts. Texture and terrain detail apply the next time you enter a system or land.</p>
    <p>Listen for footsteps and the guard calling for backup. A rising whine ends in a tick when the commander locks aim. Dodge or interrupt the shot. In the cockpit, a lower chime warns of low energy and a higher one warns of low shields.</p>
    <p>Under <b>Sound</b>, turn down <b>Ambience &amp; engines</b> to hear combat and footsteps more clearly. This also lowers distant wildlife. Adjust <b>Voices &amp; computer</b> separately for speech. Adjust <b>Alien vocal effects</b> to change the resonance of alien speech without muting dialogue. The sound effects volume applies to all three groups. Music has its own volume.</p>
    ${g ? `<p class="muted">Running now: ${['Low', 'Medium', 'High'][g.tier]} at ${Math.round(g.renderer.getPixelRatio() * 100) / 100}× resolution.</p>` : ''}
    <p>Progress saves automatically in this browser. Clearing site data erases it.</p>` },
  { id: 'about', title: 'About', html: (g) => aboutHTML(g) },
];

export function aboutHTML(g) {
  const seed = g && g.U ? g.U.seed : null;
  return `<div class="about">
    <div class="ab-logo">STARWARD</div><div class="muted">Version ${VERSION} · an open sandbox among procedural stars</div>
    <p>Starward is a three.js space sandbox RPG: fly and fight, land on planets, board and capture ships, trade, join or betray factions, and build a captain over time. Every galaxy, faction, species, planet, NPC, ship and weapon is generated from a seed${seed ? `. Yours is <b class="gold">${String(seed).replace(/[<>&"]/g, '')}</b>. Share it so friends can explore the same galaxy.` : '.'}</p>
    <h3>Made by ${a(LINKS.project, 'Jeremy Anderson Tech')}</h3>
    <p>Jeremy Anderson is a software architect and WordPress engineer in Shrewsbury, Massachusetts. He builds websites, plugins, web apps and browser games like this one. The ${a(LINKS.project, 'Starward page on jeremyanderson.tech')} has the story of how it is built and what is new.</p>
    <div class="links">
      ${a(LINKS.project, '<b>Starward on jeremyanderson.tech</b><small>How it is built and what is new</small>')}
      ${a(LINKS.site, '<b>More from Jeremy Anderson Tech</b><small>Website, projects and more games</small>')}
      ${a(LINKS.book, '<b>Book a call</b><small>Want something like this built?</small>')}
      ${a(LINKS.play, '<b>Play Starward</b><small>cptnope.github.io/Starward</small>')}
      ${a(LINKS.itch, '<b>Starward on itch.io</b><small>Play, rate or donate</small>')}
      ${a(LINKS.devlog, '<b>Devlog</b><small>Every update, explained</small>')}
      ${a(LINKS.repo, '<b>Source code</b><small>github.com/CptNope/Starward</small>')}
      ${a(LINKS.issues, '<b>Report a bug</b><small>Open a GitHub issue</small>')}
      ${a(LINKS.docs, '<b>Player guide</b><small>The full guide on GitHub</small>')}
    </div>
    <p class="muted small">Built with ${a(LINKS.three, 'three.js')}. Original soundtrack made with Suno. Code released under the MIT License. No ads or analytics; saves stay in your browser.</p>
  </div>`;
}

export function guideHTML(g, id) {
  const sec = GUIDE.find(s => s.id === id) || GUIDE[0];
  return `<div class="guide"><nav class="gnav">${GUIDE.map(s => `<button data-a="guide" data-v="${s.id}" class="${s.id === sec.id ? 'on' : ''}">${s.title}</button>`).join('')}</nav><article class="gbody"><h2>${sec.title}</h2>${sec.html(g)}</article></div>`;
}
