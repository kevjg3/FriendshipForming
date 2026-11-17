type SeedMoment = [
  id: string, ownerId: string, photo: string, caption: string, place: string,
  neighborhood: string, interestIds: string[], activity: string, hoursAgo: number,
]

const DAY = 24

/** Seeded moments: fixed Unsplash photo ids matched to each caption. */
export const SEED_MOMENTS: SeedMoment[] = [
  // Maya (the default demo user): these are the moments she can reply with.
  ['maya-reading', 'maya', '1544716278-ca5e3f4abd8c', 'Afternoon read, flat white, zero plans. Found this one at a tiny used shop.', 'Lark & Ladder Café', 'Graduate Hospital', ['indie-bookstores', 'work-cafes'], 'Read together over coffee', 5],
  ['maya-pour', 'maya', '1442512595331-e89e73853f31', 'Finally nailed the slow pour. Light roast, worth the wait.', 'Slow Pour', 'Northern Liberties', ['pour-over', 'light-roasts'], 'Pour-over tasting', 30],
  ['maya-sunday', 'maya', '1506880018603-83d5b814b5a6', 'Sunday pages in the square. The book club pick is winning me over.', 'Rittenhouse Square', 'Rittenhouse', ['book-clubs'], 'Read in the park', 54],
  ['maya-window', 'maya', '1445116572660-236099ec97a0', 'New favorite window seat for getting things done.', 'Lark & Ladder Café', 'Graduate Hospital', ['work-cafes', 'quiet-corners'], 'Co-work at the café', 78],
  ['maya-ceramics', 'maya', '1610701596007-11502861dcfa', 'Tried a ceramics drop-in. Mine is the lopsided one.', 'Kiln & Co. Studio', 'Kensington', ['open-studios', 'ceramics'], 'Ceramics drop-in', 130],
  ['maya-gallery', 'maya', '1518998053901-5348d3961a04', 'First Friday wander. This room was so quiet I could hear my shoes.', 'Half Light Gallery', 'Old City', ['galleries', 'first-fridays'], 'Gallery hop', 9 * DAY],

  ['alex-corner', 'alex', '1533327325824-76bc4e62d560', 'A quiet corner in the city. Could stay here all afternoon.', 'Corner Books', 'Rittenhouse', ['indie-bookstores', 'used-rare'], 'Browse the shelves', 2],
  ['alex-juniper', 'alex', '1509042239860-f550ce710b93', "Juniper's pour-over bar. Been wanting to bring a new book here.", 'Juniper Coffee', 'Rittenhouse', ['pour-over', 'books'], 'Coffee & new reads', 26],
  ['alex-vinyl', 'alex', '1496293455970-f8581aae0e3b', 'Sunday rotation. Found this pressing in the dollar bin.', 'Groove Supply Records', 'Fishtown', ['vinyl', 'dollar-bins'], 'Dollar-bin dig', 50],
  ['alex-staff', 'alex', '1513475382585-d06e58bcb0e0', 'The staff picks shelf never misses.', 'Corner Books', 'Rittenhouse', ['indie-bookstores', 'staff-picks'], 'Raid the staff picks', 100],

  ['taylor-crates', 'taylor', '1542208998-f6dbbb27a72f', 'Two hours in the crates, one perfect find.', 'Groove Supply Records', 'Fishtown', ['vinyl', 'soul-70s'], 'Dig through the crates', 4],
  ['taylor-livingroom', 'taylor', '1511379938547-c1f69419868d', 'Living room set tonight. Bring a cushion.', 'The Front Room', 'Fishtown', ['house-shows', 'indie-folk'], 'Catch a living-room set', 28],
  ['taylor-nightowl', 'taylor', '1453614512568-c4024d13c247', 'Night Owl pulls shots until ten. Dangerous knowledge.', 'Night Owl Espresso', 'Fishtown', ['espresso-bars', 'late-hours'], 'Late espresso', 60],
  ['taylor-market', 'taylor', '1552912470-ee2e96439539', 'Night market season is back, and there is a brass band this year.', 'South 9th Night Market', 'Passyunk', ['night-markets', 'music'], 'Graze the night market', 96],

  ['nia-studio', 'nia', '1456086272160-b28b0645b729', 'Open studio day. Come see the mess before it becomes a show.', 'Third Floor Studios', 'Old City', ['open-studios'], 'Tour the open studios', 7],
  ['nia-grant', 'nia', '1499750310107-5fef28a66643', 'Grant-writing fuel before studio hours.', 'Common Table Café', 'Old City', ['work-cafes', 'open-studios'], 'Work session & coffee', 40],
  ['nia-openmic', 'nia', '1455390582262-044cdead277a', "Drafting something for Thursday's open mic.", 'Second Story Books', 'Old City', ['poetry-zines', 'open-mics'], 'Go to the open mic', 72],
  ['nia-firstfriday', 'nia', '1572947650440-e8a97ef053b2', 'First Friday crowd thinning out. Best time to actually look.', 'Half Light Gallery', 'Old City', ['galleries', 'first-fridays'], 'Gallery hop', 8 * DAY],

  ['jordan-ramen', 'jordan', '1569718212165-3a8278d5f624', 'Broth that fixes a whole week.', 'Noodle Alley', 'Chinatown', ['noodles-dumplings'], 'Slurp noodles', 6],
  ['jordan-lateset', 'jordan', '1511192336575-5a79af67a629', "Late set at the Cellar. Didn't get home till one.", 'Blue Note Cellar', 'Old City', ['live-jazz', 'late-sets'], 'Catch the late set', 32],
  ['jordan-tacos', 'jordan', '1565299585323-38d6b0865b47', 'Three tacos, zero regrets.', 'South 9th Night Market', 'Passyunk', ['night-markets', 'street-tacos'], 'Taco crawl', 80],

  ['priya-bookclub', 'priya', '1543269865-cbf427effbad', 'Book club ran an hour over arguing about the ending.', 'Reading Room on Baltimore', 'West Philly', ['book-clubs', 'translated-fiction'], 'Sit in on book club', 10],
  ['priya-longtable', 'priya', '1528605248644-14dd04022da1', 'Long table, borrowed chairs, everyone brought something.', 'Terrace on Baltimore', 'West Philly', ['patio-dining', 'byob'], 'Patio dinner', 36],
  ['priya-mural', 'priya', '1547891654-e66ed7ebb968', 'Walked past this one for a year before really looking.', 'Mural Mile', 'West Philly', ['murals', 'mural-walks'], 'Mural walk', 90],
  ['priya-stack', 'priya', '1497633762265-9d179a990aa6', "This month's stack and a cold brew. Send recommendations.", 'Reading Room on Baltimore', 'West Philly', ['book-clubs', 'work-cafes'], 'Swap book recommendations', 120],

  ['sam-cupping', 'sam', '1498804103079-a6351b050096', 'Cupping night: six origins, one clear winner.', 'Slow Pour', 'Northern Liberties', ['pour-over', 'single-origin'], 'Coffee tasting flight', 12],
  ['sam-print', 'sam', '1452860606245-08befc0ff44b', 'Carving a new block for the weekend print run.', 'Press Room Print Studio', 'Northern Liberties', ['open-studios', 'printmaking'], 'Try a print workshop', 44],
  ['sam-cortado', 'sam', '1506619216599-9d16d0903dfd', 'Cortado. Standing. Four minutes of peace.', 'Standing Room Espresso', 'Northern Liberties', ['espresso-bars', 'cortados'], 'Quick cortado', 100],

  ['leo-sunset', 'leo', '1559339352-11d035aa65de', 'Golden hour table. Worth the wait.', 'Dockside Terrace', 'Queen Village', ['patio-dining', 'sunset-tables'], 'Sunset dinner', 14],
  ['leo-noodles', 'leo', '1585032226651-759b368d7246', 'Hand-pulled, extra chili oil.', 'Noodle Alley', 'Chinatown', ['noodles-dumplings', 'hand-pulled'], 'Noodle night', 52],
  ['leo-jam', 'leo', '1415201364774-f6f0bb35f28f', 'Sunday jam session. Anyone can sit in.', 'Blue Note Cellar', 'Old City', ['live-jazz', 'jam-sessions'], 'Sit in on the jam', 76],
  ['leo-brunch', 'leo', '1533920379810-6bedac961555', 'Slow brunch, bottomless french press.', 'Sunny Side Kitchen', 'South Philly', ['patio-dining', 'coffee'], 'Slow brunch', 140],

  ['zoe-room', 'zoe', '1554907984-15263bfd63bd', 'Room 204 is my reset button.', 'Parkway Art Museum', 'Fairmount', ['galleries'], 'Museum afternoon', 16],
  ['zoe-stickers', 'zoe', '1583225214464-9296029427aa', "Every sticker is someone saying 'I was here.'", 'Spring Garden Underpass', 'Fairmount', ['murals', 'sticker-art'], 'Street art walk', 48],
  ['zoe-zine', 'zoe', '1543002588-bfa74002ed7e', 'New riso zine from the fair. The ink still smells.', 'Paper Lantern Books', 'Fishtown', ['riso-zines', 'printmaking'], 'Browse the zine wall', 84],
  ['zoe-basement', 'zoe', '1498038432885-c6f3f1b912ee', 'Basement show. Ears still ringing.', 'The Boiler Room', 'Kensington', ['house-shows', 'diy-venues'], 'Basement show', 150],

  ['omar-skewers', 'omar', '1555939594-58d7cb561ad1', "Split everything. That's the rule.", 'South 9th Night Market', 'Passyunk', ['night-markets'], 'Share plates at the market', 18],
  ['omar-sidewalk', 'omar', '1559925393-8be0ec4767c8', 'Corner table, laptop closed for once.', 'Passyunk Square Café', 'Passyunk', ['work-cafes', 'patio-dining'], 'Sidewalk coffee', 58],
  ['omar-donuts', 'omar', '1551024601-bec78aea704b', 'Dessert stall detour. Sprinkles are a personality.', 'South 9th Night Market', 'Passyunk', ['night-markets', 'dessert-stalls'], 'Dessert stall crawl', 110],

  ['hana-mood', 'hana', '1526243741027-444d633d7365', "They shelve by mood here. I went straight to 'rainy'.", 'Headhouse Books', 'Queen Village', ['indie-bookstores', 'staff-picks'], 'Browse by mood', 3],
  ['hana-wheel', 'hana', '1493106641515-6b5631de4bb9', 'Three collapsed bowls later, a keeper.', 'Kiln & Co. Studio', 'Kensington', ['open-studios', 'ceramics'], 'Throw a pot', 46],
  ['hana-tea', 'hana', '1474366521946-c3d4b507abf2', 'Tea, rain, chapter eleven.', 'Headhouse Books Café', 'Queen Village', ['book-clubs', 'work-cafes'], 'Read at the café', 92],

  ['diego-bins', 'diego', '1461360228754-6e81c478b882', 'Dollar bins are a treasure hunt with dust.', 'Groove Supply Records', 'Fishtown', ['vinyl', 'dollar-bins'], 'Dollar-bin dig', 20],
  ['diego-wall', 'diego', '1525909002-1b05e0c869d8', 'Wall day. Four colors down, two to go.', 'Front Street Mural Project', 'Kensington', ['murals'], 'See the new mural', 64],
  ['diego-soundcheck', 'diego', '1514320291840-2e0a9bf2a9ae', 'Soundcheck at the Boiler Room. Doors at eight.', 'The Boiler Room', 'Kensington', ['house-shows', 'diy-venues'], 'DIY show night', 115],

  ['ruth-office', 'ruth', '1554118811-1e0d58224f24', 'My Tuesday office, one flight up from the bookshop.', 'Lantern Café', 'Fishtown', ['work-cafes', 'indie-bookstores'], 'Co-work morning', 22],
  ['ruth-stacks', 'ruth', '1481627834876-b7833e8f5570', 'Got lost in the back stacks again.', 'Paper Lantern Books', 'Fishtown', ['indie-bookstores', 'used-rare'], 'Get lost in the stacks', 62],
  ['ruth-planning', 'ruth', '1522202176988-66273c2fd55f', 'Book club planning, allegedly.', 'Lantern Café', 'Fishtown', ['book-clubs', 'work-cafes'], 'Plan the next book', 125],

  ['kai-trio', 'kai', '1520523839897-bd0b52f945a0', 'Thursday trio. The pianist never looks down.', 'Blue Note Cellar', 'Old City', ['live-jazz'], 'Trio night', 24],
  ['kai-courtyard', 'kai', '1600093463592-8e36ae95ef56', 'Courtyard table, second glass, no rush.', 'Elfreth Courtyard', 'Old City', ['patio-dining', 'sunset-tables'], 'Courtyard dinner', 66],
  ['kai-dinner-set', 'kai', '1481833761820-0509d3217039', "Dinner first, then the nine o'clock set.", 'Elfreth Courtyard', 'Old City', ['live-jazz', 'patio-dining'], 'Dinner, then the 9pm set', 135],

  ['ines-portrait', 'ines', '1545989253-02cc26577f88', 'Stood here for ten minutes. The portrait stared back.', 'Parkway Art Museum', 'Fairmount', ['galleries'], 'Sketch at the museum', 27],
  ['ines-dumplings', 'ines', '1563245372-f21724e3856d', 'Soup dumplings: bite, sip, repeat.', 'Noodle Alley', 'Chinatown', ['noodles-dumplings', 'soup-dumplings'], 'Dumpling run', 70],
  ['ines-flatwhite', 'ines', '1495774856032-8b90bbb32b32', 'Gallery day needs a proper flat white first.', 'Juniper Coffee', 'Rittenhouse', ['espresso-bars', 'galleries'], 'Flat whites before the gallery', 105],

  ['ben-openmic', 'ben', '1485579149621-3123dd979885', 'Signed up for the open mic. Second on the list. Help.', 'Second Story Books', 'Old City', ['open-mics', 'music'], 'Open mic night', 8],
  ['ben-porch', 'ben', '1471478331149-c72f17e33c73', 'Porch session before the rain.', 'Porch on Pine', 'University City', ['house-shows', 'indie-folk'], 'Porch session', 56],
  ['ben-notebook', 'ben', '1456513080510-7bf3a84b82f8', 'A notebook full of half-poems and one cold americano.', 'Reading Room on Baltimore', 'West Philly', ['poetry-zines', 'work-cafes'], 'Write side by side', 145],

  ['mei-dumplings', 'mei', '1534422298391-e4f8c172dddb', 'Folded sixty dumplings with my aunt. Ate twenty.', "Mei's kitchen", 'South Philly', ['noodles-dumplings', 'soup-dumplings'], 'Dumpling folding night', 11],
  ['mei-studio', 'mei', '1460661419201-fd4cecdf8a8b', "Studio's a mess. That's how you know it's working.", 'Third Floor Studios', 'Old City', ['open-studios'], 'Open studio visit', 68],
  ['mei-cookbooks', 'mei', '1507842217343-583bb7270b66', 'Came for one cookbook. Left with four.', 'Headhouse Books', 'Queen Village', ['indie-bookstores', 'food'], 'Cookbook hunt', 118],

  ['tess-shelf', 'tess', '1483412033650-1015ddeb83d1', 'New shelf, same problem: no more room.', 'Groove Supply Records', 'Fishtown', ['vinyl', 'soul-70s'], 'Trade records', 15],
  ['tess-iced', 'tess', '1517701604599-bb29b565090c', 'Iced, even in November.', 'Standing Room Espresso', 'Northern Liberties', ['espresso-bars'], 'Espresso stop', 42],
  ['tess-sideb', 'tess', '1458560871784-56d23406c091', 'A listening bar opened on 2nd. Records and espresso.', 'Side B Listening Bar', 'Northern Liberties', ['vinyl', 'espresso-bars'], 'Records & espresso', 88],
  ['tess-tacos', 'tess', '1504544750208-dc0358e63f7f', 'Night market strategy: tacos first, always.', 'South 9th Night Market', 'Passyunk', ['night-markets', 'street-tacos'], 'Taco crawl', 128],
]

/** Photos offered in "Post a moment" for people who do not want to upload their own. */
export const SAMPLE_PHOTOS: Array<{ photo: string; label: string }> = [
  { photo: '1521587760476-6c12a4b040da', label: 'Shelves of old books' },
  { photo: '1457369804613-52c61a468e7d', label: 'Open books' },
  { photo: '1514432324607-a09d9b4aefdd', label: 'Black coffee' },
  { photo: '1461023058943-07fcbe16d735', label: 'Iced latte' },
  { photo: '1567620905732-2d1ec7ab7445', label: 'Pancake stack' },
  { photo: '1565299624946-b28f40a0ae38', label: 'Pizza on a board' },
  { photo: '1510915361894-db8b60106cb1', label: 'Acoustic guitar' },
  { photo: '1507838153414-b4b713384a76', label: 'Sheet music' },
  { photo: '1541961017774-22349e4a1262', label: 'Abstract painting' },
  { photo: '1499892477393-f675706cbe6e', label: 'Watercolor set' },
  { photo: '1565193566173-7a0ee3dbe261', label: 'Ceramic vases' },
  { photo: '1497034825429-c343d7c6a68f', label: 'Ice cream cone' },
]
