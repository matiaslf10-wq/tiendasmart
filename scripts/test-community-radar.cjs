const fs = require('fs'), ts = require('typescript'), assert = require('node:assert/strict');
function load(path) {
  const mod = { exports: {} };
  const js = ts.transpileModule(fs.readFileSync(path, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('require', 'module', 'exports', js)(n => n === './community' ? load('src/lib/community.ts') : require(n), mod, mod.exports);
  return mod.exports;
}
const { analyzeBusiness, ownRadarSignals, buildRadar } = load('src/lib/community-radar.ts');
const { communityExample } = load('src/lib/community-demo.ts');
const materials = ['harina-0000', 'harina-000', 'huevos', 'azucar', 'cajas-tortas', 'otro'].map(slug => ({id: slug, slug, name: slug, category: 'test'}));
const demo = communityExample(materials);
const analyze = (text, roles) => analyzeBusiness(text, materials, roles);
const slugs = signals => signals.map(s => s.material.slug);
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('PASS ' + name); }
test('Extract literal needs and offers without mixing clauses', () => {
  const s = analyze('Necesito harina 0000 y huevos. Vendo azúcar.');
  assert.deepEqual(s.map(x => [x.material.slug, x.direction, x.origin]), [['harina-0000','need','description'],['huevos','need','description'],['azucar','offer','description']]);
});
test('Ambiguous mixed buying and selling is not assigned the wrong direction', () => assert.deepEqual(analyze('Vendo huevos y busco harina 0000'), []));
test('Flour types are exact and generic flour is ambiguous', () => {
  assert.deepEqual(slugs(analyze('Vendo harina 000')), ['harina-000']);
  assert.deepEqual(slugs(analyze('Busco harina')), []);
});
test('Negated and unknown offers never become matches', () => {
  assert.deepEqual(analyze('No vendo huevos. Busco otro insumo.'), []);
});
test('Manufacturer hints are labeled hypotheses with source evidence', () => {
  const s = analyze('Elaboro tortas.');
  assert.ok(s.length > 0); assert.ok(s.every(x => x.origin === 'suggestion' && x.evidence === 'Elaboro tortas'));
});
test('Reselling tortas does not imply manufacturing', () => {
  assert.deepEqual(analyze('Vendo tortas'), []);
  assert.deepEqual(analyze('Elaboro tortas', ['reseller']), []);
});
test('Vegan and gluten exclusions prevent incompatible hints', () => {
  assert.ok(!slugs(analyze('Elaboro tortas veganas')).includes('huevos'));
  assert.ok(!slugs(analyze('Elaboro tortas. Sin TACC.')).includes('harina-0000'));
  assert.ok(!slugs(analyze('Elaboro tortas. No uso huevos.')).includes('huevos'));
});
test('Manual private needs take priority over inferred needs', () => {
  const s = ownRadarSignals({...demo.profile, description: 'Elaboro tortas'}, materials, demo.needs, []);
  assert.equal(s.find(x => x.material.slug === 'huevos').origin, 'manual');
  assert.equal(s.filter(x => x.material.slug === 'huevos').length, 1);
});
const signals = analyze('Necesito harina 0000 y huevos.');
test('Published offers match exact materials and require available products', () => {
  assert.equal(buildRadar(demo.profile, signals, demo.listings, [], materials).length, 2);
  const unavailable = demo.listings.map(l => ({...l, product: {...l.product, track_stock: true, stock_quantity: 0}}));
  assert.equal(buildRadar(demo.profile, signals, unavailable, [], materials).length, 0);
});
test('Withdrawn or self profiles cannot become opportunities', () => {
  const own = {...demo.listings[0].supplier, store_id: demo.profile.store_id, description:'Vendo huevos'};
  const hidden = {...own, store_id:'hidden', published:false};
  assert.equal(buildRadar(demo.profile, signals, [], [own,hidden], materials).length, 0);
});
test('Customer detection uses only explicitly published requests, never inferred recipes', () => {
  const seller = analyze('Vendo huevos');
  const business = {...demo.listings[0].supplier, description:'Elaboro tortas'};
  assert.equal(buildRadar(demo.profile, seller, [], [business], materials).length, 0);
  const result = buildRadar(demo.profile, seller, [], [{...business,description:'Busco huevos'}], materials);
  assert.equal(result[0].kind, 'customer'); assert.match(result[0].reason, /Busco huevos/);
});
test('Delivery checks use the supplier direction for either opportunity type', () => {
  const business = {...demo.listings[0].supplier, city:'Caseros', delivery_areas:[], description:'Busco huevos'};
  const seller = {...demo.profile, delivery_areas:['Caseros']};
  assert.equal(buildRadar(seller, analyze('Vendo huevos'), [], [business], materials)[0].delivery, true);
});
test('Text match does not duplicate an existing published supplier offer', () => {
  const business = {...demo.listings[0].supplier, description:'Vendo harina 0000'};
  assert.equal(buildRadar(demo.profile, signals, demo.listings, [business], materials).length, 2);
});
test('Removing a public description removes text opportunities immediately', () => {
  const business = {...demo.listings[0].supplier, description:''};
  assert.equal(buildRadar(demo.profile, signals, [], [business], materials).length, 0);
});
console.log(`${passed} Radar checks passed`);
