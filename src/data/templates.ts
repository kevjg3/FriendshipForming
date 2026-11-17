/** Activity ideas used by the rule-based plan suggestions (lib/suggest.ts). */
export interface PlanTemplate {
  id: string
  title: string
  place: string
  neighborhood: string
  interestIds: string[]
  durationMin: number
}

export const PLAN_TEMPLATES: PlanTemplate[] = [
  { id: 't-browse', title: 'Browse the shelves', place: 'Corner Books', neighborhood: 'Rittenhouse', interestIds: ['indie-bookstores', 'used-rare'], durationMin: 60 },
  { id: 't-stacks', title: 'Get lost in the back stacks', place: 'Paper Lantern Books', neighborhood: 'Fishtown', interestIds: ['indie-bookstores', 'used-rare'], durationMin: 60 },
  { id: 't-staff', title: 'Trade staff picks', place: 'Headhouse Books', neighborhood: 'Queen Village', interestIds: ['indie-bookstores', 'staff-picks'], durationMin: 45 },
  { id: 't-bookclub', title: 'Sit in on book club', place: 'Reading Room on Baltimore', neighborhood: 'West Philly', interestIds: ['book-clubs'], durationMin: 90 },
  { id: 't-openmic', title: 'Open mic night', place: 'Second Story Books', neighborhood: 'Old City', interestIds: ['poetry-zines', 'open-mics'], durationMin: 90 },
  { id: 't-newreads', title: 'Coffee & new reads', place: 'Juniper Coffee', neighborhood: 'Rittenhouse', interestIds: ['pour-over', 'indie-bookstores'], durationMin: 60 },
  { id: 't-flight', title: 'Pour-over tasting flight', place: 'Slow Pour', neighborhood: 'Northern Liberties', interestIds: ['pour-over', 'light-roasts', 'single-origin'], durationMin: 45 },
  { id: 't-cowork', title: 'Co-work morning', place: 'Lantern Café', neighborhood: 'Fishtown', interestIds: ['work-cafes', 'quiet-corners'], durationMin: 120 },
  { id: 't-late', title: 'Late espresso', place: 'Night Owl Espresso', neighborhood: 'Fishtown', interestIds: ['espresso-bars', 'late-hours'], durationMin: 45 },
  { id: 't-cortado', title: 'Standing cortados', place: 'Standing Room Espresso', neighborhood: 'Northern Liberties', interestIds: ['espresso-bars', 'cortados'], durationMin: 30 },
  { id: 't-sunset', title: 'Sunset dinner', place: 'Dockside Terrace', neighborhood: 'Queen Village', interestIds: ['patio-dining', 'sunset-tables'], durationMin: 90 },
  { id: 't-byob', title: 'Long-table BYOB dinner', place: 'Terrace on Baltimore', neighborhood: 'West Philly', interestIds: ['patio-dining', 'byob'], durationMin: 120 },
  { id: 't-market', title: 'Graze the night market', place: 'South 9th Night Market', neighborhood: 'Passyunk', interestIds: ['night-markets', 'street-tacos', 'dessert-stalls'], durationMin: 90 },
  { id: 't-noodles', title: 'Noodle night', place: 'Noodle Alley', neighborhood: 'Chinatown', interestIds: ['noodles-dumplings', 'hand-pulled', 'soup-dumplings'], durationMin: 60 },
  { id: 't-crates', title: 'Dig through the crates', place: 'Groove Supply Records', neighborhood: 'Fishtown', interestIds: ['vinyl', 'dollar-bins', 'soul-70s'], durationMin: 60 },
  { id: 't-sideb', title: 'Records & espresso', place: 'Side B Listening Bar', neighborhood: 'Northern Liberties', interestIds: ['vinyl', 'espresso-bars'], durationMin: 90 },
  { id: 't-lateset', title: 'Catch the late set', place: 'Blue Note Cellar', neighborhood: 'Old City', interestIds: ['live-jazz', 'late-sets', 'jam-sessions'], durationMin: 120 },
  { id: 't-dinnerset', title: 'Dinner, then the 9pm set', place: 'Elfreth Courtyard', neighborhood: 'Old City', interestIds: ['live-jazz', 'patio-dining'], durationMin: 120 },
  { id: 't-basement', title: 'Basement show', place: 'The Boiler Room', neighborhood: 'Kensington', interestIds: ['house-shows', 'diy-venues'], durationMin: 120 },
  { id: 't-frontroom', title: 'Living-room set', place: 'The Front Room', neighborhood: 'Fishtown', interestIds: ['house-shows', 'indie-folk'], durationMin: 90 },
  { id: 't-studios', title: 'Tour the open studios', place: 'Third Floor Studios', neighborhood: 'Old City', interestIds: ['open-studios', 'printmaking'], durationMin: 60 },
  { id: 't-pot', title: 'Throw a pot together', place: 'Kiln & Co. Studio', neighborhood: 'Kensington', interestIds: ['open-studios', 'ceramics'], durationMin: 90 },
  { id: 't-firstfriday', title: 'First Friday gallery loop', place: 'Half Light Gallery', neighborhood: 'Old City', interestIds: ['galleries', 'first-fridays'], durationMin: 90 },
  { id: 't-museum', title: 'Sketch at the museum', place: 'Parkway Art Museum', neighborhood: 'Fairmount', interestIds: ['galleries', 'photography'], durationMin: 90 },
  { id: 't-flatwhite', title: 'Flat whites before the gallery', place: 'Juniper Coffee', neighborhood: 'Rittenhouse', interestIds: ['espresso-bars', 'galleries'], durationMin: 45 },
  { id: 't-muralwalk', title: 'Mural walk', place: 'Mural Mile', neighborhood: 'West Philly', interestIds: ['murals', 'mural-walks', 'sticker-art'], durationMin: 60 },
  { id: 't-zines', title: 'Zines & cortados', place: 'Paper Lantern Books', neighborhood: 'Fishtown', interestIds: ['poetry-zines', 'riso-zines', 'espresso-bars'], durationMin: 60 },
]
