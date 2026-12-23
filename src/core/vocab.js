// The eyewear vocabulary: every word FrameFind understands, and what it maps to.
// It is hand-written from general eyewear terms. Nothing here comes from the
// Track 05 queries or labels.

export const COLOURS = {
  pink: 'Pink', red: 'Red', orange: 'Orange', yellow: 'Yellow', green: 'Green',
  blue: 'Blue', purple: 'Purple', brown: 'Brown', beige: 'Beige', tortoise: 'Tortoise',
  black: 'Black', grey: 'Grey', white: 'White', silver: 'Silver', gold: 'Gold',
  multicolour: 'Multicolour',
};
export const TONES = {
  warm: 'Warm', cool: 'Cool', pastel: 'Pastel', light: 'Light', dark: 'Dark',
  bright: 'Bright', matte: 'Matte', glossy: 'Glossy',
};
export const FINISHES = { transparent: 'Transparent', translucent: 'Translucent', opaque: 'Opaque' };
export const SHAPES = {
  round: 'Round', square: 'Square', rectangle: 'Rectangle', oval: 'Oval',
  'soft-square': 'Soft square', 'soft-rectangle': 'Soft rectangle', panto: 'Panto',
  wayfarer: 'Wayfarer', 'cat-eye': 'Cat-eye', aviator: 'Aviator', geometric: 'Geometric',
  hexagonal: 'Hexagonal', browline: 'Browline', butterfly: 'Butterfly', shield: 'Shield', sports: 'Sports',
};
export const BUILDS = { light: 'Lightweight', thin: 'Thin', chunky: 'Chunky' };
export const FITS = { narrow: 'Narrow', medium: 'Medium', wide: 'Wide', 'extra-wide': 'Extra wide' };
export const RIMS = { full: 'Full rim', half: 'Half rim', rimless: 'Rimless' };
export const MATERIALS = {
  acetate: 'Acetate', metal: 'Metal', titanium: 'Titanium', tr90: 'TR90',
  'stainless-steel': 'Stainless steel', plastic: 'Plastic', ultem: 'Ultem', wood: 'Wood',
};
export const CATEGORIES = {
  eyeglasses: 'Eyeglasses', sunglasses: 'Sunglasses', 'computer-glasses': 'Computer glasses',
  'reading-glasses': 'Reading glasses', 'contact-lenses': 'Contact lenses',
};
export const GENDERS = { women: 'Women', men: 'Men', unisex: 'Unisex', kids: 'Kids' };

// Which frame bands suit each shopper band. A hard rule, never a score.
export const FIT_ACCEPTS = {
  narrow: ['narrow'], medium: ['medium'], wide: ['wide', 'extra-wide'], 'extra-wide': ['extra-wide'],
};
// Used only when a catalogue lists a total frame width in mm and no size label.
// These cut-offs are FrameFind's own assumption, and the UI says so.
export const WIDTH_BANDS = [[130, 'narrow'], [139, 'medium'], [147, 'wide'], [Infinity, 'extra-wide']];
// A frame suits a measured face when it is within 5 mm of the face width.
export const FACE_TOLERANCE_MM = 5;
export const bandFromWidth = (mm) => WIDTH_BANDS.find(([max]) => mm <= max)[1];

// term list -> meaning. c: colours, t: tones, f: finish, s: shapes, and so on.
const TABLE = [
  // colour families and shades
  ['pink|pinkish|gulabi|gulaabi|fuchsia|magenta|hot pink', { c: ['pink'] }],
  ['rose|rosy|rose pink|salmon|coral pink|dusty rose|dusty pink', { c: ['pink'], t: ['warm'] }],
  ['blush|blush pink|baby pink', { c: ['pink'], t: ['pastel', 'light'] }],
  ['peach|peachy|apricot', { c: ['orange', 'pink'], any: true, t: ['warm', 'pastel', 'light'] }],
  ['coral', { c: ['orange', 'pink'], any: true, t: ['warm', 'bright'] }],
  ['rose gold|rosegold', { c: ['pink', 'gold'], t: ['warm'] }],
  ['red|reddish|laal|lal|cherry|scarlet|crimson', { c: ['red'] }],
  ['burgundy|maroon|wine|oxblood|bordeaux', { c: ['red'], t: ['dark'] }],
  ['orange|rust|terracotta|narangi', { c: ['orange'], t: ['warm'] }],
  ['yellow|mustard|lemon|peela', { c: ['yellow'], t: ['warm'] }],
  ['green|greenish|hara|hare|hari|emerald', { c: ['green'] }],
  ['olive|khaki|army green|military green', { c: ['green'], t: ['warm', 'dark'] }],
  ['bottle green|forest green', { c: ['green'], t: ['dark'] }],
  ['mint|mint green|sage|pista|pistachio', { c: ['green'], t: ['pastel', 'light'] }],
  ['blue|bluish|neela|neele|neeli|cobalt', { c: ['blue'] }],
  ['navy|navy blue|midnight blue', { c: ['blue'], t: ['dark'] }],
  ['teal|turquoise|aqua', { c: ['blue', 'green'], any: true, t: ['cool'] }],
  ['sky blue|baby blue|powder blue|ice blue', { c: ['blue'], t: ['pastel', 'light'] }],
  ['purple|violet|plum|baingani|jamuni', { c: ['purple'] }],
  ['lavender|lilac|mauve', { c: ['purple'], t: ['pastel', 'light'] }],
  ['brown|brownish|bhura|bhure|coffee|chocolate|mocha|walnut|cognac', { c: ['brown'] }],
  ['tan|caramel|honey|amber|champagne', { c: ['brown'], t: ['warm', 'light'] }],
  ['beige|nude|cream|sand|ivory|off white|taupe', { c: ['beige'], t: ['light'] }],
  ['tortoise|tortoiseshell|tortoise shell|havana|demi|leopard', { c: ['tortoise'] }],
  ['black|blackish|kala|kaala|kale|kaale|kali|kaali|jet black|ebony|onyx', { c: ['black'] }],
  ['grey|gray|greyish|grayish|charcoal|slate|ash|smoke|smoky', { c: ['grey'] }],
  ['gunmetal|gun metal|graphite', { c: ['grey'], t: ['dark'] }],
  ['white|safed|pearl', { c: ['white'] }],
  ['silver|silvery|chrome|steel grey', { c: ['silver'] }],
  ['gold|golden|sunehra|sunehri|sunehre|brass', { c: ['gold'] }],
  ['multicolour|multicolor|multi colour|multi color|multi|colourful|colorful|rainbow', { c: ['multicolour'] }],
  // tones
  ['warm|warm toned|warm tone|earthy', { t: ['warm'] }],
  ['cool toned|cool tone|cold toned|icy', { t: ['cool'] }],
  ['pastel|pastels|pastel shade|pastel tone|muted|powdery', { t: ['pastel'] }],
  ['light|lighter|pale', { t: ['light'] }],
  ['dark|darker|deep', { t: ['dark'] }],
  ['bright|vibrant|neon|bold colour|bold color', { t: ['bright'] }],
  ['matte|matt|mat finish', { t: ['matte'] }],
  ['glossy|shiny|gloss|chamkila|chamakdar', { t: ['glossy'] }],
  // transparency
  ['transparent|clear|aar paar|crystal|crystal clear|colourless|colorless|full transparent|glass like', { f: 'transparent' }],
  ['translucent|see through|seethrough|semi transparent|sheer|jelly|milky|frosted|frost|tinted frame', { f: 'translucent' }],
  ['opaque|solid|solid colour|solid color', { f: 'opaque' }],
  // shapes
  ['round|rounded|roundish|circle|circular|gol|goal shape', { s: ['round'] }],
  ['square|squarish|squared|boxy|chakor|chaukor', { s: ['square'] }],
  ['rectangle|rectangular|rectangles|rectanglish', { s: ['rectangle'] }],
  ['oval|ovals|elliptical|egg shaped', { s: ['oval'] }],
  ['soft square|rounded square|curved square|squircle', { s: ['soft-square'] }],
  ['soft rectangle|soft rectangular|rounded rectangle|rounded rectangular', { s: ['soft-rectangle'] }],
  ['round square|square round|roundish square|squarish round|round squarish|square roundish', { s: ['round', 'square'], blend: true }],
  ['rectangle square|square rectangle|squarish rectangle|rectangular square|square rectangular', { s: ['rectangle', 'square'], blend: true }],
  ['panto|pantos|phantos|p3|keyhole round', { s: ['panto'] }],
  ['wayfarer|wayfarers|wayfare', { s: ['wayfarer'] }],
  ['cat eye|cateye|cat eyes|cats eye|cat eyed', { s: ['cat-eye'] }],
  ['aviator|aviators|pilot|teardrop|navigator', { s: ['aviator'] }],
  ['geometric|geometrical|geometry|angular|octagon|octagonal|polygon', { s: ['geometric'] }],
  ['hexagon|hexagonal|hexa|hex', { s: ['hexagonal'] }],
  ['browline|brow line|clubmaster|club master', { s: ['browline'] }],
  ['butterfly', { s: ['butterfly'] }],
  ['shield|wraparound|wrap around', { s: ['shield'] }],
  ['sports|sporty', { s: ['sports'] }],
  // build
  ['light weight|lightweight|feather light|weightless|halka|halke|halki', { b: 'light' }],
  ['thin|thinner|sleek|delicate|patla|patle|patli', { b: 'thin' }],
  ['chunky|thick|thicker|chubby|statement|heavy look|mota|mote|moti', { b: 'chunky' }],
  // size
  ['narrow|small|smaller|slim|slimmer|chhote|chote|choti|petite|extra small|extra narrow|chhota|chota', { z: 'narrow' }],
  ['medium|mid size|regular size|medium size', { z: 'medium' }],
  ['wide|wider|large|larger|big|bigger|broad|bade|badi|chauda|chaude|oversized|oversize|bada', { z: 'wide' }],
  ['extra wide|extra large|xl|xxl|very wide|very large', { z: 'extra-wide' }],
  // rim, material, category, gender
  ['full rim|full rimmed|full frame', { r: 'full' }],
  ['half rim|half rimmed|semi rimless|supra|half frame', { r: 'half' }],
  ['rimless|frameless|without rim|no rim', { r: 'rimless' }],
  ['acetate|acetates', { m: 'acetate' }],
  ['metal|metallic|alloy|aluminium|aluminum|wire|wireframe|wire frame', { m: 'metal' }],
  ['titanium|titan flex', { m: 'titanium' }],
  ['tr90|tr 90|tr', { m: 'tr90' }],
  ['stainless steel|steel', { m: 'stainless-steel' }],
  ['plastic|polycarbonate|propionate|non metal|pc|g850', { m: 'plastic' }],
  ['ultem|peid', { m: 'ultem' }],
  ['wood|wooden|bamboo', { m: 'wood' }],
  ['sunglasses|sunglass|sunnies|dhoop ka chashma|dhoop chashma|sun glasses|sun glass|goggles|goggle|shades', { g: 'sunglasses' }],
  ['eyeglasses|eyeglass|eye glasses|eye glass|spectacles|specticals|spectacle|prescription glasses', { g: 'eyeglasses' }],
  ['computer glasses|screen glasses', { g: 'computer-glasses' }],
  ['reading glasses|readers', { g: 'reading-glasses' }],
  ['contact lens|contact lenses|contacts', { g: 'contact-lenses' }],
  ['women|woman|ladki|ladkiyon|aurat|womens|female|ladies|lady|girl|girls|her', { x: 'women' }],
  ['men|man|ladka|ladke|ladko|aadmi|mens|male|gents|boy|boys|him', { x: 'men' }],
  ['unisex', { x: 'unisex' }],
  ['kids|kid|children|child|junior', { x: 'kids' }],
  // lens features: words that contain a colour but do not describe the frame
  ['dark mode|day night|blue cut|blue light|blue block|bluecut|blue ray|blue filter|anti blue', { k: true }],
];

export const LEXICON = new Map();
for (const [terms, meaning] of TABLE) for (const t of terms.split('|')) LEXICON.set(t, meaning);
export const MAX_NGRAM = 3;

// Single words that may be reached by spelling correction.
export const FUZZY_TERMS = [...new Set([...LEXICON.keys()].filter((t) => !t.includes(' ') && t.length >= 5))];

export const STOPWORDS = new Set(`a an and or the of for in on with to from by at as is are am be i im me my mine we our
you your it its this that these those some any all something someone kind kinda sort sorta type types style styles styled look looks
looking like likes want wants need needs find show give get got please pls would should could can will do does have has
frame frames glass glasses specs spec chashma chasma eyewear eye eyes shape shaped shapes colour color coloured colored colours colors
shade shaded tone toned tint tinted finish size sized fit fits fitting face faces price priced budget cost rs inr rupees rupee
under below less than within upto up max maximum over above more least between around about approx near nearly
very really quite bit little slightly somewhat more most too also but so just only not no nor dont never without avoid except hate
good nice best cute cool stylish trendy new latest pretty beautiful lovely great perfect cheap affordable
somewhere halfway mix hybrid cross blend meets half way which what who where when how there here them they he she
same similar koi accha acha achha dikhao dikha dikhaye batao bataye suit suits suitable kaunsa kaun konsa liye mera meri mere jo ho mein me par pe bhi thoda thodi zyada make still nothing shop friendly vibe extra soft softer subtle
ka ki ke wala wali wale chahiye mujhe hai aur ya se
clean sound found pound ground group grown brow crown whole while white's right night flight sight might fight
store stores online buy order brand branded model number power powered lens lenses wear wearing daily office college party`.split(/\s+/));

// How alike two different colour families are. Unlisted pairs score 0.
export const COLOUR_NEAR = {
  'brown|tortoise': 0.6, 'beige|brown': 0.5, 'grey|silver': 0.6, 'black|grey': 0.35, 'gold|yellow': 0.4,
  'pink|red': 0.35, 'pink|purple': 0.35, 'orange|red': 0.35, 'orange|pink': 0.35, 'beige|white': 0.4, 'blue|purple': 0.3,
};
// How alike two different shapes are. Unlisted pairs score 0.
export const SHAPE_NEAR = {
  'panto|round': 0.7, 'oval|round': 0.55, 'soft-square|square': 0.75, 'round|soft-square': 0.5,
  'panto|soft-square': 0.65, 'soft-square|wayfarer': 0.6, 'square|wayfarer': 0.6, 'rectangle|soft-rectangle': 0.75,
  'rectangle|square': 0.5, 'soft-rectangle|soft-square': 0.6, 'rectangle|wayfarer': 0.4, 'oval|soft-rectangle': 0.5,
  'geometric|hexagonal': 0.75, 'butterfly|cat-eye': 0.7, 'browline|wayfarer': 0.4, 'soft-rectangle|square': 0.5,
};
// Shapes that genuinely sit between two others.
export const SHAPE_BLENDS = {
  'round|square': { 'soft-square': 1, panto: 0.9, wayfarer: 0.7 },
  'rectangle|square': { 'soft-rectangle': 1, 'soft-square': 0.9, wayfarer: 0.8 },
  'rectangle|round': { oval: 0.9, 'soft-rectangle': 1, 'soft-square': 0.7 },
  'cat-eye|round': { butterfly: 0.7 }, 'oval|round': { panto: 0.8 },
  'cat-eye|square': { butterfly: 0.7 },
};
// Which frame shapes suit which face. Scored when the shopper names a face shape but no frame shape.
export const FACE_SHAPES = {
  // The rule in the Track 05 notes, plus our in-between shapes that belong to the same families.
  round: ['square', 'rectangle', 'geometric', 'cat-eye', 'browline', 'wayfarer', 'hexagonal', 'soft-rectangle'],
  square: ['round', 'oval', 'cat-eye', 'aviator', 'panto', 'butterfly'],
  oblong: ['round', 'aviator', 'square', 'browline', 'panto', 'wayfarer'],
  heart: ['round', 'oval', 'aviator', 'cat-eye', 'panto', 'butterfly'],
  oval: ['round', 'square', 'rectangle', 'oval', 'soft-square', 'soft-rectangle', 'panto', 'wayfarer', 'cat-eye', 'aviator', 'geometric', 'hexagonal', 'browline', 'butterfly'],
};
export const pairKey = (a, b) => [a, b].sort().join('|');
