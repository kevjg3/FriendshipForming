/*
 * The word bank of interests nobody can start (checked by `isBlockedInterest` in src/lib/interests.ts).
 * Capitals, accents, punctuation and a final "s" do not matter, so list each word once, in the singular.
 * Only whole words match: blocking "ass" never blocks "Classical music".
 * This file contains offensive words, because it has to name them.
 */

/** Never allowed, even as part of a longer name ("Amateur porn"). */
export const BLOCKED_ANYWHERE: readonly string[] = [
  // Sexual
  'porn', 'porno', 'pornography', 'pornographic', 'pornstar', 'hentai', 'nsfw', 'onlyfans', 'xxx', 'sexting', 'sending nudes', 'nude pic', 'dick pic',
  'casual sex', 'group sex', 'anal sex', 'oral sex', 'phone sex', 'having sex', 'sex chat', 'sex party', 'sex parties', 'sex tape', 'sex toy',
  'sex video', 'sex story', 'sex stories',
  'blowjob', 'blow job', 'handjob', 'hand job', 'cumshot', 'masturbation', 'masturbating', 'orgy', 'orgies', 'threesome', 'hookup',
  'strip club', 'stripper', 'prostitute', 'prostitution', 'brothel', 'escort service', 'bdsm', 'fetish', 'milf',
  // Sexual abuse
  'child abuse material', 'pedo', 'pedophile', 'pedophilia', 'paedophile', 'paedophilia', 'incest', 'bestiality', 'zoophilia',
  'raping', 'rapist', 'rape fantasy', 'molester', 'molesting',
  // Swearing
  'fuck', 'fucking', 'fucked', 'fucker', 'motherfucker', 'motherfucking', 'shit', 'shitty', 'bullshit', 'bitch', 'bitches',
  'asshole', 'dumbass', 'dickhead', 'cunt', 'whore', 'slut', 'twat', 'wanker', 'boob', 'titties',
  // Slurs and hate
  'nigger', 'nigga', 'faggot', 'fag', 'tranny', 'trannies', 'retard', 'retarded', 'kike', 'spic', 'chink', 'gook', 'wetback',
  'beaner', 'raghead', 'towelhead', 'nazi', 'neonazi', 'hitler', 'kkk', 'ku klux klan', 'white power', 'white supremacist',
  // Drugs
  'cocaine', 'heroin', 'meth', 'methamphetamine', 'fentanyl', 'lsd', 'mdma', 'ketamine', 'drug dealing', 'drug dealer',
  'doing drugs', 'hard drug', 'smoking weed',
  // Violence
  'school shooting', 'mass shooting', 'bomb making', 'making bombs', 'kill people', 'killing people', 'killing animals',
  'kill yourself', 'kys', 'dog fighting', 'dogfighting', 'cock fighting', 'cockfighting', 'snuff film',
]

/** Not allowed as the whole name, but fine inside a longer one: "Murder", but not "Murder mysteries". */
export const BLOCKED_ALONE: readonly string[] = [
  // Sexual
  'sex', 'nude', 'nudity', 'naked', 'hooker', 'escort', 'cum', 'rape', 'one night stand',
  // Swearing
  'ass', 'arse', 'bastard', 'cock', 'dick', 'pussy', 'pussies', 'tit',
  // Slurs and hate
  'coon', 'dyke', 'racism', 'racist', 'sexism', 'sexist', 'homophobia', 'transphobia', 'antisemitism', 'genocide',
  'white supremacy', 'holocaust denial', 'ethnic cleansing',
  // Drugs
  'drug', 'weed', 'marijuana', 'cannabis', 'crack', 'getting high',
  // Violence
  'murder', 'kill', 'killing', 'suicide', 'self harm', 'torture', 'gore', 'violence', 'abuse', 'animal abuse', 'animal cruelty',
  'terrorism', 'terrorist', 'stalking',
]
