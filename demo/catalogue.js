// FICTIONAL demo catalogue. Every name, price and measurement here is made up
// for this demo. None of it is Lenskart inventory.
// name | shape | colour | transparency | size | price | rim | material | type | gender
const ROWS = `
Peony Haze|Soft square|Translucent Rose Pink|Translucent|Wide|1899|Full rim|Acetate|Eyeglasses|Women
Gulmohar Glow|Soft square|Dusty Rose|Translucent|Wide|2299|Full rim|Acetate|Eyeglasses|Unisex
Rosewater Panto|Panto|Rose Pink|Translucent|Extra wide|2450|Full rim|TR90|Eyeglasses|Unisex
Lychee|Soft square|Blush Pink|Translucent|Wide|1750|Full rim|TR90|Eyeglasses|Women
Falooda|Round|Rose Pink|Translucent|Wide|1599|Full rim|TR90|Eyeglasses|Women
Petal Clear|Soft square|Clear Pink|Transparent|Medium|1499|Full rim|TR90|Eyeglasses|Women
Sorbet Round|Round|Peach|Translucent|Medium|1299|Full rim|TR90|Eyeglasses|Women
Candy Line|Cat-eye|Hot Pink|Opaque|Narrow|1199|Full rim|Plastic|Eyeglasses|Women
Rose Quartz|Soft square|Rose Pink|Translucent|Wide|3199|Full rim|Acetate|Eyeglasses|Women
Hibiscus|Cat-eye|Rose Gold|Opaque|Medium|2799|Full rim|Metal|Eyeglasses|Women
Ice Block|Square|Clear|Transparent|Wide|1699|Full rim|TR90|Eyeglasses|Unisex
Glasshouse|Round|Crystal Clear|Transparent|Medium|1399|Full rim|Acetate|Eyeglasses|Unisex
Monsoon|Wayfarer|Transparent Blue|Transparent|Wide|1599|Full rim|TR90|Eyeglasses|Men
Tarn|Soft rectangle|Navy Blue|Opaque|Wide|1899|Full rim|Acetate|Eyeglasses|Men
Skylight|Round|Powder Blue|Translucent|Medium|1450|Full rim|TR90|Eyeglasses|Unisex
Indigo Desk|Rectangle|Blue|Opaque|Medium|999|Full rim|Plastic|Computer glasses|Unisex
Pista|Panto|Mint Green|Translucent|Medium|1549|Full rim|Acetate|Eyeglasses|Unisex
Sage Hour|Soft square|Sage|Translucent|Wide|1999|Full rim|Acetate|Eyeglasses|Women
Neem|Rectangle|Olive|Opaque|Wide|1349|Full rim|TR90|Eyeglasses|Men
Bottle|Wayfarer|Bottle Green|Translucent|Medium|2199|Full rim|Acetate|Sunglasses|Unisex
Lavender Hour|Geometric|Lavender|Translucent|Medium|1699|Full rim|TR90|Eyeglasses|Women
Jamun|Cat-eye|Purple|Opaque|Medium|1599|Full rim|Acetate|Eyeglasses|Women
Lilac Mist|Oval|Lilac|Translucent|Narrow|1399|Full rim|TR90|Eyeglasses|Women
Havana Lane|Wayfarer|Tortoise|Opaque|Medium|1999|Full rim|Acetate|Eyeglasses|Unisex
Old Library|Panto|Tortoise|Opaque|Wide|2399|Full rim|Acetate|Eyeglasses|Unisex
Teak|Square|Brown|Opaque|Wide|1799|Full rim|Acetate|Eyeglasses|Men
Cutting Chai|Round|Amber|Translucent|Medium|1649|Full rim|Acetate|Eyeglasses|Unisex
Caramel Frame|Soft rectangle|Honey|Translucent|Wide|2099|Full rim|Acetate|Eyeglasses|Women
Sandbar|Oval|Beige|Opaque|Medium|1299|Full rim|TR90|Eyeglasses|Women
Midnight Set|Rectangle|Matte Black|Opaque|Wide|1199|Full rim|TR90|Eyeglasses|Men
Slate Club|Browline|Black Gold|Opaque|Medium|2299|Full rim|Metal|Eyeglasses|Men
Plain Ink|Square|Black|Opaque|Medium|899|Full rim|Plastic|Eyeglasses|Unisex
Night Drive|Aviator|Black|Opaque|Wide|1899|Full rim|Metal|Sunglasses|Men
Brass Pilot|Aviator|Gold|Opaque|Medium|2499|Full rim|Metal|Sunglasses|Unisex
Wirework|Round|Gold|Opaque|Medium|1799|Full rim|Metal|Eyeglasses|Unisex
Feather|Rectangle|Silver|Opaque|Medium|2899|Rimless|Titanium|Eyeglasses|Unisex
Halfway|Rectangle|Gunmetal|Opaque|Wide|1699|Half rim|Metal|Eyeglasses|Men
Honeycomb|Hexagonal|Gold|Opaque|Medium|1599|Full rim|Metal|Eyeglasses|Women
Chrome Hex|Hexagonal|Silver|Opaque|Narrow|1499|Full rim|Metal|Eyeglasses|Unisex
Smoke Test|Soft square|Smoke Grey|Translucent|Wide|1849|Full rim|TR90|Eyeglasses|Unisex
Ash Oval|Oval|Grey|Translucent|Medium|1349|Full rim|TR90|Eyeglasses|Unisex
Oxblood|Butterfly|Burgundy|Opaque|Medium|2199|Full rim|Acetate|Eyeglasses|Women
Cherry Pop|Cat-eye|Red|Opaque|Narrow|1299|Full rim|Plastic|Eyeglasses|Women
Marigold|Round|Mustard|Opaque|Medium|1399|Full rim|Acetate|Eyeglasses|Women
Terracotta|Soft square|Rust|Opaque|Medium|1749|Full rim|Acetate|Eyeglasses|Unisex
Paper White|Square|White|Opaque|Medium|1249|Full rim|Plastic|Eyeglasses|Women
Beach Day|Butterfly|Tortoise|Opaque|Wide|1999|Full rim|Plastic|Sunglasses|Women
Small Wonder|Rectangle|Blue|Opaque|Narrow|799|Full rim|TR90|Eyeglasses|Kids`;

export const DEMO_CATALOGUE = ROWS.trim().split('\n').map((line, i) => {
  const [name, shape, colour, finish, size, price, rim, material, category, gender] = line.split('|');
  return { id: `DEMO-${String(i + 1).padStart(3, '0')}`, name, brand: 'Demo catalogue', shape, colour, finish, size, price, rim, material, category, gender, demo: true };
});
