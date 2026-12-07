const fs = require('fs'), ts = require('typescript'), assert = require('node:assert/strict');
function load(path) {
  const mod = { exports: {} };
  const js = ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('require', 'module', 'exports', js)(n => n === './community' ? load('src/lib/community.ts') : require(n), mod, mod.exports);
  return mod.exports;
}
const { distanceKm, rankListings, matchesNeed, available, contactUrl, approximateCoordinate } = load('src/lib/community.ts');
const { communityExample } = load('src/lib/community-demo.ts');
const materials = [{ id: 'a', slug: 'harina-0000', name: 'Harina 0000', category: 'Alimentos' }, { id: 'b', slug: 'huevos', name: 'Huevos', category: 'Alimentos' }];
const demo = communityExample(materials), [flour, eggs] = demo.listings;
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('PASS ' + name); }
test('Same location is zero distance', () => assert.equal(distanceKm(demo.profile, demo.profile), 0));
test('Missing coordinates never become zero or near', () => assert.equal(distanceKm(demo.profile, { latitude: null, longitude: null }), null));
test('Known Buenos Aires distances are plausible', () => assert.ok(distanceKm(demo.profile, flour.supplier) > 3 && distanceKm(demo.profile, flour.supplier) < 5));
test('Coordinates are rounded for privacy', () => assert.equal(approximateCoordinate(-34.603722), -34.6));
test('Different flour type is not silently substituted', () => assert.equal(matchesNeed({ ...flour, material_id: 'harina-000' }, demo.needs), false));
test('Generic other never creates a false suggestion', () => assert.equal(matchesNeed({ ...flour, material: { ...flour.material, slug: 'otro' } }, demo.needs), false));
test('Matching material ranks ahead of nearer nonmatch', () => {
  const near = { ...eggs, supplier: { ...eggs.supplier, latitude: demo.profile.latitude, longitude: demo.profile.longitude } };
  assert.equal(rankListings([near, flour], demo.profile, demo.needs.filter(n => n.material_id === 'a'))[0].id, flour.id);
});
test('Out of stock is visible but unavailable', () => assert.equal(available({ ...flour.product, track_stock: true, stock_quantity: 0 }), false));
test('Backorders distinguish orderable products', () => assert.equal(available({ ...flour.product, track_stock: true, stock_quantity: 0, allow_backorder: true }), true));
test('WhatsApp links do not accept arbitrary destinations', () => {
  assert.equal(contactUrl('javascript:evil', 'Harina', 'Tienda'), null);
  assert.ok(contactUrl('+54 9 11 1234-5678', 'Harina & azúcar', 'Mi tienda').startsWith('https://wa.me/5491112345678?text='));
});
test('Example has no real contact or storefront', () => demo.listings.forEach(l => { assert.equal(l.demo, true); assert.equal(l.supplier.whatsapp_number, null); assert.equal(l.supplier.slug, ''); }));
console.log(`${passed} community checks passed`);
