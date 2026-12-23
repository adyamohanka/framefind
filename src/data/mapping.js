// Works out which file is which, and which column is which, from the headers.
// data/mapping.json can override any guess.
const key = (h) => String(h).toLowerCase().replace(/[^a-z0-9]/g, '');

const EXACT = {
  id: 'productid pid sku skuid itemid frameid productcode catalogid styleid id',
  name: 'productname name title producttitle modelname fullname',
  brand: 'brandname brand productbrand',
  price: 'lenskartprice sellingprice offerprice finalprice saleprice currentprice price priceinr amount marketprice mrp',
  shape: 'frameshape shape shapename',
  colour: 'framecolour framecolor colour color frontcolor frontcolour colorname colourname primarycolor',
  templeColour: 'templecolour templecolor',
  material: 'framematerial material frontmaterial',
  rim: 'frametype rimtype rim framestyle',
  category: 'producttype category productcategory classification',
  size: 'framesize sizeband size framesizeband framesizelabel',
  width: 'framewidth framewidthmm totalwidth frametotalwidth widthmm',
  lens: 'lenswidth lenswidthmm lenssize lenssizemm eyesize', bridge: 'bridgewidth bridgesize bridge bridgemm bridgewidthmm bridgesizemm',
  temple: 'templelength templesize temple templemm templelengthmm templesizemm',
  gender: 'targetgender productgender idealfor gender',
  image: 'imageurl image imagepath imagelink frontimage imageurls images photo primaryimage thumbnail',
  imageSide: 'sideimageurl sideimage imageside',
  finish: 'transparency frametransparency finish framefinish translucency opacity',
  popularity: 'purchasecount soldcount unitssold ordercount popularity purchases orders',
  weight: 'weightg weight weightgrams', weightGroup: 'weightgroup',
};
const LOOSE = [
  ['shape', /shape/, /face/], ['colour', /colou?r/, /lens|skin|temple/], ['material', /material/, /lens|temple/], ['price', /price|mrp/, null],
  ['image', /image|img|photo/, /count/], ['brand', /brand/, null], ['width', /framewidth/, null], ['size', /framesize/, null],
  ['bridge', /bridge/, null], ['temple', /temple/, /colou?r|material/], ['lens', /lens(width|size)/, null], ['id', /product.*id$|sku/, null],
];
export function mapCatalogue(columns, override = {}) {
  const keys = columns.map(key), out = {}, used = new Set();
  const hasCustomer = keys.some((k) => /customer|userid|shopper/.test(k));
  for (const [field, list] of Object.entries(EXACT)) {
    if (field === 'gender' && hasCustomer) continue; // that column describes the buyer, not the frame
    for (const cand of list.split(' ')) {
      const i = keys.indexOf(cand);
      if (i >= 0 && !used.has(i)) { out[field] = i; used.add(i); break; }
    }
  }
  for (const [field, yes, no] of LOOSE) if (out[field] === undefined) {
    const i = keys.findIndex((k, j) => !used.has(j) && yes.test(k) && !no?.test(k));
    if (i >= 0) { out[field] = i; used.add(i); }
  }
  for (const [field, col] of Object.entries(override)) {
    const i = columns.indexOf(col);
    if (i < 0) throw new Error(`mapping.json: no column called “${col}”`);
    out[field] = i;
  }
  // Searchable prose: every one of these that exists.
  out.text = keys.flatMap((k, i) => (!used.has(i) && /^(title|description|tags|keywords|collection|subcollection|modelno|subbrand)$/.test(k) ? [i] : []));
  return out;
}

const find = (keys, list) => list.split(' ').map((k) => keys.indexOf(k)).find((i) => i >= 0) ?? -1;
export function mapQueries(columns, override = {}) {
  const keys = columns.map(key);
  const at = (field, list) => (override[field] ? columns.indexOf(override[field]) : find(keys, list));
  return {
    qid: at('query_id', 'queryid qid searchid queryno'),
    text: at('query', 'querytext query searchquery searchterm searchtext cleanedquery cleanquery search keyword q text'),
    pid: at('product_id', 'productid pid sku skuid itemid frameid docid relevantid matchid'),
    pids: at('product_ids', 'productids relevantids relevantproductids matches matchedids matchedproductids matchids rightmatches expected expectedids gold goldids relevant answers results products'),
    grade: at('relevance', 'relevance relevant label grade ismatch isrelevant match'),
    reference: at('reference', 'referenceproductid referenceid'), faceWidth: at('face_width', 'shopperfacewidthmm facewidthmm'), shopperGender: at('shopper_gender', 'shoppergender'),
    parent: at('group', 'sourcequery parentqueryid sourcequeryid derivedfrom parentid sourceid basequery originalquery parentquery seedquery groupid'),
  };
}

export function roleOf(table) {
  const k = table.columns.map(key), q = mapQueries(table.columns), c = mapCatalogue(table.columns);
  const described = ['shape', 'colour', 'price', 'material', 'brand', 'name'].filter((f) => c[f] !== undefined).length;
  const isQuery = q.qid >= 0 || (q.text >= 0 && key(table.columns[q.text]) !== 'text');
  if (!isQuery && c.id !== undefined && described >= 2) return 'catalogue';
  if (isQuery && (q.pids >= 0 || q.pid >= 0)) return 'labels';
  if (isQuery) return 'queries';
  return k.length ? 'other' : 'empty';
}
