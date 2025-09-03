import fs from 'fs';
import Typo from "typo-js";import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { EmbedBuilder } from 'discord.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

const ifdex = JSON.parse(fs.readFileSync('./data/ifdex.json', 'utf8'));
const dic = new Typo("names", null,  null, {dictionaryPath: __dirname+"/data"});

// Contains all pokemon names, including ones not present in Infinite Fusion.
// Used for nicer error messages.
// https://www.dragonflycave.com/resources/pokemon-list-generator
// "%[name|lower]%",
const superset = JSON.parse(fs.readFileSync('./data/names/superset.json', 'utf8'));

export const randomElement = function(array) {
  return array[Math.floor(Math.random() * array.length)]
}

function isInteger(value) {
  return /^\d+$/.test(value);
}

function toTitleCase(str) {
  return str.replace(
    /\w\S*/g,
    text => text.charAt(0).toUpperCase() + text.substring(1).toLowerCase()
  );
}

function bulbify(string) {
  return `[${string}](<https://bulbapedia.bulbagarden.net/wiki/${string}>)`
}

async function isImage(url){
     
  const res = await fetch(url);
  const buff = await res.blob();
 
  return buff.type.startsWith('image/')

}

const move_banlist = new Set(
  [ "BATONPASS"
  , "ASSIST"
  , "BELLYDRUM"
  , "GEOMANCY"
  , "DOUBLEIRONBASH" // seemingly not present but watch out
  , "BOOMBURST"
  , "ELECTRIFY"
  , "ACUPRESSURE"
  , "DOUBLETEAM"
  , "MINIMIZE"
  , "GUILLOTINE"
  , "FISSURE"
  , "HORNDRILL"
  , "SHEERCOLD"
  , "SPORE"
  , "DARKVOID"
  , "DIRECLAW"
  , "GRASSWHISTLE"
  , "HYPNOSIS"
  , "LOVELYKISS"
  , "RELICSONG"
  , "SING"
  , "SLEEPPOWDER"
  , "YAWN"
  , "" // empty string to strip trailing item
  ]
);

const ability_banlist = new Set(
  [ "ARENATRAP"
  , "SHADOWTAG"
  , "SPEEDBOOST"
  , "DISGUISE"
  , "IMPOSTER"
  , "HUGEPOWER"
  , "WONDERGUARD"
  , "DRIZZLE"
  , "DROUGHT"
  , "SANDRUSH"
  , "" // empty string to strip trailing item
  ]
)

// Weigh towards HP/SPDEF/SPATK of first parent and ATK/DEF/SPD of second parent
function makeFusionStats(momStats, dadStats) {
  return momStats.map((s,i) => Math.floor([0,3,4].includes(i) ? (s*2/3) + (dadStats[i]/3) : (dadStats[i]*2/3) + (s/3)));
}

export async function makeFusion(momId, dadId) {
  const mommy = JSON.parse(fs.readFileSync(`./data/${momId}.json`, 'utf8'));
  const daddy = JSON.parse(fs.readFileSync(`./data/${dadId}.json`, 'utf8'));

  // here we pick the combination of parents with the better stat total (via recursion)
  console.log(mommy.stats); console.log(daddy.stats);
  const momdad = makeFusionStats(mommy.stats, daddy.stats);
  const dadmom = makeFusionStats(daddy.stats, mommy.stats);
  if (dadmom.reduce((a,b) => a+b, 0) > momdad.reduce((a,b) => a+b, 0)) return makeFusion(dadId, momId); // t4t love is love

  const mompool = new Set(mommy.moves);
  const dadpool = new Set(daddy.moves);
  const babypool = mompool.intersection(dadpool); // start with moves included in both pools
  const inheritChance = 0.3 - (babypool.size/70); // with more guaranteed inheritance, less chance to inherit other moves
  mompool.symmetricDifference(dadpool) // iterate through moves only present in one pool
    .forEach(move => {
      if (Math.random() < inheritChance) babypool.add(move);
    });

  console.log(momId, dadId);

  let imgUrl = `https://ifd-spaces.sfo2.cdn.digitaloceanspaces.com/custom/${momId}.${dadId}.png`;
  if (!(await isImage(imgUrl))) imgUrl = `https://ifd-spaces.sfo2.cdn.digitaloceanspaces.com/generated/${momId}.${dadId}.png`;

  return {
    name: `${mommy.name} x ${daddy.name}`
  , url: `https://infinitefusiondex.com/details/${momId}.${dadId}/`
  , imgUrl: imgUrl
  , abilities: Array.from(new Set(mommy.abilities.concat(daddy.abilities)).difference(ability_banlist))
  , pool: Array.from(babypool.difference(move_banlist))
  , stats: momdad
  , momId: momId
  , dadId: dadId
  };
}

// returns either an error message string or an array of embeds
export async function rosterToCandidates(args) {
  const bachelors = [];
  for (let i=0; i<args.length; i++) {
    let arg = args[i];
    if (isInteger(arg)) {
      arg = parseInt(arg);
      if (arg <= 0) return "It looks like you gave me a Pokedex ID of 0 or less. But I'm wise to your tricks.";
      if (arg > 501) return `${arg} is a higher IF Pokedex ID than any Pokemon I know. (You can check IDs at https://infinitefusiondex.com)`;
    } else {
      arg = toTitleCase(arg);
      if (arg == "Nidoran") return "Please specify **Nidoran M** (#32) or **Nidoran F** (#29).";
      if (arg == "Oricorio") return "Please specify **Oricorio Baile** (#430), **Pom-pom** (#431), **Pa'u** (#432) or **Sensu** (#433).";
      if (arg == "Lycanroc") return "Please specify **Lycanroc Midday** (#464) or **Lycanroc Midnight** (#465).";
      if (arg == "Meloetta") return "Please specify **Meloetta Aria** (#466) or **Meloetta Pirouette** (#467).";
      if (arg == "Minior") return "Please specify **Minior Meteor** (#498) or **Minior Core** (#499).";
      const index = ifdex[arg];
      if (!index) {
        if (superset.includes(arg.toLowerCase())) {
          return `**${arg}** isn't a legal Pokemon in Infinite Fusion (yet). Check https://infinitefusiondex.com`
        }
        let suggestions = dic.suggest(arg);
        suggestions = (suggestions && suggestions.length > 0) ? `Maybe you meant **${suggestions[0]}**?  ` : "";
        return `I couldn't find a Pokemon named **${arg}**. (${suggestions}Check https://infinitefusiondex.com)`
      }
      arg = index;
    }
    bachelors.push(arg);
  }

  let candidates = [];
  const numCandidates = bachelors.length > 2 ? 3 : 1;
  for (let i=0; i<numCandidates; i++) {
    let momId = randomElement(bachelors);
    let dadId = randomElement(bachelors);
    // prevent self-fusion (and repeat fusions if possible)
    // very cursed code
    while (momId == dadId || (bachelors.length > 2 && candidates.some(c =>
      (momId == c.momId || momId == c.dadId) && (dadId == c.momId || dadId == c.dadId)
    ))) {
      dadId = randomElement(bachelors);
      momId = randomElement(bachelors);
    } 
    candidates.push(await makeFusion(momId, dadId));
  }

  return candidates.map(c => {

    const embed = new EmbedBuilder()
      .setColor(0x0099FF)
      .setTitle(c.name)
      .setURL(c.url)
      .setImage(c.imgUrl)
      .addFields(
        {name: 'Legal Abilities', value: c.abilities.join(', ')},
        {name: 'Generated Moves', value: c.pool.join(', ')},
        {name: 'HP', value: String(c.stats[0]), inline: true},
        {name: 'ATK', value: String(c.stats[1]), inline: true},
        {name: 'DEF', value: String(c.stats[2]), inline: true},
        {name: 'Sp. Atk', value: String(c.stats[3]), inline: true},
        {name: 'Sp. Def', value: String(c.stats[4]), inline: true},
        {name: 'SPD', value: String(c.stats[5]), inline: true},
      )
    return embed;

    /*
    let string = `# [${c.name}](<${c.url}>)\n`;
    string += '**Legal abilities:**\n';
    string += c.abilities.join(', ') + '\n';
    string += '\n**Generated movelist:**\n';
    string += c.pool.join(', ') + '\n';
    string += `\n${c.imgUrl}`;
    return string;
    */
  });
}