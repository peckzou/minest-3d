/* animaJS https://github.com/maxliebscher/animaJS
MIT License

Copyright (c) 2026 maxliebscher

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
由 scripts/anima-pack.py 生成，请勿手改。运动数据来源见 THIRD_PARTY.md。 */
window.AnimaMotion=(()=>{'use strict';
// animaJS 面向 three r185。这里补齐动物园所用 r128 缺少的接口。
const three=(()=>{
  const T=THREE
  const get=['getX','getY','getZ','getW'],set=['setX','setY','setZ','setW']
  const unit=a=>{
    const v=a.isInterleavedBufferAttribute?a.data.array:a.array
    return !a.normalized?1:v instanceof Uint8Array?255:v instanceof Uint16Array?65535:
      v instanceof Int8Array?127:v instanceof Int16Array?32767:1
  }
  for(const C of [T.BufferAttribute,T.InterleavedBufferAttribute]){
    C.prototype.getComponent??=function(i,c){return this[get[c]](i)/unit(this)}
    C.prototype.setComponent??=function(i,c,v){return this[set[c]](i,v*unit(this))}
  }
  T.BufferAttribute.prototype.clearUpdateRanges??=function(){this.updateRange.count=-1}
  T.BufferAttribute.prototype.addUpdateRange??=function(offset,count){
    this.updateRange.offset=offset;this.updateRange.count=count
  }
  T.Object3D.prototype.removeFromParent??=function(){this.parent?.remove(this);return this}
  const translate=T.Matrix4.prototype.makeTranslation
  T.Matrix4.prototype.makeTranslation=function(x,y,z){
    return x.isVector3?translate.call(this,x.x,x.y,x.z):translate.call(this,x,y,z)
  }
  // r128 要求在材质上声明蒙皮。同一材质只建一份，供全部个体共用。
  const skins=new WeakMap()
  function skinned(m){
    if(!skins.has(m)){
      const c=m.clone()
      c.skinning=true
      c.onBeforeCompile=m.onBeforeCompile
      c.dispose=m.dispose
      skins.set(m,c)
    }
    return skins.get(m)
  }
  class SkinnedMesh extends T.SkinnedMesh{
    constructor(geometry,material){super(geometry,skinned(material))}
  }
  return {...T,SkinnedMesh,DetachedBindMode:'detached'}
})();

// animaJS/src/species.js
const m_species=(()=>{
// Template names identify the source geometry. A pack is a loading unit,
// never evidence of occurrence in a particular place or historical period.
const insectPacks = Object.freeze({
  core: 'Original eight', meadow: 'Meadow', grass: 'Tall grass', pond: 'Water & banks',
  woodland: 'Woodland', floor: 'Forest floor', garden: 'Garden', tropics: 'Tropics', shelter: 'Buildings',
  butterflies: 'European butterflies', lowlands: 'European lowlands',
})
const rows = [
  ['dragonfly', 'Dragonfly', 'Anax parthenope', 'core', 'patrol'],
  ['bumblebee', 'Bumblebee', 'Bombus lucorum', 'core', 'flower'],
  ['ground-beetle', 'Ground beetle', 'Carabus sp.', 'core', 'walk'],
  ['damselfly', 'Damselfly', 'Ischnura sp.', 'core', 'reed'],
  ['hoverfly', 'Hoverfly', 'Episyrphus balteatus', 'core', 'hover'],
  ['hawk-moth', 'Hawk-moth', 'Macroglossum stellatarum', 'core', 'feeding'],
  ['whirligig-beetle', 'Whirligig beetle', 'Gyrinus sp.', 'core', 'skim'],
  ['caddisfly', 'Caddisfly', 'Limnephilus sp.', 'core', 'roof'],
  ['honeybee', 'Honey bee', 'Apis mellifera', 'meadow', 'forage'],
  ['ladybird', 'Seven-spot ladybird', 'Coccinella septempunctata', 'meadow', 'leaf'],
  ['monarch-butterfly', 'Monarch butterfly', 'Danaus plexippus', 'meadow', 'flutter'],
  ['swallowtail', 'Common Mormon', 'Papilio polytes', 'meadow', 'flutter'],
  ['flower-chafer', 'Flower chafer', 'Protaetia brevitarsis', 'meadow', 'leaf'],
  ['lacewing', 'Green lacewing', 'Chrysoperla nipponensis', 'meadow', 'lace'],
  ['robber-fly', 'Robber fly', 'Promachus yesonicus', 'meadow', 'dart'],
  ['checkered-beetle', 'Checkered beetle', 'Trichodes sinae', 'meadow', 'leaf'],
  ['locust', 'Migratory locust', 'Locusta migratoria', 'grass', 'leap'],
  ['katydid', 'Katydid', 'Gampsocleis gratiosa', 'grass', 'leap'],
  ['cricket', 'Field cricket', 'Velarifictorus micado', 'grass', 'leap'],
  ['stick-insect', 'Stick insect', 'Ramulus sp.', 'grass', 'sway'],
  ['mantis', 'Chinese mantis', 'Tenodera sinensis', 'grass', 'stalk'],
  ['treehopper', 'Treehopper', 'Centrotus sp.', 'grass', 'jump'],
  ['assassin-bug', 'Assassin bug', 'Sycanus croceovittatus', 'grass', 'stalk'],
  ['mantidfly', 'Mantidfly', 'Mantispa sp.', 'grass', 'lace'],
  ['water-strider', 'Water strider', 'Aquarius elongatus', 'pond', 'skate'],
  ['diving-beetle', 'Diving beetle', 'Cybister chinensis', 'pond', 'dive'],
  ['water-scavenger', 'Water scavenger', 'Hydrophilus acuminatus', 'pond', 'dive'],
  ['crane-fly', 'Crane fly', 'Tipula sp.', 'pond', 'drift'],
  ['mosquito', 'House mosquito', 'Culex pipiens pallens', 'pond', 'drift'],
  ['dobsonfly', 'Dobsonfly', 'Acanthacorydalis sp.', 'pond', 'lace'],
  ['earwig', 'Shore earwig', 'Labidura riparia', 'pond', 'scurry'],
  ['rove-beetle', 'Rove beetle', 'Paederus fuscipes', 'pond', 'scurry'],
  ['stag-beetle', 'Stag beetle', 'Dorcus hopei', 'woodland', 'walk'],
  ['rhinoceros-beetle', 'Rhinoceros beetle', 'Trypoxylus dichotomus', 'woodland', 'walk'],
  ['longhorn-beetle', 'Citrus longhorn', 'Anoplophora chinensis', 'woodland', 'walk'],
  ['jewel-beetle', 'Jewel beetle', 'Chrysochroa fulgidissima', 'woodland', 'leaf'],
  ['cicada', 'Black cicada', 'Cryptotympana atrata', 'woodland', 'roost'],
  ['ichneumon-wasp', 'Ichneumon wasp', 'Megarhyssa sp.', 'woodland', 'search'],
  ['hornet', 'Giant hornet', 'Vespa mandarinia', 'woodland', 'patrol'],
  ['silk-moth', 'Oak silkmoth', 'Antheraea pernyi', 'woodland', 'silk'],
  ['ant', 'Carpenter ant', 'Camponotus japonicus', 'floor', 'trail'],
  ['tiger-beetle', 'Tiger beetle', 'Cicindela chinensis', 'floor', 'scurry'],
  ['bombardier-beetle', 'Bombardier beetle', 'Pheropsophus jessoensis', 'floor', 'scurry'],
  ['dung-beetle', 'Dung beetle', 'Catharsius molossus', 'floor', 'walk'],
  ['burying-beetle', 'Burying beetle', 'Nicrophorus japonicus', 'floor', 'walk'],
  ['hister-beetle', 'Hister beetle', 'Hister sp.', 'floor', 'tucked'],
  ['darkling-beetle', 'Darkling beetle', 'Anatolica sp.', 'floor', 'walk'],
  ['mole-cricket', 'Mole cricket', 'Gryllotalpa orientalis', 'floor', 'walk'],
  ['firefly', 'Firefly', 'Pyrocoelia pectoralis', 'garden', 'glow'],
  ['weevil', 'Bamboo weevil', 'Cyrtotrachelus buquetii', 'garden', 'walk'],
  ['click-beetle', 'Click beetle', 'Agrypnus binodulus', 'garden', 'spring'],
  ['tortoise-beetle', 'Tortoise beetle', 'Cassida circumdata', 'garden', 'leaf'],
  ['blister-beetle', 'Blister beetle', 'Epicauta chinensis', 'garden', 'leaf'],
  ['net-winged-beetle', 'Net-winged beetle', 'Lycostomus sp.', 'garden', 'leaf'],
  ['leaf-beetle', 'Elm leaf beetle', 'Pyrrhalta aenescens', 'garden', 'leaf'],
  ['shining-chafer', 'Shining chafer', 'Anomala corpulenta', 'garden', 'leaf'],
  ['hercules-beetle', 'Hercules beetle', 'Dynastes hercules', 'tropics', 'walk'],
  ['goliath-beetle', 'Goliath beetle', 'Goliathus goliatus', 'tropics', 'walk'],
  ['orchid-mantis', 'Orchid mantis', 'Hymenopus coronatus', 'tropics', 'sway'],
  ['dead-leaf-butterfly', 'Dead leaf butterfly', 'Kallima inachus', 'tropics', 'flutter'],
  ['termite-soldier', 'Termite soldier', 'Odontotermes formosanus', 'shelter', 'trail'],
  ['house-fly', 'House fly', 'Musca domestica', 'shelter', 'sally'],
  ['cockroach', 'German cockroach', 'Blattella germanica', 'shelter', 'scurry'],
  ['small-white', 'Small white', 'Pieris rapae', 'butterflies', 'flutter'],
  ['brimstone', 'Brimstone', 'Gonepteryx rhamni', 'butterflies', 'flutter'],
  ['orange-tip', 'Orange-tip', 'Anthocharis cardamines', 'butterflies', 'flutter'],
  ['peacock', 'European peacock', 'Aglais io', 'butterflies', 'flutter'],
  ['small-tortoiseshell', 'Small tortoiseshell', 'Aglais urticae', 'butterflies', 'flutter'],
  ['red-admiral', 'Red admiral', 'Vanessa atalanta', 'butterflies', 'flutter'],
  ['common-blue', 'Common blue', 'Polyommatus icarus', 'butterflies', 'flutter'],
  ['meadow-brown', 'Meadow brown', 'Maniola jurtina', 'butterflies', 'flutter'],
  ['old-world-swallowtail', 'Old World swallowtail', 'Papilio machaon', 'butterflies', 'flutter'],
  ['marbled-white', 'Marbled white', 'Melanargia galathea', 'butterflies', 'flutter'],
  ['comma', 'Comma', 'Polygonia c-album', 'butterflies', 'flutter'],
  ['speckled-wood', 'Speckled wood', 'Pararge aegeria', 'butterflies', 'flutter'],
  ['rose-chafer', 'Rose chafer', 'Cetonia aurata', 'lowlands', 'leaf'],
  ['european-stag', 'European stag beetle', 'Lucanus cervus', 'lowlands', 'walk'],
  ['firebug', 'Firebug', 'Pyrrhocoris apterus', 'lowlands', 'trail'],
  ['garden-ant', 'Black garden ant', 'Lasius niger', 'lowlands', 'trail'],
  ['european-hornet', 'European hornet', 'Vespa crabro', 'lowlands', 'patrol'],
  ['red-mason-bee', 'Red mason bee', 'Osmia bicornis', 'lowlands', 'forage'],
  ['pond-skater', 'Pond skater', 'Gerris lacustris', 'lowlands', 'skate'],
  ['great-green', 'Great green bush-cricket', 'Tettigonia viridissima', 'lowlands', 'leap'],
  ['common-earwig', 'Common earwig', 'Forficula auricularia', 'lowlands', 'scurry'],
]
const insectSpecies = Object.freeze(Object.fromEntries(rows.map(([key, name, latin, pack, motion]) =>
  [key, Object.freeze({ key, name, latin, pack, motion })])))

// A selection for authors. The host still chooses habitat, season and period.
const regional = new Set(['dragonfly','bumblebee','damselfly','hoverfly','hawk-moth','honeybee',
  'ladybird','earwig','house-fly','cockroach'])
const centralEuropeanKeys = Object.freeze(Object.values(insectSpecies)
  .filter(s => regional.has(s.key) || s.pack === 'butterflies' || s.pack === 'lowlands')
  .map(s => s.key))
const packFiles = pack => {
  if (!Object.hasOwn(insectPacks, pack)) throw new RangeError('Unknown insect pack ' + pack)
  const base = pack === 'core' ? 'insects' : 'insects-' + pack
  return { near: base + '.glb', far: base + '-far.glb' }
}

return {insectPacks,insectSpecies,centralEuropeanKeys,packFiles}
})();
// animaJS/src/animals.js
const m_animals=(()=>{
const {insectPacks,insectSpecies,centralEuropeanKeys,packFiles}=m_species;

const animalPacks = Object.freeze({
  ...insectPacks,
  litter: 'Soil & leaf litter', mammals: 'Small mammals', amphibians: 'Frogs & salamanders',
  hedges: 'Garden birds', farmland: 'Farmland birds', treetops: 'Woodland birds',
  streets: 'Town birds', raptors: 'Raptors & owls', riverside: 'River birds', waterbirds: 'Swimming birds',
  twilight: 'Twilight flight', freshwater: 'Freshwater fish', gastropods: 'Snails & slugs',
  carnivores: 'Cat & fox', woodlandEdge: 'Woodland mammals', reptiles: 'Lizards & snakes',
  deer: 'Deer & fawns',
  boars: 'Wild boar family',
  highlands: 'Mountains & northern forests',
  mustelids: 'Badger, otter & martens',
  predators: 'Forest carnivores',
  burrows: 'Hares & burrowers',
  riverbank: 'River mammals',
  gamebirds: 'Pheasants & grouse',
  equines: 'Horses & donkey',
  cattle: 'Cattle & buffalo',
  flock: 'Sheep, goats & camelids',
  farmyard: 'Pigs & rabbits',
  companions: 'Dogs & kitten',
  cats: 'Pedigree cats',
  poultry: 'Chickens & farm birds',
  farmWater: 'Farm ducks & geese',
  farmBirds: 'Quail, peafowl & yard birds',
  paddock: 'Paddock horses & foals',
  dairy: 'Cattle breeds & calves',
  pasture: 'Sheep & goat breeds',
  smallholding: 'Heritage pigs & crias',
  workingDogs: 'Working dogs & puppies',
  barnCats: 'Barn cats',
  rabbitry: 'Garden rabbits',
  farmSmall: 'Barn rodents & cavies',
})

// Length and open span in cm. Flight rates in Hz use observed beats
// where available and a robust fit to span, mass and hand-wing index
// elsewhere. The five flightless chicks have no active flight sampler.
const birds={
  poultry:[
    ['rooster','Rooster','Gallus gallus domesticus',70,93,'poultry',5.4],
    ['hen','Laying hen','Gallus gallus domesticus',47,74,'poultry',7.3],
    ['chick','Chicken hatchling','Gallus gallus domesticus',16,24,'poultry',7],
    ['turkey','Domestic turkey','Meleagris gallopavo',112,145,'poultry',5.1],
    ['guinea-fowl','Helmeted guineafowl','Numida meleagris',55,72,'poultry',8.9],
    ['domestic-duck','Pekin duck','Anas platyrhynchos domesticus',52,82,'duck',6],
    ['domestic-goose','Farm goose','Anser anser domesticus',86,155,'goose',3.7],
  ],
  farmWater:[
    ['runner-duck','Indian runner duck','Anas platyrhynchos domesticus',62,82,'duck',6],
    ['muscovy-duck','Muscovy duck','Cairina moschata',76,125,'duck',4.7],
    ['domestic-drake','Farm drake','Anas platyrhynchos domesticus',61,91,'duck',5.2],
    ['duckling','Duckling','Anas platyrhynchos domesticus',17,21,'duck',7.3],
    ['gosling','Gosling','Anser anser domesticus',24,31,'goose',5.9],
  ],
  farmBirds:[
    ['turkey-hen','Turkey hen','Meleagris gallopavo',82,118,'poultry',6.7],
    ['turkey-poult','Turkey poult','Meleagris gallopavo',24,32,'poultry',7.1],
    ['guinea-keet','Guineafowl keet','Numida meleagris',16,21,'poultry',8.6],
    ['domestic-quail','Japanese quail','Coturnix japonica',20,34,'gamebird',11.1],
    ['domestic-pigeon','Domestic pigeon','Columba livia domestica',34,65,'pigeon',6.59],
    ['indian-peacock','Indian peacock','Pavo cristatus',210,145,'gamebird',4.6],
    ['peahen','Indian peahen','Pavo cristatus',91,122,'gamebird',5.8],
  ],
  gamebirds:[
    ['pheasant-hen','Pheasant hen','Phasianus colchicus',58,78,'gamebird',7.5],
    ['grey-partridge','Grey partridge','Perdix perdix',31,48,'gamebird',10.5],
    ['common-quail','Common quail','Coturnix coturnix',18,34,'gamebird',11.1],
    ['capercaillie','Western capercaillie','Tetrao urogallus',90,125,'gamebird',4.9],
    ['black-grouse','Black grouse','Lyrurus tetrix',52,74,'gamebird',7.6],
    ['hazel-grouse','Hazel grouse','Tetrastes bonasia',36,54,'gamebird',9.2],
    ['rock-ptarmigan','Rock ptarmigan','Lagopus muta',35,55,'gamebird',9.1],
  ],
  hedges:[
    ['robin','European robin','Erithacus rubecula',14,21,'round',14.7],
    ['blackbird','Common blackbird','Turdus merula',25,37,'thrush',10.8],
    ['blue-tit','Eurasian blue tit','Cyanistes caeruleus',11.5,19,'round',14.7],
    ['great-tit','Great tit','Parus major',14,24,'round',12.1],
    ['house-sparrow','House sparrow','Passer domesticus',15,23,'finch',14],
    ['wren','Eurasian wren','Troglodytes troglodytes',9.5,14,'wren',22.1],
    ['goldfinch','European goldfinch','Carduelis carduelis',13,24,'finch',11.2],
    ['chaffinch','Common chaffinch','Fringilla coelebs',15,27,'finch',18.2],
  ],
  farmland:[
    ['yellowhammer','Yellowhammer','Emberiza citrinella',16,27,'finch',11.7],
    ['skylark','Eurasian skylark','Alauda arvensis',18,33,'lark',9.2],
    ['white-wagtail','White wagtail','Motacilla alba',18,28,'wagtail',10.3],
    ['starling','Common starling','Sturnus vulgaris',21,39,'starling',10.6],
    ['linnet','Common linnet','Linaria cannabina',13.5,23,'finch',12.5],
    ['tree-sparrow','Eurasian tree sparrow','Passer montanus',13,21,'finch',15.1],
    ['barn-swallow','Barn swallow','Hirundo rustica',19,34,'swallow',7.8],
    ['pheasant','Common pheasant','Phasianus colchicus',81,83,'pheasant',6.9],
  ],
  treetops:[
    ['great-spotted-woodpecker','Great spotted woodpecker','Dendrocopos major',23,38,'woodpecker',9.3],
    ['green-woodpecker','European green woodpecker','Picus viridis',32,46,'woodpecker',9.3],
    ['jay','Eurasian jay','Garrulus glandarius',34,55,'jay',7.3],
    ['nuthatch','Eurasian nuthatch','Sitta europaea',14,25,'nuthatch',11.8],
    ['song-thrush','Song thrush','Turdus philomelos',22,35,'thrush',10.1],
    ['wood-pigeon','Wood pigeon','Columba palumbus',41,76,'pigeon',5.61],
    ['bullfinch','Eurasian bullfinch','Pyrrhula pyrrhula',16,25,'finch',12.3],
    ['cuckoo','Common cuckoo','Cuculus canorus',33,58,'cuckoo',5.6],
  ],
  streets:[
    ['feral-pigeon','Feral pigeon','Columba livia',32,66,'pigeon',6.59],
    ['collared-dove','Eurasian collared dove','Streptopelia decaocto',32,52,'dove',7.2],
    ['house-martin','House martin','Delichon urbicum',13.5,28,'martin',10],
    ['swift','Common swift','Apus apus',17,43,'swift',8.6],
    ['magpie','Eurasian magpie','Pica pica',46,57,'magpie',7.4],
    ['carrion-crow','Carrion crow','Corvus corone',48,97,'crow',3.84],
    ['jackdaw','Western jackdaw','Coloeus monedula',34,70,'crow',5.5],
    ['black-redstart','Black redstart','Phoenicurus ochruros',14,25,'wagtail',11.2],
  ],
  raptors:[
    ['buzzard','Common buzzard','Buteo buteo',54,127,'soar',1.953125],
    ['red-kite','Red kite','Milvus milvus',63,158,'kite',2.88],
    ['kestrel','Common kestrel','Falco tinnunculus',35,75,'falcon',6.75],
    ['peregrine','Peregrine falcon','Falco peregrinus',44,101,'falcon',4.4],
    ['sparrowhawk','Eurasian sparrowhawk','Accipiter nisus',36,70,'hawk',5.1],
    ['tawny-owl','Tawny owl','Strix aluco',40,94,'owl',4.5],
    ['barn-owl','Barn owl','Tyto alba',35,89,'owl',4.15],
    ['eagle-owl','Eurasian eagle-owl','Bubo bubo',65,166,'owl',3.3],
  ],
  riverside:[
    ['white-stork','White stork','Ciconia ciconia',105,202,'stork',2.6],
    ['crane','Common crane','Grus grus',116,221,'crane',2.7],
    ['grey-heron','Grey heron','Ardea cinerea',96,176,'heron',2.4],
    ['great-egret','Great egret','Ardea alba',94,154,'heron',2.4],
    ['kingfisher','Common kingfisher','Alcedo atthis',16,25,'kingfisher',13.1],
    ['black-headed-gull','Black-headed gull','Chroicocephalus ridibundus',38,99,'gull',3.27],
    ['common-tern','Common tern','Sterna hirundo',34,78,'tern',3.7],
    ['cormorant','Great cormorant','Phalacrocorax carbo',87,142,'cormorant',4.83],
  ],
  waterbirds:[
    ['mallard','Mallard','Anas platyrhynchos',57,88,'duck',8.4],
    ['mute-swan','Mute swan','Cygnus olor',147,228,'swan',3.38],
    ['greylag-goose','Greylag goose','Anser anser',82,163,'goose',3.5],
    ['canada-goose','Canada goose','Branta canadensis',96,172,'goose',3.1],
    ['coot','Eurasian coot','Fulica atra',38,74,'rail',6.8],
    ['moorhen','Common moorhen','Gallinula chloropus',33,54,'rail',8.6],
    ['great-crested-grebe','Great crested grebe','Podiceps cristatus',50,75,'grebe',6.6],
    ['tufted-duck','Tufted duck','Aythya fuligula',44,70,'duck',7],
  ],
}
const entries=Object.values(insectSpecies).map(s=>({...s,kind:'insect'}))
entries.push(
  {key:'glow-worm',name:'Common glow-worm',latin:'Lampyris noctiluca',kind:'insect',pack:'litter',motion:'glimmer'},
  {key:'earthworm',name:'Common earthworm',latin:'Lumbricus terrestris',kind:'annelid',pack:'litter',motion:'burrow'},
  {key:'european-mole',name:'European mole',latin:'Talpa europaea',kind:'mammal',pack:'mammals',motion:'dig'},
  {key:'edible-dormouse',name:'Edible dormouse',latin:'Glis glis',kind:'mammal',pack:'mammals',motion:'creep'},
  {key:'common-vole',name:'Common vole',latin:'Microtus arvalis',kind:'mammal',pack:'mammals',motion:'creep'},
  {key:'common-shrew',name:'Common shrew',latin:'Sorex araneus',kind:'mammal',pack:'mammals',motion:'creep'},
  {key:'common-frog',name:'Common frog',latin:'Rana temporaria',kind:'amphibian',pack:'amphibians',motion:'hop'},
  {key:'tree-frog',name:'European tree frog',latin:'Hyla arborea',kind:'amphibian',pack:'amphibians',motion:'hop'},
  {key:'marsh-frog',name:'Marsh frog',latin:'Pelophylax ridibundus',kind:'amphibian',pack:'amphibians',motion:'hop'},
  {key:'fire-salamander',name:'Fire salamander',latin:'Salamandra salamandra',kind:'amphibian',pack:'amphibians',motion:'crawl'},
  {key:'alpine-salamander',name:'Alpine salamander',latin:'Salamandra atra',kind:'amphibian',pack:'amphibians',motion:'crawl'},
)
for(const [pack,rows] of Object.entries(birds)) for(const [key,name,latin,length,span,profile,beat] of rows) {
  const habitat=pack==='waterbirds'||pack==='farmWater'||pack==='poultry'&&profile!=='poultry'?'swim':
    pack==='riverside'&&['stork','crane','heron'].includes(profile)?'wade':
    ['poultry','gamebird','pheasant','lark','pigeon','crow','wagtail','gull'].includes(profile)?'ground':'perch'
  const preferred=pack==='raptors'&&profile!=='owl'||['swallow','martin','swift','gull','tern','crane','stork','cormorant'].includes(profile)
  entries.push({key,name,latin,pack,kind:'bird',motion:'bird',length:length*0.01,span:span*0.01,
    profile,beat,habitat,activity:preferred?'flight':habitat})
}
for (const [pack, kind, animals] of [
  ['carnivores','mammal',[
    ['domestic-cat','Domestic cat','Felis catus','stride'],
    ['red-fox','Red fox','Vulpes vulpes','stride'],
  ]],
  ['woodlandEdge','mammal',[
    ['red-squirrel','Eurasian red squirrel','Sciurus vulgaris','bound'],
    ['hedgehog','European hedgehog','Erinaceus europaeus','amble'],
    ['brown-hare','European brown hare','Lepus europaeus','bound'],
    ['wild-rabbit','European rabbit','Oryctolagus cuniculus','bound'],
  ]],
  ['reptiles','reptile',[
    ['sand-lizard','Sand lizard','Lacerta agilis','scuttle'],
    ['wall-lizard','Common wall lizard','Podarcis muralis','scuttle'],
    ['slow-worm','Slow worm','Anguis fragilis','slither'],
    ['grass-snake','Grass snake','Natrix natrix','slither'],
    ['smooth-snake','Smooth snake','Coronella austriaca','slither'],
    ['adder','European adder','Vipera berus','slither'],
  ]],
  ['mammals','mammal',[
    ['wood-mouse','Wood mouse','Apodemus sylvaticus','creep'],
  ]],
  ['gastropods','mollusc',[
    ['roman-snail','Roman snail','Helix pomatia','glide'],
    ['red-slug','Red slug','Arion rufus','glide'],
  ]],
  ['twilight','insect',[
    ['common-mosquito','Common house mosquito','Culex pipiens','swarm'],
    ['common-midge','Plumed midge','Chironomus plumosus','swarm'],
    ['lesser-glow-worm','Lesser glow-worm','Lamprohiza splendidula','signal'],
  ]],
  ['twilight','mammal',[
    ['common-pipistrelle','Common pipistrelle','Pipistrellus pipistrellus','hawking'],
  ]],
  ['freshwater','fish',[
    ['roach','Common roach','Rutilus rutilus','school'],
    ['stickleback','Three-spined stickleback','Gasterosteus aculeatus','school'],
  ]],
  ['deer','mammal',[
    ['red-deer','Red deer stag','Cervus elaphus','hoof'],
    ['red-hind','Red deer hind','Cervus elaphus','hoof'],
    ['red-deer-calf','Red deer calf','Cervus elaphus','hoof'],
    ['roe-deer','Roe deer buck','Capreolus capreolus','hoof'],
    ['roe-doe','Roe deer doe','Capreolus capreolus','hoof'],
    ['roe-fawn','Roe deer fawn','Capreolus capreolus','hoof'],
    ['fallow-deer','Fallow deer buck','Dama dama','hoof'],
    ['fallow-doe','Fallow deer doe','Dama dama','hoof'],
    ['sika-deer','Sika deer','Cervus nippon','hoof'],
  ]],
  ['boars','mammal',[
    ['wild-boar','Wild boar','Sus scrofa','hoof'],
    ['wild-sow','Wild boar sow','Sus scrofa','hoof'],
    ['boar-piglet','Wild boar piglet','Sus scrofa','hoof'],
  ]],
  ['highlands','mammal',[
    ['chamois','Alpine chamois','Rupicapra rupicapra','hoof'],
    ['alpine-ibex','Alpine ibex','Capra ibex','hoof'],
    ['mouflon','European mouflon','Ovis gmelini musimon','hoof'],
    ['european-bison','European bison','Bison bonasus','hoof'],
    ['eurasian-elk','Eurasian elk','Alces alces','hoof'],
    ['reindeer','Reindeer','Rangifer tarandus','hoof'],
  ]],
  ['mustelids','mammal',[
    ['badger','European badger','Meles meles','prowl'],
    ['pine-marten','European pine marten','Martes martes','prowl'],
    ['stone-marten','Stone marten','Martes foina','prowl'],
    ['polecat','European polecat','Mustela putorius','prowl'],
    ['stoat','Stoat','Mustela erminea','prowl'],
    ['least-weasel','Least weasel','Mustela nivalis','prowl'],
    ['otter','Eurasian otter','Lutra lutra','prowl'],
  ]],
  ['predators','mammal',[
    ['wolf','Grey wolf','Canis lupus','stride'],
    ['lynx','Eurasian lynx','Lynx lynx','stride'],
    ['wildcat','European wildcat','Felis silvestris','stride'],
    ['brown-bear','Brown bear','Ursus arctos','stride'],
    ['raccoon','Raccoon','Procyon lotor','stride'],
    ['raccoon-dog','Raccoon dog','Nyctereutes procyonoides','stride'],
    ['golden-jackal','Golden jackal','Canis aureus','stride'],
  ]],
  ['burrows','mammal',[
    ['leveret','Brown hare leveret','Lepus europaeus','bound'],
    ['rabbit-kit','Wild rabbit kit','Oryctolagus cuniculus','bound'],
    ['mountain-hare','Mountain hare','Lepus timidus','bound'],
    ['alpine-marmot','Alpine marmot','Marmota marmota','amble'],
    ['european-hamster','European hamster','Cricetus cricetus','amble'],
    ['european-ground-squirrel','European ground squirrel','Spermophilus citellus','amble'],
  ]],
  ['riverbank','mammal',[
    ['eurasian-beaver','Eurasian beaver','Castor fiber','paddle'],
    ['coypu','Coypu','Myocastor coypus','paddle'],
    ['muskrat','Muskrat','Ondatra zibethicus','paddle'],
    ['water-vole','European water vole','Arvicola amphibius','paddle'],
  ]],
  ['equines','mammal',[
    ['horse','Bay horse','Equus caballus','hoof'],
    ['grey-horse','Dapple grey horse','Equus caballus','hoof'],
    ['draft-horse','South German Coldblood','Equus caballus','hoof'],
    ['pony','Shetland pony','Equus caballus','hoof'],
    ['foal','Foal','Equus caballus','hoof'],
    ['donkey','Donkey','Equus asinus','hoof'],
  ]],
  ['cattle','mammal',[
    ['cow','Holstein cow','Bos taurus','hoof'],
    ['simmental-cow','Fleckvieh cow','Bos taurus','hoof'],
    ['highland-cow','Highland cow','Bos taurus','hoof'],
    ['bull','Cattle bull','Bos taurus','hoof'],
    ['calf','Dairy calf','Bos taurus','hoof'],
    ['water-buffalo','Water buffalo','Bubalus bubalis','hoof'],
  ]],
  ['flock','mammal',[
    ['sheep','Ewe','Ovis aries','hoof'],
    ['ram','Farm ram','Ovis aries','hoof'],
    ['lamb','Lamb','Ovis aries','hoof'],
    ['goat','Dairy goat','Capra hircus','hoof'],
    ['billy-goat','Billy goat','Capra hircus','hoof'],
    ['goat-kid','Goat kid','Capra hircus','hoof'],
    ['alpaca','Alpaca','Vicugna pacos','hoof'],
    ['llama','Llama','Lama glama','hoof'],
  ]],
  ['farmyard','mammal',[
    ['pig','Domestic pig','Sus scrofa domesticus','hoof'],
    ['saddleback-pig','Swabian-Hall pig','Sus scrofa domesticus','hoof'],
    ['piglet','Piglet','Sus scrofa domesticus','hoof'],
    ['domestic-rabbit','Domestic rabbit','Oryctolagus cuniculus','bound'],
    ['lop-rabbit','Lop rabbit','Oryctolagus cuniculus','bound'],
  ]],
  ['companions','mammal',[
    ['border-collie','Border collie','Canis lupus familiaris','stride'],
    ['shepherd-dog','German shepherd','Canis lupus familiaris','stride'],
    ['dachshund','Dachshund','Canis lupus familiaris','stride'],
    ['kitten','Farm kitten','Felis catus','stride'],
  ]],
  ['cats','mammal',[
    ['persian-cat','Blue Persian','Felis catus','stride'],
    ['persian-kitten','Persian kitten','Felis catus','stride'],
    ['norwegian-forest-cat','Norwegian Forest Cat','Felis catus','stride'],
    ['norwegian-forest-kitten','Norwegian Forest kitten','Felis catus','stride'],
    ['siamese-cat','Seal point Siamese','Felis catus','stride'],
    ['siamese-kitten','Siamese kitten','Felis catus','stride'],
  ]],
  ['paddock','mammal',[
    ['haflinger','Haflinger','Equus caballus','hoof'],
    ['friesian','Friesian horse','Equus caballus','hoof'],
    ['mule','Mule','Equus asinus × Equus caballus','hoof'],
    ['donkey-foal','Donkey foal','Equus asinus','hoof'],
    ['pony-foal','Shetland foal','Equus caballus','hoof'],
  ]],
  ['dairy','mammal',[
    ['brown-swiss','Brown Swiss cow','Bos taurus','hoof'],
    ['angus','Aberdeen Angus','Bos taurus','hoof'],
    ['galloway','Belted Galloway','Bos taurus','hoof'],
    ['limousin','Limousin cow','Bos taurus','hoof'],
    ['jersey','Jersey cow','Bos taurus','hoof'],
    ['simmental-calf','Fleckvieh calf','Bos taurus','hoof'],
    ['highland-calf','Highland calf','Bos taurus','hoof'],
    ['buffalo-calf','Water buffalo calf','Bubalus bubalis','hoof'],
  ]],
  ['pasture','mammal',[
    ['heath-sheep','German heath sheep','Ovis aries','hoof'],
    ['merino','Merino ewe','Ovis aries','hoof'],
    ['blackhead-sheep','German blackheaded mutton sheep','Ovis aries','hoof'],
    ['shorn-sheep','Shorn ewe','Ovis aries','hoof'],
    ['pygmy-goat','Pygmy goat','Capra hircus','hoof'],
    ['boer-goat','Boer goat','Capra hircus','hoof'],
    ['alpine-goat','Alpine goat','Capra hircus','hoof'],
  ]],
  ['smallholding','mammal',[
    ['mangalica','Mangalica pig','Sus scrofa domesticus','hoof'],
    ['vietnamese-pig','Pot-bellied pig','Sus scrofa domesticus','hoof'],
    ['miniature-pig','Miniature pig','Sus scrofa domesticus','hoof'],
    ['alpaca-cria','Alpaca cria','Vicugna pacos','hoof'],
    ['llama-cria','Llama cria','Lama glama','hoof'],
  ]],
  ['workingDogs','mammal',[
    ['bernese-mountain-dog','Bernese mountain dog','Canis lupus familiaris','stride'],
    ['farm-dog','Mixed-breed farm dog','Canis lupus familiaris','stride'],
    ['farm-terrier','Jack Russell terrier','Canis lupus familiaris','stride'],
    ['labrador','Labrador retriever','Canis lupus familiaris','stride'],
    ['puppy','Farm puppy','Canis lupus familiaris','stride'],
  ]],
  ['barnCats','mammal',[
    ['black-cat','Black barn cat','Felis catus','stride'],
    ['white-cat','White barn cat','Felis catus','stride'],
    ['calico-cat','Calico barn cat','Felis catus','stride'],
  ]],
  ['rabbitry','mammal',[
    ['german-giant','German giant rabbit','Oryctolagus cuniculus','bound'],
    ['dwarf-rabbit','Dwarf rabbit','Oryctolagus cuniculus','bound'],
    ['domestic-rabbit-kit','Domestic rabbit kit','Oryctolagus cuniculus','bound'],
  ]],
  ['farmSmall','mammal',[
    ['house-mouse','House mouse','Mus musculus','amble'],
    ['brown-rat','Brown rat','Rattus norvegicus','amble'],
    ['black-rat','Black rat','Rattus rattus','amble'],
    ['guinea-pig','Guinea pig','Cavia porcellus','amble'],
  ]],
]) for(const [key,name,latin,motion] of animals) entries.push({key,name,latin,kind,pack,motion})
const animalSpecies=Object.freeze(Object.fromEntries(entries.map(e=>[e.key,Object.freeze(e)])))
const birdKeys=Object.freeze(entries.filter(e=>e.kind==='bird').map(e=>e.key))
const farmPacks=new Set(['equines','cattle','flock','farmyard','companions','cats','poultry',
  'farmWater','farmBirds','paddock','dairy','pasture','smallholding','workingDogs','barnCats','rabbitry','farmSmall'])
const farmAnimalKeys=Object.freeze(entries.filter(e=>farmPacks.has(e.pack)||e.key==='domestic-cat').map(e=>e.key))
const regionalAnimalKeys=Object.freeze([...centralEuropeanKeys,...entries.filter(e=>!insectSpecies[e.key]).map(e=>e.key)])
function animalPackFiles(pack) {
  if(Object.hasOwn(insectPacks,pack)) return packFiles(pack)
  if(!Object.hasOwn(animalPacks,pack)) throw new RangeError('Unknown animal pack '+String(pack))
  return {near:'animals-'+pack+'.glb',far:'animals-'+pack+'-far.glb'}
}

return {animalPacks,animalSpecies,birdKeys,farmAnimalKeys,regionalAnimalKeys,animalPackFiles}
})();
// animaJS/src/frame.js
const m_frame=(()=>{
const {Vector3,Matrix4,Sphere,Frustum}=three;

const X = new Vector3(1, 0, 0)
const Z = new Vector3(0, 0, 1)
const TAU = Math.PI * 2
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const mod = (x, n) => x - n * Math.floor(x / n)
function smooth(a, b, x) {
  const u = clamp((x - a) / (b - a))
  return u * u * (3 - 2 * u)
}

function makeFrame() {
  return { position: new Vector3(), up: new Vector3(0, 1, 0), forward: X.clone(), across: Z.clone() }
}

// +X is anterior, +Y dorsal. Rebuild the third axis after each rotation.
function orient(out, up, forward, bank = 0, pitch = 0) {
  const y = out.up, x = out.forward, z = out.across
  if (!(up.lengthSq() > 1e-18)) throw new RangeError('Missing surface normal')
  y.copy(up).normalize()
  x.copy(forward).projectOnPlane(y)
  if (x.lengthSq() < 1e-12) x.copy(Math.abs(y.x) < 0.8 ? X : Z).projectOnPlane(y)
  x.normalize()
  z.crossVectors(x, y).normalize()
  if (pitch) {
    x.applyAxisAngle(z, pitch)
    y.crossVectors(z, x)
  }
  if (bank) {
    y.applyAxisAngle(x, bank)
    z.crossVectors(x, y)
  }
  return out
}

function offset(out, frame, x, y, z) {
  return out.copy(frame.position).addScaledVector(frame.forward, x)
    .addScaledVector(frame.up, y).addScaledVector(frame.across, z)
}

// Local map in metres. On a sphere, the origin is a point on the base radius.
// The same projection and height function drive both the mesh and the feet.
function makeSurface({ origin = new Vector3(), up = new Vector3(0, 1, 0),
  forward = X, radius = Infinity, height = null, epsilon = 0.00015 } = {}) {
  if (!(radius > 0) || !(epsilon > 0)) throw new RangeError('Invalid surface dimensions')
  const frame = orient(makeFrame(), up, forward)
  frame.position.copy(origin)
  const curved = Number.isFinite(radius)
  const center = curved ? origin.clone().addScaledVector(frame.up, -radius) : null
  const a = new Vector3(), b = new Vector3(), c = new Vector3()
  function point(x, z, t, out) {
    const h = height ? height(x, z, t) : 0
    if (!curved) return offset(out, frame, x, h, z)
    return out.copy(frame.up).multiplyScalar(radius)
      .addScaledVector(frame.forward, x).addScaledVector(frame.across, z)
      .setLength(radius + h).add(center)
  }
  function sample(x, z, t, out = makeFrame()) {
    point(x, z, t, out.position)
    if (!height) {
      if (curved) out.up.subVectors(out.position, center).normalize()
      else out.up.copy(frame.up)
      return orient(out, out.up, frame.forward)
    }
    point(x + epsilon, z, t, a).sub(point(x - epsilon, z, t, c))
    point(x, z + epsilon, t, b).sub(point(x, z - epsilon, t, c))
    out.up.crossVectors(b, a).normalize()
    return orient(out, out.up, a)
  }
  return { point, sample, center, radius, frame }
}

// One update per camera pass. A proper segment/sphere test also keeps a high
// flyer visible just beyond the horizon. World distances are centre distances.
function makeInsectView({ maxDistance = 12, nearSpans = 19, closeSpans = 3.65, planet = null } = {}) {
  if (!(maxDistance > 0) || !(nearSpans >= 0) || !(closeSpans >= 0)) throw new RangeError('Invalid visibility settings')
  const eye = new Vector3(), delta = new Vector3(), toCenter = new Vector3()
  const sphere = new Sphere(), frustum = new Frustum(), vp = new Matrix4()
  let ready = false
  return {
    eye, maxDistance, nearSpans, closeSpans, planet,
    update(camera) {
      camera.updateWorldMatrix(true, false)
      eye.setFromMatrixPosition(camera.matrixWorld)
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      frustum.setFromProjectionMatrix(vp, camera.coordinateSystem, camera.reversedDepth)
      ready = true
      return this
    },
    visible(position, radius = 0) {
      if (!ready) throw new Error('Call view.update(camera) before culling')
      const d2 = delta.subVectors(position, eye).lengthSq()
      if (d2 > (this.maxDistance + radius) ** 2) return false
      if (!frustum.intersectsSphere(sphere.set(position, radius))) return false
      const p = this.planet
      if (!p || d2 < 1e-15 || p.radius <= radius) return true
      toCenter.subVectors(p.center, eye)
      const t = clamp(toCenter.dot(delta) / d2)
      return toCenter.addScaledVector(delta, -t).lengthSq() >= (p.radius - radius) ** 2
    },
  }
}

return {TAU,clamp,mod,smooth,makeFrame,orient,offset,makeSurface,makeInsectView}
})();
// animaJS/src/bird-support.js
const m_bird_support=(()=>{
const {Vector3}=three;
const {makeFrame}=m_frame;

// Both feet share a mesh. Keep just the lower outline,
// including the rear toe. Ignore vertices screened by a lower neighbour
// even when the sole is pitched during a stride. Cached across samplers.
const soles=new WeakMap()
function soleOf(model) {
  if (soles.has(model)) return soles.get(model)
  const part=model.parts.find(p=>p.part==='feet')
  const points=[],positions=part.geo.getAttribute('position')
  const floor=model.foot-part.pivot.y
  for(let i=0;i<positions.count;i++) {
    if(positions.getY(i)<0.8*floor) points.push(new Vector3().fromBufferAttribute(positions,i))
  }
  const slope=model.anchors.digit&&model.anchors.hock[0]>.2*floor?4:.55
  const sole=points.filter((p,i)=>!points.some((q,j)=>
    j<i&&p.distanceToSquared(q)<1e-14 || q.y+slope*Math.hypot(p.x-q.x,p.z-q.z)<p.y))
  soles.set(model,sole)
  return sole
}

function makeBirdSupport(model,surface) {
  const sole=soleOf(model),sample=makeFrame()
  const du=new Vector3(),dv=new Vector3(),u=new Vector3(),v=new Vector3()
  const point=new Vector3(),delta=new Vector3(),target=new Vector3()
  const epsilon=0.0001
  function read(x,z,t,out) {
    if(surface.point) return surface.point(x,z,t,out)
    surface.sample(x,z,t,sample)
    return out.copy(sample.position)
  }
  return function plant(pose,t,base,bob=0) {
    const {forward,up,across,uv}=pose
    // Invert the local tangent map once. The chart can be rotated or
    // curved, so world X/Z and a metre along the surface need not agree.
    read(uv.x+epsilon,uv.y,t,du).sub(base.position)
    read(uv.x,uv.y+epsilon,t,dv).sub(base.position)
    u.crossVectors(up,dv)
    v.crossVectors(du,up)
    const det=du.dot(u)
    if(Math.abs(det)<1e-16) return
    u.multiplyScalar(epsilon/det)
    v.multiplyScalar(epsilon/det)

    const rigid=model.anchors.hock&&pose.footLift
    for(let i=0;i<pose.transforms.feet.length;i++){
      const leg=pose.transforms.feet[i]
      const m=leg.elements
      // Only legacy one-piece legs encode lift as a change of length.
      const lift=rigid?rigid[i]:(1-m[5])*(m[13]-model.foot)
      let extent=Infinity,contact=-Infinity
      for(const toe of sole) {
        target.copy(forward).multiplyScalar(toe.x*m[0]+toe.y*m[4]+toe.z*m[8]+m[12])
          .addScaledVector(across,toe.x*m[2]+toe.y*m[6]+toe.z*m[10]+m[14])
        let x=uv.x+target.dot(u),z=uv.y+target.dot(v)
        for(let i=0;i<3;i++) {
          read(x,z,t,point).sub(base.position)
          delta.subVectors(target,point)
          const dx=delta.dot(u),dz=delta.dot(v)
          if(dx*dx+dz*dz<1e-12) break
          x+=dx
          z+=dz
        }
        const floor=point.dot(up)+model.foot-bob+lift-toe.x*m[1]-toe.z*m[9]
        // A separate toe mesh can translate rigidly. Older one-piece
        // legs stay anchored at the hip and adjust their extension.
        if(model.anchors.hock)contact=Math.max(contact,floor-toe.y*m[5])
        else extent=Math.min(extent,(floor-m[13])/toe.y)
      }
      if(contact>-Infinity){
        m[13]=contact
        if(!rigid)m[5]=1
      }else if(extent>0&&extent<Infinity)m[5]=extent
    }
  }
}

return {makeBirdSupport}
})();
// animaJS/src/stride-tracks.js
const m_stride_tracks=(()=>{
// Side-view reconstruction, Animal Locomotion 706, 707, 716, 720.
// See docs/MOTION.md for the sampling, limits and retargeting method.
// A swing is bracketed by stationary ground contacts. Each key stores
// world travel between the two contacts, clearance in leg lengths, paw
// roll and carpus / hock inclination in radians. All joints use +X forward.
const catStepF=[
  [0,0,0,0],
  [.068,.024,-.473,.424],
  [.224,.055,-.984,.668],
  [.36,.079,-1.341,.574],
  [.56,.088,-1.278,-.123],
  [.757,.086,-.896,-.74],
  [.882,.071,-.445,-.908],
  [.978,.041,-.149,-.87],
  [1,0,0,0]
]
const catStepH=[
  [0,0,0,0],
  [.051,.022,-.442,.172],
  [.212,.062,-.751,-.023],
  [.367,.125,-.789,-.433],
  [.555,.14,-.509,-.846],
  [.734,.113,-.224,-1.175],
  [.854,.076,-.069,-1.339],
  [.97,.034,.026,-1.33],
  [1,0,0,0]
]
const dogTrotF=[
  [0,0,0,0],
  [.018,.026,-.31,.389],
  [.148,.057,-.905,.468],
  [.334,.098,-1.375,.079],
  [.548,.133,-1.256,-.626],
  [.718,.135,-.867,-.858],
  [.842,.109,-.415,-.879],
  [.967,.055,-.088,-.736],
  [1,0,0,0]
]
const dogTrotH=[
  [0,0,0,0],
  [.038,.035,-.549,.552],
  [.185,.076,-.801,.453],
  [.342,.088,-.559,.066],
  [.53,.08,-.301,-.358],
  [.706,.063,-.192,-.507],
  [.831,.041,-.086,-.36],
  [.964,.022,.005,-.33],
  [1,0,0,0]
]
const dogRunF=[
  [0,0,0,0],
  [.061,.084,-1.13,.603],
  [.232,.13,-1.542,.328],
  [.383,.159,-1.703,-.071],
  [.566,.167,-1.496,-.487],
  [.744,.175,-.975,-.802],
  [.88,.179,-.275,-.966],
  [.986,.113,.001,-.902],
  [1,0,0,0]
]
const dogRunH=[
  [0,0,0,0],
  [.044,.11,-.808,.724],
  [.204,.186,-1.418,.775],
  [.372,.2,-1.285,.273],
  [.55,.192,-.75,-.248],
  [.716,.173,-.395,-.492],
  [.849,.126,-.239,-.524],
  [.972,.066,-.119,-.448],
  [1,0,0,0]
]
const catRunF=[
  [0,0,0,0],
  [.078,.103,-.642,.769],
  [.281,.17,-1.254,.492],
  [.429,.236,-1.584,-.022],
  [.586,.287,-1.366,-.742],
  [.74,.277,-.927,-1.085],
  [.863,.226,-.436,-1.118],
  [.978,.127,-.102,-1.076],
  [1,0,0,0]
]
const catRunH=[
  [0,0,0,0],
  [.048,.108,-.9,.891],
  [.199,.179,-1.58,.718],
  [.349,.199,-1.704,.22],
  [.526,.192,-1.363,-.407],
  [.689,.193,-.658,-.87],
  [.809,.173,-.167,-1.059],
  [.959,.099,-.004,-1.153],
  [1,0,0,0]
]

// One gallop cycle from first fore contact. Span ratio and vertical
// displacements for pelvis, shoulder and head, relative to neutral.
const catBack=[
  [1.089,-.128,-.11,-.281],
  [1.035,-.087,-.13,-.303],
  [.943,-.057,-.155,-.311],
  [.802,-.017,-.163,-.311],
  [.776,-.029,-.213,-.327],
  [.799,-.056,-.25,-.329],
  [.869,-.091,-.282,-.329],
  [.945,-.122,-.278,-.297],
  [.988,-.163,-.229,-.271],
  [1.073,-.19,-.17,-.273],
  [1.121,-.2,-.103,-.26],
  [1.128,-.166,-.091,-.272]
]
const dogBack=[
  [1.09,-.118,-.065,-.165],
  [1.003,-.096,-.089,-.205],
  [.882,-.059,-.118,-.205],
  [.881,-.05,-.097,-.182],
  [.905,-.047,-.083,-.183],
  [.913,-.031,-.058,-.137],
  [.975,-.05,-.046,-.126],
  [1.062,-.101,-.053,-.142]
]

const step={front:catStepF,hind:catStepH}
const trot={front:dogTrotF,hind:dogTrotH}
const dogRun={front:dogRunF,hind:dogRunH,back:dogBack,land:[0,.149,.734,.61]}
const catRun={front:catRunF,hind:catRunH,back:catBack,land:[0,.151,.593,.486]}

// Marc Espejo, Pexels 11788445. Near fore and hind limbs are fitted
// separately. Times within the camera sequence give phase only. The
// 390 ms reference period is from Pratt & Loeb (1991). See docs/MOTION.md.
// Thousandths of print travel, standing height and radians. Joint guides
// describe the pad relative to the wrist or hock, proximal angle and
// (fore only) sliding shoulder. Each limb starts at its own touchdown.
const catTrotFore={
  swing:[
    [0,0,-2290],[55,58,-2830],[154,107,-2970],[267,107,-2978],
    [381,100,-2823],[489,87,-2477],[593,78,-2122],[696,153,-1682],
    [789,246,-967],[869,278,-504],[936,236,-428],[984,140,-482],
    [1000,0,-226]
  ],
  joints:[
    [678,-83,86],[288,-298,57],[41,-561,4],[-11,-669,-48],
    [-113,-654,-81],[-518,-630,-97],[-923,-596,-105],[-721,-545,-107],
    [77,-553,-98],[741,-604,-72],[838,-546,-32],[743,-352,8],
    [923,-208,36],[1243,-201,52],[1315,-184,68],[1070,-85,85]
  ]
}

const catTrotHind={
  swing:[
    [0,0,-1829],[46,59,-2207],[116,81,-2254],[204,86,-2119],
    [302,84,-1928],[404,68,-1375],[518,32,-1183],[636,13,-1205],
    [744,25,-1019],[835,59,-633],[908,68,-384],[961,35,-254],
    [1000,0,-184]
  ],
  joints:[
    [755,861],[702,849],[544,702],[272,521],
    [-1,403],[-268,291],[-537,137],[-669,46],
    [-578,111],[-404,254],[-255,369],[19,480],
    [510,627],[948,743],[1035,778],[874,803]
  ]
}

const catTrot={
  period:.39,
  land:[0,.486,.406,.902],duty:[.35,.355,.417,.403],
  limbs:[catTrotFore,catTrotFore,catTrotHind,catTrotHind],
  // Span, hip rise and chest rise after removing the camera drift.
  back:[
    [12,-16,20],[-15,-22,1],[-36,-24,-15],[-39,-21,-19],
    [-20,-12,-5],[10,2,23],[25,14,43],[8,17,34],
    [-28,10,-5],[-53,1,-51],[-43,-1,-71],[-5,8,-52],
    [36,18,-10],[57,19,27],[54,10,43],[36,-4,37]
  ]
}

// Brown et al. (2018), Fig. 6, CC0. One hind limb's mean 3D walk.
// Hip, stifle and tarsal flexion-extension, then hip abduction, in tenths
// of a degree. Phase starts with contact of the hind paw in question.
const catAngles=[
  [878,1372,1164,60],[886,1337,1132,34],[896,1315,1119,39],[918,1323,1129,45],
  [944,1331,1148,45],[980,1328,1166,46],[1027,1311,1169,35],[1082,1289,1168,33],
  [1140,1280,1174,19],[1197,1300,1198,17],[1258,1336,1240,16],[1295,1349,1298,14],
  [1250,1275,1321,45],[1145,1127,1233,67],[1041,1050,1149,73],[959,1038,1082,101],
  [881,1071,1038,136],[848,1182,1055,142],[855,1333,1130,113],[870,1407,1196,86]
]

// Forward reconstruction of the hind swing from the angular profile,
// with stationary endpoints. World travel, lift / hip height, pad pitch.
const catHindStep=[
  [0,0,0],[.033,.036,-.207],[.108,.089,-.438],[.218,.114,-.561],
  [.342,.116,-.597],[.481,.113,-.527],[.63,.108,-.391],[.771,.092,-.243],
  [.894,.067,-.076],[.972,.038,.019],[1,0,0]
]

// Cubic interpolation with reflected endpoint samples for contact, and
// wrapped neighbours for continuous axial motion. No per-frame arrays.
function readTrack(track,phase,lane,loop=false) {
  const end=track.length-1,count=loop?end+1:end
  const p=phase*count,i=Math.min(count-1,Math.floor(p)),j=(i+1)%track.length
  const f=p-i
  const a=track[i?i-1:loop?end:1][lane],b=track[i][lane],c=track[j][lane]
  const d=track[loop?(i+2)%track.length:i+1===end?i:i+2][lane]
  return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
}

return {step,trot,dogRun,catRun,catTrot,catAngles,catHindStep,readTrack}
})();
// animaJS/src/yard-bird-tracks.js
const m_yard_bird_tracks=(()=>{
const {readTrack}=m_stride_tracks;
const {mod,smooth}=m_frame;

// Grossi et al., control chicken, frames 16–46 and 46–78. Phase since
// either touchdown. Tenths of a pixel relative to a 128 px step:
// eye ahead of shoulder, shoulder elevation, eye above shoulder.
// Repeated/interlaced fields in the study rule out using playback speed.
const chicken=[
  [-108,-20,62],[-33,-16,64],[74,0,40],[118,9,11],
  [161,16,-4],[189,22,-21],[181,19,-30],[164,16,-32],
  [115,12,-30],[64,6,-27],[-3,2,-22],[-65,-2,-18],
  [-134,-4,-16],[-198,-11,-10],[-250,-20,2],[-239,-25,26],
]
function chickenStep(cycle,lane) {
  return readTrack(chicken,mod(cycle*2,1),lane,true)*.1
}

// Head height in a hen feeding on compost. Three unequal dips, with
// a sideways reach before the second. The last rebound is much quicker.
// The caller chooses duration. Reach to the soil is solved per bird.
const search=[
  [0,0],[.074,.12],[.147,.169],[.201,.446],[.264,.512],
  [.307,.928],[.349,1],[.386,.824],[.469,.758],[.507,.693],
  [.573,.846],[.621,.923],[.691,1],[.727,.937],[.798,.913],
  [.83,1],[.857,.82],[.901,.496],[.933,.382],[.968,.069],[1,0],
]
function grainDip(u){
  if(u<=0||u>=1)return 0
  let i=0
  while(search[i+1][0]<u)i++
  const a=search[i],b=search[i+1]
  const t=(u-a[0])/(b[0]-a[0])
  return a[1]+(b[1]-a[1])*t*t*(3-2*t)
}

// Indian runner, rear view, four complete cycles. Signed lean measured
// from tail to neck and neck to head, in milliradians. The body changes
// support before the head does. Phase zero is left touchdown.
const runner=[
  [25,43],[70,41],[90,49],[93,46],[84,29],[75,3],[65,-29],[38,-62],
  [-28,-70],[-52,-49],[-70,-36],[-105,-31],[-108,-16],[-76,16],[-51,45],
]
function runnerLean(cycle,lane) {
  return -.001*readTrack(runner,mod(cycle,1),lane,true)
}

// Gosling, bank and water (Canada goose, resized for farm geese).
// Bill pitch and eye height above the throat afloat, then forward and
// vertical eye travel over the shoulder on land. Milliradians and
// thousandths of projected length. The last row joins the loop.
const gosling=[
  [90,25,4,-97],[69,28,-48,-111],[94,12,-69,-93],[133,17,-51,-36],
  [201,0,-45,15],[135,3,-39,46],[128,-10,-13,30],[-5,-12,3,17],
  [-81,-17,47,8],[-94,-25,64,-8],[-141,-15,49,2],[-167,-12,49,46],
  [-127,7,33,56],[-136,6,16,64],[-105,6,2,61],[-7,16,3,-18],
]
function goslingScan(t,lane) {
  return readTrack(gosling,mod(t/3.2,1),lane,true)*.001
}

// Sand-side Laysan duckling, f427–472. The bill skims the sand,
// lifts partway through a shuffle, then plants again. Use the same
// gesture on land. Terrain contact is still the bill solver's job.
const dabble=[
  [0],[.453],[.856],[.957],[1],[.905],[.767],[.654],[.571],
  [.509],[.476],[.401],[.329],[.259],[.301],[.561],[.715],
  [.803],[.941],[1],[.936],[.908],[.826],[.771],[.419],[.152],[0],
]
function ducklingDip(t){
  return Math.min(1,Math.max(0,readTrack(dabble,mod(t,1),0)))
}

// A duckling drops its bill and then reaches over the breast as the
// feet lose support. The exit shows the same low reach in reverse.
// Frames 0–18 and 176–204. Index by immersion so a crossing can stop
// or reverse without an extra clock. Ends have zero correction.
const bank=[
  [0,0],[.019,-.017],[.081,-.075],[.185,-.19],[.258,-.243],
  [.211,-.183],[.142,-.087],[.071,-.034],[.019,-.006],[0,0],
]
function bankReach(depth,lane){
  return readTrack(bank,depth,lane)
}

// Feral pigeon, Berlin. Remove camera motion using the paving, then
// subtract uniform forward travel from the eye position over one step.
// The first two contacts bracket an almost stationary glance.
const eye=[[218],[139],[59],[-22],[-103],[-177],[-239],[-206],[-96],[45],[168],[215]]
function pigeonHold(cycle) {
  return .001*readTrack(eye,mod(2*cycle+.337,1),0,true)
}

// A white stork near Cernay. The ankle goes up before it comes forward.
// Progress along the projected print-to-print line, then elevation above
// that line in exposed leg lengths. Both lanes are in thousandths.
const wader=[
  [0,0],[11,37],[36,100],[86,147],[156,168],[249,181],[359,184],
  [476,176],[612,157],[738,119],[848,70],[932,35],[982,8],[1000,0]
]
function storkStep(swing,lane) {
  return .001*readTrack(wader,swing,lane)
}

const gait=Object.freeze({
  // Cycle frequencies are nominal playback settings. The runner and
  // mallard views bound the pace. The chicken contributes phase shape.
  hen:Object.freeze({cycleHz:1.60,stance:0.59,bodyBob:0.026,headCounter:0.035,roll:0}),
  'domestic-pigeon':Object.freeze({cycleHz:1.92,stance:.679,bodyBob:.036,headCounter:.051,roll:0}),
  'runner-duck':Object.freeze({cycleHz:2.03,stance:0.594,bodyBob:0.021,headCounter:0.052,roll:0.065}),
  'domestic-duck':Object.freeze({cycleHz:1.53,stance:0.58,bodyBob:0.024,headCounter:0.045,roll:0.048}),
  'domestic-drake':Object.freeze({cycleHz:1.53,stance:0.58,bodyBob:0.024,headCounter:0.045,roll:0.048}),
  duckling:Object.freeze({bodyBob:0.014,headCounter:0.028,roll:0}),
  gosling:Object.freeze({bodyBob:0.017,headCounter:0.032,roll:0}),
})

const water=Object.freeze({
  // Only the body silhouette is visible above water in these clips; the
  // hidden paddle rate stays on the family profile in birds.js.
  duckling:Object.freeze({heave:0.012,pitch:0.012,dip:0.008,headDip:0.12}),
  gosling:Object.freeze({heave:0.015,pitch:0.014,dip:0.010,headDip:0.12}),
})

function yardBirdGait(key) {
  return gait[key]??null
}

function yardBirdWaterTrack(key) {
  return water[key]??null
}

// Side-view measurements from the white hen in seconds 116–127 of the
// credited sand-bath clip. Fields are (seconds, (bodyY-combY)/bodyHeight,
// bodyBoxWidth/330 px, mean 5 Hz image-difference). The last sample is an
// eased loop seam for the compact 12 s action, not an observed recovery.
const dust=[
  [0,.257,.879,5.925],[1,.334,.882,4.938],[2,.014,1.436,14.119],
  [3,.096,1.112,8.828],[4,.241,1.009,2.822],[5,.276,1.006,1.599],
  [6,.319,1.055,10.559],[7,.368,1.009,6.582],[8,.346,1.167,8.689],
  [9,.311,1.000,4.638],[10,.282,1.045,1.622],[11,.080,1.321,32.862],
  [12,.257,.879,5.925],
]

const dustFields=['headRise','silhouette','motion']
function sample(table,time,out,fields) {
  if(!Number.isFinite(time))throw new TypeError('Expected finite track time')
  const t=Math.max(table[0][0],Math.min(table[table.length-1][0],time))
  let lo=0
  while(lo<table.length-2&&t>table[lo+1][0])lo++
  const a=table[lo],b=table[lo+1],u=(t-a[0])/(b[0]-a[0])
  for(let i=0;i<fields.length;i++)out[fields[i]]=a[i+1]+(b[i+1]-a[i+1])*u
  return out
}

function sampleHenDustTrack(time,out={}) {
  return sample(dust,time,out,dustFields)
}

// Sofia Zoo, 25 Hz. Height of the upper train edge relative to the
// blue breast and descent of the breast, every fourth frame from 243.
// The male turns during the lift. The rise is clearer than the width.
const raising=[
  [8,275],[10,277],[17,281],[33,289],[53,295],[81,301],[119,316],
  [153,322],[178,329],[199,332],[215,333],[237,340],[251,341]
]
// Lateral and vertical positions of the turkey's wattle during a turn.
// Use the timing of the turn. Projected travel includes body rotation.
const wattle=[
  [297,259],[298,257],[300,255],[304,253],[310,253],[320,251],[336,250],
  [365,243],[397,241],[427,243],[442,243],[454,248],[482,249]
]
// Red comb centre and first visible upper white coverts on the lek.
// Local camera frames 3942–4056 in increments of six. Some increase
// in the area is due to the male turning in place.
const lek=[
  [335,165,73],[335,165,77],[318,150,492],[308,154,828],[283,173,817],
  [274,177,802],[270,177,824],[268,178,968],[269,178,1061],[269,178,851],
  [268,177,820],[268,177,750],[268,178,646],[268,177,592],[268,178,544],
  [268,178,547],[268,177,535],[268,177,544],[267,180,536],[265,180,543]
]
const at=(track,time,lane)=>readTrack(track,Math.min(1,Math.max(0,time)),lane)
const envelope=(q,a,b,c,d)=>smooth(a,b,q)*(1-smooth(c,d,q))
const peacockTrainRattleHz=25.6
const peacockTrainShiverHz=10.4
const peacockWingShakeHz=5.4
function samplePeacockDisplayTrack(q,out={}) {
  if(!Number.isFinite(q))throw new TypeError('Expected finite track time')
  const rise=Math.min(1,Math.max(0,(at(raising,q/1.92,0)-8)/243))
  const lower=1-smooth(9.49,11.74,q)
  out.raise=rise*lower
  out.spread=envelope(q,.351,2.6,8.8,11.57)
  out.tuck=(at(raising,q/1.92,1)-275)/66*lower
  // Shivering erects the coverts, rattling follows in short bouts.
  out.shiver=envelope(q,.25,.68,1.82,2.63)
  out.rattle=envelope(q,2.76,3.04,4.23,4.48)+envelope(q,5.08,5.37,7.26,7.61)
  out.wing=envelope(q,1.87,2.46,3.16,3.87)+envelope(q,5.52,6,6.42,7.13)
  return out
}

function sampleCourtship(key,q,out={}) {
  if(key==='indian-peacock'){
    samplePeacockDisplayTrack(q,out)
    out.turn=.173*out.tuck
    out.nod=-.074*out.tuck
    out.body=.019*out.raise
    out.neck=-.156*out.tuck
    return out
  }
  const tom=key==='turkey',black=key==='black-grouse'
  const hold=envelope(q,.38,tom?2.16:black?1.39:2.55,9.52,11.54)
  out.raise=hold
  out.spread=envelope(q,.66,tom?2.73:black?1.69:2.97,9.22,11.19)
  out.body=(tom?-.041:black?.034:.083)*hold
  out.neck=(tom?.143:black?.015:.119)*hold
  out.wing=envelope(q,.68,tom?2.37:2.26,9.17,11.18)
  if(tom) {
    const t=(q-2.56)/3.003
    out.turn=hold*((at(wattle,t,0)-297)*.0031-.274)
    out.nod=hold*((259-at(wattle,t,1))*.006-.212)
  }else{
    const t=(q-(black?.27:2.02))/4.56
    out.turn=hold*((335-at(lek,t,0))*.0061-.157)*(black?1:.411)
    out.nod=hold*((165-at(lek,t,1))*.006+(black?.064:.198))
    if(black)out.spread*=.81+.19*smooth(75,1013,at(lek,t,2))
  }
  return out
}

return {chickenStep,grainDip,runnerLean,goslingScan,ducklingDip,bankReach,pigeonHold,storkStep,yardBirdGait,yardBirdWaterTrack,sampleHenDustTrack,peacockTrainRattleHz,peacockTrainShiverHz,peacockWingShakeHz,samplePeacockDisplayTrack,sampleCourtship}
})();
// animaJS/src/bird-legs.js
const m_bird_legs=(()=>{
// The ankle sits behind the line from the leg socket to the digits.
// Build the two exposed sections once per sampler. The original toe
// matrix stays authoritative for grip, water, flight and curved ground.
const {Matrix4,Quaternion,Vector2,Vector3}=three;
const {TAU,makeFrame,mod,smooth}=m_frame;
const {pigeonHold,storkStep}=m_yard_bird_tracks;

// Predict the middle of stance on the same path used by the trunk.
// Read a planted foot at the current surface time, even when the path
// station is in the past. This keeps both yaw and position on the print.
function birdSteps(model,entry,site,path,phase) {
  const {feet:[x0,y0],width:[az]}=model.anchors
  const length=y0-model.foot
  const wade=entry.habitat==='wade',radius=wade?.39:Math.min(entry.length,.39)
  const pigeon=entry.profile==='pigeon'
  const stride=length*(wade?.923:1.518),duty=wade?.695:pigeon?.679:.606
  const rotate=new Matrix4(),ball=model.anchors.ball[1]
  const toeLength=model.anchors.digit[0]
  const neckRise=pigeon?model.anchors.head[1]-model.anchors.neck[1]:0
  const rate=Math.round(TAU*radius/stride)*.7/TAU
  const at=new Vector2(),lo=new Vector2(),hi=new Vector2(),sample=makeFrame()
  const toe=new Vector3(),landing=new Vector3(),bearing=new Vector3(),turn=new Vector3()
  const footLift=[0,0],support=[true,true]
  function print(now,dt,side,station,point,dir) {
    let a
    if(station){
      at.set(station.x,station.z)
      a=station.heading
    }else if(path) {
      const t=now+dt
      path(t,at);path(t-.007,lo);path(t+.007,hi)
      if(!Number.isFinite(at.x+at.y+lo.x+lo.y+hi.x+hi.y))throw new RangeError('Bird path must return finite metre coordinates')
      a=hi.distanceToSquared(lo)>1e-14?Math.atan2(hi.y-lo.y,hi.x-lo.x):phase
    }else{
      const angle=(now+dt)*.7+phase
      at.set(radius*Math.sin(angle),-.49*radius*Math.cos(angle))
      a=Math.atan2(.49*Math.sin(angle),Math.cos(angle))
    }
    const c=Math.cos(a),s=Math.sin(a)
    site.sample(at.x+x0*c-side*s,at.y+x0*s+side*c,now,sample)
    point.copy(sample.position)
    dir.copy(sample.forward).multiplyScalar(c).addScaledVector(sample.across,s)
  }
  return function steps(pose,t,plant,distance,speed) {
    const travel=(distance==null?t*rate:distance/stride)+phase/TAU
    const weight=speed==null?1:smooth(0,.27*length,speed)
    const period=speed==null?1/rate:stride/Math.max(speed,length*.79)
    if(pigeon&&neckRise>0&&weight>0){
      const theta=.7*t+phase
      const step=speed==null?.35*radius/rate*Math.hypot(Math.cos(theta),.49*Math.sin(theta)):.5*stride
      const dx=pigeonHold(travel)*step*weight
      pose.transforms.head.elements[12]+=dx
      pose.transforms.neck.elements[4]+=dx/neckRise
    }
    pose.support=support
    pose.footLift=footLift
    for(let i=0;i<2;i++){
      const side=az*.334*(i?1:-1),leg=pose.transforms.feet[i]
      const u=mod(travel+i*.5,1),dt=(.5*duty-u)*period
      let x=x0,z=side,lift=0,yaw=0,roll=0
      if(weight>0){
        print(t,dt,side,path?.stance?.(i,u,duty,t+dt),toe,bearing)
        if(u>duty){
          const k=(u-duty)/(1-duty),swing=wade?storkStep(k,0):smooth(0,1,k)
          print(t,dt+period,side,null,landing,turn)
          const span=Math.min(1,toe.distanceTo(landing)/(.61*length))
          toe.lerp(landing,swing)
          bearing.lerp(turn,swing)
          if(wade){
            const pad=weight*span*length*storkStep(k,1)
            // Roll the long toes down while leaving clearance below
            // the lowest claw. Unroll them before taking weight again.
            roll=-Math.asin(Math.min(.794,.592*pad/toeLength))
            lift=pad+toeLength*Math.sin(roll)
          }else lift=weight*span*length*.281*Math.sin(Math.PI*k)**1.68
        }
        toe.sub(pose.position)
        x+=weight*(toe.dot(pose.forward)-x)
        z+=weight*(toe.dot(pose.across)-z)
        yaw=weight*Math.atan2(bearing.dot(pose.across),bearing.dot(pose.forward))
      }
      support[i]=lift===0
      footLift[i]=lift
      leg.makeRotationY(-yaw)
      if(roll)leg.multiply(rotate.makeRotationZ(roll))
      const m=leg.elements
      leg.setPosition(x-ball*m[4],y0+ball*(1-m[5])+(plant?0:lift-toeLength*Math.sin(roll)),z-ball*m[6])
    }
  }
}


// Rotate the digits about the ball after the leg swings clear. Rotating
// about the hip alone leaves the long middle toe pointing at the ground.
// Preserve the loaded talon pose and the ankle of older, one-piece rigs.
function foldDigits(foot,anchors,angle,k) {
  if(!anchors.digit||k<=0)return
  const m=foot.elements,b=anchors.ball[1],hip=anchors.feet
  const x=m[12]+b*m[4],y=m[13]+b*m[5],z=m[14]
  const target=angle+(-2.976-angle)*k
  foot.makeRotationZ(target)
  foot.setPosition(x+(hip[0]+b*.813-x)*k-b*m[4],
    y+(hip[1]+anchors.width[1]*.139-y)*k-b*m[5],z)
}

// The swan has a separate, shallower flight body. Move the hidden
// thigh socket with the leg folded back against the rump.
function airLeg(root,width) {
  root.x=-.567*width[2]
  root.y=.059*width[1]
}

function birdLegs(model,transforms) {
  const {hock,ball,feet,width}=model.anchors
  if(!hock||!ball)return null
  if(transforms&&!transforms.feet){
    transforms.tibia=transforms.shank=null
    return null
  }
  const restA=new Vector3(...feet),restB=new Vector3(...hock),restC=new Vector3(...ball)
  const upper=restB.clone(),lower=restC.clone().sub(restB)
  const a=upper.length(),b=lower.length()
  upper.normalize()
  lower.normalize()
  const axis=new Vector3(),pole=new Vector3(),q=new Quaternion()
  const A=new Vector3(),B=new Vector3(),C=new Vector3()
  if(transforms){
    transforms.tibia=[new Matrix4(),new Matrix4()]
    transforms.shank=[new Matrix4(),new Matrix4()]
  }
  const reach=a+b,fold=Math.abs(a-b)
  const dir=new Vector3()
  function segment(m,bind,start,end){
    q.setFromUnitVectors(bind,dir.subVectors(end,start).normalize())
    m.makeRotationFromQuaternion(q).setPosition(start)
  }
  return function solve(t,tuck=0,afloat=0){
    if(!t.feet)return
    for(let i=0;i<2;i++){
      const side=i?1:-1
      const toes=t.feet[i]
      A.copy(restA)
      A.z=side*width[0]*.334
      if(t.body)A.applyMatrix4(t.body)
      else if(t.neckAir)airLeg(A,width)
      C.copy(restC).applyMatrix4(toes)
      axis.subVectors(C,A)
      const length=axis.length()
      if(length<.000001)axis.set(0,-1,0)
      else axis.divideScalar(length)
      // Let the knee slide inside the feathered thigh. Smoothly approach
      // both limits to keep the hock from reversing at full extension.
      const e=.897*reach,f=fold+.121*reach,r=.089*reach
      const soft=length>e?e+r*(1-Math.exp((e-length)/r)):
        length<f?f-r*(1-Math.exp((length-f)/r)):length
      // Paddling supplies a reachable arc with its own extension limit.
      // Return the hip to the socket continuously as the load comes off.
      const d=soft+afloat*(Math.max(fold,Math.min(length,reach))-soft)
      A.addScaledVector(axis,length-d)
      const along=(a*a+d*d-b*b)/(2*d)
      const radius=Math.sqrt(Math.max(0,a*a-along*along))
      // In a dust hollow the lower leg swings across the breast and
      // its projection can vanish. Keep the bend pointing backwards.
      pole.set(axis.y*(1-tuck)-tuck,-axis.x*(1-tuck)+.17*tuck,side*.116)
        .projectOnPlane(axis).normalize()
      B.copy(A).addScaledVector(axis,along).addScaledVector(pole,radius)
      segment(t.tibia[i],upper,A,B)
      segment(t.shank[i],lower,B,C)
    }
  }
}

return {birdSteps,foldDigits,airLeg,birdLegs}
})();
// animaJS/src/bird-paddles.js
const m_bird_paddles=(()=>{
const {Matrix4,Vector3}=three;
const {airLeg}=m_bird_legs;
const {makeFrame,mod,orient,TAU}=m_frame;
const {readTrack}=m_stride_tracks;

// Stereo, 250 Hz, 31 sweeps from 30 trials. Each row gives the stroke-side
// hock x and rise in thousandths of trunk length, fan width per mille,
// then tarsometatarsus and middle toe angle from down in mrad, and lateral
// toe displacement per mille of toe length. Both feet share the same loop.
const sweep=[
  [43,2,147,-1002,480,-14],[46,2,183,-950,218,24],
  [45,5,299,-706,56,40],[38,14,583,-294,28,54],
  [30,25,858,182,100,70],[22,37,969,579,221,109],
  [6,45,947,921,427,143],[-6,50,893,1198,660,194],
  [-8,56,874,1370,891,227],[-6,63,859,1430,1113,139],
  [-1,70,763,1425,1337,45],[3,76,615,1328,1523,6],
  [11,75,447,1154,1657,-36],[14,72,353,959,1731,-78],
  [7,73,298,755,1724,-100],[11,70,272,554,1677,-103],
  [18,62,255,397,1635,-98],[15,55,230,232,1592,-106],
  [14,53,207,69,1528,-109],[16,44,193,-87,1439,-102],
  [29,32,183,-227,1318,-89],[33,24,175,-417,1196,-68],
  [23,17,154,-671,1000,-29],[29,8,138,-877,749,-42]
]

// The toes rotate through the vertical on entry into the water. A
// walking sole samples only the underside. Here either face or an edge
// can meet the bed. Project the whole fan onto the local bed normal and
// move its socket before solving the two rigid leg lengths.
function liftWebbedFeet(model){
  if(!model.anchors.paddleTip)return null
  const toe=model.parts.find(o=>o.part==='feet').geo.getAttribute('position')
  const axes=makeFrame(),delta=new Vector3()
  return function clear(pose,bed,scale){
    const up=bed.up
    orient(axes,pose.up,pose.forward,pose.bank,pose.pitch)
    const x=axes.forward.dot(up),y=axes.up.dot(up),z=axes.across.dot(up)
    const level=delta.subVectors(pose.position,bed.position).dot(up)/scale
    for(const blade of pose.transforms.feet){
      const m=blade.elements
      const a=m[0]*x+m[1]*y+m[2]*z,b=m[4]*x+m[5]*y+m[6]*z,c=m[8]*x+m[9]*y+m[10]*z
      let min=Infinity
      for(let j=0;j<toe.count;j++){
        const d=a*toe.getX(j)+b*toe.getY(j)+c*toe.getZ(j)
        if(d<min)min=d
      }
      const lift=-(level+m[12]*x+m[13]*y+m[14]*z+min)
      if(lift>0){
        m[12]+=lift*x
        m[13]+=lift*y
        m[14]+=lift*z
      }
    }
  }
}

// The videos are of submerged birds. Retarget the smaller surface stroke
// around a fixed hip. Duckling cadence comes from surface footage. Length
// scaling for other ages and sizes is a playback choice.
function makePaddles(model,length,phase,flight) {
  const {feet,hock,ball,paddleTip,width}=model.anchors
  if(!paddleTip||!hock||!ball)return null
  const heel=new Vector3(...hock),pad=new Vector3(...ball)
  const tip=new Vector3(...paddleTip).sub(pad)
  const tilt=Math.atan2(tip.x,-tip.y)
  const a=heel.length(),b=heel.distanceTo(pad)
  const out=.053,along=Math.sqrt(1-out*out)
  const rate=3.78*Math.sqrt(.17/length)
  const narrow=model.key==='great-crested-grebe'?.81:1
  const root=new Vector3(),target=new Vector3(),shift=new Vector3()
  const turn=new Matrix4()
  return function paddle(t,body,toes,i) {
    const sign=i?1:-1
    root.fromArray(feet)
    root.z=sign*width[0]*.334
    if(body)root.applyMatrix4(body)
    else if(flight&&model.anchors.airHead)airLeg(root,width)
    let spread,upper,lower,blade,roll
    if(flight){
      spread=.31
      upper=1.605
      lower=1.313
      blade=1.457
      roll=.072
    }else{
      const u=mod(t*rate+phase/TAU+i*.5,1)
      upper=.644+(.046-.001*readTrack(sweep,u,0,true))*3.08+.0071*readTrack(sweep,u,1,true)
      spread=.126+.843*readTrack(sweep,u,2,true)*.001
      lower=.084+.000778*readTrack(sweep,u,3,true)
      blade=.000927*readTrack(sweep,u,4,true)
      roll=.000836*readTrack(sweep,u,5,true)
    }
    // Move the digit socket along the two measured arcs, then turn the
    // toes about that socket. The hip stays put even at full extension.
    target.set(along*(-a*Math.sin(upper)-b*Math.sin(lower)),
      along*(-a*Math.cos(upper)-b*Math.cos(lower)),sign*out*(a+b)).add(root)
    toes.makeRotationZ(-blade).multiply(turn.makeRotationX(-sign*roll))
      .multiply(turn.makeRotationZ(-tilt)).scale(shift.set(1,1,narrow*spread))
    toes.setPosition(target.sub(shift.copy(pad).applyMatrix4(toes)))
  }
}

return {liftWebbedFeet,makePaddles}
})();
// animaJS/src/bird-flight-tracks.js
const m_bird_flight_tracks=(()=>{
const {readTrack}=m_stride_tracks;
const {TAU,clamp,smooth}=m_frame;

// The two rigid parts rotate about the shoulder, then the moving wrist.
// Radians × 1000 in local XYZ order: elevation, sweep, chord pitch at each
// joint, plus head and tail deviations where those markers were present.
// See docs/MOTION.md for fits, rejected channels and species transfers.
const level = [
  [229,-177,138,-920,-860,350,-4,-22],[447,-192,127,-798,-896,330,-1,-28],
  [644,-184,115,-679,-897,295,5,-32],[801,-151,99,-570,-864,246,16,-33],
  [881,-99,89,-472,-797,191,24,-32],[882,-44,79,-364,-703,132,26,-27],
  [820,3,61,-224,-585,74,26,-20],[696,33,40,-64,-452,19,28,-10],
  [528,48,21,89,-309,-28,27,-1],[340,57,10,195,-160,-64,25,7],
  [151,70,9,230,-29,-86,25,17],[-29,83,14,189,60,-97,17,26],
  [-190,99,19,90,107,-97,2,33],[-329,113,28,-40,119,-87,-7,35],
  [-448,124,42,-179,109,-65,-15,34],[-545,134,64,-316,79,-33,-21,30],
  [-603,139,92,-446,27,10,-25,22],[-612,133,120,-574,-53,59,-27,14],
  [-577,114,144,-704,-155,111,-27,8],[-514,86,162,-829,-267,164,-26,4],
  [-426,45,172,-937,-391,217,-24,0],[-311,-13,172,-1019,-527,271,-20,-4],
  [-165,-74,165,-1051,-663,318,-16,-9],[16,-136,153,-1016,-780,347,-10,-15]
]
const launch = [
  [715,169,323,-1100,-620,430],[1001,73,149,-989,-808,414],
  [1258,68,-49,-790,-923,374],[1400,143,-182,-543,-923,309],
  [1400,175,-175,-279,-765,204],[1340,143,-165,-20,-549,81],
  [1195,87,-176,207,-352,-35],[923,16,-175,361,-165,-119],
  [614,-47,-162,459,22,-176],[313,-73,-143,504,208,-211],
  [35,-56,-122,504,380,-227],[-203,-6,-91,379,515,-215],
  [-373,70,-32,102,593,-164],[-499,142,56,-275,611,-82],
  [-638,182,145,-635,611,10],[-808,203,208,-895,601,98],
  [-931,219,260,-1036,572,195],[-921,245,320,-1094,536,307],
  [-855,356,342,-1100,474,408],[-733,513,342,-1100,377,430],
  [-523,650,342,-1100,247,430],[-142,584,342,-1100,60,430],
  [199,438,342,-1100,-170,430],[475,296,342,-1100,-394,430]
]
const brake = [
  [664,319,342,-1100,-774,430],[981,118,248,-1025,-920,430],
  [1288,12,55,-796,-923,396],[1400,-2,-76,-491,-832,296],
  [1400,-6,-126,-204,-640,177],[1317,-31,-134,28,-440,66],
  [1138,-72,-125,204,-293,-23],[895,-103,-111,341,-168,-93],
  [639,-105,-102,446,-36,-148],[391,-74,-95,504,118,-193],
  [151,-35,-85,504,287,-221],[-53,30,-74,428,445,-229],
  [-210,142,-48,192,566,-202],[-342,265,11,-183,611,-132],
  [-482,348,92,-562,611,-45],[-628,371,170,-844,582,44],
  [-764,395,235,-1036,513,156],[-792,408,300,-1100,416,280],
  [-740,489,342,-1100,300,387],[-640,645,342,-1100,158,430],
  [-470,801,342,-1100,-17,430],[-147,833,342,-1100,-219,430],
  [197,747,342,-1100,-425,430],[446,555,342,-1100,-609,430]
]

// Centre of the two shoulder markers during the initial climb in flight 02.
// 24-frame samples at 240 Hz. Rescale the ascent to the specimen loop.
const climb=[[0],[101],[201],[305],[396],[476],[529],[562],[576]]
function pigeonClimb(seconds) {
  return readTrack(climb,clamp(seconds/.8),0)/576
}

const columba=Object.freeze({wingbeatHz:6.59,launchHz:8.28})
const rate=wingbeatHz=>Object.freeze({wingbeatHz})
const tracks=Object.freeze({
  'domestic-pigeon':columba,
  'feral-pigeon':columba,
  // Horizontal flight, Williamson et al. Chick and gosling cannot fly.
  mallard:Object.freeze({wingbeatHz:8.4,launchHz:8.9}),
  // Observed flapping in free flight, Pennycuick, table 2.
  'mute-swan':rate(3.38),'wood-pigeon':rate(5.61),cormorant:rate(4.83),
  'black-headed-gull':rate(3.27),'carrion-crow':rate(3.84),
  'red-kite':rate(2.88),sparrowhawk:rate(5.1),starling:rate(10.6),chaffinch:rate(18.2),
  'barn-swallow':rate(7.8),'house-martin':rate(10),swift:rate(8.6),
  'barn-owl':rate(4.15),
  // Native frame timing matters here. Sampling this clip at 10 Hz
  // aliases the faster hovering bout down to about 2.4 Hz.
  kestrel:Object.freeze({wingbeatHz:6.75,hoverHz:7.57}),
  // About one short active stroke followed by four beats' worth of
  // gliding. Do not treat the whole interstroke interval as a flap.
  buzzard:Object.freeze({wingbeatHz:1.953125,soarCycles:5}),
  'grey-heron':Object.freeze({wingbeatHz:2.4}),
  'great-egret':Object.freeze({wingbeatHz:2.4}),
})

function birdFlightTrack(key) {
  return tracks[key]??null
}

// Integrate the extra frequency over one cycle of surplus work. It
// decays to zero speed without a phase discontinuity on returning to level flight.
function launchSurplus(age,deltaHz) {
  const x=clamp(.5*age*deltaHz,0,1)
  return TAU*x*(2-x*x*(2-x))
}

function buzzardGlide(stroke) {
  const q=stroke/TAU
  // Active around the rising stroke. Full extension at either end.
  return smooth(.245,.498,Math.abs(q-5*Math.round(q/5)))
}

function pigeonStroke(out,stroke,depart=0,arrive=0) {
  const t=stroke/TAU,u=t-Math.floor(t)
  for(let i=0;i<8;i++){
    let v=readTrack(level,u,i,true)
    if(i<6) {
      if(depart>0)v+=depart*(readTrack(launch,u,i,true)-v)
      if(arrive>0)v+=arrive*(readTrack(brake,u,i,true)-v)
    }
    out[i]=v*.001
  }
  return out
}

// Ascending chukar. Two sternal projections of a single XROMM trial
// (Baier et al., S3) plus the S5 mean for cross-checking the reversal.
// The distal landmark is a digit. Feather reach is rig-specific.
const chukar=[
  [363,-5,279,-1177,-637,441],[620,61,228,-1016,-686,395],
  [839,125,155,-767,-678,315],[977,182,87,-492,-607,228],
  [1014,216,40,-243,-500,152],[961,218,15,-52,-382,90],
  [846,190,4,80,-263,40],[705,139,-3,162,-138,-4],
  [555,78,-9,202,-9,-43],[396,14,-9,199,114,-72],
  [235,-54,-1,162,215,-88],[75,-120,12,105,286,-95],
  [-87,-174,28,44,328,-94],[-260,-218,42,-13,340,-86],
  [-444,-259,57,-68,322,-70],[-622,-302,72,-129,275,-46],
  [-762,-335,91,-209,204,-14],[-842,-349,114,-328,117,29],
  [-850,-343,143,-498,16,85],[-781,-316,181,-710,-94,156],
  [-635,-273,222,-931,-213,237],[-425,-217,259,-1116,-335,322],
  [-173,-148,286,-1221,-453,395],[95,-75,296,-1230,-555,439]
]
function galliformStroke(out,stroke) {
  const t=stroke/TAU,u=t-Math.floor(t)
  for(let i=0;i<6;i++)out[i]=readTrack(chukar,u,i,true)*.001
  return out
}

// Side-view kestrel. 30 distinct video frames, eye-to-tail reference,
// projected wrist, primary tip and pitch. Depth comes from the fit.
const falcon = [
  [277,159,-18,-407,-619,267,61,17],[510,140,-58,-316,-660,249,97,23],
  [742,154,-71,-232,-647,220,123,27],[937,182,-60,-163,-592,184,136,30],
  [1055,199,-34,-111,-512,145,137,32],[1085,191,-6,-70,-424,103,127,32],
  [1037,152,15,-32,-338,61,109,32],[938,88,28,9,-256,20,86,31],
  [813,8,33,54,-180,-17,61,27],[681,-71,33,97,-114,-49,35,22],
  [544,-135,32,126,-63,-72,10,14],[400,-168,32,132,-27,-86,-14,4],
  [249,-161,34,107,-6,-89,-37,-7],[96,-108,39,52,9,-81,-61,-19],
  [-51,-12,50,-29,22,-62,-84,-30],[-188,117,70,-131,36,-33,-105,-39],
  [-313,261,99,-246,51,5,-122,-44],[-419,395,134,-364,57,51,-133,-45],
  [-485,490,166,-468,39,100,-133,-42],[-485,522,185,-542,-19,149,-123,-34],
  [-409,488,180,-580,-120,194,-100,-24],[-278,407,149,-582,-254,231,-67,-13],
  [-117,307,99,-550,-398,259,-26,-2],[66,218,39,-489,-527,271,19,8]
]

// Heron shoulder and wrist angles, plus buzzard projected span deficit.
// Each column is phase-aligned independently of playback frequency.
const broad = [
  [382,-652,313],[474,-569,310],[559,-355,286],[636,-119,236],
  [686,80,147],[643,133,85],[483,167,51],[228,169,24],
  [17,-16,7],[-155,-206,7],[-271,-275,20],[-378,-280,64],
  [-444,-281,148],[-383,-314,227],[-172,-425,259],[167,-594,282]
]

// Six overhead cycles determine span and fore-aft sweep. A parrotlet
// side view constrains elevation through the fast recovery, where a flat
// projection alone has two possible solutions. Transfer by wing shape.
const compact = [
  [533,837,281,-1108,-726,403],[904,588,86,-913,-919,333],
  [1117,322,-20,-661,-915,236],[1144,108,-49,-410,-772,138],
  [999,-22,-36,-196,-579,56],[722,-72,-4,-46,-403,-1],
  [403,-41,10,42,-224,-45],[89,22,19,55,-68,-71],
  [-174,100,30,0,56,-77],[-348,191,50,-107,139,-65],
  [-424,309,89,-253,174,-35],[-436,458,151,-445,157,23],
  [-402,615,232,-678,77,111],[-311,767,323,-921,-60,221],
  [-134,898,404,-1109,-235,328],[156,940,408,-1178,-460,398]
]
// Matched wrist centres and primaries, including the opposite wing
// where visible. The clips supply phase. Cadence comes from measured
// flight, since playback speed in the two recordings is uncertain.
const mallard=[
  [47,-152,114,-362,-79,169],[303,-204,95,-299,-107,156],
  [524,-232,76,-224,-110,135],[699,-225,60,-144,-83,110],
  [805,-184,47,-74,-31,83],[810,-126,38,-28,31,58],
  [745,-70,30,3,94,37],[640,-28,24,26,152,17],
  [522,0,18,50,207,-1],[388,19,15,68,255,-16],
  [241,32,14,79,297,-27],[86,45,16,82,330,-33],
  [-77,45,21,82,346,-35],[-259,35,27,74,345,-33],
  [-474,20,33,49,331,-24],[-667,7,40,19,310,-10],
  [-815,0,50,-16,285,7],[-904,-2,60,-60,255,28],
  [-870,-14,71,-95,212,48],[-774,-42,83,-136,155,70],
  [-686,-83,94,-207,90,99],[-559,-116,105,-282,29,128],
  [-391,-130,115,-344,-18,152],[-192,-125,122,-379,-48,168]
]
const swan=[
  [132,63,194,-845,127,212],[268,-34,166,-743,64,198],
  [392,-133,131,-596,17,171],[523,-205,98,-434,-6,136],
  [642,-245,73,-281,-1,99],[693,-274,54,-168,20,67],
  [678,-274,40,-98,69,41],[610,-248,32,-64,142,20],
  [528,-217,25,-47,227,3],[426,-178,22,-46,316,-10],
  [350,-124,22,-34,397,-23],[264,-64,22,-29,465,-31],
  [169,-21,26,-35,514,-33],[79,11,35,-41,541,-31],
  [-9,51,48,-57,561,-24],[-104,86,63,-87,563,-12],
  [-170,124,83,-130,556,4],[-223,161,106,-199,536,25],
  [-235,192,133,-298,503,53],[-237,212,160,-438,457,90],
  [-205,218,187,-588,400,128],[-169,229,210,-738,347,166],
  [-103,216,219,-838,283,194],[4,168,217,-877,213,210]
]
// Gull, 20 alternate frames, including both wrists and both tips.
// A tern keeps the folded-hand timing but has a smaller, faster wing.
const gull = [
  [275,53,-86,-420,-63,134],[399,42,-82,-346,-8,137],
  [492,38,-70,-254,66,127],[543,42,-49,-167,141,107],
  [538,28,-22,-96,188,79],[469,17,6,-41,216,45],
  [380,43,32,15,243,5],[257,83,56,62,254,-35],
  [119,110,75,104,236,-72],[-10,86,89,143,180,-104],
  [-132,82,91,155,140,-127],[-275,124,82,109,134,-134],
  [-378,111,69,32,133,-127],[-445,63,54,-73,127,-106],
  [-473,42,35,-192,119,-74],[-446,34,11,-301,89,-34],
  [-335,72,-19,-377,44,7],[-188,71,-51,-426,-20,47],
  [-29,84,-73,-453,-65,85],[127,79,-83,-456,-80,116]
]

// Barn owl. Five consecutive beats, square-pixel correction and a moving
// camera. Retain the lag through the hand when transferring to larger owls.
const owlWing = [
  [-84,133,-75,-595,160,122],[327,53,-78,-401,117,119],
  [471,-1,-64,-255,103,105],[592,-4,-36,-107,119,75],
  [586,-7,0,-11,140,37],[496,-15,36,40,160,-6],
  [349,-13,67,50,182,-47],[203,3,88,35,207,-83],
  [83,61,96,-1,242,-107],[-72,122,88,-89,269,-113],
  [-253,174,70,-225,284,-99],[-390,214,42,-371,288,-70],
  [-522,201,8,-530,268,-26],[-533,234,-16,-635,262,21],
  [-462,274,-32,-684,255,65],[-355,220,-57,-692,213,102]
]

// House martin. Height from the 8 m/s tunnel trace, including the pause
// near mid-return. The next two fits target their own span ratios and duty.
const martin = [
  [423,-200,-175,-248,-930,239],[523,-172,-165,-191,-813,221],
  [616,-136,-150,-122,-661,194],[688,-93,-132,-35,-492,155],
  [713,-52,-108,64,-329,109],[667,-19,-75,166,-194,60],
  [533,-7,-27,250,-110,18],[367,-6,16,322,-60,-22],
  [159,-16,55,360,-44,-50],[-86,-30,91,349,-50,-63],
  [-337,-37,117,285,-57,-61],[-568,-20,129,169,-47,-43],
  [-709,-3,118,38,-39,-21],[-748,-1,92,-89,-56,5],
  [-719,-15,63,-207,-105,43],[-652,-43,39,-314,-190,95],
  [-534,-88,13,-388,-320,144],[-417,-130,1,-436,-463,194],
  [-297,-168,-11,-457,-612,236],[-169,-202,-35,-450,-759,263],
  [-45,-225,-62,-425,-882,278],[80,-234,-100,-389,-969,279],
  [205,-231,-146,-345,-1012,265],[318,-220,-170,-299,-999,253]
]

// Common swift, 8.4 m/s. Relatively open on the recovery.
const swift = [
  [-54,-265,-98,-580,-409,276],[225,-262,-122,-506,-426,265],
  [466,-238,-130,-400,-404,239],[636,-207,-120,-279,-359,201],
  [725,-176,-95,-154,-303,153],[738,-148,-60,-30,-249,100],
  [687,-119,-23,85,-199,47],[581,-88,15,182,-153,5],
  [444,-66,48,264,-122,-25],[283,-63,77,328,-115,-45],
  [98,-81,105,371,-132,-59],[-109,-112,130,387,-167,-65],
  [-329,-140,151,372,-200,-66],[-534,-132,155,326,-195,-63],
  [-705,-101,141,255,-162,-58],[-836,-77,118,169,-132,-49],
  [-929,-73,90,69,-121,-34],[-988,-89,63,-47,-130,-9],
  [-1016,-119,40,-178,-153,32],[-999,-146,20,-311,-180,85],
  [-917,-164,2,-429,-206,142],[-777,-184,-17,-524,-245,196],
  [-580,-211,-40,-587,-298,239],[-333,-242,-67,-607,-359,267]
]

// Barn swallow, 8 m/s. Fit both wrist and tip excursions.
const swallow = [
  [37,-390,-40,-556,-900,308],[342,-350,-150,-474,-934,260],
  [603,-239,-223,-358,-843,202],[770,-133,-232,-236,-686,154],
  [834,-62,-189,-120,-512,115],[815,-20,-123,-14,-350,77],
  [743,3,-57,83,-217,37],[639,12,-2,168,-125,3],
  [518,7,40,242,-74,-25],[381,-11,72,299,-60,-45],
  [225,-42,99,337,-78,-59],[50,-78,121,350,-113,-67],
  [-138,-106,138,336,-145,-69],[-321,-99,143,293,-141,-65],
  [-479,-65,133,227,-107,-59],[-602,-30,115,149,-71,-50],
  [-684,-7,92,61,-51,-37],[-730,-3,70,-37,-58,-14],
  [-747,-18,55,-146,-98,24],[-739,-51,52,-265,-174,80],
  [-701,-101,62,-383,-283,151],[-618,-165,80,-487,-420,224],
  [-472,-246,85,-559,-582,285],[-250,-332,49,-584,-754,317]
]

const shortWings=new Set(['round','finch','wren','nuthatch','thrush','lark',
  'wagtail','starling','woodpecker','magpie','jay','crow','cuckoo','kingfisher'])

// A reusable local joint target per bird. The two sides share one sample.
function flightGuide(profile) {
  const values=new Float64Array(8)
  const pigeon=profile==='pigeon'||profile==='dove'
  const falconLike=profile==='falcon'||profile==='hawk'
  const heron=profile==='heron'||profile==='stork'||profile==='crane'
  const soaring=profile==='soar'||profile==='kite'
  const broadScale=profile==='heron'?1:.858
  const short=shortWings.has(profile)
  const measured=profile==='martin'?martin:profile==='swallow'?swallow:
    profile==='swift'?swift:profile==='gull'||profile==='tern'?gull:profile==='owl'?owlWing:null
  const water=profile==='swan'||profile==='goose'?swan:
    ['duck','rail','cormorant','grebe'].includes(profile)?mallard:null
  const wetReach=profile==='cormorant'?.837:profile==='rail'?.882:1
  const reach=profile==='crow'||profile==='magpie'||profile==='jay'?.748:
    profile==='thrush'||profile==='woodpecker'||profile==='cuckoo'?.864:1
  const rows=measured||water||(short?compact:null)
  const size=.001*(water?wetReach:short?reach:1)
  return function sample(stroke) {
    const t=stroke/TAU,u=t-Math.floor(t)
    if(pigeon)return pigeonStroke(values,stroke)
    if(falconLike){
      for(let i=0;i<8;i++)values[i]=readTrack(falcon,u,i,true)*.001
      return values
    }
    if(rows){
      for(let i=0;i<6;i++)values[i]=readTrack(rows,u,i,true)*size
      return values
    }
    const lift=Math.cos(stroke),rise=Math.max(0,lift)
    if(heron) {
      values[0]=readTrack(broad,u,0,true)*.001*broadScale
      values[1]=.055*Math.sin(stroke)-.068*rise
      values[2]=-.071*lift
      values[3]=readTrack(broad,u,1,true)*.001*broadScale
      values[4]=-.146*rise
      values[5]=.165*rise
    } else if(soaring) {
      // The footage gives foreshortening, not the bank angle of the
      // camera. Divide the fold between elbow sweep and wrist flexion.
      const close=readTrack(broad,u,2,true)*.001
      values[0]=.155+.628*Math.sin(stroke)+.479*close
      values[1]=-.034-.81*close
      values[2]=-.095*lift
      values[3]=.146*Math.sin(stroke-.81)-1.04*close
      values[4]=-1.59*close
      values[5]=.179*rise
    }else return null
    return values
  }
}

return {pigeonClimb,birdFlightTrack,launchSurplus,buzzardGlide,pigeonStroke,galliformStroke,flightGuide}
})();
// animaJS/src/bird-behavior-tracks.js
const m_bird_behavior_tracks=(()=>{
const {clamp,mod}=m_frame;

// Side-view head-to-torso silhouette samples from licensed foraging clips.
// headDip=0 is the raised scan; 1 is the low, bill-near-substrate posture.
// Foot phase is deliberately not included: the sparrow feet are occluded.
const ground=Object.freeze({
  'house-sparrow':Object.freeze({
    period:5,loop:true,headAngle:-.18,
    samples:Object.freeze([
      [0,.82],[1.9,.88],[2.0,.90],[2.1,.58],[2.25,.25],[2.4,.28],
      [2.5,.87],[3.0,.84],[5,.82],
    ]),
  }),
  'carrion-crow':Object.freeze({
    period:7.6,loop:true,headAngle:-.16,
    samples:Object.freeze([
      [0,.86],[5.4,.86],[5.6,.68],[5.8,.24],[6.0,.16],[6.6,.14],
      [7.0,.14],[7.3,.14],[7.43,.34],[7.55,.796],[7.6,.86],
    ]),
  }),
})

// Adult waterline motion remains shallow in the source clips. Values are
// model-height fractions (heave) and radians (pitch/dip), not hidden paddle
// rates; underwater leg motion continues to use the existing family profile.
const water=Object.freeze({
  mallard:Object.freeze({heave:.016,pitch:.012,dip:.03,headDip:.10}),
  'greylag-goose':Object.freeze({heave:.012,pitch:.01,dip:.022,headDip:.08}),
})

function birdGroundTrack(key) {
  return ground[key]??null
}

function birdWaterTrack(key) {
  return water[key]??null
}

function sampleBirdGroundTrack(key,time,out={}) {
  const track=ground[key]
  if(!track)return null
  if(!Number.isFinite(time))throw new TypeError('Expected finite track time')
  const t=track.loop?mod(time,track.period):clamp(time,0,track.period)
  const samples=track.samples
  let lo=0
  while(lo<samples.length-2&&t>samples[lo+1][0])lo++
  const a=samples[lo],b=samples[lo+1],u=(t-a[0])/(b[0]-a[0])
  out.headDip=a[1]+(b[1]-a[1])*u
  out.action=key==='carrion-crow'?(t>=5.7?'Looking around':'Foraging'):
    out.headDip>.72?'Pecking':'Foraging'
  return out
}

// Time is the source frame, relative to the first retained observation.
// A short fitted return at the end of each take closes the pose on seek.
// Pigeon Vicon, 100 Hz. Body-relative yaw, head pitch and roll in mrad,
// anterior and lateral offsets in mm. The neck resolves the translation.
const steady=[
  [0,392,-166,65,11,-11],[54,430,-163,73,9,-13],
  [61,56,-85,-161,8,-12],[86,86,-85,-168,16,-12],
  [89,70,-146,-163,16,-12],[94,-40,-402,-120,18,-10],
  [99,-60,-422,-113,22,-7],[139,-14,-409,-111,20,-8],
  [147,142,-294,261,17,-5],[183,165,-305,273,17,-5],
  [191,115,-107,467,15,5],[203,138,-101,483,19,11],
  [212,151,-115,457,18,9],[217,114,-175,163,17,6],
  [219,112,-177,121,17,4],[244,117,-166,122,20,0],
  [253,259,-34,15,5,-4],[266,273,-53,5,15,-11],
  [297,278,-49,20,12,-11],[300,188,-72,-16,12,-10],
  [304,-136,-92,-130,9,-7],[307,-256,-59,-155,8,-4],
  [337,-241,-62,-147,11,-4],[339,-313,-47,-142,10,-4],
  [343,-632,21,-121,2,-2],[345,-709,42,-105,-3,1],
  [357,-687,36,-108,2,15],[371,-675,37,-98,2,12],
  [373,-731,47,-87,0,12],[378,-1100,139,-31,-12,10],
  [382,-1166,170,-10,-20,10],[420,-1121,172,-11,-18,9],
  [422,-1050,168,-10,-17,7],[427,-604,150,-30,-14,3],
  [430,-537,146,-30,-12,1],[461,-530,138,-34,-8,0],
  [464,-625,159,-41,-10,0],[468,-946,213,-21,-18,1],
  [471,-1021,232,-6,-22,3],[502,-991,231,-4,-21,3],
  [505,-854,206,-39,-20,1],[509,-380,119,-101,-15,-5],
  [512,-303,101,-118,-10,-8],[568,-319,95,-130,-9,-9],
  [571,-411,119,-139,-10,-9],[574,-680,178,-79,-14,-6],
  [577,-951,223,82,-19,-4],[580,-1030,255,256,-23,-2],
  [583,-926,298,331,-23,0],[587,-737,233,192,-20,3],
  [595,-754,176,97,-17,6],[624,-745,176,91,-17,4],
  [639,-191,-46,25,-2,0],[653,392,-166,65,11,-11]
]
const moving=[
  [0,-745,164,-32,-24,7],[4,-739,122,-1,-24,8],
  [9,-884,-76,66,-20,23],[15,-771,-101,76,-14,37],
  [34,-375,-101,64,0,25],[51,-191,-105,60,-9,10],
  [58,-140,-90,56,-15,6],[70,-95,-69,24,13,17],
  [80,-52,-62,20,-11,15],[88,-163,-53,29,-29,13],
  [96,48,-16,-26,0,7],[100,33,-22,-32,12,5],
  [115,81,-13,-36,-24,4],[122,188,15,-16,-8,-3],
  [128,141,9,-20,8,2],[144,-95,28,-18,-29,7],
  [150,-200,32,-15,-21,13],[158,-136,23,-15,4,18],
  [174,93,34,-17,-19,11],[182,-217,-29,185,-8,17],
  [188,-136,-36,184,5,24],[196,-62,-31,196,1,26],
  [217,-87,-21,193,-24,23],[229,-155,-31,185,12,22],
  [236,-156,-41,173,1,18],[246,-88,-24,179,-22,18],
  [253,320,-17,65,-11,-1],[256,361,-35,54,1,-9],
  [262,273,-49,53,10,-8],[279,50,-32,52,-24,1],
  [285,-295,-69,151,-10,19],[287,-344,-75,159,-3,26],
  [293,-313,-80,151,8,34],[307,-148,-68,152,-23,28],
  [311,-26,-114,121,-15,19],[315,-3,-167,87,6,13],
  [320,-34,-180,65,20,14],[325,-106,-175,68,9,20],
  [340,-203,-166,75,-18,16],[347,-517,-19,115,-5,28],
  [353,-445,-16,123,2,32],[370,-186,-15,134,-18,29],
  [372,-76,-16,123,-19,25],[376,292,-4,85,-12,8],
  [378,356,4,74,-7,-1],[386,261,-12,48,5,-5],
  [395,135,3,67,-8,6],[407,21,29,63,-27,6],
  [413,-293,-70,121,-14,20],[416,-350,-101,137,0,31],
  [422,-315,-114,137,10,38],[440,-148,-109,129,-8,29],
  [442,-74,-103,119,-8,25],[446,256,-44,80,-3,8],
  [448,336,-29,76,-1,1],[475,312,-29,76,-2,2],
  [490,-246,81,12,-15,6],[505,-745,164,-32,-24,7]
]
// Height loss of the centroid of the four head markers, normalised.
// The bill-to-surface solve determines the final range.
const inspect=[
  [0,0],[35,24],[43,113],[52,132],[77,310],[106,225],
  [114,220],[122,266],[139,250],[143,315],[148,504],[154,823],
  [161,1000],[164,950],[171,698],[180,404],[189,300],[200,276],
  [204,235],[214,107],[227,76],[243,67],[251,0],[264,0],
  [274,0],[280,0]
]

// Barn owl, frames 7084–7589 at 25 Hz. Heading estimated from the eyes,
// crown and projected facial disc. Lanes 2–4: nod, roll and crown height.
const disc=[
  [0,-213,23,83,0],[24,-278,-19,64,-15],[44,-217,0,85,11],
  [47,-249,2,83,19],[49,-471,-46,72,37],[52,-877,-39,49,52],
  [57,-903,-32,23,75],[64,-1051,-30,13,91],[66,-1175,-25,0,98],
  [69,-1343,14,0,108],[90,-1343,14,0,108],[94,-1182,-26,0,102],
  [96,-808,-88,0,88],[97,-486,-96,0,61],[98,-268,-48,17,42],
  [99,-148,-14,42,18],[101,-155,-6,38,12],[112,-181,3,42,33],
  [130,-169,0,38,39],[134,-164,0,38,37],[136,1,-17,38,43],
  [137,196,-15,24,43],[139,653,-54,16,31],[141,999,-95,0,0],
  [142,1141,-123,0,-12],[145,1102,-117,0,-33],[155,1200,-124,0,-38],
  [163,1178,-112,0,-38],[170,654,-67,0,14],[222,779,-68,0,36],
  [324,612,-99,0,30],[440,508,-28,0,54],[457,487,-14,0,59],
  [458,236,-22,43,72],[459,5,0,87,82],[460,-315,-27,62,93],
  [462,-870,11,39,86],[464,-953,8,7,82],[473,-933,-1,8,93],
  [500,-912,-58,17,42],[503,-448,-212,65,21],[505,-192,-152,133,-24],
  [512,-213,23,83,0]
]

// Great tit, frames 490–549 at 25 Hz. Bill heading and elevation.
const tit=[
  [0,702,-66],[5,694,-70],[6,642,83],[8,492,224],
  [11,481,241],[13,536,402],[20,541,401],[21,588,283],
  [32,612,274],[33,342,153],[34,0,32],[38,6,23],
  [39,-273,-7],[40,-716,-35],[46,-728,-32],[52,-694,92],
  [59,-681,133],[68,-636,105],[71,-214,82],[74,309,14],
  [77,702,-66]
]
// Sparrow, frames 448–579 at 30 Hz. Bib centroid relative to crown width.
const sparrow=[
  [0,764,-111],[18,776,-97],[20,580,-97],[21,268,-92],
  [22,106,-85],[31,-4,-79],[32,-101,-78],[33,-548,-73],
  [42,-646,-56],[43,-564,-52],[55,-560,-88],[57,216,-113],
  [59,409,-88],[79,456,-87],[82,333,-96],[84,-573,-70],
  [85,-682,-39],[92,-614,9],[94,-693,38],[95,-531,50],
  [97,-657,56],[111,-618,14],[112,-601,-35],[113,-184,-70],
  [114,-78,-81],[121,14,-90],[122,603,-82],[125,628,3],
  [131,608,15],[153,764,-111]
]
// Wagtail, frames 1624–1896 at 25 Hz. Tail tangent on the lateral view.
const wag=[
  [0,184],[4,166],[8,227],[12,374],[16,266],
  [20,316],[24,284],[28,-96],[36,214],[40,299],
  [44,132],[56,410],[64,343],[96,426],[100,514],
  [140,587],[144,660],[152,638],[156,784],[160,705],
  [164,547],[168,501],[172,550],[176,464],[196,525],
  [200,441],[232,501],[236,566],[240,493],[264,515],
  [272,449],[294,449],[306,227],[315,184]
]

// Non-uniform monotone Hermite interpolation keeps long fixations still
// without rounding off the short saccades between them.
function interval(rows,t){
  let a=0,b=rows.length-1
  while(b-a>1){
    const mid=(a+b)>>1
    if(rows[mid][0]<=t)a=mid
    else b=mid
  }
  return a
}
function slope(a,b){
  return a*b>0?2*a*b/(a+b):0
}
function channel(rows,i,t,k){
  const a=rows[i],b=rows[i+1],before=rows[i-1],after=rows[i+2]
  const dt=b[0]-a[0],u=(t-a[0])/dt,v=1-u,d=(b[k]-a[k])/dt
  const p=before?slope((a[k]-before[k])/(a[0]-before[0]),d):0
  const q=after?slope(d,(after[k]-b[k])/(after[0]-b[0])):0
  return a[k]+u*u*(3-2*u)*(b[k]-a[k])+u*v*dt*(v*p-u*q)
}

function pigeonDip(seconds){
  // The main contact precedes the next step on the 3.2 s feeding route.
  const tick=mod((seconds+.816)*100,320)
  return tick>=280?0:channel(inspect,interval(inspect,tick),tick,1)*.001
}

function samplePigeon(out,seconds,walk,weight){
  const data=walk?moving:steady
  const t=mod(seconds*100,data[data.length-1][0]),j=interval(data,t)
  out.yaw+=weight*.001*channel(data,j,t,1)
  out.pitch+=weight*.001*channel(data,j,t,2)
  out.roll+=weight*.001*channel(data,j,t,3)
  // The walking rig already holds the eye over the print longitudinally.
  out.bend+=weight*(walk?-.0021:-.0096)*channel(data,j,t,4)
  out.turn-=weight*.0086*channel(data,j,t,5)
}

function pigeonGaze(out,seconds,walk) {
  out.yaw=out.pitch=out.roll=out.bend=out.turn=0
  if(walk<1)samplePigeon(out,seconds,false,1-walk)
  if(walk>0)samplePigeon(out,seconds,true,+walk)
  return out
}

function wagtailPitch(time) {
  const t=mod(time*25,315)
  // Leave clearance for the much longer outer rectrices on a flat patch.
  return -.096+.616*channel(wag,interval(wag,t),t,1)*.001
}

function perchedGaze(entry){
  const {key,profile,length}=entry
  const owl=profile==='owl',raptor=['kite','soar','falcon','hawk'].includes(profile)
  const parus=key==='great-tit'||key==='blue-tit'
  const take=owl||raptor?disc:parus||profile==='nuthatch'||profile==='round'?tit:sparrow
  const scale=owl?1:raptor?.431:parus||key.endsWith('-sparrow')?1:profile==='woodpecker'?.617:.83
  const rate=take===disc?25:take===tit?25:30
  const clock=key==='barn-owl'||key==='great-tit'||key==='house-sparrow'?rate:
    rate*clamp(Math.pow((owl||raptor?.35:.15)/length,.279),.64,1.08)
  const out={yaw:0,pitch:0,roll:0,lift:0}
  return function gaze(time) {
    const t=mod(time*clock,take[take.length-1][0]),i=interval(take,t)
    out.yaw=.001*scale*channel(take,i,t,1)
    out.pitch=.001*scale*channel(take,i,t,2)
    if(take===disc){
      out.roll=.001*scale*channel(take,i,t,3)
      out.lift=.001*scale*channel(take,i,t,4)
    }
    return out
  }
}

return {birdGroundTrack,birdWaterTrack,sampleBirdGroundTrack,pigeonDip,pigeonGaze,wagtailPitch,perchedGaze}
})();
// animaJS/src/gamebirds.js
const m_gamebirds=(()=>{
const {Matrix4,Vector2,Vector3}=three;
const {animalSpecies}=m_animals;
const {makeFrame,orient,offset,smooth,clamp,mod,TAU}=m_frame;
const {makeBirdSupport}=m_bird_support;
const {birdLegs}=m_bird_legs;
const {pigeonGaze,pigeonDip}=m_bird_behavior_tracks;
const {birdFlightTrack,galliformStroke,launchSurplus,pigeonClimb,pigeonStroke}=m_bird_flight_tracks;
const {chickenStep,pigeonHold,grainDip,goslingScan,ducklingDip,runnerLean,yardBirdGait,sampleHenDustTrack,sampleCourtship,peacockTrainRattleHz,peacockTrainShiverHz,peacockWingShakeHz}=m_yard_bird_tracks;

const gamebirdKeys=Object.freeze(new Set([
  'pheasant','pheasant-hen','grey-partridge','common-quail','capercaillie',
  'black-grouse','hazel-grouse','rock-ptarmigan',
  'rooster','hen','chick','turkey','guinea-fowl',
  'turkey-hen','turkey-poult','guinea-keet','domestic-quail','domestic-pigeon','indian-peacock','peahen',
]))

const yardSwimmers=new Set(['mallard','mute-swan','canada-goose','domestic-duck','domestic-goose','runner-duck','muscovy-duck','domestic-drake','duckling','gosling'])
const youngBirdKeys=new Set(['chick','duckling','gosling','turkey-poult','guinea-keet'])
const dustBathBirds=new Set(['hen','rooster','turkey','turkey-hen','guinea-fowl','domestic-quail','common-quail','peahen'])

const style={
  'domestic-duck':{stride:.812,step:.281,lift:.029,bob:.009,glide:.21,flap:.731,windup:.154},
  'domestic-goose':{stride:.612,step:.332,lift:.057,bob:.012,glide:.28,flap:.798,windup:.211},
  mallard:{stride:.812,step:.281,lift:.029,bob:.009,glide:.21,flap:.731,windup:.154},
  'mute-swan':{stride:.5,step:.332,lift:.075,bob:.012,glide:.28,flap:.798,windup:.211},
  'canada-goose':{stride:.612,step:.332,lift:.057,bob:.012,glide:.28,flap:.798,windup:.211},
  'runner-duck':{stride:1.04,step:.295,lift:.032,bob:.007,glide:.13,flap:.73,windup:.16},
  'muscovy-duck':{stride:.64,step:.266,lift:.037,bob:.009,glide:.35,flap:.79,windup:.24},
  'domestic-drake':{stride:.88,step:.29,lift:.031,bob:.008,glide:.24,flap:.76,windup:.15},
  duckling:{stride:1.74,step:.34,lift:.013,bob:.003,glide:0,flap:.41,windup:.12},
  gosling:{stride:1.39,step:.31,lift:.021,bob:.005,glide:0,flap:.45,windup:.15},
  'turkey-hen':{stride:.66,step:.28,lift:.044,bob:.009,glide:.24,flap:.76,windup:.19},
  'turkey-poult':{stride:1.37,step:.32,lift:.022,bob:.005,glide:0,flap:.50,windup:.13},
  'guinea-keet':{stride:1.72,step:.34,lift:.015,bob:.003,glide:0,flap:.47,windup:.11},
  'domestic-quail':{stride:1.18,step:.35,lift:.019,bob:.004,glide:.08,flap:.90,windup:.09},
  'domestic-pigeon':{stride:.95,step:.32,lift:.022,bob:.006,glide:.23,flap:.80,windup:.10},
  'indian-peacock':{stride:.40,step:.25,lift:.047,bob:.008,glide:.30,flap:.73,windup:.25},
  peahen:{stride:.58,step:.28,lift:.045,bob:.008,glide:.24,flap:.77,windup:.19},
  rooster:{stride:.79,step:.314,lift:.041,bob:.009,glide:.16,flap:.86,windup:.18},
  hen:{stride:.88,step:.309,lift:.036,bob:.008,glide:.14,flap:.74,windup:.16},
  chick:{stride:1.55,step:.31,lift:.012,bob:.003,glide:.09,flap:.95,windup:.12},
  turkey:{stride:.49,step:.25,lift:.053,bob:.011,glide:.31,flap:.72,windup:.23},
  'guinea-fowl':{stride:.97,step:.314,lift:.039,bob:.009,glide:.16,flap:.83,windup:.12},
  pheasant:{stride:0.66,step:0.27,lift:0.044,bob:0.007,glide:0.23,flap:0.8,windup:0.14},
  'pheasant-hen':{stride:0.72,step:0.29,lift:0.042,bob:0.007,glide:0.17,flap:0.76,windup:0.12},
  'grey-partridge':{stride:0.86,step:0.34,lift:0.052,bob:0.009,glide:0.25,flap:0.79,windup:0.1},
  'common-quail':{stride:1.04,step:0.37,lift:0.044,bob:0.008,glide:0.07,flap:0.84,windup:0.08},
  capercaillie:{stride:0.58,step:0.22,lift:0.037,bob:0.006,glide:0.34,flap:0.63,windup:0.15},
  'black-grouse':{stride:0.67,step:0.25,lift:0.042,bob:0.007,glide:0.29,flap:0.71,windup:0.12},
  'hazel-grouse':{stride:0.78,step:0.3,lift:0.047,bob:0.007,glide:0.22,flap:0.76,windup:0.1},
  'rock-ptarmigan':{stride:0.72,step:0.28,lift:0.044,bob:0.007,glide:0.28,flap:0.73,windup:0.13},
}

const clamp01=x=>clamp(x,0,1)
const wrapAngle=x=>Math.atan2(Math.sin(x),Math.cos(x))
const point=(value,label)=>{
  if(!Array.isArray(value)||value.length!==3||!value.every(Number.isFinite))
    throw new TypeError('Expected finite '+label+' anchor')
  return new Vector3().fromArray(value)
}

/** Closed, metre-space low flight path for the 16 s flush study. */
function makeGamebirdFlightPath({span,center=[0,0],radius,phase=0}={}) {
  if(!(span>0&&Number.isFinite(span))||!Array.isArray(center)||center.length!==2||
    !center.every(Number.isFinite)||!Number.isFinite(phase)) throw new TypeError('Invalid gamebird flight path')
  const limit=Math.min(3.12,0.63+span*2.15)
  const r=radius??Math.min(1.38,limit*0.72)
  if(!(r>0&&r<=limit)) throw new RangeError('Gamebird flight radius exceeds its patch limit')
  const [cx,cz]=center
  return (seconds,out)=>{
    if(!Number.isFinite(seconds)||!out?.isVector2) throw new TypeError('Expected seconds and Vector2 output')
    const a=TAU*seconds/14.15+phase
    return out.set(cx+0.44*r*(Math.sin(a)-Math.sin(phase)),cz+0.18*r*(Math.cos(phase)-Math.cos(a)))
  }
}

/** Align one launch downstroke to ground clearance without a phase jump. */
function gamebirdLaunchStroke(seconds,beat,phase=0,flushStart=0,blend=0.19,launchHz=beat) {
  if(!Number.isFinite(seconds+beat+phase+flushStart+blend+launchHz)||beat<=0||blend<=0)
    throw new TypeError('Invalid gamebird launch stroke parameters')
  const delta=Math.max(0,launchHz-beat),age=seconds-flushStart
  const regular=seconds*beat*TAU+phase+launchSurplus(age,delta)
  const offset=wrapAngle(Math.PI/2-(flushStart+.105)*beat*TAU-phase-launchSurplus(.105,delta))
  return regular+offset*smooth(0,blend,age)*(1-smooth(.57,1.22,age))
}

function makeGamebird({model,ground,path,phase=0,activity,wingControl={}}={}) {
  const entry=animalSpecies[model?.key]
  if(!entry||!gamebirdKeys.has(model.key)&&!yardSwimmers.has(model.key)) throw new TypeError('Expected a gamebird model')
  if(!Number.isFinite(phase)) throw new TypeError('Expected finite phase')
  if(path!=null&&typeof path!=='function') throw new TypeError('Expected path(seconds, outVector2)')
  if(typeof ground?.sample!=='function') throw new TypeError('Expected ground for gamebird animation')
  if(!wingControl||typeof wingControl!=='object') throw new TypeError('Expected wingControl object')

  const explicit=activity??entry.activity??entry.habitat
  const mode=explicit==='ground'?'walk':explicit,web=yardSwimmers.has(model.key)
  const young=youngBirdKeys.has(model.key)
  if(!['walk','forage','alert','flush','flight','dust-bathe','display'].includes(mode)) throw new RangeError('Unsupported gamebird activity')
  if(young&&['flight','flush'].includes(mode))throw new RangeError('Downy young birds cannot fly')
  if(mode==='dust-bathe'&&!dustBathBirds.has(model.key))throw new RangeError('This bird does not dust-bathe')
  if(mode==='display'&&!['indian-peacock','turkey','capercaillie','black-grouse'].includes(model.key))throw new RangeError('This bird has no display activity')
  const cfg=style[model.key],gaitTrack=yardBirdGait(model.key),{length:L,span:S}=entry
  const measured=birdFlightTrack(model.key),beat=measured?.wingbeatHz??entry.beat
  const pigeon=entry.profile==='pigeon',joints=new Float64Array(8)
  const glance={}
  const ankle=model.anchors.ball?new Vector3(...model.anchors.ball):null
  const base=makeFrame(),pose={...makeFrame(),phase,flight:0,bank:0,pitch:0,seconds:0,
    transforms:{},uv:new Vector2(),state:mode,action:'Standing'}
  const transforms=pose.transforms
  for(const part of model.parts) transforms[part.part]=new Matrix4().setPosition(part.pivot)
  const part=name=>model.parts.find(p=>p.part===name)
  const headPart=part('head'),neckPart=part('neck'),tailPart=part('tail'),hipPart=part('feet')
  if(!headPart||!tailPart||!hipPart) throw new TypeError('Gamebird model is missing an articulated part')
  const head=point(model.anchors.head,'head')
  const hip=point(model.anchors.feet,'feet'),[az,ay]=model.anchors.width
  const wings=[]
  for(const [side,id] of [[-1,'L'],[1,'R']]) {
    const arm=part('arm'+id),hand=part('hand'+id)
    if(!arm||!hand) throw new TypeError('Gamebird model is missing a wing joint')
    wings.push({side,shoulder:arm.pivot,delta:hand.pivot.clone().sub(arm.pivot),
      arm:transforms[arm.part],hand:transforms[hand.part]})
  }
  const feet=[new Matrix4(),new Matrix4()]
  const footVertices=hipPart.geo?.attributes.position
  const fanPart=part('fan'),sicklePart=part('sickle')
  const tom=model.key==='turkey',lyre=model.key==='black-grouse',peacock=model.key==='indian-peacock'
  const quills=p=>p?(transforms[p.part]=Array.from({length:p.copies??1},()=>new Matrix4())):null
  const fan=quills(fanPart),sickle=quills(sicklePart)
  // A strutting turkey or grouse lowers the folded wing. Only the
  // peacock shakes the spread primaries about a second wrist hinge.
  const drop=tom?.733:lyre?.318:model.key==='capercaillie'?.477:0
  const plumes=model.parts.filter(p=>/^train\d+$/.test(p.part)),train=[]
  for(let j=0;j<plumes.length;j++){
    const {part,pivot,copies}=plumes[j]
    transforms[part]=Array.from({length:copies},(_,k)=>{
      const shaft=new Matrix4()
      train[j+k*plumes.length]={pivot,shaft}
      return shaft
    })
  }
  transforms.feet=feet
  const solveLegs=birdLegs(model,transforms)
  transforms.armL=transforms.handL=transforms.armR=transforms.handR=null
  const support=makeBirdSupport(model,ground)
  const uv=new Vector2(),before=new Vector2(),after=new Vector2()
  const heading=new Vector3(),tmp=new Vector3(),wind=new Vector3()
  const rotate=new Matrix4(),scale=new Vector3(1,1,1)
  const anchor=new Vector2(),launchAt=Number.isFinite(wingControl.flushStart)?wingControl.flushStart:0
  const flightPath=path??makeGamebirdFlightPath({span:S,phase:phase*0.17})
  const radius=Math.min(3.12,0.63+S*2.15)
  // The specimen loop keeps a presentation-scaled duration; only the launch
  // event order follows high-speed quail observations, not their milliseconds.
  const clip={windup:0.78+cfg.windup,clearance:2.06,descent:13.92,touchdown:14.94,end:16}
  let automaticFlush=null,lastApproach=0,lastTime=-Infinity,lastFlushSignal=0,strokeStart=null
  const mantlePart=part('mantle')
  const cover=mantlePart?new Matrix4():null
  flightPath(0,anchor)
  if(!Number.isFinite(anchor.x+anchor.y)) throw new RangeError('Gamebird path must return finite metre coordinates')

  const neck=neckPart?.pivot??head
  const bill=point(model.anchors.beak,'beak')
  const shank=hip.y-model.foot
  const chicken=!web&&model.key!=='domestic-pigeon'
  const runner=model.key==='runner-duck'
  const transfer=model.key==='hen'||model.key==='rooster'?1:model.key==='chick'?.862:.608
  const dx=head.x-neck.x,dy=head.y-neck.y,inv=1/Math.max(1e-8,dx*dx+dy*dy)
  const steps=Math.round(16*(gaitTrack?.cycleHz??(.61+1.128*cfg.stride)))
  const gaitCycle=gaitTrack?.cycleHz!=null?steps/16:cfg.stride
  const stride=shank*(.98+cfg.step*1.52)
  const toe=new Vector3(),landingPoint=new Vector3(),stepFrame=makeFrame()
  const transform=new Matrix4(),end=new Vector3(),relative=new Vector3()
  const contact=[true,true],footLift=[0,0]
  const displaySample={},dustSample={}
  let cadence=0,travel=0,arc=0,bob=0,control

  function readPath(seconds,out) {
    if(path) path(seconds,out)
    else flightPath(seconds,out)
    if(!Number.isFinite(out.x+out.y)) throw new TypeError('Expected finite path coordinates')
    return out
  }

  function walkRoute(q,out) {
    const a=phase+TAU*q/arc
    const radius=stride*arc/TAU
    out.set(radius*Math.sin(a),-radius*Math.cos(a))
    return a
  }

  function setSurface(seconds,kind,stage) {
    let a=control.heading??phase
    const forage=kind==='forage',walk=kind==='walk'
    const cycle=mod(seconds,3.2)
    arc=forage?10:steps
    travel=walk?seconds*steps/16:forage?2*Math.floor(seconds/3.2)+2*smooth(1.47,3.077,cycle):0
    if(path&&control.stridePhase!=null)travel=control.stridePhase
    cadence=travel+.326
    if(path){
      const t=kind==='flush'?0:seconds
      readPath(t,uv)
      readPath(t-.006,before)
      readPath(t+.006,after)
      if(after.distanceToSquared(before)>1e-14)a=Math.atan2(after.y-before.y,after.x-before.x)
    }else if(walk||forage)a=walkRoute(travel,uv)
    else {
      uv.copy(anchor)
      if(kind==='flush')a=Math.atan2(.18*Math.sin(.17*phase),.44*Math.cos(.17*phase))
    }
    ground.sample(uv.x,uv.y,seconds,base)
    heading.copy(base.forward).multiplyScalar(Math.cos(a)).addScaledVector(base.across,Math.sin(a))
    orient(pose,base.up,heading)
    const stepping=(walk||forage)&&control.strideWeight!==0
    const bobGuide=stepping&&chicken?chickenStep(cadence,1)*.0081*transfer+.01:
      Math.sin(TAU*travel)**2*(gaitTrack?.bodyBob??.038)
    bob=((stepping?bobGuide:0)-stage*.195)*shank
    offset(pose.position,base,0,-model.foot+bob,0)
    pose.uv.copy(uv)
    pose.pitch=pose.bank=pose.flight=0
    pose.state=kind
    pose.seconds=seconds
  }

  function footprint(q,side,seconds,out) {
    let a
    if(path) {
      const t=seconds+(q-travel)*(control.strideSeconds??16/steps)
      readPath(t-.01,before)
      readPath(t+.01,after)
      a=after.distanceToSquared(before)>1e-12?Math.atan2(after.y-before.y,after.x-before.x):(control.heading??phase)
      readPath(t,after)
    }else a=walkRoute(q,after)
    const x=after.x+hip.x*Math.cos(a)-side*az*.334*Math.sin(a)
    const z=after.y+hip.x*Math.sin(a)+side*az*.334*Math.cos(a)
    ground.sample(x,z,seconds,stepFrame)
    return out.copy(stepFrame.position)
  }

  // The foot remains over a world-space print throughout support. A shear
  // about the hip swings the shank without tipping the toe into the soil.
  function plantFeet(seconds,walking) {
    for(let i=0;i<2;i++){
      const side=i*2-1,gait=mod(cadence+.5*i,1),duty=gaitTrack?.stance??.586
      const step=travel-gait+.5*duty
      let x=0,z=0,lift=0
      contact[i]=true
      if(walking) {
        footprint(step,side,seconds,toe)
        if(gait>duty) {
          const u=(gait-duty)/(1-duty)
          footprint(step+1,side,seconds,landingPoint)
          toe.lerp(landingPoint,smooth(0,1,u))
          lift=Math.min(shank*.381,cfg.lift)*Math.sin(Math.PI*u)**1.619
          contact[i]=false
        }
        relative.subVectors(toe,pose.position)
        x=relative.dot(pose.forward)-hip.x
        z=relative.dot(pose.across)-side*az*.334
      }
      const m=feet[i].identity().setPosition(hip.x,hip.y,side*az*.334).elements
      footLift[i]=lift
      if(solveLegs)m[12]+=x;else m[4]=-x/shank
      if(!solveLegs)m[5]=1-lift/shank
      if(solveLegs)m[14]+=z;else m[6]=-z/shank
    }
    support(pose,seconds,base,bob)
  }
  pose.support=contact
  pose.footLift=footLift

  function strokeAt(seconds,eventStart=null) {
    const manual=Number(wingControl.flush??0)
    if(!Number.isFinite(manual)) throw new TypeError('wingControl.flush must be finite')
    const signal=clamp01(manual)
    if(signal>0.52&&lastFlushSignal<=0.52) strokeStart=seconds
    lastFlushSignal=signal
    const origin=Number.isFinite(wingControl.flushStart)?wingControl.flushStart:eventStart??strokeStart
    return origin==null?seconds*beat*TAU+phase:gamebirdLaunchStroke(seconds,beat,phase,origin,.19,measured?.launchHz)
  }

  function setFeet(seconds,flight,walk,launch,landing) {
    for(let j=0;j<2;j++) {
      const side=j?1:-1
      const theta=seconds*TAU*gaitCycle+phase+j*Math.PI
      const strideAngle=cfg.step*Math.cos(theta)*walk
      const lift=cfg.lift*Math.max(0,Math.sin(theta))*walk
      const launchPush=-0.51*launch*(1-0.3*landing)
      const folded=flight*(1-landing)
      const tuck=-1.24*flight+.18*landing-(ankle?1.57*folded:0)
      const angle=flight?tuck+launchPush:strideAngle+launchPush
      const stretch=flight?1:Math.max(0.66,1-lift/Math.max(0.04,-model.foot))
      feet[j].makeRotationZ(angle).scale(scale.set(1,stretch,1))
        .setPosition(hip.x-0.012*launch,hip.y+0.008*launch,side*az*(0.34+0.035*launch))
      if(ankle&&folded>0){
        // Flex the digits about the ball, rather than letting them dangle
        // below the belly when the leg sweeps back against the plumage.
        const m=feet[j]
        tmp.copy(ankle).applyMatrix4(m)
        m.elements[12]+=folded*(hip.x-.827*ankle.length()-tmp.x)
        m.elements[13]+=folded*(hip.y+.194*ay-tmp.y)
      }
    }
  }

  function animateWings(seconds,flight,launch,landing,stroke,height) {
    const open=clamp01(Math.sqrt(flight)*(1+.91*launch+.38*landing))
    const unfold=smooth(.08,.58,open)
    if(cover&&unfold<.9999){
      transforms.mantle=cover.copy(transforms.body)
        .setPosition(tmp.copy(mantlePart.pivot).applyMatrix4(transforms.body))
        .scale(scale.set(1,1,Math.max(.001,1-unfold)))
    } else transforms.mantle=null
    if(open<0.025) {
      transforms.armL=transforms.handL=transforms.armR=transforms.handR=null
      return
    }
    const power=Number(wingControl.power??1),extraLift=Number(wingControl.lift??0)
    const requestedGlide=wingControl.glide==null?null:Number(wingControl.glide)
    if(!Number.isFinite(power+extraLift+(requestedGlide??0))) throw new TypeError('Gamebird wing controls must be finite')
    const pause=requestedGlide??(.24*cfg.glide+(.77-.46*cfg.glide)*smooth(.842,1,
      .5+.5*Math.sin(seconds*1.84+phase*1.71))*(1-launch)*(1-landing))
    if(pigeon)pigeonStroke(joints,stroke,launch,landing)
    else galliformStroke(joints,stroke)
    // The shoulder starts the recovery before the primaries can
    // reverse. Leave room below the hand during the first and last beat.
    const low=1-smooth(.071,.435,height/S)
    const effort=pigeon?1:cfg.flap*(1.189+.154*launch+.109*landing)
    const active=(1-pause)*clamp(power*effort,0,1.17)*(1-low*.72)
    const raised=low*.39+.217*launch+.154*pause+clamp(extraLift,-.5,1.2)*(pigeon?.74:.18)
    for(const {side,arm,hand,shoulder,delta} of wings) {
      const suffix=side<0?'L':'R'
      transforms['arm'+suffix]=arm
      transforms['hand'+suffix]=hand
      const fold=1-open
      // Pitch the leading edge and gather the wrist on the return.
      // Pitch has the same sign on both sides, sweep and roll mirror.
      const angle=active*joints[0]+raised+(pigeon?.073:.092)*landing
      const sweep=active*joints[1]-.384*fold
      arm.makeRotationX(-side*angle).multiply(rotate.makeRotationY(side*sweep))
        .multiply(rotate.makeRotationZ(active*joints[2])).setPosition(shoulder)
      // Reveal both panels from underneath the folded mantle. Collapsing
      // the span alone rotates the long hand chord through the opposite
      // flank on strongly swept frames.
      if(open<1)arm.scale(scale.setScalar(Math.max(.048,open)))
      // The torso and shoulder roots rotate about the hips during the launch.
      // Apply that same transform before solving the wrist so the wing roots
      // stay on the shoulder instead of sliding off the chest.
      arm.premultiply(transforms.body)
      tmp.copy(delta).applyMatrix4(arm)
      const flex=active*joints[3]+.258*fold
      const handSweep=active*joints[4]-.147*fold
      hand.copy(arm).multiply(rotate.makeRotationX(-side*flex))
        .multiply(rotate.makeRotationY(side*handSweep))
        .multiply(rotate.makeRotationZ(active*joints[5]))
        .setPosition(tmp)
    }
  }

  // Rotate the torso about the hips and the neck about its root. Solve
  // the last few degrees from this bird's bill length, including chicks.
  function reach(amt,out) {
    const bend=-.476*amt,turn=-1.98*amt
    transform.makeRotationZ(bend)
    out.subVectors(neck,hip).applyMatrix4(transform).add(hip)
    tmp.subVectors(head,neck).applyMatrix4(rotate.makeRotationZ(turn))
    out.add(tmp)
    tmp.subVectors(bill,head).applyMatrix4(rotate.makeRotationZ(-1.183*amt))
    return out.add(tmp)
  }
  function headAndTail(seconds,kind,peck,launch,flight,landing,inspect,attention=0) {
    const q=kind==='display'?mod(control.actionTime??(seconds+phase*.17),12):0
    const court=kind==='display'?sampleCourtship(model.key,q,displaySample):null
    const scan=kind==='forage'?.233:kind==='flight'?.417-.367*flight:kind==='alert'?.417:.164
    const watch=pigeon&&attention>0&&pigeonGaze(glance,seconds+phase,
      wingControl.walkAmount??(kind==='walk'||kind==='forage'))
    const mix=watch?(1-peck)*attention:0
    const drift=scan*Math.sin(seconds*(kind==='alert'?1.72:.831)+phase+.24*Math.sin(seconds*1.21))
    const look=drift*(1-peck-mix)+(watch?watch.yaw*mix:0)+(court?.turn??0)
    const extraNod=Number(wingControl.nod??0)
    if(!Number.isFinite(extraNod)) throw new TypeError('Expected finite wing controls')
    const running=kind==='walk'||kind==='forage'
    const probe=running&&!chicken?(model.key==='domestic-pigeon'?.045:(gaitTrack?.headCounter??.08))*Math.sin(2*TAU*travel+.371)*(1-peck):0
    let amount=0
    if(peck>.0001){
      let lo=0,hi=1.242
      for(let j=0;j<10;j++){
        const a=(lo+hi)*.5
        if(reach(a,end).y>model.foot+.002-bob)lo=a
        else hi=a
      }
      amount=peck*(lo+hi)*.5
    }
    const breathing=Math.sin(seconds*2.445+phase)
    const nod=(court?.nod??0)+(watch?watch.pitch*mix:0)+
      (kind==='alert'?.025:.043)*Math.sin(seconds*1.87+phase)*(1-peck-mix)-1.183*amount+
      .103*launch+.096*landing+clamp(extraNod,-1,1)*.22
    const bend=-.476*amount+(running?.024*Math.sin(2*TAU*travel):0)-(pigeon?.047:.151)*launch+.063*landing+(court?.body??0)
    const pivot=transform.makeRotationZ(bend)
    const stepping=web&&running&&control.strideWeight!==0
    if(stepping) {
      const sway=runner?runnerLean(cadence,0):(gaitTrack?.roll??.116)*Math.cos(TAU*travel+.413)
      pivot.multiply(rotate.makeRotationX(sway*(1-peck)))
    }
    // Runners carry the trunk nearly upright on land, then lay it along
    // their flight path. The articulated head follows the rotated roots.
    if(model.anchors.upright&&flight>0)pivot.multiply(rotate.makeRotationZ(-model.anchors.upright[0]*flight))
    tmp.copy(hip).applyMatrix4(pivot)
    pivot.setPosition(tmp.subVectors(hip,tmp))
    transforms.body.copy(pivot)
    if(cover)cover.copy(pivot).setPosition(tmp.copy(mantlePart.pivot).applyMatrix4(pivot))
    const turn=(court?.neck??0)+(watch?watch.bend*mix:0)-1.98*amount+probe-.52*pose.pitch-(pigeon?.079:.21)*launch+.043*landing+.027*breathing*(1-peck)
      -(pigeon?.742*flight*(1-.37*landing):0)
    if(neckPart) {
      tmp.copy(neck).applyMatrix4(pivot)
      transforms.neck.makeRotationY(watch?watch.turn*mix:look*.277).multiply(rotate.makeRotationZ(turn)).setPosition(tmp)
      if(stepping&&runner)transforms.neck.multiply(rotate.makeRotationX(runnerLean(cadence,1)*(1-peck)))
      end.subVectors(head,neck).applyMatrix4(transforms.neck)
    }else end.copy(head)
    transforms.head.makeRotationY(look).multiply(rotate.makeRotationZ(nod-(pigeon?.93:.44)*pose.pitch)).setPosition(end)
    if(watch)transforms.head.multiply(rotate.makeRotationX(watch.roll*mix))
    // In the control chicken the eye barely moves in the image for
    // nearly half a step. Compensate for travel, then carry it forward
    // quickly. Apply the offset along the cervical span so the skull
    // and the upper end of the neck remain coincident.
    const gosling=model.key==='gosling'
    if((chicken||gosling)&&running&&neckPart&&control.strideWeight!==0) {
      const gain=transfer*(1-peck)*stride/(2*128)
      const scanTime=seconds+phase/TAU*3.2
      const x=gosling?.534*L*goslingScan(scanTime,2)*(1-peck):chickenStep(cadence,0)*gain
      const y=gosling?.614*L*goslingScan(scanTime,3)*(1-peck):chickenStep(cadence,2)*gain
      const m=transforms.neck.elements
      m[0]+=dx*inv*x;m[4]+=dy*inv*x
      m[1]+=dx*inv*y;m[5]+=dy*inv*y
      end.subVectors(head,neck).applyMatrix4(transforms.neck)
      transforms.head.setPosition(end)
    }
    if(pigeon&&running&&peck<1&&control.strideWeight!==0) {
      const dx=.5*stride*pigeonHold(cadence)*(1-peck)
      transforms.head.elements[12]+=dx
      transforms.neck.elements[4]+=dx/Math.max(.01,head.y-neck.y)
    }
    const tail=tailPart.pivot
    const signal=inspect&&drop?.41+.182*Math.cos(seconds*2.35+phase):0
    const lift=court?.raise??signal
    const show=court?.spread??(.462*signal)
    const flare=lyre?.34:model.key==='capercaillie'?.23:tom?.63:.116
    transforms.tail.makeRotationY(.082*Math.sin(seconds*.833+phase))
      .multiply(rotate.makeRotationZ(bend*.761-pose.pitch+.041*Math.sin(seconds*1.213+phase)-.33*landing-
        (peacock?.291:lyre?.674:tom?.593:1.021)*lift))
      .setPosition(tmp.copy(tail).applyMatrix4(pivot))
    // Earlier packs have a single fan mesh. Newly articulated coverts
    // stay narrow while their individual rectrices open over them.
    const extra=fan?.147:peacock?0:model.key==='capercaillie'?2.54:1.027
    transforms.tail.scale(scale.set(1,1,1+flare*(flight+.363*Number(inspect))+.45*landing+show*extra))
    if(fan)poseFan(lift,show,flight)
    if(train.length)poseTrain(q,court,flight)
    if(court){
      pose.display=show
      if(court.wing>.001)strutWings(court.wing,q)
      if(!peacock)pose.action=show>.6?'Displaying':q<6?'Raising tail':'Folding tail'
    }
  }

  function poseFan(raise,spread,flight=0) {
    // Movement about the shaft root. A slight difference in camber
    // between adjacent feathers keeps them overlapped at rest.
    const tilt=(tom?1.31:1.593)*(1-raise)+(tom?.312:lyre?.75:.178)*raise+.09*flight
    const angle=(tom?.234:.315)+(tom?1.153:lyre?.73:.891)*spread+.333*flight
    const root=tmp.copy(fanPart.pivot).applyMatrix4(transforms.body)
    for(let i=0;i<fan.length;i++){
      const f=2*i/(fan.length-1)-1
      fan[i].makeRotationZ(tilt+(.115-.064*spread)*f*f+.007*f)
        .multiply(rotate.makeRotationX(f*angle))
        .multiply(rotate.makeRotationY(.209*f-.081))
        .premultiply(transforms.body).setPosition(root)
    }
    if(sickle)for(let i=0;i<sickle.length;i++){
      const sign=i%2?1:-1
      sickle[i].makeRotationZ(tilt-.28-(i<2?.107:0))
        .multiply(rotate.makeRotationX(sign*(.173+.609*spread+(i<2?.17:.044))))
        .multiply(rotate.makeRotationY(i%2?0:Math.PI))
        .premultiply(transforms.body).setPosition(root)
    }
  }

  function strutWings(amount,q) {
    const low=smooth(.04,1,amount)
    if(!peacock){
      if(!cover)return
      // In strut the arm remains folded. The feathered outer face
      // follows the shoulder down, exposing the tips behind the thighs.
      const pivot=wings[0].shoulder
      rotate.makeRotationZ(drop*low)
      tmp.subVectors(mantlePart.pivot,pivot).applyMatrix4(rotate).add(pivot)
      cover.copy(transforms.body).multiply(rotate)
        .scale(scale.set(1,1,1+low*(tom?.036:lyre?.041:.076)))
        .setPosition(tmp.applyMatrix4(transforms.body))
      return
    }
    // Tuck the primaries under the mantle at either end of the gesture.
    // Once exposed the hand and upper wing turn independently.
    const shake=.081*Math.sin(TAU*peacockWingShakeHz*q+phase)
    const open=.014+.986*smooth(0,.84,amount)
    if(cover){
      const fold=1-smooth(.16,.763,amount)
      transforms.mantle=fold>.006?cover.scale(scale.set(.58+.42*fold,.51+.49*fold,fold)):null
    }
    for(const wing of wings){
      const {arm,hand,shoulder,delta,side:s}=wing,id=s<0?'L':'R'
      arm.makeRotationX(s*(.949+shake-.183*(1-low)))
        .multiply(rotate.makeRotationY(s*.092)).multiply(rotate.makeRotationZ(.011))
        .scale(scale.setScalar(open)).setPosition(shoulder).premultiply(transforms.body)
      hand.makeRotationX(s*(1.518+shake)).multiply(rotate.makeRotationY(s*(-1.154-.162*(1-low))))
        .multiply(rotate.makeRotationZ(.331)).scale(scale.setScalar(open)).premultiply(transforms.body)
        .setPosition(end.copy(delta).applyMatrix4(arm))
      transforms['arm'+id]=arm
      transforms['hand'+id]=hand
    }
  }

  function poseTrain(q,court,flight=0) {
    const show=court?.spread??0,raise=court?.raise??0
    const rattle=court?.rattle??0,shiver=court?.shiver??0
    const phaseAt=TAU*peacockTrainRattleHz*q+phase
    if(rattle)transforms.tail.multiply(rotate.makeRotationY(rattle*.002*Math.sin(phaseAt)))
    // Aim the longest quill at the ground in the pitched body frame.
    // Pitch changes the root height as well as the direction of the train.
    const b=transforms.body.elements,tilt=Math.atan2(b[1],b[0])
    const rootY=tmp.copy(train[0].pivot).applyMatrix4(transforms.body).y
    const base=flight?0:bob
    const folded=Math.acos(clamp((model.foot+.011-base-rootY)/model.anchors.train[1],-.95,.95))-tilt
    for(let i=0;i<train.length;i++) {
      const f=i/(train.length-1)*2-1,angle=f*1.216*(.035+.965*show)
      // Outer eyespots travel less than central ones during a rattle.
      // The earlier shiver is a different, slower vibration.
      const shaft=train[i].shaft
      const delay=.006*Math.abs(f),radius=model.anchors.train[1]*(1-.042*f*f)
      const tremor=rattle*(.0017-.0006*Math.abs(f))/radius*Math.sin(phaseAt-TAU*peacockTrainRattleHz*delay)+
        shiver*.009*Math.sin(TAU*peacockTrainShiverHz*(q-delay)+phase)
      shaft.makeRotationZ(folded*(1-raise)+.036*raise+flight*.025-.112*f*f)
        .multiply(rotate.makeRotationX(angle+tremor))
        .scale(scale.setScalar(1-.042*f*f))
        .premultiply(transforms.body)
        .setPosition(tmp.copy(train[i].pivot).applyMatrix4(transforms.body))
    }
    if(court)pose.action=show>.8?'Displaying train':q>6?'Folding train':show>.3?'Opening train':'Raising train'
  }

  function dustBath(seconds) {
    const q=mod(control.actionTime??(seconds+phase*.31),12)
    const out=control.actionRemaining==null?q:Math.max(q,11.94-1.31*control.actionRemaining)
    const trace=sampleHenDustTrack(q,dustSample)
    const settle=smooth(0,.95,q)*(1-smooth(10.3,11.8,out))
    const side=clamp((trace.silhouette-.9)/.54,0,1),shake=clamp((trace.motion-5)/28,0,1)*(1-smooth(10.8,11.8,out))
    const rubbing=settle*(.56+.44*side)*(.9+.1*Math.sin(seconds*2.7+phase)),flick=side*Math.max(0,Math.sin(seconds*8.6+phase))**4
    setSurface(seconds,'dust-bathe',0)
    pose.action=out<.95?'Settling into dust':out<2.4?'Raking dust':out<8.5?'Dust-bathing':out<10.5?'Shaking plumage':'Lifting chest'
    const roll=rubbing+.065*shake*Math.sin(seconds*37)
    const rot=transforms.body.makeRotationX(roll).multiply(rotate.makeRotationZ(-.09*settle+.027*shake*Math.cos(seconds*31)))
    const clearance=Math.hypot(ay*1.13*Math.cos(roll),az*1.03*Math.sin(roll))
    offset(pose.position,base,0,Toward(-model.foot,clearance+.008*L,settle),0)
    pose.pitch=pose.bank=pose.flight=0
    if(cover)transforms.mantle=cover.copy(rot).setPosition(tmp.copy(mantlePart.pivot).applyMatrix4(rot))
    const headTuck=clamp((.36-trace.headRise)/.36,0,1)
    const look=.13*Math.sin(seconds*2.8+phase)
    const rake=settle*(.373+.704*headTuck+.047*(1-side)*Math.sin(seconds*6.2))
    tmp.copy(neck).applyMatrix4(rot)
    transforms.neck.makeRotationZ(-rake).premultiply(rot).setPosition(tmp)
    end.subVectors(head,neck).applyMatrix4(transforms.neck)
    transforms.head.makeRotationY(look).multiply(rotate.makeRotationZ(-settle*.29*headTuck-.14*side*settle*Math.sin(seconds*3.1)))
      .premultiply(rot).setPosition(end)
    transforms.tail.copy(rot).multiply(rotate.makeRotationY(.07*shake*Math.sin(seconds*24)))
      .setPosition(tmp.copy(tailPart.pivot).applyMatrix4(rot))
    for(let i=0;i<2;i++) {
      const sign=i?1:-1,kick=settle*(.42+.25*Math.max(0,Math.sin(seconds*7.9+i*Math.PI)))
      feet[i].makeRotationZ(-kick).multiply(rotate.makeScale(1,1-.57*settle,1))
        .setPosition(hip.x,hip.y+settle*shank*.39,sign*az*.334)
      // The scratch is a swing gesture; clip its sole to the local soil
      // plane after crouching so a bent toe cannot burrow below the litter.
      if(footVertices) {
        const m=feet[i].elements,soil=-Toward(-model.foot,clearance+.008*L,settle)
        let floor=Infinity
        for(let j=0;j<footVertices.count;j++)floor=Math.min(floor,
          footVertices.getX(j)*m[1]+footVertices.getY(j)*m[5]+footVertices.getZ(j)*m[9]+m[13])
        m[13]+=Math.max(0,soil-floor)
      }
      contact[i]=settle<.2;footLift[i]=0
    }
    const open=(side*(.54+.32*flick)+.27*shake)*settle
    if(open>.004) {
      // The wings scoop along the ribs, with the wrists swept back.
      // Keep the sheltered wing close instead of lifting a flight wing
      // above the tilted body. Fade each wrist in under the coverts.
      if(cover)transforms.mantle=cover.copy(rot).scale(scale.set(1,1,1-.136*open))
      for(const wing of wings) {
        const s=wing.side,id=s<0?'L':'R'
        const amount=open*(s<0?.46:1)
        const span=smooth(.001,.144,open)*(.233+.364*amount)
        const angle=.114+amount*(.703+.213*flick)
        transforms['arm'+id]=wing.arm.makeRotationX(-.79*roll-s*angle)
          .multiply(rotate.makeRotationY(-s*(1.337-.514*amount)))
          .scale(scale.setScalar(Math.max(.004,span))).premultiply(rot)
          .setPosition(tmp.copy(wing.shoulder).applyMatrix4(rot))
        end.copy(wing.delta).applyMatrix4(wing.arm)
        transforms['hand'+id]=wing.hand.copy(wing.arm).multiply(rotate.makeRotationX(s*.176))
          .multiply(rotate.makeRotationY(-s*(.204+.157*flick))).setPosition(end)
      }
    }else transforms.armL=transforms.handL=transforms.armR=transforms.handR=null
    if(fan)poseFan(0,0)
    solveLegs?.(transforms,settle)
    return pose
  }
  const Toward=(a,b,u)=>a+(b-a)*u

  function grounded(seconds,kind,clipT=null) {
    transforms.mantle=cover
    transforms.armL=transforms.handL=transforms.armR=transforms.handR=null
    const forage=kind==='forage',walk=kind==='walk'
    let peck=0,stage=0,landing=0
    if(forage) {
      const local=mod(seconds,3.2)
      const dip=(t,hold)=>smooth(0,.202,t)*(1-smooth(.202+hold,.429+hold,t))
      peck=control.peck??(pigeon?pigeonDip(local):model.key==='duckling'?ducklingDip(local/3.2):chicken?grainDip(local/1.47):Math.max(dip(local-.117,.069),dip(local-.81,.044)))
      pose.action=peck>.081?'Pecking':'Foraging'
    } else pose.action=kind==='alert'?'Alert':walk?'Walking':kind==='display'?'Displaying':'Standing'
    if(clipT!=null) {
      stage=smooth(clip.windup-.446,clip.windup-.154,clipT)*(1-smooth(clip.windup-.154,clip.windup,clipT))
      landing=clipT<clip.touchdown?0:1-smooth(clip.touchdown,clip.touchdown+.341,clipT)
      pose.action=clipT<clip.windup-.467?'Alert':clipT<clip.windup?'Crouching':landing>.02?'Landing':'Settling'
    }
    setSurface(seconds,clipT!=null?'flush':kind,stage)
    plantFeet(seconds,(walk||forage)&&control.strideWeight!==0)
    // Ease out of the scan while loading the legs. A nonzero crouch
    // must not drop a full side glance in a single frame.
    const attention=clipT==null?1:clipT<clip.windup?
      1-smooth(clip.windup-.42,clip.windup-.04,clipT):smooth(clip.touchdown,clip.touchdown+.35,clipT)
    headAndTail(seconds,kind,peck,stage,0,landing,kind==='alert'&&clipT==null,attention)
    solveLegs?.(transforms)
    return pose
  }

  function airborne(seconds,clipT=null,windInput=null,clipOrigin=launchAt) {
    let u,launch=0,landing=0,flight=1,airTime=seconds
    if(clipT!=null) {
      u=clamp01((clipT-clip.windup)/(clip.touchdown-clip.windup))
      launch=1-smooth(clip.windup,clip.clearance,clipT)
      flight=smooth(clip.windup,clip.windup+(pigeon?.36:.78),clipT)*(1-smooth(clip.descent,clip.touchdown,clipT))
      landing=smooth(clip.descent,clip.touchdown,clipT)
      airTime=clipT-clip.windup
      readPath(14.15*u,uv)
      if(path) {
        readPath(14.15*u-0.035,before)
        readPath(14.15*u+0.035,after)
        heading.set(after.x-before.x,0,after.y-before.y)
      } else heading.set(0,0,0)
    } else {
      u=0
      const a=seconds*(TAU/(4.8+L))+phase
      if(path) {
        path(seconds,uv);path(seconds-0.035,before);path(seconds+0.035,after)
        if(!Number.isFinite(uv.x+uv.y+before.x+before.y+after.x+after.y))
          throw new RangeError('Gamebird path must return finite metre coordinates')
        heading.set(after.x-before.x,0,after.y-before.y)
      } else {
        const r=Math.min(1.65,radius*0.76)
        uv.set(r*Math.sin(a)-r*Math.sin(phase),0.5*r*(1-Math.cos(a)))
        heading.set(Math.cos(a),0,Math.sin(a))
      }
      if(!path&&uv.length()>radius)uv.setLength(radius)
      flight=1
      launch=clamp01(wingControl.flush??0)
      landing=0
    }
    ground.sample(uv.x,uv.y,seconds,base)
    if(clipT!=null&&!path) {
      const a=TAU*u+phase*.17
      heading.set(.44*Math.cos(a),0,.18*Math.sin(a))
    }
    const tangentX=heading.x,tangentZ=heading.z
    if(heading.lengthSq()<1e-8)heading.copy(base.forward)
    else heading.copy(base.forward).multiplyScalar(tangentX).addScaledVector(base.across,tangentZ)
    orient(pose,base.up,heading)
    const rise=clipT==null?1:pigeon?pigeonClimb(airTime):smooth(clip.windup,clip.clearance,clipT)
    const altitude=(.216+S*.694)*rise*(clipT==null?1:1-smooth(clip.descent,clip.touchdown,clipT))
    const flutter=flight*S*(.021*Math.sin(TAU*beat*airTime+phase)+.009*Math.sin(TAU*beat*.51*airTime+.73*phase))
    const bank=clipT==null?0.12*Math.sin(seconds*0.8+phase):0.19*Math.sin(TAU*u+phase*0.17)*(1-0.65*landing)
    const release=clipT==null?1:smooth(clip.windup,clip.windup+.146,clipT)
    const flying=release*(clipT==null?1:1-smooth(clip.touchdown-.183,clip.touchdown,clipT))
    pose.bank=bank*flying
    pose.pitch=clipT==null?.035*Math.sin(seconds*1.3+phase):flying*(.23*launch+(pigeon?.58:-.095)*landing+.035*Math.sin(TAU*u+phase))
    offset(pose.position,base,0,-model.foot+altitude+flutter,0)
    if(windInput?.isVector3) pose.position.addScaledVector(wind.copy(windInput),Math.min(L*.038,.016)*flight)
    pose.uv.copy(uv)
    pose.flight=clamp01(flight)
    pose.state=clipT==null?'flight':'flush'
    pose.action=clipT==null?'Flying':launch>0.2?'Taking off':landing>0.2?'Landing':'Flying'
    pose.seconds=seconds
    const stroke=Number(wingControl.stroke??strokeAt(seconds,clipT==null?null:clipOrigin+clip.windup))
    if(!Number.isFinite(stroke)) throw new TypeError('wingControl.stroke must be finite')
    setFeet(seconds,flight,0,launch*flight,landing*flight)
    contact[0]=contact[1]=false
    footLift[0]=footLift[1]=0
    headAndTail(seconds,'flight',0,launch*release,flight,landing,0)
    animateWings(seconds,flight,launch,landing,stroke,altitude)
    if(pigeon){
      transforms.head.multiply(rotate.makeRotationZ(joints[6]*flight))
      transforms.tail.multiply(rotate.makeRotationZ(joints[7]*flight))
    }
    if(clipT!=null&&clipT>=clip.touchdown) return grounded(seconds,'alert',clipT)
    solveLegs?.(transforms)
    return pose
  }

  return frame=>{
    control=frame
    const seconds=frame?.seconds
    if(!Number.isFinite(seconds)) throw new TypeError('Expected finite elapsed seconds')
    if(frame.actionTime!=null&&!Number.isFinite(frame.actionTime))throw new TypeError('Expected finite local actionTime')
    const requested=frame.gait==='ground'?'walk':frame.gait??mode
    if(drop||peacock)pose.display=0
    pose.seconds=seconds
    if(seconds<lastTime-1e-5) {
      automaticFlush=null
      lastApproach=0
      lastFlushSignal=0
      strokeStart=null
    }
    lastTime=seconds
    const approach=Number(wingControl.approach??0)
    if(!Number.isFinite(approach)||approach<0||approach>1) throw new RangeError('wingControl.approach must be in [0, 1]')
    if(!young&&mode!=='flush'&&requested!=='dust-bathe'&&requested!=='display'&&approach>=0.72&&lastApproach<0.72) automaticFlush=seconds
    lastApproach=approach
    const manualFlush=Number(wingControl.flush??0)
    if(!Number.isFinite(manualFlush)) throw new TypeError('wingControl.flush must be finite')
    if(!young&&mode!=='flush'&&requested!=='dust-bathe'&&requested!=='display'&&manualFlush>0.52&&lastFlushSignal<=0.52&&automaticFlush==null) automaticFlush=seconds
    if(mode!=='flight'&&mode!=='flush') lastFlushSignal=clamp01(manualFlush)
    if(mode==='flight') return airborne(seconds,null,frame.wind)
    if(requested==='dust-bathe') {
      if(!dustBathBirds.has(model.key))throw new RangeError('This bird does not dust-bathe')
      return dustBath(seconds)
    }
    if(requested==='display') {
      if(!['indian-peacock','turkey','capercaillie','black-grouse'].includes(model.key))throw new RangeError('This bird has no display activity')
      return grounded(seconds,'display')
    }
    if(mode==='flush') {
      const start=Number.isFinite(wingControl.flushStart)?wingControl.flushStart:launchAt
      const clipT=((seconds-start)%clip.end+clip.end)%clip.end
      if(clipT<clip.windup) return grounded(seconds,'alert',clipT)
      if(clipT<clip.touchdown) return airborne(seconds,clipT,frame.wind,start)
      return grounded(seconds,'alert',clipT)
    }
    if(automaticFlush!=null) {
      const clipT=seconds-automaticFlush
      if(clipT<clip.end) {
        if(clipT<clip.windup) return grounded(seconds,'alert',clipT)
        if(clipT<clip.touchdown) return airborne(seconds,clipT,frame.wind,automaticFlush)
        return grounded(seconds,'alert',clipT)
      }
      automaticFlush=null
    }
    return grounded(seconds,requested)
  }
}

return {gamebirdKeys,yardSwimmers,youngBirdKeys,dustBathBirds,makeGamebirdFlightPath,gamebirdLaunchStroke,makeGamebird}
})();
// animaJS/src/birds.js
const m_birds=(()=>{
const {Matrix4,Vector2,Vector3}=three;
const {animalSpecies}=m_animals;
const {makeFrame,orient,offset,smooth,TAU}=m_frame;
const {makeBirdSupport}=m_bird_support;
const {birdLegs,birdSteps,foldDigits}=m_bird_legs;
const {makePaddles}=m_bird_paddles;
const {yardBirdWaterTrack,goslingScan}=m_yard_bird_tracks;
const {birdFlightTrack,flightGuide,buzzardGlide}=m_bird_flight_tracks;
const {birdGroundTrack,birdWaterTrack,sampleBirdGroundTrack,perchedGaze,pigeonGaze,wagtailPitch}=m_bird_behavior_tracks;
const {gamebirdKeys,yardSwimmers,youngBirdKeys,makeGamebird}=m_gamebirds;

function makeBird(options={}) {
  const {model,ground,water,bed,perch,path,phase=0,wingControl}=options
  let {activity}=options
  if(gamebirdKeys.has(model?.key)||yardSwimmers.has(model?.key)&&['ground','walk','alert','forage'].includes(activity))
    return makeGamebird(options)
  const entry=animalSpecies[model.key], profile=entry.profile
  activity=activity??entry.activity
  if(youngBirdKeys.has(model.key)&&['flight','flush'].includes(activity))throw new RangeError('Downy young birds cannot fly')
  const flight=activity==='flight', branch=activity==='perch', swim=activity==='swim', wade=activity==='wade'
  if (!flight&&activity!==entry.habitat) throw new RangeError('Unsupported bird activity')
  if (path!=null&&typeof path!=='function') throw new TypeError('Expected path(seconds, outVector2)')
  const surface=swim||wade?water:ground
  if (branch?typeof perch!=='function':typeof surface?.sample!=='function') {
    throw new TypeError('Expected '+(branch?'perch':swim||wade?'water':'ground')+' for '+activity)
  }
  if(wade&&bed!=null&&typeof bed.sample!=='function') throw new TypeError('Expected bed surface for wade')
  const support=activity==='ground'?ground:wade?bed:null
  const plant=support?makeBirdSupport(model,support):null
  const {length:L,span:S,beat,key}=entry
  const flyHigh=['kite','soar','stork','crane','gull'].includes(profile)
  const quick=['swift','swallow','martin','tern','kingfisher'].includes(profile)
  const owl=profile==='owl', swan=!!model.anchors.airHead
  const young=youngBirdKeys.has(model.key),yard=yardSwimmers.has(model.key),upright=model.anchors.upright?.[0]??0
  const waterTrack=yardBirdWaterTrack(model.key)??birdWaterTrack(model.key)
  const groundTrack=birdGroundTrack(key),groundSample={}
  const {width:[az,ay],head:headAt,feet:hipAt}=model.anchors
  const base=makeFrame(),heading=new Vector3(),uv=new Vector2(),before=new Vector2(),after=new Vector2()
  const head=new Vector3().fromArray(headAt),hip=new Vector3().fromArray(hipAt)
  const airHead=swan?new Vector3().fromArray(model.anchors.airHead):null
  const neck=model.parts.find(p=>p.part==='neck')?.pivot
  const movement=new Matrix4(),temp=new Matrix4(),v=new Vector3()
  const transforms={}
  for(const p of model.parts) transforms[p.part]=new Matrix4().setPosition(p.pivot)
  const pose={...makeFrame(),phase,flight:flight?1:0,bank:0,pitch:0,seconds:0,transforms,
    state:activity,action:flight?'Flying':branch?'Perched':swim?'Swimming':wade?'Wading':'Standing',uv}
  const wings=[]
  if(swan) transforms[flight?'neck':'neckAir']=null
  if(swan&&flight) transforms.body=null
  const tucked=model.anchors.tuckedHead
  if(tucked) transforms[flight?'neck':'tuckedNeck']=null
  if (flight) transforms.mantle=null
  for (const [s,id] of [[-1,'L'],[1,'R']]) {
    const arm='arm'+id, hand='hand'+id
    const shoulder=model.parts.find(p=>p.part===arm).pivot
    const wrist=model.parts.find(p=>p.part===hand).pivot
    if (flight) wings.push({s,shoulder,delta:wrist.clone().sub(shoulder),arm:transforms[arm],hand:transforms[hand]})
    else transforms[arm]=transforms[hand]=null
  }
  const legs=swim&&!model.anchors.webbed?null:[new Matrix4(),new Matrix4()]
  const trailing=!!transforms.trailing&&flight
  if(transforms.trailing) transforms.trailing=trailing?legs:null
  transforms.feet=trailing?null:legs
  const solveLegs=birdLegs(model,transforms)
  const walking=legs&&model.anchors.digit&&!flight&&!branch
  const steps=walking&&!wingControl?.externalFeet?birdSteps(model,entry,support||surface,path,phase):null
  const paddle=model.anchors.webbed&&makePaddles(model,L,phase,flight)
  const tail=model.parts.find(p=>p.part==='tail').pivot
  // Swimming birds sit deep in their plumage. Refit the airborne
  // silhouette about the neck socket and keep the full cervical span.
  // The head is positioned by that same joint, including on the runner.
  const stream=flight&&neck&&['duck','goose','grebe'].includes(profile)
  const neckAxis=stream?Math.atan2(head.y-neck.y,head.x-neck.x):0
  const headForm=stream?new Vector3(yard?.965:.906,yard?.862:profile==='duck'?.652:.776,yard?.94:.864):null
  const airRoot=stream?neck.clone():null
  if(stream){
    const body=transforms.body
    body.makeScale(1,upright?.988:yard?.784:.772,.929)
    if(upright)body.multiply(temp.makeRotationZ(-upright*.97))
    body.elements[13]=ay*.088
    airRoot.applyMatrix4(body)
  }
  const track=birdFlightTrack(key),hz=(track?.wingbeatHz??beat)*TAU
  const guide=flight?flightGuide(profile):null
  const pigeon=profile==='pigeon'||profile==='dove'
  const columba=!flight&&(pigeon||profile==='dove')
  const gaze=branch&&!columba?perchedGaze(entry):null
  const glance={}
  const falcon=profile==='falcon'||profile==='hawk'
  let nodBeat=0,tailBeat=0
  const glide=flyHigh||owl?.98:quick?.82:profile==='falcon'?.63:.21
  // Fit the quarter-chord rise and sweep at half-span and at the tip.
  // Larger owls take the tawny posture on their own shoulder geometry.
  const barn=key==='barn-owl'
  const glideArm=owl?barn?.022:-.008:profile==='gull'||profile==='tern'?.121:.197
  const glideSweep=owl?barn?.019:.053:-.033
  const glideFlex=owl?barn?-.075:-.004:profile==='gull'||profile==='tern'?-.217:0
  const glideHand=owl?barn?.245:.19:-.03
  const patrolRadius=Math.min(3.12,0.63+S*2.15)
  const speed=TAU/(quick?3.29:flyHigh?7.34:4.65+L)
  const cycle=profile==='wagtail'?5.72:Math.max(1.42,3.8-1.6*L)

  function soaring(t,wind) {
    const a=t*speed+phase, c=Math.cos(a), s=Math.sin(a)
    const r=patrolRadius
    let dx=c,dz=0.71*s
    if (path) {
      path(t,uv)
      path(t-0.007,before)
      path(t+0.007,after)
      if(!Number.isFinite(uv.x+uv.y+before.x+before.y+after.x+after.y))
        throw new RangeError('Bird path must return finite metre coordinates')
      dx=after.x-before.x
      dz=after.y-before.y
    } else uv.set(r*s,-0.71*r*c)
    surface.sample(uv.x,uv.y,t,base)
    const stroke=wingControl?.stroke??(hz*t+phase)
    const pause=wingControl?.glide??(wingControl?.clearance??1)*(track?.soarCycles?buzzardGlide(stroke):
      glide*smooth(-.15,.55,Math.sin(2.1*a+phase)))
    const turn=Math.cos(a*2+phase)
    const height=(quick?0.36:0.41+S*0.68)+S*(0.104*Math.sin(2*a)+0.015*Math.sin(stroke-1.2)*(1-pause))
    offset(pose.position,base,0,height,0)
    if(wind) pose.position.addScaledVector(wind,Math.min(L*0.061,0.023)*turn)
    heading.copy(base.forward).multiplyScalar(dx).addScaledVector(base.across,dz)
    orient(pose,base.up,heading)
    pose.bank=-0.16-0.145*(1-turn)+(quick?0.083:0)*Math.sin(3*a)
    pose.pitch=stream||swan?.034*Math.cos(2*a)-.012:0.088*Math.cos(2*a)-0.073
    pose.action=pause>0.71?'Gliding':turn< -0.54?'Banking':'Flying'
    const active=(1-pause)*(wingControl?.power??1)
    const q=guide(stroke)
    // Keep the eye steady against the faster wing-driven pitch change.
    pose.strokePitch=falcon?.57*q[6]*active:0
    pose.pitch+=pose.strokePitch
    nodBeat=falcon?-pose.strokePitch-.43*q[7]*active:pigeon?active*q[6]:0
    tailBeat=falcon?.38*q[6]*active:pigeon?active*q[7]:0
    const strokeAngle=active*q[0]+glideArm*pause+(wingControl?.lift??0)
    // Braking raises the whole stroke plane while the bird is still
    // flapping. Ease into the shoulder limit before opposing hands cross.
    const angle=strokeAngle>1.039?1.039+.154*Math.tanh((strokeAngle-1.039)/.154):strokeAngle
    const innerSweep=active*q[1]+glideSweep*pause
    const innerPitch=active*q[2]
    const flex=active*q[3]+pause*(glideFlex+(owl?.012:.043)*Math.sin(t*2.21+phase))
    const outerSweep=active*q[4]+glideHand*pause
    const outerPitch=active*q[5]
    for(const {s,arm,hand,shoulder,delta} of wings) {
      arm.makeRotationX(-s*angle).multiply(temp.makeRotationY(s*innerSweep))
        .multiply(temp.makeRotationZ(innerPitch)).setPosition(shoulder)
      v.copy(delta).applyMatrix4(arm)
      hand.copy(arm).multiply(temp.makeRotationX(-s*flex))
        .multiply(temp.makeRotationY(s*outerSweep))
        .multiply(temp.makeRotationZ(outerPitch))
        .setPosition(v)
    }
  }

  function settled(frame,t) {
    const a=t*(swim?0.61:0.7)+phase
    if (branch) {
      const socket=perch(frame)
      if(!socket) return false
      orient(pose,socket.up,socket.forward)
      offset(pose.position,socket,-hip.x,-model.foot,0)
    } else {
      const r=swim?Math.min(0.94,L*1.52):wade?0.39:Math.min(L,0.39)
      uv.set(Math.sin(a)*r,-0.49*r*Math.cos(a))
      if(path) {
        path(t,uv);path(t-.007,before);path(t+.007,after)
        if(!Number.isFinite(uv.x+uv.y+before.x+before.y+after.x+after.y))throw new RangeError('Bird path must return finite metre coordinates')
      }
      const site=support||surface
      site.sample(uv.x,uv.y,t,base)
      heading.copy(base.forward).multiplyScalar(Math.cos(a)).addScaledVector(base.across,0.49*Math.sin(a))
      if(path&&after.distanceToSquared(before)>1e-14)heading.copy(base.forward).multiplyScalar(after.x-before.x).addScaledVector(base.across,after.y-before.y)
      orient(pose,base.up,heading)
      const y=swim?ay*((swan?0.224:0.285)+(waterTrack?.heave??0.029)*Math.sin(t*3.71+phase)): -model.foot*(wade&&!bed?0.797:1)
      offset(pose.position,base,0,y,0)
    }
    const inspect=Math.cos(t*1.34+phase)
    pose.action=branch?(inspect>0.36?'Looking around':'Perched'):swim?
      (!young&&inspect< -0.7&&(waterTrack?.headDip??1)>.24?'Dabbling':'Swimming'):
      wade?'Wading':'Walking'
    pose.pitch=swim?(waterTrack?.pitch??0.027)*Math.sin(t*3.21+phase)-(waterTrack?.dip??(young?0.028:.16))*smooth(0.7,1,-inspect):0
    if(upright&&swim) {
      movement.makeRotationZ(-upright*.81)
      transforms.body.copy(movement)
      transforms.mantle.copy(movement)
    }
    return true
  }
  return frame=>{
    const t=pose.seconds=frame.seconds
    if(!Number.isFinite(t)) throw new TypeError('Expected finite elapsed seconds')
    if (flight) soaring(t,frame.wind)
    else if (!settled(frame,t)) return null
    const observed=groundTrack&&!flight&&(!branch||wingControl?.feeding)?sampleBirdGroundTrack(key,t,groundSample):null
    const sway=Math.sin(t*2.49+phase)
    const tick=t+phase
    const cue=columba?pigeonGaze(glance,tick,branch?0:wingControl?.walkAmount??1):gaze?.(tick)
    const look=cue?.yaw??((owl?.443:.237)*Math.sin(t*1.29+phase+.66*sway))
    const dip=swim?(waterTrack?.headDip??(young?.14:1))*smooth(0.68,1,-Math.cos(t*1.34+phase)):0
    const gosling=swim&&key==='gosling',scanTime=t+phase/TAU*3.2
    const nod=(cue?.pitch??(gosling?.718*goslingScan(scanTime,0):branch?.116*Math.cos(t*4.25+phase):.066*Math.cos(t*cycle+phase)))+
      (wingControl?.nod??0)+nodBeat+(observed?.headDip??0)*(groundTrack?.headAngle??0)
    if(observed)pose.action=observed.action
    if(swan) {
      const show=swim?smooth(0.33,0.96,Math.sin(t*0.571+phase-1.22)):0
      const turn=0.081*Math.sin(t*1.14+phase)*Number(swim)
      const lean=0.041-0.079*sway+0.346*dip*(1-show)
      movement.identity()
      // Bring the poll slightly back and the shoulders up during display.
      if(swim) {
        movement.elements[4]=lean-show*0.152
        movement.elements[5]=1-0.106*show-0.06*dip
        movement.elements[6]=turn
        transforms.mantle.makeScale(1-0.078*show,1+0.436*show,1+0.127*show)
        if (show>0.37) pose.action='Arching wings'
      }
      if(flight) v.copy(airHead)
      else {
        transforms.neck.copy(movement).setPosition(neck)
        v.subVectors(head,neck).applyMatrix4(movement).add(neck)
      }
      transforms.head.makeRotationY(look*(flight?0.16:1.26)).multiply(temp.makeRotationZ(
        flight?nod*0.44+0.129:nod-0.306-0.184*show-0.376*dip*(1-show))).setPosition(v)
    } else if(tucked&&flight){
      v.fromArray(tucked)
    } else if(neck) {
      const extend=flight?(['crane','stork','cormorant'].includes(profile)?-1.071:pigeon?-.827:-.47):
        swim?-0.14+0.08*sway-0.63*dip:0.032*sway
      movement.makeRotationZ(extend+(gosling?3.7*goslingScan(scanTime,1):0))
      if(columba)movement.makeRotationY(cue.turn).multiply(temp.makeRotationZ(cue.bend))
      if(stream) {
        const pitch=profile==='duck'?.099:.073
        const reach=yard?1.016:profile==='duck'?1.108:1.04
        const depth=yard?.88:profile==='duck'?.657:.848
        // Change the cross-section in a basis aligned with the neck.
        transforms.neck.makeRotationZ(pitch+.013*sway)
          .multiply(temp.makeScale(reach,depth,depth))
          .multiply(temp.makeRotationZ(-neckAxis)).setPosition(airRoot)
        v.subVectors(head,neck).applyMatrix4(transforms.neck)
      }else if(upright&&swim) {
        // The runner's trunk lies down on water while its long neck
        // remains above the shoulders. Counter the trunk angle at this
        // joint; a dabble lowers the bill without submerging the skull.
        movement.makeRotationZ(extend+upright*.81-.42*dip)
        transforms.neck.copy(movement).premultiply(transforms.body)
          .setPosition(v.copy(neck).applyMatrix4(transforms.body))
        v.subVectors(head,neck).applyMatrix4(transforms.neck)
      }else {
        transforms.neck.copy(movement).setPosition(neck)
        v.subVectors(head,neck).applyMatrix4(movement).add(neck)
      }
    } else {
      v.copy(head)
      if(branch&&cue){
        // Translate only the mobile skull. The mantle and foot sockets
        // stay on the perch through each rapid gaze change.
        v.y+=ay*(cue.lift??0)
        v.z-=ay*(owl?.14:.067)*Math.sin(look)
      }
      if(flight&&owl){
        // Fold the neck into the back. A perched owl has its eyes well
        // above the leading edge. In flight they move ahead of the chest.
        const k=smooth(.04,.96,wingControl?.unfold??1)
        transforms.body.makeScale(1+.108*k,1-.347*k,1-.062*k)
          .multiply(temp.makeRotationZ(-.241*k))
        v.x+=ay*.702*k
        v.y-=ay*1.155*k
      }else if(flight){
        const k=wingControl?.settle??1
        v.y-=ay*(quick?0.54:0.368)*k
        v.x+=ay*0.146*k
      }
    }
    if(!swan) transforms.head.makeRotationY(flight?look*(.16+.84*(1-(wingControl?.settle??1))):look).multiply(temp.makeRotationZ(nod-dip*0.56)).setPosition(v)
    if(cue?.roll)transforms.head.multiply(temp.makeRotationX(cue.roll))
    if(stream)transforms.head.scale(headForm)
    const flick=!flight&&key==='white-wagtail'
    const cock=profile==='wren'?-0.92:profile==='wagtail'?wagtailPitch(tick):swim&&!swan?-0.137:0.137
    const rest=cock+(flick?0:.049*sway),folded=1-(wingControl?.settle??1)
    transforms.tail.makeRotationY(0.09*sway).multiply(temp.makeRotationZ(flight?(tailBeat-pose.pitch)*(1-folded)+rest*folded:rest)).setPosition(tail)
    if(upright&&swim)transforms.tail.premultiply(transforms.body)
    if(stream||flight&&owl)transforms.tail.setPosition(v.copy(tail).applyMatrix4(transforms.body))
    if(flight) transforms.tail.multiply(temp.makeScale(1,1,1+(1-folded)*(.08+0.32*glide+0.63*(wingControl?.lift??0))))
    if(steps)steps(pose,t,plant)
    else if(legs&&!walking) for(let j=0;j<2;j++) {
      const sign=j*2-1,theta=t*cycle+phase+j*Math.PI
      if(trailing) {
        legs[j].makeRotationZ(0.025+0.016*Math.sin(theta)).setPosition(hip.x,hip.y,sign*az*0.305)
        continue
      }
      if(paddle) {
        paddle(t,transforms.body,legs[j],j)
        continue
      }
      // Original one-piece feet in older packs.
      if(model.anchors.webbed) {
        const kick=0.5+0.5*Math.sin(theta*1.37-sign*0.7)
        legs[j].makeRotationZ(flight?-1.421+0.022*Math.sin(theta):-0.08-kick*1.21)
          .multiply(temp.makeScale(1,flight?0.927:1,flight?0.441:0.354+0.646*kick))
          .setPosition(hip.x-(flight?az*0.714:0),hip.y+az*(flight?0.062:0),sign*az*0.364)
        if(upright&&swim) {
          v.copy(hip).applyMatrix4(transforms.body)
          legs[j].setPosition(v.x,v.y,sign*az*.364)
        }
        continue
      }
      const lift=flight||branch?0:Math.max(0,Math.sin(theta))
      const gait=flight?pigeon?-1.66:entry.habitat==='wade'?-1.31:-1.42:branch?0:(wade?0.106:0.29)*Math.cos(theta)
      const height=flight?1:(1-0.204*lift)/Math.cos(gait)
      legs[j].makeRotationZ(gait).multiply(temp.makeScale(1,height,1))
        .setPosition(hip.x,hip.y+(flight&&pigeon?.19*ay:0),sign*az*0.356)
      if(flight)foldDigits(legs[j],model.anchors,gait,1)
    }
    if(plant&&(!walking||steps)) plant(pose,t,base)
    if(!model.anchors.digit||!wingControl?.externalFeet)solveLegs?.(transforms,0,paddle?1:0)
    return pose
  }
}

return {makeBird}
})();
// animaJS/src/canine-strides.js
const m_canine_strides=(()=>{
// Catavitello, Ivanenko & Lacquaniti, PLOS ONE 2015, S1 Dataset,
// doi:10.1371/journal.pone.0133936.s001 (CC BY 4.0). Changes and fit
// are documented in docs/MOTION.md. No footage or full trials are loaded.
//
// One cycle starts at fore contact, on the trailing side in gallop.
// Order: first fore, other fore, same-side hind, other hind.
// Each swing samples print progress, toe elevation / support height
// and distal rotation since stance. The full-cycle joint guides contain
// distal and proximal elevation angles plus scapular slide for the front.
// Back lanes: span change, hip and shoulder elevation in support heights.
// Curve samples are thousandths. Angles are in radians.

const walkFront={
  swing:[
    [0,0,-1276],[28,37,-1767],[98,84,-2102],[195,103,-2227],
    [311,93,-2127],[436,64,-1827],[568,33,-1364],[700,35,-846],
    [813,64,-398],[898,80,-122],[956,63,-15],[989,27,3],
    [1000,0,7]
  ],
  joints:[
    [1024,-76,104],[1063,-227,99],[1072,-378,80],[1021,-490,62],
    [938,-588,42],[837,-665,14],[735,-727,-22],[615,-793,-58],
    [454,-859,-89],[49,-920,-112],[-643,-976,-115],[-1055,-943,-87],
    [-862,-819,-47],[-109,-613,1],[637,-344,47],[949,-120,82]
  ]
}

const walkHind={
  swing:[
    [0,0,-1376],[48,9,-1688],[116,13,-1736],[203,8,-1516],
    [304,17,-1259],[413,25,-1046],[528,28,-773],[647,37,-528],
    [764,43,-341],[867,43,-209],[944,33,-137],[986,16,-111],
    [1000,0,-92]
  ],
  joints:[
    [617,633],[593,561],[520,469],[382,374],
    [237,276],[102,188],[-26,110],[-163,36],
    [-324,-21],[-463,-13],[-470,70],[-242,210],
    [79,357],[384,491],[594,597],[635,642]
  ]
}

const trotHind={
  swing:[
    [0,0,-1513],[46,29,-1735],[110,44,-1724],[191,42,-1520],
    [289,38,-1281],[400,34,-1084],[518,37,-864],[638,50,-604],
    [755,58,-368],[862,52,-205],[943,35,-109],[987,15,-66],
    [1000,0,-33]
  ],
  joints:[
    [579,429],[559,314],[478,211],[291,132],
    [63,52],[-163,-37],[-354,-117],[-465,-141],
    [-487,-96],[-378,24],[-162,189],[137,373],
    [427,517],[603,572],[655,568],[612,518]
  ]
}

const trotFront={
  swing:[
    [0,0,-1453],[49,59,-1942],[135,109,-2211],[240,118,-2239],
    [354,97,-2070],[474,63,-1741],[600,44,-1279],[724,63,-740],
    [828,102,-288],[907,116,-39],[960,89,18],[989,40,-31],
    [1000,0,-61]
  ],
  joints:[
    [975,0,131],[1013,-206,92],[1057,-416,38],[1034,-563,-12],
    [948,-666,-57],[757,-734,-95],[389,-777,-123],[-243,-804,-137],
    [-854,-818,-129],[-1101,-790,-91],[-1011,-704,-39],[-588,-555,15],
    [11,-374,59],[596,-164,91],[953,23,119],[1000,82,138]
  ]
}

const runFrontLead={
  swing:[
    [0,0,-1721],[61,115,-2250],[152,198,-2541],[261,223,-2459],
    [376,226,-2052],[492,249,-1540],[604,306,-953],[708,363,-461],
    [805,399,-75],[887,365,94],[949,242,59],[986,95,-20],
    [1000,0,-8]
  ],
  joints:[
    [1135,-199,54],[1163,-485,-11],[1020,-724,-76],[495,-863,-109],
    [-203,-927,-115],[-804,-917,-94],[-1204,-859,-67],[-1219,-753,-41],
    [-942,-623,-18],[-457,-476,9],[80,-322,36],[544,-164,57],
    [935,-4,78],[1145,119,97],[1177,155,108],[1131,34,92]
  ]
}

const runHindLead={
  swing:[
    [0,0,-1519],[54,146,-2230],[126,258,-2352],[213,283,-2189],
    [315,252,-1871],[427,218,-1522],[543,201,-1122],[660,204,-703],
    [776,213,-365],[879,202,-148],[953,140,-49],[990,53,-26],
    [1000,0,13]
  ],
  joints:[
    [896,552],[696,294],[325,35],[-113,-139],
    [-497,-198],[-726,-132],[-789,-14],[-648,140],
    [-391,327],[-57,531],[290,722],[607,858],
    [861,919],[978,912],[984,869],[949,748]
  ]
}

const runHindTrail={
  swing:[
    [0,0,-1528],[47,99,-2118],[110,185,-2269],[190,221,-2145],
    [286,217,-1868],[393,195,-1481],[508,176,-1050],[627,160,-710],
    [746,151,-439],[855,135,-237],[939,94,-139],[986,38,-91],
    [1000,0,-41]
  ],
  joints:[
    [742,477],[611,254],[322,25],[-75,-146],
    [-434,-255],[-667,-278],[-774,-228],[-710,-108],
    [-520,47],[-232,228],[89,412],[407,570],
    [664,685],[785,735],[803,729],[775,640]
  ]
}

const runFrontTrail={
  swing:[
    [0,0,-1386],[57,89,-2019],[149,148,-2247],[263,151,-2024],
    [386,160,-1616],[510,205,-1141],[628,299,-632],[732,404,-194],
    [824,464,143],[900,423,239],[956,270,128],[988,96,23],
    [1000,0,44]
  ],
  joints:[
    [1079,-344,-28],[976,-682,-121],[590,-940,-188],[-46,-1062,-209],
    [-663,-1092,-192],[-1019,-1049,-138],[-1049,-975,-63],[-800,-850,16],
    [-413,-665,73],[69,-436,111],[568,-228,139],[985,-75,156],
    [1243,49,157],[1260,130,136],[1161,129,103],[1084,-40,50]
  ]
}

const walk={
  period:0.688,length:1.874,
  land:[0,0.497,0.878,0.366],duty:[0.594,0.611,0.576,0.582],
  limbs:[walkFront,walkFront,walkHind,walkHind],
  back:[
    [19,-9,-4],[11,7,-14],[-7,20,-18],[-15,21,-11],
    [-14,9,3],[-7,-11,15],[2,-22,19],[14,-19,9],
    [21,-7,-3],[12,8,-13],[-7,21,-17],[-16,22,-11],
    [-15,10,2],[-9,-9,14],[-1,-22,18],[11,-20,9]
  ]
}

const trot={
  period:0.493,length:2.304,
  land:[0,0.504,0.551,0.063],duty:[0.455,0.445,0.425,0.434],
  limbs:[trotFront,trotFront,trotHind,trotHind],
  back:[
    [-11,16,13],[-13,12,4],[-9,0,-8],[-1,-15,-13],
    [7,-20,-10],[11,-11,-3],[7,3,6],[-3,11,13],
    [-10,15,13],[-9,12,4],[-5,1,-8],[3,-13,-13],
    [11,-19,-11],[14,-10,-4],[9,5,5],[-2,13,12]
  ]
}

const run={
  period:0.384,length:4.327,
  land:[0,0.156,0.744,0.613],duty:[0.238,0.279,0.226,0.264],
  limbs:[runFrontTrail,runFrontLead,runHindLead,runHindTrail],
  back:[
    [119,55,-13],[112,86,-51],[87,102,-80],[50,104,-93],
    [4,94,-91],[-43,73,-73],[-86,42,-43],[-116,2,-9],
    [-127,-41,21],[-116,-78,47],[-86,-104,68],[-43,-116,80],
    [5,-109,84],[48,-81,76],[84,-38,55],[108,11,24]
  ]
}

function canineStride(mode) {
  return mode==='walk'?walk:mode==='trot'?trot:mode==='run'?run:null
}

// Huang et al., DogJumpingData, trial 2 (120 Hz).
// Time runs in camera frames relative to last hind support. Reproject
// signed link directions into the travel plane, filter, then keep every
// third observation. Body height and spacing use 540 mm as the unit.
// Angles in mrad, distances in thousandths. See docs/MOTION.md.
const hurdle={
  // Midpoint height, pitch, span contraction, dorsal offset, head
  // elevation and two tail tangents. The temple is lost after landing.
  back:[
    [982,-91,55,-15,66,-272,-388],[1016,11,74,-11,209,-349,-332],
    [1057,176,81,-15,248,-380,-290],[1101,352,68,-8,186,-372,-237],
    [1166,476,31,1,71,-387,-268],[1262,502,-15,9,-62,-431,-338],
    [1367,487,-39,16,-194,-351,-390],[1462,431,-53,16,-289,-287,-435],
    [1545,353,-58,-6,-336,-286,-639],[1605,273,-59,-25,-342,-281,-844],
    [1640,194,-33,-43,-320,-230,-877],[1649,101,14,-46,-249,-142,-748],
    [1640,-7,15,-42,-164,-70,-702],[1618,-100,22,-39,-88,1,-662],
    [1582,-189,26,-52,-20,89,-533],[1529,-286,34,-58,52,184,-424],
    [1457,-381,15,-62,134,306,-337],[1370,-478,21,-60,195,388,-213],
    [1272,-578,25,-60,245,397,64],[1177,-643,91,-67,234,377,303],
    [1103,-577,210,-74,234,394,577]
  ],
  // Humerus, radius and hand from the downward axis on each side,
  // pad half-spacing, then reach and height above the contact plane for
  // each paw. The fore and hind windows overlap in flight.
  front:[
    [-582,463,951,-1015,-233,-597,142,369,-29,-407,40],
    [-651,251,511,-1002,-14,-1091,153,180,-28,-321,171],
    [-611,108,-89,-1018,514,-1090,147,28,40,-68,365],
    [-677,81,-467,-863,1292,-656,98,-36,225,152,577],
    [-871,184,-560,-728,1707,-459,73,-19,453,333,887],
    [-1100,380,-603,-448,1946,-341,64,28,685,420,1105],
    [-1204,789,-711,-324,2008,-121,82,96,911,476,1213],
    [-1124,1189,-823,-345,1924,-87,76,148,1097,504,1228],
    [-949,1435,-974,-382,1781,198,72,197,1194,561,1204],
    [-679,1576,-675,-369,1621,584,52,298,1223,615,1150],
    [-486,1651,-268,-322,1451,727,44,388,1201,630,1062],
    [-369,1626,78,-296,1319,863,45,488,1125,658,988],
    [-257,1520,479,-307,1204,838,65,600,985,644,896],
    [-146,1305,728,-389,1103,766,73,690,834,640,785],
    [-100,1100,865,-353,1025,685,78,741,681,638,673],
    [-54,943,758,-302,982,670,54,725,504,656,559],
    [-42,807,685,-153,952,622,37,673,335,661,433],
    [-80,655,617,-47,907,627,30,579,158,677,293],
    [-234,478,669,15,814,605,27,420,16,652,135]
  ],
  rear:[
    [549,-776,124,393,-831,-397,231,-284,-1,-537,36],
    [466,-670,-171,360,-916,-330,250,-397,77,-554,201],
    [539,-772,-121,378,-1091,-346,256,-451,221,-580,401],
    [617,-950,-157,457,-1266,-286,241,-499,370,-540,580],
    [650,-1107,-108,600,-1408,-224,192,-487,539,-498,740],
    [679,-1263,-72,714,-1544,-23,179,-483,699,-424,892],
    [741,-1442,-13,714,-1632,177,165,-486,842,-384,1014],
    [727,-1646,-57,690,-1644,212,118,-481,973,-368,1099],
    [681,-1814,38,634,-1633,271,101,-481,1086,-375,1156],
    [591,-1972,-4,535,-1629,252,105,-502,1154,-402,1185],
    [480,-2097,-75,482,-1624,203,101,-526,1193,-440,1182],
    [402,-2144,-61,367,-1651,227,103,-516,1191,-454,1152],
    [417,-2037,151,343,-1656,266,68,-473,1105,-446,1088],
    [502,-1763,365,426,-1578,349,52,-412,939,-396,973],
    [606,-1293,397,556,-1445,455,53,-367,722,-345,832],
    [696,-734,469,648,-1124,674,67,-309,462,-239,647],
    [778,-298,402,821,-662,856,85,-183,208,-65,438],
    [827,-195,477,943,-235,907,98,-97,66,126,235]
  ],
  // Last support and first new support, in 120 Hz samples. The last
  // three touchdowns are estimates from the visible recovery sequence.
  leave:[-11,-17,0,-3],
  touch:[36,39,50,53]
}

return {canineStride,hurdle}
})();
// animaJS/src/fox-pounce.js
const m_fox_pounce=(()=>{
const {clamp,smooth}=m_frame;
const {readTrack}=m_stride_tracks;

// Yellowstone side view, one knot per picture from 789 to 816.
// Trunk pitch, neck inclination, head pitch and two brush tangents in
// milliradians. Fore and hind ankle offsets from the girdles (forward,
// down, thousandths of standing height) and distal tilt follow. The
// shoulder starts up while the eyes are still locked on the target.
// Compress the final inversion for a solid landing. Contact hides the
// wrists in snow and breaks the silhouette of the raised hindquarters.
const dive=[
  [115,11,-944,-762,-318, -167,705,-421, 317,613,-1020],
  [137,20,-941,-702,-311, -179,667,-381, 310,564,-1074],
  [142,64,-907,-615,-314, -111,598,-316, 285,536,-1091],
  [191,172,-861,-496,-351, -121,619,-273, 190,499,-1100],
  [315,421,-828,-323,-408, -156,688,-189, 121,500,-1058],
  [465,586,-818,35,-449, -135,929,-127, 17,505,-921],
  [616,533,-863,174,-333, -7,871,-118, -50,597,-506],
  [704,263,-969,254,-149, 98,738,81, -98,774,-279],
  [699,-18,-1076,226,-131, 146,609,297, -51,917,-176],
  [624,-215,-1126,-77,-311, 139,551,412, -27,928,-253],
  [512,-397,-1181,-438,-561, 129,537,436, 86,892,-438],
  [369,-530,-1227,-512,-657, 91,547,371, 204,823,-623],
  [218,-656,-1274,-564,-652, 60,555,395, 262,785,-731],
  [57,-804,-1333,-562,-511, 44,557,449, 276,759,-747],
  [-84,-904,-1392,-524,-396, 32,546,491, 231,762,-706],
  [-237,-993,-1408,-449,-305, 24,532,534, 169,779,-662],
  [-383,-1085,-1391,-408,-247, 43,527,572, 117,793,-546],
  [-516,-1155,-1340,-338,-196, 88,514,602, 79,821,-481],
  [-631,-1127,-1284,-229,-136, 121,511,601, 44,849,-449],
  [-736,-943,-1193,-91,-67, 151,518,497, -14,842,-444],
  [-709,-738,-1089,93,-131, 136,509,347, -88,724,-464],
  [-622,-594,-1001,248,-152, 108,491,245, -203,601,-498],
  [-557,-555,-968,483,-54, 117,498,97, -326,519,-543],
  [-492,-616,-948,738,423, 105,514,-56, -353,527,-599],
  [-416,-764,-917,837,802, 92,525,-201, -281,599,-639],
  [-339,-866,-887,657,1051, 84,552,-246, -139,734,-668],
  [-297,-898,-859,331,753, 75,559,-275, -23,841,-625],
  [-291,-903,-842,-21,279, 65,561,-276, 24,857,-548]
]

// Match the end velocities of a free parabola with grounded compression.
// The measured last hind push is picture 797, first snow contact 808.7.
const land=[
  [853],[831],[804],[786],[813],[882],[972],[1092],[1284],
  [1500],[1671],[1797],[1879],[1915],[1906],[1853],[1754],[1611],
  [1422],[1189],[948],[844],[831],[832],[846],[858],[864],[871]
]
function mouseDive(f,out){
  const pic=11.7*f
  const at=clamp((pic+8)/27)
  out.mix=smooth(-11,-6.76,pic)*(1-smooth(18.9,25,pic))
  out.pitch=.001*readTrack(dive,at,0)
  out.neck=.001*readTrack(dive,at,1)
  out.gaze=.001*readTrack(dive,at,2)
  out.brush=.001*readTrack(dive,at,3)
  out.tip=.001*readTrack(dive,at,4)
  out.height=.001*readTrack(land,at,0)
  out.frontX=.001*readTrack(dive,at,5)
  out.frontDown=.001*readTrack(dive,at,6)
  out.frontTilt=.001*readTrack(dive,at,7)
  out.backX=.001*readTrack(dive,at,8)
  out.backDown=.001*readTrack(dive,at,9)
  out.backTilt=.001*readTrack(dive,at,10)
  return out
}

return {mouseDive}
})();
// animaJS/src/feline-leap.js
const m_feline_leap=(()=>{
// Side-on domestic cat jumping a gap. Ten intervals per airborne phase,
// from one phase before the hind release to 0.6 past front contact.
// Radians and fractions of each limb's reach, all in thousandths.
// Pitch, shortening, head elevation, gaze, then fore / hind paw x,
// drop from the socket and angle from pad to wrist / hock.
const gapLeap={
  leave:[-.797,-.708,-.046,0],
  touch:[1.046,1,1.506,1.609],
  body:[
    [-175,160,779,79,85,469,-92,83,340,-1253],[-120,160,839,134,96,462,-39,74,342,-1201],
    [-43,160,928,164,90,397,113,65,317,-1167],[91,148,970,150,58,319,290,54,259,-1182],
    [206,128,924,86,151,323,202,26,279,-1124],[256,110,941,51,167,306,110,-181,326,-787],
    [312,79,909,18,209,295,-21,-290,359,-514],[400,39,752,-22,321,341,-210,-349,402,-341],
    [395,-12,583,-84,415,360,-554,-397,480,-122],[350,-45,434,-139,464,381,-789,-459,612,199],
    [282,-45,261,-202,521,473,-886,-580,809,429],[196,-44,210,-196,579,496,-952,-646,817,456],
    [138,-35,232,-227,651,454,-968,-706,755,410],[69,-32,189,-172,707,446,-1009,-750,707,446],
    [-11,-32,163,-128,717,403,-1091,-715,660,398],[-99,-28,209,-167,747,376,-1112,-641,625,250],
    [-183,-25,213,-171,779,364,-1081,-585,579,145],[-261,-31,269,-169,819,391,-1067,-536,583,41],
    [-322,-40,352,-151,806,469,-996,-510,594,-27],[-388,-41,379,-89,798,590,-910,-483,585,-33],
    [-415,-42,326,-25,727,696,-773,-417,499,-28],[-471,-25,368,-125,609,661,-761,-403,418,-58],
    [-560,2,396,-109,433,523,-772,-364,392,-167],[-609,47,313,-105,372,448,-786,-287,378,-262],
    [-569,88,273,21,234,412,-680,-52,383,-749],[-499,120,320,-167,214,403,-802,19,419,-769],
    [-473,151,320,-167,187,431,-670,131,490,-673]
  ],
  // Silhouette at 13-frame intervals from 136. When the tip points
  // into the camera it no longer gives a reliable sagittal angle.
  tail:[[59,-386],[106,-61],[377,174],[529,338],[888,611],[1029,821],
    [873,1183],[613,1235],[451,918],[382,821],[856,1259],[1335,1326]]
}

return {gapLeap}
})();
// animaJS/src/raccoon-strides.js
const m_raccoon_strides=(()=>{
// Raccoon walk in three passes and two running strides in long grass.
// The foot guides contain advance, clearance and distal direction.
// The spine stores chest / hip height, neck angle, shortening and gaze.
// Lengths in thousandths of leg height or stride, angles in milliradians.
const hand=[
  [0,0,422],[34,18,481],[102,28,526],[210,42,419],
  [331,41,188],[451,39,-80],[607,49,-426],[747,64,-694],
  [863,54,-851],[955,26,-910],[1000,0,-914]
]
const heel=[
  [0,0,441],[37,18,465],[106,31,440],[199,56,306],
  [332,77,14],[461,79,-255],[571,66,-379],[713,46,-446],
  [860,27,-567],[953,18,-653],[1000,0,-669]
]
const reach=[
  [0,0,386],[26,21,310],[86,33,213],[172,42,50],
  [263,64,-211],[355,101,-561],[441,117,-758],[516,119,-781],
  [596,130,-884],[690,153,-1081],[780,175,-1259],[858,157,-1339],
  [928,102,-1311],[979,47,-1257],[1000,0,-1217]
]
const push=[
  [0,0,-464],[19,21,-248],[50,33,173],[89,44,427],
  [145,100,431],[242,179,249],[370,232,-105],[477,238,-351],
  [546,218,-334],[618,192,-374],[716,156,-542],[824,103,-651],
  [915,54,-635],[975,21,-577],[1000,0,-538]
]
const back=[
  [-151,-93,-196,47,-139],[-155,-68,-203,47,-146],[-152,-47,-227,47,-156],
  [-143,-37,-254,47,-162],[-133,-45,-273,47,-163],[-124,-61,-280,47,-158],
  [-121,-74,-275,47,-153],[-123,-71,-268,47,-151],[-128,-53,-264,47,-154],
  [-133,-28,-268,47,-160],[-135,-12,-278,47,-167],[-134,-13,-283,47,-169],
  [-133,-36,-276,47,-164],[-133,-68,-258,47,-155],[-137,-95,-230,47,-144],
  [-144,-104,-206,47,-138]
]
const bound=[
  [-112,-25,-110,-55,-14],[-123,19,-172,-56,-47],[-136,53,-227,-50,-77],
  [-153,84,-259,-37,-98],[-179,110,-259,-17,-115],[-217,124,-234,11,-131],
  [-257,120,-204,46,-150],[-286,96,-190,81,-170],[-289,60,-201,107,-182],
  [-266,25,-229,117,-180],[-228,-6,-252,112,-162],[-191,-36,-250,99,-133],
  [-169,-77,-215,85,-101],[-164,-132,-158,75,-72],[-164,-190,-96,66,-46],
  [-160,-234,-46,53,-21],[-145,-243,-17,33,2],[-126,-212,-10,6,20],
  [-110,-152,-24,-22,25],[-106,-84,-58,-43,13]
]

// Molly, Usherwood and Self Davies, supplementary file 1. The hind
// print precedes the hand on the same side by 1/7 of a walk cycle.
// The quicker crossing still has separate beats. The fast pass uses
// the two visible forepaw stations and inferred rear contacts.
const walk={
  period:.882,duty:[.632,.632,5/7,5/7],land:[0,.5,6/7,5/14],
  hand,heel,back,lift:1
}
const raccoonStride={
  walk,
  stalk:{...walk,period:1.123,lift:.772},
  trot:{...walk,period:.596,duty:[.557,.557,.577,.577],land:[0,.5,.816,.316],lift:1.23},
  run:{
    period:.431,duty:[.284,.286,.247,.251],land:[0,.208,.557,.741],
    hand:reach,heel:push,back:bound,lift:1
  }
}

return {raccoonStride}
})();
// animaJS/src/wildlife-gaits.js
const m_wildlife_gaits=(()=>{
const {animalSpecies}=m_animals;

// The otter handles larger prey with both paws before swallowing.
const otterMealSeconds=3.08

// From the last hind push to the muzzle entering the snow (23.976 fps).
const foxFlight=.488

// The wildlife scheduler and the joint solver share one clock. The
// scheduler can let a half-completed descent finish before dawn motion.
const bovineRest={downTime:4.56,upTime:4.48,pace:1}
const goatRest={downTime:4.473,upTime:2.273,pace:1}
const camelRest={downTime:3.349,upTime:2.803,pace:1}
const pigRest={downTime:4.614,upTime:3.2032,pace:1}
const deerRest={downTime:3.733,upTime:2.42,pace:1}
const horseRest={downTime:3.33,upTime:2.6,pace:1}
const pastureRest={
  'red-deer':deerRest,'roe-deer':deerRest,'fallow-deer':deerRest,
  'sika-deer':deerRest,'eurasian-elk':deerRest,reindeer:deerRest,
  horse:horseRest,pony:horseRest,mule:horseRest,donkey:horseRest,
  pig:pigRest,'wild-boar':pigRest,
  bull:bovineRest,'water-buffalo':bovineRest,'billy-goat':goatRest,
  ram:{...goatRest,pace:1.074},alpaca:camelRest,llama:camelRest
}
const felineSleep={downTime:4.985,upTime:4.2}
const canineSleep={downTime:1.415,upTime:1.361}
function sleepCycle(key,family){
  return pastureRest[family??key]??(felineKey(key)?felineSleep:canidKey(key)?canineSleep:null)
}
function restTempo(clip,juvenile){
  if(clip.pace==null)return 1
  return clip.pace*(juvenile?.839:1)
}

// Growth uses the actual proportions of both rigs. Columns are the juvenile
// multiplier at birth and handover, then juvenile / adult standing hip height
// and body length, first for females and optionally for males. Exclude antlers,
// plumes and trailing tails. These constants also work in a headless world.
const growth={
  'red-deer-calf':          [.74,1.29,.616,.52,.528,.426],
  'roe-fawn':               [.74,1.28,.625,.576,.604,.551],
  'boar-piglet':            [.62,1.55,.452,.428,.398,.35],
  leveret:                  [.56,1.45,.46,.484],
  'rabbit-kit':             [.54,1.14,.764,.699],
  foal:                     [.85,1.22,.743,.535],
  calf:                     [.79,1.27,.587,.473,.622,.447],
  lamb:                     [.7,1.3,.61,.545,.531,.456],
  'goat-kid':               [.73,1.38,.53,.446,.479,.364],
  piglet:                   [.63,1.7,.376,.317],
  kitten:                   [.6,1.36,.525,.591],
  'persian-kitten':         [.6,1.32,.579,.615],
  'norwegian-forest-kitten':[.6,1.39,.532,.56],
  'siamese-kitten':         [.6,1.38,.536,.578],
  chick:                    [.65,1.82,.316,.367,.212,.219],
  duckling:                 [.64,1.81,.348,.328,.309,.291],
  gosling:                  [.68,1.93,.328,.267],
  'guinea-keet':            [.72,1.84,.267,.304],
  'turkey-poult':           [.71,1.97,.29,.274,.197,.202],
  'domestic-rabbit-kit':    [.65,1.35,.61,.582],
  puppy:                    [.67,1.4,.626,.674],
  'donkey-foal':            [.8,1.27,.676,.478],
  'pony-foal':              [.78,1.26,.704,.479],
  'simmental-calf':         [.79,1.27,.616,.466,.613,.422],
  'highland-calf':          [.76,1.28,.668,.464,.508,.376],
  'buffalo-calf':           [.79,1.27,.667,.47],
  'alpaca-cria':            [.76,1.28,.647,.542],
  'llama-cria':             [.76,1.28,.616,.528],
}
// A single juvenile mesh can lead to different adult silhouettes. Store
// its relative height and nose-to-dock length for each alternate adult.
// Keep the young smaller than the parent, including miniature breeds.
const alternate={
  'grey-horse':[.749,.543],'draft-horse':[.765,.477],haflinger:[.865,.582],friesian:[.745,.511],
  'brown-swiss':[.623,.516],angus:[.725,.526],galloway:[.784,.55],limousin:[.64,.502],jersey:[.729,.621],
  'heath-sheep':[.637,.625],merino:[.6,.51],'blackhead-sheep':[.543,.468],'shorn-sheep':[.584,.553],
  'pygmy-goat':[.948,.696],'boer-goat':[.558,.401],'alpine-goat':[.492,.433],
  'saddleback-pig':[.364,.306],mangalica:[.432,.346],'vietnamese-pig':[.795,.544],'miniature-pig':[.807,.692],
  'lop-rabbit':[.583,.562],'dwarf-rabbit':[.811,.793],'german-giant':[.326,.316],
  'black-cat':[.624,.674],'white-cat':[.6,.656],'calico-cat':[.582,.634],
  'bernese-mountain-dog':[.419,.422],'farm-terrier':[.896,.884],labrador:[.495,.506],
  'border-collie':[.621,.636],'shepherd-dog':[.509,.502],dachshund:[1.71,.96],
  'runner-duck':[.258,.423]
}
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
function grow(a,p) {
  // Preserve the logical life-stage scale. Measure the rendered body, its
  // stride and the social clearance in the units of the current model.
  a.scale=.54+.46*Math.min(1,a.age)
  const row=growth[a.grewFrom??a.key]
  if(!row||!p.juvenile&&!a.grewFrom) {
    a.rigScale=a.rigLength=a.scale
    return
  }
  const i=a.sex==='m'&&row.length===6?4:2
  const variant=alternate[a.adultKey]
  const y=variant?.[0]??row[i],x=variant?.[1]??row[i+1]
  const end=variant?Math.min(.94/y,Math.max(row[1],.71/y)):row[1]
  // Foals grow into their long legs. Divide the change in aspect between
  // the two rigs instead of doubling the barrel length in a single frame.
  const aspect=Math.sqrt(y/x)
  if(!a.grewFrom) {
    const birth=variant?Math.min(row[0],.47/y):row[0]
    a.rigScale=birth+(end-birth)*ease(a.age)
    a.rigLength=a.rigScale*(1+(aspect-1)*ease((a.age-.32)/.68))
  } else {
    const remaining=1-ease((a.age-1)/.47)
    a.rigScale=1+(end*y-1)*remaining
    a.rigLength=1+(end*aspect*x-1)*remaining
    if(!remaining)a.grewFrom=null
  }
}

// Seconds per walk cycle, walk distance and gallop distance (metres).
// Authoring and the asset-free simulation use the same calibration.
const hoofMeasures={
  'red-deer':         [1.41,1.2,2.96],
  'red-hind':         [1.23,1.13,2.77],
  'red-deer-calf':    [1.086,.679,1.81],
  'roe-deer':         [1.02,.827,2.59],
  'roe-doe':          [.973,.793,2.44],
  'roe-fawn':         [.993,.486,1.47],
  'fallow-deer':      [1.07,1.022,2.76],
  'fallow-doe':       [1.04,.875,2.31],
  'sika-deer':        [1.13,.895,2.52],
  chamois:            [1.13,.701,2.29],
  'alpine-ibex':      [1.331,.77,2.52],
  mouflon:            [1.104,.773,2.36],
  'european-bison':   [1.454,1.70,3.98],
  'eurasian-elk':     [1.412,1.65,4.23],
  reindeer:           [1.16,1.224,3.21],
  'wild-boar':        [1.037,.847,2.12],
  'wild-sow':         [.913,.726,1.84],
  'boar-piglet':      [.642,.386,1.05],
  horse:              [1.147,1.818,4.478],
  'grey-horse':       [1.136,1.793,4.391],
  'draft-horse':      [1.281,1.571,4.188],
  pony:               [1.052,1.074,2.88],
  foal:               [1.017,1.153,3.24],
  donkey:             [1.182,1.239,3.149],
  cow:                [1.305,1.511,3.461],
  'simmental-cow':    [1.323,1.399,3.361],
  'highland-cow':     [1.317,1.121,3.22],
  bull:               [1.388,1.491,3.737],
  calf:               [.891,.916,2.204],
  'water-buffalo':    [1.41,1.39,3.275],
  sheep:              [.884,.786,2.098],
  ram:                [.963,.896,2.349],
  lamb:               [.666,.486,1.429],
  goat:               [1.047,.798,2.234],
  'billy-goat':       [1.136,.857,2.556],
  'goat-kid':         [.727,.41,1.217],
  alpaca:             [1.083,.939,2.681],
  llama:              [1.19,1.154,2.909],
  pig:                [.902,.751,2.021],
  'saddleback-pig':   [1.028,.813,2.084],
  piglet:             [.618,.381,1.07],
  haflinger:          [1.192,1.491,3.951],
  friesian:           [1.239,1.714,4.291],
  mule:               [1.206,1.371,3.411],
  'donkey-foal':      [.951,.734,2.079],
  'pony-foal':        [.861,.663,1.929],
  'brown-swiss':      [1.326,1.409,3.282],
  angus:              [1.371,1.249,3.191],
  galloway:           [1.412,1.147,3.018],
  limousin:           [1.297,1.401,3.473],
  jersey:             [1.179,1.207,2.972],
  'simmental-calf':   [.878,.839,2.103],
  'highland-calf':    [.931,.704,1.981],
  'buffalo-calf':     [1.037,.826,2.127],
  'heath-sheep':      [.894,.697,1.941],
  merino:             [.987,.768,2.027],
  'blackhead-sheep':  [1.014,.834,2.219],
  'shorn-sheep':      [.871,.757,2.063],
  'pygmy-goat':       [.879,.477,1.491],
  'boer-goat':        [1.164,.759,2.114],
  'alpine-goat':      [1.021,.869,2.407],
  mangalica:          [1.083,.682,1.874],
  'vietnamese-pig':   [1.047,.434,1.241],
  'miniature-pig':    [.861,.413,1.209],
  'alpaca-cria':      [.839,.567,1.691],
  'llama-cria':       [.917,.659,1.873],
}
const trotFactor={horse:1.451,'grey-horse':1.457,'draft-horse':1.361,foal:1.481,pig:1.16,'saddleback-pig':1.16,piglet:1.16,'boar-piglet':1.16,
  'wild-boar':1.16,'wild-sow':1.16,'european-bison':1.18,
  haflinger:1.393,friesian:1.429,mule:1.341,'donkey-foal':1.397,'pony-foal':1.437,
  'brown-swiss':1.278,angus:1.229,galloway:1.217,limousin:1.301,jersey:1.349,
  'simmental-calf':1.359,'highland-calf':1.309,'buffalo-calf':1.281,
  'heath-sheep':1.329,merino:1.257,'blackhead-sheep':1.283,'shorn-sheep':1.341,
  'pygmy-goat':1.311,'boer-goat':1.261,'alpine-goat':1.391,
  mangalica:1.139,'vietnamese-pig':1.107,'miniature-pig':1.153,'alpaca-cria':1.349,'llama-cria':1.371}
const equines=new Set(['horse','grey-horse','draft-horse','pony','foal','donkey','haflinger','friesian','mule','donkey-foal','pony-foal'])

// A 65 mm cycle at 20 m/min takes 195 ms. Adapt its scale and contact
// window to the other four ground walkers, with separate running distances.
// Walk distance, duration, fore duty, hind duty, ipsilateral lag, run distance.
const smallMeasures={
  'wood-mouse':      [.065,.196,.521,.559,.413,.091],
  'common-vole':     [.046,.243,.599,.627,.376,.071],
  'common-shrew':    [.038,.184,.539,.574,.416,.056],
  'edible-dormouse': [.077,.435,.659,.683,.337,.108],
  'european-mole':   [.038,.474,.578,.679,.318,.053]
}

// Seconds per full walk, then walk, trot, gallop and bound travel in metres.
const prowlMeasures={
  badger:          [.671,.313,.465,.683,.667],
  'pine-marten':   [.573,.309,.438,.718,.794],
  'stone-marten':  [.599,.283,.418,.694,.773],
  polecat:         [.569,.241,.374,.626,.714],
  stoat:           [.402,.134,.198,.315,.374],
  'least-weasel':  [.337,.097,.14,.233,.267],
  otter:           [.698,.357,.511,.786,.943,.774],
}

// Walk distance, duration and fast travel per cycle. The last column
// for semiaquatic species is distance per swim stroke.
const bankMeasures={
  'house-mouse': [.055,.244,.092],
  'brown-rat': [.117,.545,.178],
  'black-rat': [.106,.488,.151],
  'guinea-pig': [.089,.347,.163],
  'alpine-marmot': [.18,.617,.342],
  'european-hamster': [.108,.368,.176],
  'european-ground-squirrel': [.118,.414,.207],
  // Swimming distance per full cycle at the usual surface pace.
  'eurasian-beaver': [.279,.717,1.402],
  muskrat: [.152,.487,.164],
  coypu: [.219,.575,.349],
  'water-vole': [.092,.383,.161],
}

// Bound period, bound and running distances and optional cautious step
// in SI units. The short step covers roughly one shoulder-to-rump span.
// The hind feet work as a pair. The forefeet take weight one at a time.
const boundMeasures = {
  'german-giant': [.719,.386,.957,.222],
  'dwarf-rabbit': [.461,.187,.521,.083],
  'domestic-rabbit-kit': [.407,.123,.329,.066],
  'brown-hare': [.342,.336,1.237,.213],
  'wild-rabbit': [.587,.315,.79,.131],
  'red-squirrel': [.489,.228,.468],
  hedgehog: [.703,.116,.116],
  leveret: [.284,.144,.491,.091],
  'rabbit-kit': [.454,.176,.463,.088],
  'mountain-hare': [.321,.251,1.074,.161],
  'domestic-rabbit': [.553,.288,.695,.122],
  'lop-rabbit': [.616,.303,.737,.129]
}

// Ground coverage in one ordinary walk or bound. Juveniles have their
// own tracks rather than a sped-up adult gait.
const walk={
  'black-cat':.401,'white-cat':.39,'calico-cat':.374,
  'bernese-mountain-dog':1.113,'farm-dog':.746,'farm-terrier':.52,labrador:.943,puppy:.467,
  'turkey-hen':.243381,'turkey-poult':.073667,'guinea-keet':.045282,'domestic-quail':.036937,
  'domestic-pigeon':.073648,'indian-peacock':.411368,peahen:.30775,
  'runner-duck':.192708,'domestic-drake':.14075,'muscovy-duck':.153441,duckling:.045771,gosling:.072904,
  'persian-cat':0.277,
  'persian-kitten':0.148,
  'norwegian-forest-cat':0.436,
  'norwegian-forest-kitten':0.213,
  'siamese-cat':0.405,
  'siamese-kitten':0.207,
  'domestic-cat':.416,kitten:.19,wildcat:.46,lynx:.8,'red-fox':.605,wolf:1.126,
  'brown-bear':1.31,raccoon:.406,'raccoon-dog':.412,'golden-jackal':.784,
  'shepherd-dog':.917,'border-collie':.751,dachshund:.274,
  rooster:.174,hen:.111,chick:.036,turkey:.231,'guinea-fowl':.136,pheasant:.19,'pheasant-hen':.149,
  'grey-partridge':.086,'common-quail':.054,capercaillie:.212,'black-grouse':.151,
  'hazel-grouse':.116,'rock-ptarmigan':.098
}
const farmDogs=new Set(['border-collie','shepherd-dog','dachshund','bernese-mountain-dog',
  'farm-dog','farm-terrier','labrador','puppy'])
function felineKey(key) {
  return key.endsWith('kitten')||key.endsWith('-cat')||key==='lynx'||key==='wildcat'
}
// Overground feline trot. Scale by individual print spacing so the
// clock also works for a hidden animal without a loaded skeleton.
function felineTrotTravel(key) {
  return walk[key]*(key==='black-cat'||key==='white-cat'?1.31:1.442)
}
function canidKey(key) {
  return farmDogs.has(key)||key==='wolf'||key==='red-fox'||key==='golden-jackal'||key==='raccoon-dog'
}
// The shorter second walk still has four separate ground contacts.
function raccoonTravel(gait){
  return gait==='run'?.884:gait==='trot'?.439:gait==='stalk'?.246:walk.raccoon
}
// Representative running walk and canter distances (period × speed).
function bearTravel(gait){
  return gait==='trot'?.725*2.5:gait==='run'?.584*3.2:walk['brown-bear']
}
// Normalized print spacing from the six retrievers. Keep population
// clocks independent of visibility, rig choice and the kinematic curves.
function canidTravel(key,gait) {
  return walk[key]*(gait==='trot'?2.304/1.874:gait==='run'?4.327/1.874:1)
}
// Foot travel per radian of yaw. Solitary hunters have no herd clearance.
function pivotRadius(p) {
  return p.clearance?p.clearance*1.078:animalSpecies[p.key].motion==='stride'?walk[p.key]*.53:0
}
function travelGait(key,p,state,speed,afloat=true) {
  const {motion}=animalSpecies[key]
  const fast=speed>p.speed*1.418,race=speed>p.speed*2.941
  if(smallMeasures[key])return fast?'run':'walk'
  if(motion==='hoof')return race?equines.has(key)&&speed<p.speed*4.75?'canter':'gallop':fast?'trot':'walk'
  if(state==='herd'&&key==='border-collie'&&speed<.41)return 'herd'
  if(motion==='stride')return state==='stalk'&&key!=='brown-bear'?'stalk':race?'run':fast?'trot':'walk'
  if(afloat&&(motion==='paddle'||key==='otter'))return 'swim'
  if(motion==='prowl')return race?key==='badger'?'run':'bound':fast?'trot':'walk'
  if(motion==='bound')return fast?'run':boundMeasures[key][3]&&speed<p.speed*.741?'walk':'bound'
  return motion==='amble'&&key!=='hedgehog'&&fast?'run':'walk'
}

function gallopLength(key,run) {
  // A young, short-backed animal cannot plant the hind pad inside the
  // forefoot. The same stride length drives both travel and the rig.
  if(key==='piglet'||key==='boar-piglet')return run*.756
  if(key==='miniature-pig')return run*.914
  if(key==='lamb')return run*.892
  // The filmed kid makes two short, high play bounds, travelling
  // about 1.2–1.7 standing heights between consecutive hind prints.
  if(key==='goat-kid')return run*.536
  if(key==='alpaca'||key==='alpaca-cria')return run*.669
  if(key==='llama'||key==='llama-cria')return run*.704
  return run*(key==='foal'?1.187:equines.has(key)?1.365:1)
}

const trotLength=(key,stride)=>stride*(trotFactor[key]??1.324)

// Distance per full cycle, not the distance between two opposite feet.
// This stays independent of whether the actor is in the view frustum.
function strideLength(key,profile,state,speed=0,afloat=true) {
  const foot=walk[key],hoof=hoofMeasures[key]
  if(smallMeasures[key])return smallMeasures[key][travelGait(key,profile,state,speed,afloat)==='run'?5:0]
  if(bankMeasures[key])return bankMeasures[key][travelGait(key,profile,state,speed,afloat)==='walk'?0:2]
  if(prowlMeasures[key]){
    const gait=travelGait(key,profile,state,speed,afloat)
    return prowlMeasures[key][gait==='swim'?5:gait==='bound'?4:gait==='run'?3:gait==='trot'?2:1]
  }
  if(boundMeasures[key]){
    const gait=travelGait(key,profile,state,speed,afloat)
    return boundMeasures[key][gait==='run'?2:gait==='walk'&&boundMeasures[key][3]?3:1]
  }
  if(!foot&&!hoof)return Math.max(.02,profile.speed*.76)
  const gait=travelGait(key,profile,state,speed,afloat)
  if(hoof){
    if(gait==='canter')return hoof[2]*.747
    if(gait==='gallop')return gallopLength(key,hoof[2])
    if(gait==='trot')return trotLength(key,hoof[1])
    return hoof[1]
  }
  if(gait==='walk'||gait==='swim')return foot
  if(gait==='herd')return foot*.2245
  const {motion}=animalSpecies[key]
  if(key==='brown-bear')return bearTravel(gait)
  if(key==='raccoon')return raccoonTravel(gait)
  if(motion==='stride'&&canidKey(key)&&gait!=='stalk')return canidTravel(key,gait)
  if(motion==='stride'&&gait==='trot'&&felineKey(key))return felineTrotTravel(key)
  if(motion==='stride')return foot*(gait==='stalk'?.669:gait==='trot'?1.352:2.174)
  return foot*(gait==='run'?1.79:1)
}

// Forward launch, median of 110 twelve-metre Harris's hawk crossings.
// Scale the clock and speed to the local flight. Only the horizontal
// component transfers from perch launches to a take-off with prey.
const exitSpeed=[0,81,249,429,541,603,678,756,822,887,947,1000]
const area=[0],lastExit=exitSpeed.length-1
for(let i=1;i<=lastExit;i++)area.push(area[i-1]+(exitSpeed[i-1]+exitSpeed[i])*.5)

function departureSpan(key) {
  switch(key) {
    case 'kestrel': return .5
    case 'tawny-owl':case 'barn-owl': return .87
    case 'buzzard':case 'red-kite':case 'eagle-owl':return 1.1
    default: return 0
  }
}

// The specimen study evaluates absolute time. The population integrates
// speed. Both use the same piecewise-linear curve and its exact integral.
function departure(time,span,distance=false) {
  if(time<=0)return 0
  if(time>=span)return distance?time-span+span*area[lastExit]/(1000*lastExit):1
  const p=time*lastExit/span,i=Math.min(lastExit-1,Math.floor(p)),u=p-i
  const speed=exitSpeed[i]+(exitSpeed[i+1]-exitSpeed[i])*u
  return distance?(area[i]+.5*(exitSpeed[i]+speed)*u)*span/(1000*lastExit):speed*.001
}

return {otterMealSeconds,foxFlight,pastureRest,felineSleep,canineSleep,sleepCycle,restTempo,grow,hoofMeasures,smallMeasures,prowlMeasures,bankMeasures,boundMeasures,walk,farmDogs,felineKey,felineTrotTravel,canidKey,raccoonTravel,bearTravel,canidTravel,pivotRadius,travelGait,gallopLength,trotLength,strideLength,departureSpan,departure}
})();
// animaJS/src/feline-rest.js
const m_feline_rest=(()=>{
const {clamp,mod,smooth}=m_frame;
const {readTrack}=m_stride_tracks;
const {felineSleep}=m_wildlife_gaits;

const phase=(track,t,j)=>clamp(.001*readTrack(track,t,j))
const liftSeconds=128/60
const pushSeconds=felineSleep.upTime-liftSeconds

// ZGN, 60 fps. Every eighth frame from 40 to 232. Normalized
// chest descent, advance, nose descent and motion of the croup.
const loaf=[
  [0,0,0,0],[0,17,5,0],[14,50,6,0],[50,59,16,0],
  [89,61,52,0],[126,80,96,0],[166,110,145,35],[206,151,210,112],
  [237,217,285,205],[270,304,363,311],[326,388,432,419],[386,462,478,515],
  [412,532,500,602],[428,580,513,673],[475,598,536,712],[536,611,570,712],
  [590,663,606,690],[646,774,649,700],[714,911,715,789],[794,1000,804,939],
  [876,1000,889,1000],[943,1000,941,1000],[982,1000,961,1000],[996,1000,994,1000],
  [1000,1000,1000,1000]
]
// Look up from the cushion without lifting the breast (336–464).
const liftHead=[1000,914,867,835,807,752,669,575,470,366,285,215,136,63,30,31,0]
// MrMiyabi777, 30 fps. Every third frame, 850–904. Pelvis, shoulder,
// head and forward travel. The first six samples precede the push.
const floorRise=[
  [0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0],
  [0,0,0,0],[0,0,0,0],[14,0,0,16],[42,0,5,3],
  [60,0,0,0],[100,6,20,17],[164,4,112,44],[266,41,238,77],
  [356,153,294,108],[414,385,471,182],[552,636,771,287],[736,827,943,429],
  [876,904,957,610],[961,976,885,835],[1000,1000,1000,1000]
]
// Paw travel and relative clearance on the deck. Near paw first,
// then a faster extension of the far paw. Retractions use the paw
// paths after the camera settles, before the cat gathers its hind feet.
const nearReach=[
  [0,0],[12,39],[37,115],[86,334],[168,695],[294,995],
  [493,901],[698,683],[833,374],[918,177],[977,47],[1000,0]
]
const farReach=[
  [0,0],[37,115],[81,319],[207,760],[534,953],[812,597],[929,157],[1000,0]
]
const retract=[
  [0,0],[29,83],[117,289],[428,579],[731,542],[891,418],[965,175],[1000,0]
]
function stretch(pose,time){
  const f=515+30*(mod(time,16)-4.5)
  if(f<460||f>817)return pose
  const lift=smooth(460,515,f)*(1-smooth(765,817,f))
  pose.stage=f>=515&&f<771?'stretching':'sleep'
  pose.lift=.176*lift
  pose.chin=1-.653*lift
  for(let i=0;i<2;i++){
    const back=f>(i?715:743)
    const t=back?clamp((f-(i?715:743))/28):clamp(i?(f-515)/44:(f-555)/28)
    const track=back?retract:i?nearReach:farReach
    pose.paw[i]=back?1-phase(track,t,0):phase(track,t,0)
    pose.arc[i]=phase(track,t,1)*(back?.53:1)
  }
  return pose
}

function catBed(pose,age,left){
  const {feet,print,elbows}=pose
  const up=left<=felineSleep.upTime
  feet.fill(1)
  pose.recline=true
  pose.gather=0
  pose.stage=up?'waking':'sleep'
  pose.tail=pose.root=pose.hock=pose.hip=1
  pose.seat=0
  pose.lift=0
  pose.rib=1
  pose.cover=pose.lower=1
  pose.lean=.108
  print.fill(0)
  if(!up){
    const t=clamp((age-1.785)/3.2),f=40+192*t
    const front=phase(loaf,t,0),advance=phase(loaf,t,1)
    pose.seat=1-front
    pose.cover=smooth(40,109,f)
    pose.lower=phase(loaf,t,2)
    pose.lean=.108*advance+.049*(phase(loaf,t,3)-front)
    pose.chin=smooth(201,232,f)
    // The white front paws change station separately. A cushion
    // hides the rear feet. Their shifts are fitted to the pelvis.
    print[0]=1-smooth(175,194,f)
    print[1]=1-smooth(132,152,f)
    print[2]=1-smooth(108,136,f)
    print[3]=1-smooth(158,183,f)
    if(t<1)pose.stage='lying'
  }else if(left>pushSeconds){
    const u=clamp((felineSleep.upTime-left)*60/128)*16
    const i=Math.min(15,Math.floor(u))
    const lower=.001*(liftHead[i]+(u-i)*(liftHead[i+1]-liftHead[i]))
    pose.lift=.369*(1-lower)
    pose.chin=1-smooth(.021,.205,u/16)
  }else{
    const f=850+30*(pushSeconds-left),t=clamp((f-850)/54)
    // The hind feet emerge from under a long, low body on the deck.
    // The cushion starts from a tighter fold, so the first weight
    // shift opens the knee sideways before the torso rises.
    const hip=phase(floorRise,t,0),rib=phase(floorRise,t,1)
    const gaze=phase(floorRise,t,2),shift=phase(floorRise,t,3)
    pose.hip=1-hip
    pose.rib=1-rib
    pose.hock=1-smooth(879,900,f)
    pose.gather=smooth(861,874,f)*(1-smooth(885,894,f))
    pose.root=1-.5*(hip+rib)
    pose.tail=1-smooth(880,909,f)
    pose.lift=.369+.356*gaze+.113*shift
    pose.cover=1-smooth(891,910,f)
    pose.lean=(.108+.183*(rib-shift))*(1-smooth(895,909,f))
    feet[0]=1-smooth(891,896,f)
    feet[1]=1-smooth(901,908,f)
    feet[2]=1-smooth(864,883,f)
    feet[3]=1-smooth(895,901,f)
    pose.stage=f>=910?'idle':'rising'
  }
  elbows[0]=elbows[1]=pose.root
  return pose
}

return {stretch,catBed}
})();
// animaJS/src/companion-rest.js
const m_companion_rest=(()=>{
const {clamp,mod,smooth}=m_frame;
const {readTrack}=m_stride_tracks;
const {catBed,stretch}=m_feline_rest;
const {felineSleep,canineSleep}=m_wildlife_gaits;

// Support heights in thousandths of the standing height. The three
// columns keep the haunches, sternum and chin clear of the floor, fitted
// to the lower envelope of the weighted coats at both detail levels.
const restingHeights={
  'domestic-cat':[362,361,333],  'red-fox':[346,364,266],  'wolf':[443,465,293],
  'lynx':[383,380,354],  'wildcat':[426,424,354],  'raccoon-dog':[605,639,319],
  'golden-jackal':[411,435,247],  'border-collie':[449,473,278],  'shepherd-dog':[459,481,300],
  'dachshund':[542,603,514],  'kitten':[419,422,450],  'persian-cat':[627,634,436],
  'persian-kitten':[651,654,471],  'norwegian-forest-cat':[479,502,369],  'norwegian-forest-kitten':[500,521,450],
  'siamese-cat':[261,322,327],  'siamese-kitten':[294,365,415],  'bernese-mountain-dog':[491,513,348],
  'farm-dog':[422,445,243],  'farm-terrier':[472,504,257],  'labrador':[451,475,317],
  'puppy':[502,538,307],  'black-cat':[391,392,354],  'white-cat':[387,388,354],
  'calico-cat':[384,384,354]
}

// Fold the forearm under the sternum. Solve the forward distance from
// the elbow, using the unscaled rig lengths, before fixing the pad.
function restGeometry(key,height,limb){
  const fit=restingHeights[key]
  if(!fit)return null
  const [a,b,c,d]=limb
  const [pelvis,sternum,head]=fit
  const h=height
  const upper=a.distanceTo(b),forearm=b.distanceTo(c),shin=c.distanceTo(d)
  const pad=d.y+h
  const level=sternum*.001
  const elbow=pad*1.854
  const foreHeight=level*h+a.y
  const retreat=Math.sqrt(Math.max(.011*upper*upper,upper*upper-(foreHeight-elbow)**2))
  const wrist=clamp(.65*pad,0,.81*shin)
  const x=a.x-retreat+forearm*.978+Math.sqrt(shin*shin-wrist*wrist)
  return {level,hip:h*(pelvis-sternum)*.001,chin:h*head*.001,
    reach:Math.max(d.x+.054*h,x),angle:-Math.acos(wrist/shin)}
}

// Rear view, 30 Hz, frames 42–90. Tail-base descent and lateral travel,
// projected tail angle, ear rise. Garden tabby, 25 Hz, frames 484–514.
// Rear contour, brow drop and foreleg motion. See docs/MOTION.md.
const sitDown=[
  [0,0,0,0],[2,-2,69,0],[10,-9,182,1],[24,-15,289,2],
  [57,-15,346,3],[97,-4,322,7],[156,7,307,14],[242,13,333,29],
  [346,18,392,37],[443,11,472,35],[525,-15,621,39],[630,-42,795,43],
  [812,-49,923,51],[930,-49,982,59],[975,-45,1009,61],[995,-41,1010,54],
  [1000,-38,998,53]
]
const standUp=[
  [1000,0,0],[996,20,14],[996,35,23],[978,64,50],[933,140,64],
  [851,190,71],[731,206,69],[573,222,54],[388,250,52],[204,266,38],
  [72,254,22],[16,225,19],[10,212,23],[0,257,33],[0,294,25],
  [0,274,4]
]
// Greyhound DOG001 / 0019. Normalized progress of the model root,
// hip, knee, hock and the two elbows. The elbow asymmetry is real.
const getUp=[
  [0,0,0,0,0,0],[19,34,9,0,27,35],[63,126,16,0,82,97],
  [145,305,54,0,167,179],[242,510,100,0,327,303],[358,594,160,111,534,467],
  [498,650,273,269,676,511],[626,717,401,409,782,435],[726,768,543,555,866,336],
  [806,809,668,683,903,491],[868,854,764,779,883,722],[906,885,827,850,830,813],
  [939,935,879,906,800,922],[963,961,916,928,850,992],[976,968,938,950,942,1000],
  [983,978,959,957,989,1000],[1000,1000,1000,1000,1000,1000]
]
// Excel, 30 Hz, two-frame intervals. Withers and tail base, followed
// by deviations in projected trunk position and muzzle height. The
// cued dog keeps watching the handler, so the final chin rest is added.
const dogDown=[
  [0,0,0,0],[34,4,11,-22],[96,12,4,-73],
  [155,41,6,-133],[206,87,33,-211],[279,143,68,-259],
  [382,198,110,-270],[491,294,134,-278],[610,456,123,-249],
  [701,576,109,-210],[786,677,79,-166],[893,818,39,-105],
  [966,945,10,-46],[1000,1000,0,0]
]
const dogSit=[
  [0,0,0,0],[0,13,29,26],[0,63,43,56],
  [0,183,46,57],[0,407,51,45],[0,704,47,30],
  [40,880,48,-5],[298,930,32,-34],[568,980,5,-33],
  [1000,1000,0,0]
]
const sitToDown=[
  [0,0,0,0],[108,24,-5,-57],[239,48,-7,-101],
  [313,89,0,-151],[405,89,2,-168],[582,48,-15,-132],
  [785,8,-21,-81],[901,-24,-5,-43],[948,-56,5,-15],
  [1000,-73,0,0]
]
const value=(track,t,j)=>.001*readTrack(track,t,j)
const phase=(track,t,j)=>clamp(value(track,t,j))

// West Delray, 23.976 Hz. Height difference between withers and
// tail base, fore-aft sway, relative nose and shoulder displacements.
// The near forepaw remains stationary in the lift.
const sitBack=[
  [0,0,0,0],[21,-27,25,-8],[47,-44,29,-16],
  [88,-51,25,-24],[149,-66,61,-11],[197,-55,43,10],
  [273,-34,33,10],[354,-6,77,14],[468,14,117,22],
  [584,23,125,23],[728,18,105,31],[862,16,59,24],
  [1000,0,0,0]
]
const standForward=[
  [1000,0,0,0],[972,9,-29,8],[891,24,-53,19],
  [786,33,-63,20],[669,46,-76,5],[542,51,-71,-3],
  [435,45,-39,-2],[339,36,-6,2],[224,29,6,5],
  [136,20,15,5],[82,9,12,3],[44,0,13,4],
  [16,-3,8,3],[0,0,0,0]
]
function canineSit(pose,age,left){
  const down=24/23.976,up=26/23.976
  const scale=clamp((age+left-.143)/(down+up),.51,1)
  const rising=left<up*scale
  const t=rising?clamp(1-left/(up*scale)):clamp(age/(down*scale))
  const track=rising?standForward:sitBack
  const low=phase(track,t,0)
  const {feet,elbows,print}=pose
  pose.stage=rising?t<1?'rising':'idle':t===0?'idle':t===1?'sit':'sitting'
  pose.root=pose.seat=pose.hip=low
  pose.tail=smooth(.032,.853,low)
  pose.lean=value(track,t,1)
  pose.turn=.172*low+.513*value(track,t,2)
  pose.shoulder=.062*low+.933*value(track,t,3)
  pose.hock=low
  elbows[0]=elbows[1]=low
  print.fill(1)
  feet[1]=0
  if(rising){
    feet[0]=1-smooth(.331,.64,t)
    feet[2]=1-smooth(.187,.484,t)
    feet[3]=1-smooth(.646,.949,t)
  }else{
    feet[0]=smooth(.164,.456,t)
    feet[2]=smooth(.391,.716,t)
    feet[3]=smooth(.697,.995,t)
  }
  return pose
}

// Allow the scene to sample either direction at an arbitrary time.
// The host's rest interval may be shorter than a full study.
function restPosture(feline,canid) {
  if(!feline&&!canid)return null
  const pose={feet:[0,0,0,0],elbows:[0,0],print:[0,0,0,0],paw:[0,0],arc:[0,0]}
  const down=feline?1.6:canineSleep.downTime,rise=feline?1.2:canineSleep.upTime
  return (mode,sec,age,left)=>{
    if(mode!=='rise'&&mode!=='sleep'&&mode!=='sit')return null
    pose.turn=pose.dip=pose.lateral=pose.lean=pose.shoulder=0
    pose.chin=0
    pose.recline=false
    pose.paw.fill(0)
    pose.arc.fill(0)
    if(feline&&mode==='sleep'&&left==null)return stretch(catBed(pose,6,Infinity),sec)
    // Keep brief stops seated so that all four paws can reset.
    if(feline&&mode==='sleep'&&age+left<3.82)mode='sit'
    let viaSeat=false
    const passClock=mod(sec,16)
    if(feline&&((mode==='rise'&&passClock>=5)||(mode==='sleep'&&left!=null))){
      if(mode==='rise'){
        age=passClock-5.085
        left=15.914-passClock
      }
      const rate=clamp((age+left-.114)/(felineSleep.downTime+felineSleep.upTime),.403,1)
      age/=rate
      left/=rate
      if(age>=1.785)return catBed(pose,age,left)
      mode='sit'
      left=10
    }
    if(mode==='rise'){
      const pass=passClock
      if(pass>=12.56)return canineSit(pose,pass-12.72,15.863-pass)
      viaSeat=pass>=6.28
      const clock=viaSeat?pass-6.28:pass
      age=clock-.615
      left=3.38+rise-clock
    }else{
      if(left==null||mode!=='sit'&&!(mode==='sleep'&&canid))return null
      // A very short stop cannot contain a whole down and up.
      if(age+left<1.38){age=0;left=2}
      if(mode==='sit'&&canid)return canineSit(pose,age,left)
    }
    const scale=clamp((age+left-.114)/(down+rise),.41,1)
    const up=left<=rise*scale
    const t=up?clamp(1-left/(rise*scale)):clamp(age/(down*scale))
    const {feet,elbows,print}=pose
    print.fill(feline?1:0)
    pose.seat=0
    let amount
    pose.stage=up?t<1?'rising':'idle':t<=0?'idle':t>=1?feline?'sit':'sleep':'settling'
    if(feline){
      if(up){
        amount=phase(standUp,t,0)
        // The near hand reaches first. The rear paws move only once
        // the hocks are opening. The last part of the step is inferred.
        feet[0]=1-smooth(.552,.849,t)
        feet[1]=1-smooth(.289,.558,t)
        feet[2]=1-smooth(.86,1,t)
        feet[3]=1-smooth(.674,.859,t)
        pose.dip=Math.max(0,value(standUp,t,1)-.186*(1-amount))*(1-smooth(.784,1,t))
        pose.shoulder=value(standUp,t,2)*smooth(0,.15,t)*(1-smooth(.69,1,t))
        pose.lean=pose.dip*.604
        pose.tail=1-smooth(.38,.982,t)
      }else{
        amount=phase(sitDown,t,0)
        feet[0]=smooth(.002,.186,t)
        feet[1]=smooth(.147,.308,t)
        feet[2]=smooth(.547,.799,t)
        feet[3]=smooth(.301,.48,t)
        pose.lateral=1.32*(value(sitDown,t,1)+.038*amount)
        pose.turn=.046*amount-.876*value(sitDown,t,3)
        pose.tail=clamp(.467*amount+.533*value(sitDown,t,2)/.998)
      }
      pose.hip=pose.hock=elbows[0]=elbows[1]=amount
    }else if(up){
      amount=1-phase(getUp,t,0)
      pose.chin=amount*(1-smooth(.011,.709,t))
      pose.hip=1-phase(getUp,t,1)
      pose.hock=1-.5*(phase(getUp,t,2)+phase(getUp,t,3))
      elbows[0]=1-phase(getUp,t,4)
      elbows[1]=1-phase(getUp,t,5)
      pose.lean=.198*(amount-pose.hock)+.132*(amount-pose.hip)
      pose.tail=1-smooth(.369,.948,t)
      // No steps in the measured lift. The study resets print spacing
      // only at the end, before the next gait can take over.
      feet[0]=1-smooth(.707,.85,t)
      feet[1]=1-smooth(.846,1,t)
      feet[2]=1-smooth(.863,1,t)
      feet[3]=1-smooth(.674,.832,t)
    }else if(viaSeat){
      // A folded hind leg carries the hip while the elbows lower in
      // front. Move each paw in its own short interval between poses.
      const f=30*t*down,u=clamp(f/18),v=clamp((f-22)/18)
      const sit=phase(dogSit,u,1),lay=phase(sitToDown,v,0)
      amount=sit
      pose.seat=sit*(1-lay)
      pose.chin=smooth(.671,1,t)
      pose.hip=sit-.596*(value(sitToDown,v,1)+.073*lay)
      pose.hock=sit
      pose.tail=smooth(2,19,f)
      pose.lean=value(dogSit,u,2)+value(sitToDown,v,2)
      pose.turn=value(dogSit,u,3)+value(sitToDown,v,3)
      pose.shoulder=-.075*(sit-phase(dogSit,u,0))
      elbows[0]=elbows[1]=sit
      feet[0]=smooth(14,19,f)
      feet[1]=smooth(10,15,f)
      feet[2]=smooth(3,10,f)
      feet[3]=smooth(7,13,f)
      print[0]=1-smooth(22,27,f)
      print[1]=1-smooth(29,36,f)
      print[2]=1-smooth(24,31,f)
      print[3]=1-smooth(32,40,f)
      if(t>0&&f<22)pose.stage=f<18?'sitting':'sit'
    }else{
      // The first down goes straight from standing to the ground.
      // Keep the offset between the shoulder drop and the pelvis.
      const f=(t*down-.146)*30+20,u=clamp((f-20)/26)
      const rib=phase(dogDown,u,0),hip=phase(dogDown,u,1)
      amount=.454*rib+.546*hip
      pose.hip=hip
      pose.hock=.391*hip+.609*smooth(28,45,f)
      elbows[0]=.714*rib+.286*smooth(24,39,f)
      elbows[1]=.714*rib+.286*smooth(31,43,f)
      pose.tail=smooth(24,46,f)
      pose.lean=.727*value(dogDown,u,2)
      pose.turn=value(dogDown,u,3)
      pose.chin=smooth(.455,.936,t)
      pose.shoulder=.119*(rib-hip)
      feet[0]=smooth(21,27,f)
      feet[1]=smooth(30,39,f)
      feet[2]=smooth(26,32,f)
      feet[3]=smooth(33,39,f)
    }
    pose.root=amount
    return pose
  }
}

return {restGeometry,restPosture}
})();
// animaJS/src/bear-strides.js
const m_bear_strides=(()=>{
const {Vector3}=three;
const {smooth}=m_frame;
const {readTrack}=m_stride_tracks;
const {sin,cos,max,sqrt,tanh,PI}=Math

// Shine et al., JEB 2017, Figs. 3–4. Five-percent intervals of stance.
// Unit directions of upper arm and forearm (forward, outward), then
// projected manus pitch and medial angle. Units of .001 and milliradians.
// Each entry combines the sagittal and frontal mean curves.
const walk=[
  [-36,216,464,-174,-267,688],[-133,194,403,-184,-232,733],[-242,175,373,-190,-211,757],
  [-323,159,342,-199,-215,747],[-381,156,291,-202,-243,710],[-434,163,229,-201,-276,668],
  [-492,174,162,-195,-312,634],[-548,185,97,-192,-346,604],[-594,200,36,-192,-370,574],
  [-629,218,-24,-194,-394,543],[-661,232,-87,-197,-426,511],[-691,244,-150,-194,-459,480],
  [-719,251,-214,-190,-497,456],[-746,255,-281,-181,-546,435],[-771,253,-350,-176,-613,408],
  [-791,251,-421,-168,-707,375],[-812,251,-488,-159,-853,347],[-834,257,-522,-142,-1084,351],
  [-859,268,-501,-114,-1445,412],[-879,282,-418,-79,-1868,515],[-889,293,-312,-53,-2185,613]
]
const quick=[
  [-54,117,442,-193,-260,489],[-132,105,399,-194,-246,496],[-227,98,358,-196,-241,497],
  [-326,96,319,-195,-244,492],[-416,97,280,-195,-251,480],[-500,103,234,-190,-267,471],
  [-573,114,182,-184,-288,463],[-635,129,123,-176,-318,454],[-682,144,65,-168,-347,445],
  [-720,159,2,-160,-386,428],[-747,170,-65,-154,-433,403],[-766,177,-136,-152,-487,370],
  [-779,182,-212,-149,-560,335],[-787,183,-284,-147,-651,307],[-794,183,-350,-140,-777,293],
  [-801,180,-394,-128,-941,302],[-810,176,-415,-111,-1171,337],[-822,173,-405,-88,-1452,396],
  [-836,170,-366,-65,-1756,473],[-848,169,-309,-40,-2023,552],[-858,169,-247,-22,-2213,620]
]
const canter=[
  [-97,139,432,-166,-284,333],[-184,133,396,-167,-276,332],[-288,130,358,-169,-271,332],
  [-395,131,319,-169,-267,332],[-497,134,278,-168,-269,332],[-584,138,235,-167,-276,333],
  [-651,141,190,-167,-284,330],[-701,143,136,-165,-305,323],[-738,143,74,-163,-337,311],
  [-761,141,10,-160,-375,293],[-776,138,-62,-156,-433,274],[-787,133,-132,-153,-508,260],
  [-796,132,-201,-146,-607,253],[-804,133,-260,-141,-742,257],[-812,137,-305,-131,-915,272],
  [-822,144,-331,-122,-1134,304],[-834,154,-343,-110,-1403,347],[-846,165,-337,-97,-1682,401],
  [-858,176,-318,-83,-1943,457],[-868,185,-290,-68,-2145,513],[-875,192,-260,-61,-2290,560]
]

// Grebenkov's Kaliningrad Zoo walk. The 12 swings share normalised
// print progress and clearance. The trunk channels are withers, rump
// and nose height after removing each stride's camera drift.
const front=[
  [0,0],[31,23],[66,63],[122,112],[243,132],[398,126],
  [564,99],[735,86],[876,65],[959,30],[1000,0]
]
const rear=[
  [0,0],[32,30],[109,59],[223,80],[346,74],[507,48],
  [624,33],[743,20],[863,12],[958,10],[1000,0]
]
const back=[
  [-52,14,-6],[-51,36,12],[-41,41,2],[-13,15,2],
  [23,-13,7],[30,-33,14],[29,-54,25],[24,-54,37],
  [18,-30,55],[7,4,47],[-1,21,5],[8,32,-35],
  [16,25,-48],[17,12,-41],[7,-14,-44],[-22,-4,-32]
]
function bearSwing(fore,free,lane){
  return .001*readTrack(fore?front:rear,free,lane)
}
function bearLift(gait,t,lane){
  const guide=.001*readTrack(back,t,lane,true)
  if(gait==='walk')return .696*guide
  if(gait==='trot')return .883*guide
  // In the canter the body rocks over the coupled middle beat. Keep
  // the measured walk profile only as a secondary movement.
  return .335*guide-.048+.055*cos(2*PI*(t-(lane===1?.537:.831)))
}

const bearStride={
  walk:{period:1.27,fore:walk,duty:[.646,.646,.63,.63],land:[0,.5,.825,.325],gain:1},
  trot:{period:.725,fore:quick,duty:[.455,.455,.455,.455],land:[0,.5,.802,.302],gain:1.32},
  run:{period:.584,fore:canter,duty:[.397,.397,.397,.397],land:[0,.333,.668,0],gain:1.54}
}

// The paw flattens under load, then the heel lifts about the planted
// toes. Ease the extra rotation into swing as the arm passes the chest.
function bearRoll(table,u,free){
  const pitch=.001*readTrack(table,u,4)
  const tilt=max(0,-pitch-.318)
  return -1.71*tanh(tilt/1.574)*smooth(.418,.658,u)*(1-smooth(.036,.797,free))
}

// The elbow is the junction of the humerus and forearm. The model
// splits the forearm in two, while the study marks the wrist and toe.
// Preserve both internal lengths when closing the two triangles.
function makeBearFore(height){
  const axis=new Vector3(),pole=axis.clone(),guide=axis.clone(),upper=axis.clone(),lower=axis.clone()
  const H=height
  function vector(v,table,p,channel,side){
    const x=.001*readTrack(table,p,channel),z=.001*readTrack(table,p,channel+1)*side
    v.set(x,-sqrt(max(.001,1-x*x-z*z)),z).normalize()
  }
  function meet(a,d,b,l,r,side,front){
    axis.subVectors(d,a)
    const span=max(axis.length(),.00001)
    axis.divideScalar(span)
    const along=(l*l-r*r+span*span)/(2*span)
    const reach=sqrt(max(0,l*l-along*along))
    if(front){
      pole.set(axis.y,-axis.x,side*.274).projectOnPlane(axis).normalize()
      // The hind edge of the arm stays behind the load axis. Filter
      // side changes when a nearly extended elbow crosses that axis.
      guide.copy(upper).projectOnPlane(axis)
      guide.multiplyScalar(1/sqrt(guide.lengthSq()+.064))
      pole.lerp(guide,.62*max(0,pole.dot(guide))).normalize()
    }else pole.set(-axis.y,axis.x,side*.052).projectOnPlane(axis).normalize()
    b.copy(a).addScaledVector(axis,along).addScaledVector(pole,reach)
  }
  return (gait,left,p,free,weight,row,A,B,C,D)=>{
    const table=gait.fore
    const side=left?-1:1
    const u=free>0?1-smooth(.086,.862,free):p
    const w=weight*(free>0?1-.83*sin(free*PI)**2:1)
    vector(upper,table,u,0,side)
    vector(lower,table,u,2,side)
    const a=row[0].distanceTo(row[1]),b=row[1].distanceTo(row[2]),c=row[2].distanceTo(row[3])
    let r=(b+c)*(.988-.162*sin(free*PI)**2)
    guide.copy(D).addScaledVector(lower,-r).addScaledVector(upper,-a).sub(A)
    A.x+=w*H*.153*tanh(guide.x/(.153*H))
    A.y+=w*H*.133*tanh(guide.y/(.133*H))
    A.z+=w*H*.079*tanh(guide.z/(.079*H))
    // The paw on this rig is long relative to the measured manus.
    // Allocate the remaining flexion to the extra lower link, keeping
    // the elbow behind the wrist as the heel lifts.
    const hand=guide.copy(A).addScaledVector(upper,a).distanceTo(D)/(b+c)
    r+=w*((b+c)*(.8+.195*tanh((hand-.8)/.191))-r)
    const range=a+r,span=A.distanceTo(D)
    if(span>.918*range){
      const fit=range*(.918+.07*(1-Math.exp((.918-span/range)/.07)))
      A.lerp(D,1-fit/span)
    }
    meet(A,D,B,a,r,side,true)
    meet(B,D,C,b,c,side,false)
  }
}

return {bearSwing,bearLift,bearStride,bearRoll,makeBearFore}
})();
// animaJS/src/wild-predator-tracks.js
const m_wild_predator_tracks=(()=>{
// Compact image-plane fits from the licensed field clips documented in
// docs/MOTION.md. Head-down is positive in the source image;
// the rig retargeting applies only a conservative fraction of that angle.
const RAD=Math.PI/180
const lynxWalk=Object.freeze({period:1.05})
// The last three lanes are percentages. Vertical nose clearance uses
// the visible forepaw as a baseline. A negative value at the lip of
// the crevice is saturated at the local ground plane.
const forage=Object.freeze({
  'red-fox':Object.freeze({duration:8.5,gain:.12,sourceStart:50,sourceStep:.5,
    headDown:[59.6,61.3,58.8,60.5,60.8,58.9,56,53.9,56.1,56.9,49.5,41.2,40.4,47.3,47.3,43.6,42.7,47.9],
    level:[3,1,7,6,5,6,6,8,8,10,12,13,12,11,14,19,37,20],
    turn:[-2,-5,-3,0,0,-1,-6,-11,-11,-11,-11,-12,-12,-10,-12,-12,-13,-17],
    shoulder:[86,80,67,59,60,57,54,55,53,49,54,59,60,55,55,57,46,45]}),
  'brown-bear':Object.freeze({duration:3,gain:.12,sourceStart:6.4,sourceStep:.2,
    headDown:[68,67.6,64.2,68.3,66.4,62.9,67,68.6,66,59.4,49.9,52.4,52.8,54.2,55.8,54],
    level:[23,20,23,21,23,29,19,19,25,29,34,33,33,31,30,40],
    turn:[-10,-10,-3,-7,-8,-10,-4,-8,-9,-6,4,-1,0,1,-2,-3],
    shoulder:[-6,-6,-7,-6,-4,-4,-5,-4,-4,-4,-2,-3,-3,-4,-4,-6]}),
  raccoon:Object.freeze({duration:15,gain:.14,sourceStart:0,sourceStep:1,
    headDown:[28.6,27.8,53.1,76.6,65.4,63.8,67,70.5,50.6,27.4,21.3,24.4,23.2,11.7,11.1,23.2],
    level:[32,35,18,0,0,0,0,0,0,34,48,80,80,80,80,80],
    turn:[-18,-17,-5,-6,-12,-9,-11,-12,-14,-16,-16,-12,-15,-23,-22,-14],
    shoulder:[47,50,52,54,71,72,71,67,76,65,60,42,34,42,35,31]}),
})

const smooth=u=>u*u*(3-2*u)
function interpolate(values,u){
  const at=Math.min(values.length-1,Math.max(0,u*(values.length-1)))
  const i=Math.floor(at),j=Math.min(values.length-1,i+1),f=smooth(at-i)
  return values[i]+(values[j]-values[i])*f
}

function sampleWildPredatorTrack(key,action,seconds=0,out={}){
  if(!Number.isFinite(seconds))throw new TypeError('Expected finite wild-predator track time')
  if(key==='lynx'&&action==='walk')return lynxWalk
  if(action!=='forage')return null
  const track=forage[key]
  if(!track)return null
  const u=Math.min(1,Math.max(0,seconds/track.duration))
  out.duration=track.duration
  out.sourceStart=track.sourceStart
  out.headDip=interpolate(track.headDown,u)*track.gain*RAD
  out.level=interpolate(track.level,u)*.01
  out.turn=interpolate(track.turn,u)*.01
  out.shoulder=interpolate(track.shoulder,u)*.01
  return out
}

const wildPredatorTrackInfo=Object.freeze({
  lynxWalkPeriod:lynxWalk.period,
  foraging:Object.freeze({
    'red-fox':Object.freeze({duration:forage['red-fox'].duration,sourceStart:forage['red-fox'].sourceStart,
      sourceStep:forage['red-fox'].sourceStep,gain:forage['red-fox'].gain}),
    'brown-bear':Object.freeze({duration:forage['brown-bear'].duration,sourceStart:forage['brown-bear'].sourceStart,
      sourceStep:forage['brown-bear'].sourceStep,gain:forage['brown-bear'].gain}),
    raccoon:Object.freeze({duration:forage.raccoon.duration,sourceStart:forage.raccoon.sourceStart,
      sourceStep:forage.raccoon.sourceStep,gain:forage.raccoon.gain}),
  }),
})

return {sampleWildPredatorTrack,wildPredatorTrackInfo}
})();
// animaJS/src/joints.js
const m_joints=(()=>{
const {Euler,Quaternion,Vector3}=three;
const {clamp,smooth}=m_frame;
const {sqrt,max,abs,acos,sin,cos,atan2}=Math

// Round the corner between two constraints without changing the linear
// part of either curve. In particular a resting foot stays exactly still.
function greater(a,b,width) {
  const x=max(0,width-abs(a-b))
  return max(a,b)+(x?x*x/(4*width):0)
}
const edge=.894,edgeAngle=acos(edge),slope=1/(edgeAngle*sqrt(1-edge*edge))
function cone(x) {
  if(x>edge)return edgeAngle/(1+slope*(x-edge))
  if(x< -edge)return Math.PI-edgeAngle/(1-slope*(x+edge))
  return acos(x)
}

// Palette entries always map bind space directly into posed animal space.
// End points remain coincident even at a folded elbow or a raised hock.
function solver(matrices) {
  const euler=new Euler(),q=new Quaternion()
  const ref=new Vector3(),rot=new Vector3(),to=new Vector3(),from=new Vector3()
  const unit=new Vector3(1,1,1),stretch=new Vector3()
  function apply(id,anchor,target,scale=unit) {
    rot.copy(anchor).multiply(scale).applyQuaternion(q)
    ref.copy(target).sub(rot)
    return matrices[id].compose(ref,q,scale)
  }
  function delta(id,anchor,target,x=0,y=0,z=0,scale=unit) {
    q.setFromEuler(euler.set(x,y,z,'YXZ'))
    return apply(id,anchor,target,scale)
  }
  function segment(id,a,b,A,B) {
    from.subVectors(b,a)
    to.subVectors(B,A)
    const length=max(1e-6,to.length())/from.length()
    q.setFromUnitVectors(from.normalize(),to.normalize())
    return apply(id,a,A,stretch.setScalar(length))
  }
  // Stretch along the shaft only. Retargeted marker tracks can move
  // a joint a few millimetres without inflating the radius of its limb.
  const shift=new Vector3()
  function shaft(id,a,b,A,B) {
    from.subVectors(b,a)
    to.subVectors(B,A)
    const stretch=max(.000001,to.length())/from.length()-1
    q.setFromUnitVectors(from.normalize(),to.normalize())
    const m=matrices[id].makeRotationFromQuaternion(q),e=m.elements
    for(let i=0;i<3;i++){
      const d=stretch*from.getComponent(i)
      e[i*4]+=d*to.x
      e[i*4+1]+=d*to.y
      e[i*4+2]+=d*to.z
    }
    return m.setPosition(shift.copy(a).applyMatrix4(m).negate().add(A))
  }
  const axis=new Vector3(),pole=new Vector3()
  function elbow(a,b,c,A,C,B,front,side,rest,washing,sagittal=false,gather=0,marker=null,influence=0) {
    const ab=b.distanceTo(a),bc=c.distanceTo(b)
    axis.subVectors(C,A)
    const d=max(0.00001,axis.length())
    axis.divideScalar(d)
    const extension=clamp(d,Math.abs(ab-bc)+0.0001,ab+bc-0.0003)
    const along=(ab*ab-bc*bc+extension*extension)/(2*extension)
    const rise=sqrt(max(0,ab*ab-along*along))
    // At rest the folded knee points slightly away from the ribs.
    pole.set(front?-1:1,front?-0.12:-0.29,side*(0.058+0.32*rest)).projectOnPlane(axis).normalize()
    // A long rabbit hock can sweep through horizontal. Use the fixed
    // left/right bend side through that crossing, even when fully folded.
    if(sagittal) pole.set(front?axis.y:-axis.y,front?-axis.x:axis.x,side*.098)
      .projectOnPlane(axis).normalize()
    // Closing a pair of feeding hands moves the elbows around the
    // flanks. Keep the two pole directions on opposite sides of the chest.
    if(gather) pole.lerp(ref.set(.16,-.76,side*1.14),gather).projectOnPlane(axis).normalize()
    if(marker&&influence){
      // Project a knee/elbow marker onto the bend plane. Reject the
      // mirrored solution when the marker passes through the limb axis.
      ref.subVectors(marker,A).projectOnPlane(axis)
      ref.multiplyScalar(1/sqrt(ref.lengthSq()+.103*ab*ab))
      const w=.5*influence*(1+pole.dot(ref))
      pole.lerp(ref,w).normalize()
    }
    if(washing) pole.set(-0.6,-1,0.21).projectOnPlane(axis).normalize()
    B.copy(A).addScaledVector(axis,along*d/extension).addScaledVector(pole,rise)
  }
  // A perfectly straight two-link chain has a singular velocity at
  // full extension. Let the pastern extend first, then move the joint
  // inside the scapula or hip. The three bone lengths remain fixed.
  function extend(A,C,D,reach,shin) {
    const extended=A.distanceTo(C)/reach
    if(extended<=.873)return
    axis.subVectors(A,D).setLength(shin).add(D)
    C.lerp(axis,.896*smooth(.873,1.116,extended)).sub(D).setLength(shin).add(D)
    const ratio=A.distanceTo(C)/reach
    if(ratio>.911){
      const soft=.911+.077*(1-Math.exp(-((ratio-.911)/.077)))
      A.lerp(C,1-soft/ratio)
    }
  }
  // A lagomorph's long heel sweeps back below its hip as the paw comes
  // forward. Keep the ankle on the caudal arc of a circle about the pad.
  // Intersect that circle with the knee's reach limits by the cosine rule.
  // This avoids either folding through the hip or interpolating through a
  // zero-length direction on take-off. The pad is never repositioned.
  function hock(a,b,c,d,A,C,D,tilt,load=0) {
    const ab=b.distanceTo(a),bc=c.distanceTo(b),reach=ab+bc
    const x=A.x-D.x,y=A.y-D.y,z=c.z-d.z,dz=A.z-D.z-z
    const g2=x*x+y*y,r2=(d.x-c.x)**2+(d.y-c.y)**2
    const r=sqrt(r2),k=g2+r2+dz*dz,m=max(1e-10,2*sqrt(g2*r2))
    const folded=max(abs(ab-bc)+.239*reach,.839*bc)
    const fold=folded+load*(abs(ab-bc)+.079*reach-folded)
    const phi=atan2(x,y)
    const back=cone((k-(.944*reach)**2)/m)
    const minCosine=(k-fold**2)/m
    const front=cone(minCosine)-load*greater(0,minCosine-1,.12)*.534
    const sweep=-greater(-back,-greater(front,phi-tilt,.398-.248*load),.463)
    const angle=greater(-1.447,phi-sweep,.213)
    C.set(r*sin(angle),r*cos(angle),z).add(D)
    const ratio=A.distanceTo(C)/reach
    // A little pelvic travel handles the end of the range where the
    // arcs no longer intersect. Match both position and velocity.
    if(ratio>.922)A.lerp(C,1-(.922+.062*(1-Math.exp(-((ratio-.922)/.062))))/ratio)
  }
  return {delta,segment,elbow,shaft,extend,hock}
}

return {greater,solver}
})();
// animaJS/src/companion-tracks.js
const m_companion_tracks=(()=>{
// Landmark-derived posture cues for the companion rigs.
// Samples are normalized against body length and fitted with smooth
// interpolation; they change the head / trunk target, while the existing
// stance solver still owns paw contacts and segment lengths.
const catApproach=[
  [0,.215],[.14,.36],[.36,.55],[.62,.72],[.92,.78],[1.3,.76]
]
const collieCreep=[
  [0,.78],[.45,.80],[1.05,.84],[1.7,.86],[2.5,.83],[3.3,.81]
]
// Head-to-neck image-space offset (in body lengths) traced from the
// side-view fox approach; positive means the muzzle sits below the neck.
const foxNoseDrop=[
  [0,.261],[.5,.249],[1,.186],[1.5,.115],[2,.046],[2.5,-.012],[3,-.042],[3.5,-.025]
]
// Rig-space gaze correction fitted against the source offsets above and the
// neutral fox head pose. The source coordinates are camera-down positive;
// these values are the correction passed into the existing head joint.
const foxHeadTilt=[
  [0,1.245],[.5,1.211],[1,.710],[1.5,.157],[2,-.211],[2.5,-.441],[3,-.613],[3.5,-.633]
]
// Side view, 25 fps. Relative gape and the pitch of the eye-to-nose
// line in milliradians. The second call closes while the head is still up.
const barkCycle=[
  [  0,  0], [ 12,-83], [ 28,-55], [ 56,-14],
  [ 52,-45], [ 48, 32], [ 68,301], [100,567],
  [ 47,298], [  0,146], [  0, 68], [  7, 14],
  [  8,  0], [ 11, 39], [ 27, 29], [ 13,-79],
  [ 33,-92], [ 30,-134], [ 33,-124], [ 32,-87],
  [ 34,-12], [ 80,331], [ 81,540], [ 61,521],
  [  0,216], [  4,161], [  0, 75], [  0,  0],
  [  0,  0],
]

// Pitch of the trunk (mrad) and projected nose clearance / hip height
// (per mille) while quartering a scent across leaf litter.
const puppySniff=[
  [207,339], [152,382], [207,324], [233,235],
  [257,267], [281,255], [351,238], [293,228],
  [298,260], [214,246],
]

// Shepherd turning over a scent. Ground-relative trunk pitch, projected
// nose clearance and shortening of the nose-to-withers projection. The
// last lane controls the sweep. It cannot determine metric depth.
const groundScent=[
  [339, 39,417], [322, 16,423], [313, 10,442], [292, 19,408],
  [321, 11,311], [384,-16,277], [423,-31,283], [447,-46,278],
  [464,-46,245], [466,-29,195], [480,  6,150], [494, 30,113],
  [499, 55, 87], [502, 23, 66], [463, -2, 52], [391,114, 57],
  [352,113, 88], [410, 87,143], [477, 86,209], [437,132,257],
  [370,140,273], [384, 75,264], [379,115,259], [348, 60,270],
  [332,  9,313],
]

// Median projected tip angle relative to the back during three tail
// reversals in an alert dachshund. Local tangents delay along the chain.
const tailWag=[
  [-414], [-407], [-293], [-163], [-94], [ 63], [291], [418],
  [606], [579], [357], [-115], [-141], [-166], [-224], [-298],
]

// Local lawn approach. Torso pitch and withers-to-muzzle slope in
// thousandths. Grass concealed the paws, so those remain contact-solved.
const catStalk=[
  [  4,232], [ 21,368], [ 40,463], [ 41,516],
  [ 29,596], [ 23,658], [ 65,585], [125,405],
  [122,335], [ 92,388], [ 80,427], [ 79,419],
  [ 83,388], [ 98,345], [111,256], [ 99,181],
  [ 98,183], [133,231], [141,291], [107,327],
  [ 76,326], [ 57,297], [ 54,223], [ 79,115],
  [109, 53],
]

// Lateral leap. Back pitch, forepaw reach, descent and near/far
// separation, head pitch, projected back length and tail direction.
// Angles in mrad, lengths in thousandths of maximum withers–rump span.
const pounceTrack=[
  [  72, 175, 345, 153,-111, 621, -22], [  79, 175, 350, 158,-130, 644,  22],
  [  71, 169, 350, 186, -96, 678, 111], [  71, 164, 350, 198,-115, 712, 185],
  [  73, 158, 362, 203,-161, 734, 219], [  68, 175, 373, 198,-197, 763, 240],
  [  50, 299, 384, 158,-115, 825, 241], [  39, 362, 407, 136,-101, 864, 195],
  [  31, 362, 435, 136,-171, 870, 161], [  57, 407, 446, 124,-207, 910, 320],
  [ 105, 486, 446, 107,-231,1000, 559], [  94, 480, 475,  96,-268,1000, 556],
  [  10, 441, 480,  68,-212, 927, 391], [ -51, 407, 508,  56,-209, 881, 227],
  [ -97, 367, 554,  62,-260, 825, 115], [-148, 333, 576,  79,-293, 791, -14],
  [-220, 305, 588, 192,-299, 780,-195], [-282, 277, 582, 266,-294, 763,-326],
  [-330, 226, 571, 322,-251, 706,-354], [-375, 153, 548, 407,-176, 599,-341],
  [-406,  85, 537, 418,-156, 571,-344],
]

function fitted(samples,seconds) {
  if(seconds<=samples[0][0])return samples[0][1]
  const last=samples.length-1
  if(seconds>=samples[last][0])return samples[last][1]
  let i=0
  while(i<last-1&&seconds>samples[i+1][0])i++
  const [a,x]=samples[i],[b,y]=samples[i+1]
  const u=(seconds-a)/(b-a),s=u*u*(3-2*u)
  return x+(y-x)*s
}

// `seconds` is the action clock supplied by wildlife-motion. Cat stalking
// folds from a walk into a long low approach; a working collie holds a lower,
// nearly level line while making a small head-height correction.
function companionLookDown(key,gait,seconds) {
  const t=Number.isFinite(seconds)?Math.max(0,seconds):0
  if(gait==='stalk'&&(key==='lynx'||key==='wildcat'||key.endsWith('-cat')||key.endsWith('kitten')))
    return fitted(catApproach,t)
  if(gait==='herd'&&key==='border-collie')return fitted(collieCreep,t)
  return 0
}

function foxHeadDip(key,gait,seconds) {
  if(key!=='red-fox'||gait!=='stalk')return 0
  const t=Number.isFinite(seconds)?Math.max(0,seconds):0
  return fitted(foxHeadTilt,t)
}

// The seated cat's near paw, muzzle and ear base. 50 paired samples over
// 100 source frames. Projected paw reach, lift, nose height, cheek overlap,
// lick and head turn are compact signed percentages. The paw/cheek overlap
// is a guide to lateral contact, not a reconstruction of hidden depth.
const groomCycle=[
  [ 77, 13, 16,  0,  4, 25], [ 73, 13, 59,  0, 23, 30], [ 39, 26, 84,  3, 67, 38],
  [-12, 60, 76, 17, 76, 58], [-41, 86, 22, 49, 45, 77], [-35, 80,-22, 59, 13, 71],
  [ -1, 46,-36, 36,  2, 31], [ 48, 20,-16, 11,  0,-15], [ 71,  9,  3,  2,  6,-36],
  [ 72, 18, 39,  0, 28,-23], [ 46, 31, 81,  0, 69,-12], [  5, 52,107,  2, 79, -2],
  [-21, 78, 93, 12, 52, 15], [-25, 85, 35, 32, 20, 28], [ -9, 65, -6, 31,  5, 24],
  [ 19, 31,-16, 15,  0, -1], [ 44,  3, -5,  4,  0,-29], [ 52,-15,  5,  0,  4,-39],
  [ 41,-25, 20,  0, 18,-33], [ 13,-16, 32,  2, 46,-14], [-26, 19, 29, 15, 72,  9],
  [-63, 62,-10, 50, 57, 39], [-85, 87,-64, 83, 19, 50], [-80, 86,-87, 83,  3, 22],
  [-38, 45,-58, 51,  0,-28], [  7,  7,-25, 16,  1,-58], [ 12,-19,-11,  3,  9,-52],
  [ -9,-23,  9,  1, 35,-41], [-40,  1, 22,  4, 68,-37], [-70, 28, 21, 16, 69,-22],
  [-80, 38, -8, 34, 28,  6], [-70, 33,-45, 48,  6, 24], [-42, 14,-67, 42,  0, 14],
  [-12, -5,-59, 23,  0,-22], [ 14,-13,-48, 10,  0,-40], [ 31,-21,-49,  4,  0,-43],
  [ 35,-36,-62,  2,  0,-42], [ 28,-66,-72,  1,  0,-37], [ 20,-96,-76,  0,  1,-17],
  [  7,-101,-75,  0,  8,  2], [ -7,-81,-66,  0, 31, 17], [-21,-54,-42,  2, 68, 33],
  [-39,-26,-28,  7, 85, 48], [-58, -3,-21, 16, 70, 58], [-64, 15,-43, 36, 24, 73],
  [-51, 15,-78, 50,  5, 82], [-26, 11,-89, 45,  0, 80], [  6, -2,-75, 23,  0, 64],
  [ 34, -9,-49,  7,  0, 39], [ 56, -3,-27,  1,  0, 30],
]

// Penning walk at the edge of a flock. Back angle, slope from the withers
// to the nose and visible eye-to-nose angle, in thousandths. Both paws and
// the far shoulder can disappear behind the body. Keep contacts in the rig.
const colliePressure=[
  [-30,117,563], [-72, 96,576], [-75,181,681],
  [-38,200,692], [-10,280,680], [ 54,250,681],
  [ 72,146,587], [137,155,563], [138,158,574],
  [167,424,698], [377,422,680], [420,314,631],
  [276,262,666], [194,195,689], [216,182,579],
  [237, 99,526],
]

// Median lower lip, head tilt and delayed tongue-tip descent after
// subtracting the slow turn. Thousandths of a radian or muzzle length.
const pantBreath=[
  [ -2, -1, 8], [ -8, -1, 4], [-12,  0, 2],
  [-13,  2, 0], [-10,  2,-1], [ -6,  2,-2],
  [  1,  1,-2], [  7,  1,-4], [ 13,  0,-4],
  [ 14, -1,-4], [ 10, -1, 1], [  4, -2, 4]
]

return {barkCycle,puppySniff,groundScent,tailWag,catStalk,pounceTrack,companionLookDown,foxHeadDip,groomCycle,colliePressure,pantBreath}
})();
// animaJS/src/carnivores.js
const m_carnivores=(()=>{
const {Matrix4,Vector2,Vector3}=three;
const {canineStride,hurdle}=m_canine_strides;
const {mouseDive}=m_fox_pounce;
const {gapLeap}=m_feline_leap;
const {raccoonStride}=m_raccoon_strides;
const {restPosture,restGeometry}=m_companion_rest;
const {foxFlight,raccoonTravel,bearTravel,walk,farmDogs,canidKey,canidTravel,felineKey,felineTrotTravel}=m_wildlife_gaits;
const {bearStride,bearSwing,bearLift,bearRoll,makeBearFore}=m_bear_strides;
const {sampleWildPredatorTrack}=m_wild_predator_tracks;
const {solver,greater}=m_joints;
const {catRun,catTrot,dogRun,step,trot,readTrack,catAngles,catHindStep}=m_stride_tracks;
const {companionLookDown,pounceTrack,barkCycle,puppySniff,groundScent,tailWag,groomCycle,catStalk,colliePressure,pantBreath,foxHeadDip}=m_companion_tracks;
const {clamp,makeFrame,makeSurface,mod,offset,orient,smooth,TAU}=m_frame;

const carnivoreActions=Object.freeze(['walk','stalk','trot','run','jump','sit','groom','sleep','idle'])
const rising=Object.freeze([...carnivoreActions,'rise'])
const hunting=Object.freeze([...rising,'pounce'])
const panting=Object.freeze([...rising,'pant'])
const rearing=Object.freeze(['walk','trot','run','sit','rear','sleep','idle'])
function carnivoreGaits(key) {
  if(key==='brown-bear')return rearing
  if(farmDogs.has(key))return Object.freeze([...panting,'bark',...(key==='border-collie'?['herd']:[])])
  if(key==='red-fox'||felineKey(key))return hunting
  return key==='wolf'?panting:canidKey(key)?rising:carnivoreActions
}
// Duration, speed in design units, fore and hind stance, hind lead.
// The table sets the travel distance. Contacts still solve in world space.
const gaits={
  walk:[.706,.53,.638,.61,.233],
  stalk:[1.18,.212,.719,.687,.232],
  trot:[.496,1.02,.443,.418,.493],
  run:[.393,2.07,.241,.224,0],
  herd:[1.6,.096,.614,.649,.163]
}
// Same-side forepaw return on the long unobstructed wolf walk.
const walkCycleSeconds=Object.freeze({wolf:1.32})
const {sin,cos,sqrt,min,max}=Math
const v=p=>new Vector3().fromArray(p)
const interpolate=(a,b,u)=>a+(b-a)*u
const bell=(a,b,t)=>sin(Math.PI*clamp((t-a)/(b-a)))**2
const takeoff=0.96,cycle=3.64

// A small cyclic jump circuit for the study. A host-supplied path replaces
// horizontal travel. The actual flight uses constant vertical acceleration.
function traverse(t,flight,brake=.163,lead=.137) {
  const d=t-takeoff
  const whole=flight+(lead+brake)/2
  if(d<0) return max(0,d+lead)**2/(2*lead*whole)
  if(d<=flight) return (lead*0.5+d)/whole
  return 1-max(0,brake+flight-d)**2/(2*brake*whole)
}

// The difference between the two included angles fixes the angle between
// the femur and metatarsus. Sum those vectors into a single virtual link,
// solve the resulting triangle against the planted pad, then unfold it.
// This preserves lengths on slopes and allows both joints to yield together.
function hindTilt(A,D,femur,tibia,metatarsus,phase) {
  const knee=readTrack(catAngles,phase,1,true)*angleUnit
  const heel=readTrack(catAngles,phase,2,true)*angleUnit
  return pairedTilt(A,D,femur,tibia,metatarsus,knee-heel,1)
}
function pairedTilt(A,D,femur,tibia,metatarsus,offset,side) {
  const x=femur+metatarsus*cos(offset),y=metatarsus*sin(offset)
  const link=sqrt(x*x+y*y),span=max(.00001,A.distanceTo(D))
  const ratio=(link*link+span*span-tibia*tibia)/(2*link*span)
  const direction=Math.atan2(D.x-A.x,A.y-D.y)
  const angle=direction+side*Math.acos(clamp(ratio,-.973,.989))-Math.atan2(y,x)
  return -angle-offset
}
function trackedTilt(a,b,c,shin,A,D,fore,distal,proximal,feline) {
  // The canine hand ends at the digit. Here the last link ends at
  // the pad, so remove a share of the forward angle at the wrist.
  const finger=fore&&!feline?.693*distal-.205:distal
  const offset=finger-proximal
  const tip=pairedTilt(A,D,a.distanceTo(b),b.distanceTo(c),shin,offset,fore?-1:1)
  return -finger+clamp(tip+finger,-.636,.636)*.51
}

const angleUnit=Math.PI/1800

function makeCarnivore({model,ground=makeSurface(),path,activity='walk',phase=0}={}) {
  const {key}=model
  const fox=key==='red-fox',bear=key==='brown-bear',short=key==='dachshund'
  const berner=key==='bernese-mountain-dog',farmDog=key==='farm-dog',terrier=key==='farm-terrier',lab=key==='labrador',puppy=key==='puppy'
  const bandit=key==='raccoon'||key==='raccoon-dog'
  // Short necks fold the ears into the shoulders if the head curls far round.
  const thickNeck=key==='brown-bear'||key==='raccoon'
  const dog=farmDogs.has(key),drop=berner||farmDog||lab||puppy||terrier
  const kitten=key.endsWith('kitten'),persian=key.startsWith('persian-')
  const siam=key.startsWith('siamese-'),forest=key.startsWith('norwegian-')
  const feline=felineKey(key)
  const canine=!feline&&!bear&&!bandit
  const canid=canidKey(key)
  const allowed=carnivoreGaits(key)
  const posture=restPosture(feline,canid)
  const anchors=model.anchors,scale=anchors.scale
  const hips=v(anchors.hips),chest=v(anchors.chest),neck=v(anchors.neck),head=v(anchors.head)
  const ears=anchors.ears.map(v),eyes=anchors.eyes.map(v),jaw=v(anchors.jaw)
  const neckReach=head.distanceTo(chest),tongue=anchors.tongue?v(anchors.tongue):null
  const legs=anchors.legs.map(l=>l.map(v))
  const half=hips.clone().lerp(chest,0.5)
  const restSpan=(chest.x-hips.x)*.5
  const tempo=anchors.tempo??(fox?1.07:1)
  const stride=short?.563:terrier?.827:puppy?.728:berner?.96:lab?1.02:farmDog?1.04:bear?.896:bandit?.784:fox?1.043:canine?1.106:walk[key]/(scale*gaits.walk[0]*gaits.walk[1])
  const leg=-model.foot/(.215*scale)
  const H=-model.foot
  const bearFore=bear?makeBearFore(H):null
  const trackPower=short?.547:puppy?.78:terrier?.88:berner?.91:lab?.96:bear?.56:bandit?.757:persian?.822:kitten?.915:1
  const retrieverClock=.33+.67*sqrt(H/.503)
  const bed=restGeometry(key,H,legs[0])
  // A forward-facing chin rests on a different part of the ruff.
  const cushion=persian?kitten?-.004:-.073:key==='lynx'?.031:key==='wildcat'?.019:forest?-.004:kitten?.002:-.002
  const sitPitch=clamp(leg,.621,1)*(short?.511:bear?.496:bandit?.521:.661)
  const seatFore=half.x+cos(sitPitch)*restSpan-.02*scale+.211*H
  const seatHind=half.x-cos(sitPitch)*restSpan+.008*scale+(short?.443:bear?.434:.457)*H
  const toeLength=legs.map(([,,,d,e])=>e.x-d.x+(d.y+H)*(bear?2.301:bandit?2.492:feline?1.74:2.245))
  const poseScale=scale*(short?.456:bear?.523:bandit?.721:persian?.771:1)
  const rollScale=short?.46:bandit?.69:bear?.418:persian?.802:1
  const nose=anchors.nose?v(anchors.nose):new Vector3(fox?.259:.241,fox?.003:.014,0).multiplyScalar(scale)
  const tail=v(anchors.tail),link=anchors.tailLength/8
  const skin=Array.from({length:anchors.skin},()=>new Matrix4())
  const {delta,segment,elbow,extend}=solver(skin)
  const paws=legs.map(([,,,d],i)=>({position:new Vector3(),toe:new Vector3(),up:new Vector3(),planted:false,
    bindSole:new Vector3(d.x,model.foot,d.z),bindToe:new Vector3(d.x+toeLength[i],model.foot,d.z)}))
  const wildTrack={},diveTrack=fox?{}:null
  const pose=Object.assign(makeFrame(),{phase,skin,transforms:{body:new Matrix4()},paws,flight:0,rise:0})
  const hip=new Vector3(),rib=new Vector3(),skull=new Vector3(),scruff=new Vector3(),mid=new Vector3()
  const temp=new Vector3(),temp2=new Vector3(),target=new Vector3(),size=new Vector3(),hinge=new Vector3(),tip=new Vector3()
  const A=new Vector3(),B=new Vector3(),C=new Vector3(),D=new Vector3()
  const armA=new Vector3(),armB=new Vector3(),armC=new Vector3(),armD=new Vector3()
  const front=new Vector3(),across=new Vector3(),up=new Vector3(),world=new Vector3(),axis=new Vector3()
  const soleFrame=makeFrame(),toeHeading=new Vector3(),nextHeading=new Vector3()
  const contactNormal=new Vector3(),foreAxis=new Vector3(),sideAxis=new Vector3(),heel=new Vector3()
  const here=new Vector2(),next=new Vector2(),then=new Vector2(),prev=new Vector2()
  const defaultTravel=canid?.3*sqrt(H/.54):sqrt((key==='lynx'?.346:bandit?.153:persian?.153:forest?.24:siam?.261:.218)*scale*8/9.81)
  const gapTravel=sqrt(8*.234*H/9.81)
  const attentionRate=kitten?1.26:persian?.89:forest?.94:siam?1.09:1
  let travel=defaultTravel
  const distance=canid?3.541*H:(key==='lynx'?1.418:1.04)*stride*scale*(ground.center&&model.span<1?.68:1)
  let mode,gait,time,heading,period,speed,radius,shortLeap,spanning,mousing
  function route(t,out) {
    if(path) { path(t,out);return out }
    if(mode==='jump') {
      const n=Math.floor(t/cycle),at=mod(t,cycle)
      const f=mousing?traverse(at,travel,.062,.141):spanning?traverse(at,travel,.657*travel,.51*travel):
        canid?traverse(at,travel,.182*travel,.184*travel):traverse(at,travel,shortLeap?.091:.119)
      const yaw=n*Math.PI/2
      return out.set((f-0.5)*cos(yaw)+0.5*sin(yaw),(f-0.5)*sin(yaw)-0.5*cos(yaw)).multiplyScalar(mousing?1.967*H:spanning?3.48*H:shortLeap?.793*distance:distance)
    }
    if(!speed)return out.set(0,0)
    const r=radius
    const a=phase+t*speed/r
    return out.set(r*sin(a),-r*cos(a))
  }
  function direction(t) {
    if(!path) {
      if(mode==='jump') return (Math.floor(t/cycle)+smooth(2.07,cycle-0.08,mod(t,cycle)))*Math.PI/2
      return speed?phase+t*speed/radius:heading
    }
    route(t-0.006,prev);route(t+0.006,next)
    return next.distanceToSquared(prev)>1e-12?Math.atan2(next.y-prev.y,next.x-prev.x):heading
  }
  // Evaluate the socket at the middle of stance, not under today's body.
  // This holds a paw at one point of the terrain for its complete contact.
  function support(t,x,z,out,normal,facing,station) {
    const a=station?.heading??direction(t),c=cos(a),s=sin(a)
    if(station)then.set(station.x,station.z)
    else route(t,then)
    const X=then.x+x*c-z*s,Z=then.y+x*s+z*c
    if(normal&&ground.sample){
      ground.sample(X,Z,time,soleFrame)
      normal.copy(soleFrame.up)
      facing.copy(soleFrame.forward).multiplyScalar(c).addScaledVector(soleFrame.across,s)
      return out.copy(soleFrame.position)
    }
    normal?.copy(pose.up)
    facing?.copy(pose.forward).multiplyScalar(cos(a-heading)).addScaledVector(pose.across,sin(a-heading))
    return ground.point(X,Z,time,out)
  }
  function local(out,point) {
    temp.subVectors(point,pose.position)
    return out.set(temp.dot(pose.forward),temp.dot(pose.up),temp.dot(pose.across))
  }
  return function sample(frame) {
    time=frame.seconds
    mode=frame.gait??activity
    const hunt=mode==='pounce'||frame.actionStyle==='pounce'
    if(mode==='pounce'&&(fox||feline))mode='jump'
    mousing=mode==='jump'&&fox&&hunt
    travel=frame.jumpSeconds??(mousing?foxFlight:feline&&!hunt?gapTravel:defaultTravel)
    if(!(Number.isFinite(travel)&&travel>0))throw new RangeError('Expected positive jump duration')
    shortLeap=mode==='jump'&&feline&&hunt
    spanning=mode==='jump'&&feline&&!shortLeap
    // Direct pose scrubbing must follow the same horizontal route as the
    // requested flight phase, even when the host clock is elsewhere.
    if(!path&&mode==='jump'&&frame.jumpPhase!=null)time=takeoff+travel*frame.jumpPhase
    if(!allowed.includes(mode)) mode='walk'
    gait=gaits[mode]
    const ursine=bear&&gait?bearStride[mode]:null
    const rac=key==='raccoon'&&gait?raccoonStride[mode]:null
    const catJog=feline&&mode==='trot'
    const strideFit=catJog?catTrot:canid?canineStride(mode):null
    const timing=ursine??rac??strideFit
    const wildWalk=mode==='walk'?sampleWildPredatorTrack(key,'walk',frame.actionTime??time):null
    const measuredWalk=mode==='walk'?(wildWalk?.period??walkCycleSeconds[key]):null
    period=path&&gait&&frame.strideSeconds!=null?frame.strideSeconds:
      rac?.period??ursine?.period??measuredWalk??(catJog?catTrot.period*tempo:strideFit&&dog?strideFit.period*retrieverClock:(gait?.[0]??1)*tempo)
    speed=(gait?.[1]??0)*stride*scale/tempo*(kitten&&mode==='run'?.923:1)
    if(strideFit&&dog&&!path)speed=strideFit.length*H/period
    if(ursine&&!path)speed=bearTravel(mode)/period
    if(rac&&!path)speed=raccoonTravel(mode)/period
    if(catJog&&!path)speed=felineTrotTravel(key)/period
    radius=model.span*(mode==='run'?3.34:mode==='trot'?2.63:1.762)
    if(key==='domestic-cat'||fox)radius=ground.center?.45:mode==='run'?1.59:mode==='trot'?1.06:.68
    if(!path&&speed&&key!=='domestic-cat'&&!fox){
      const turns=max(1,Math.round(16*speed/(TAU*radius)))
      radius=16*speed/(TAU*turns)
      period=16/Math.round(16/period)
    }
    heading=frame.heading??phase
    route(time,here)
    heading=direction(time)
    const c=cos(heading),s=sin(heading)
    const x=here.x,z=here.y,dx=scale*0.106,dz=scale*0.068
    ground.point(x,z,time,pose.position)
    ground.point(x+dx*c,z+dx*s,time,front).sub(ground.point(x-dx*c,z-dx*s,time,temp))
    ground.point(x-dz*s,z+dz*c,time,across).sub(ground.point(x+dz*s,z-dz*c,time,temp))
    up.crossVectors(across,front)
    orient(pose,up,front)
    let weight=gait?clamp(frame.strideWeight??1):0
    if(path&&gait&&!frame.turning) weight*=smooth(0.00005,0.0016*scale,next.distanceTo(prev))
    const cycleAt=frame.stridePhase??time/period+phase/TAU
    const beat=TAU*cycleAt
    const running=mode==='run',herding=mode==='herd'&&key==='border-collie',stalk=mode==='stalk'||herding?1:0
    const barking=mode==='bark'
    const restPose=posture?.(mode,frame.actionTime??time,frame.actionTime??time,frame.actionRemaining)
    const recline=restPose?.recline
    const nap=restPose?(canid||recline?restPose.root-restPose.seat:0):mode==='sleep'?1:0
    const groom=mode==='groom'?1:0
    const rear=mode==='rear'?smooth(.311,1.52,mod(time,8))*(1-smooth(5.761,7.36,mod(time,8))):0
    const pantPhase=mode==='pant'?mod((frame.actionTime??time)*3.91+phase/TAU,1):0
    const pant=mode==='pant'?.832+.00372*readTrack(pantBreath,pantPhase,0,true):0
    const approach=herding||stalk&&feline
    // First follow the recorded pass, then let the shoulders settle.
    const herdTime=herding?mod(frame.actionTime??time,8):0
    const herdPhase=herding?(herdTime<=5?herdTime*.2:1-smooth(5,8,herdTime)):0
    const sit=restPose?feline&&!recline?restPose.root:restPose.seat:mode==='sit'||groom?1:0,rest=sit+nap
    const tailRest=restPose?restPose.tail:rest
    const chin=(canid||recline)&&restPose?restPose.chin:nap
    const jumping=mode==='jump'
    const jumpTime=jumping?(frame.jumpPhase==null?mod(time,cycle)-takeoff:frame.jumpPhase*travel):-3
    const f=jumpTime/travel
    const striking=shortLeap
    // The marker clock starts on the last hind push. Keep each side's
    // release, the leading wrist and the two late hind contacts separate.
    const vault=jumping&&canid&&!mousing
    const dive=mousing?mouseDive(f,diveTrack):null
    const diveMix=dive?.mix??0
    const tick=f*36
    const spinal=clamp((tick+18)/60)
    const leap=vault?smooth(-27,-13,tick)*(1-smooth(38,54,tick)):0
    const backScale=min(1,.521*H/restSpan)
    const headDir=leap?.001*readTrack(hurdle.back,spinal,4):0
    // Map the crouch and recovery around the host's ballistic interval.
    const cross=spanning?smooth(-1.693,-.858,f)*(1-smooth(1.48,2.573,f)):0
    const stretch=clamp((f+1)/2.6)
    const launch=striking?clamp((f+.36)/1.68):0
    const pounce=striking?smooth(-.52,-.126,f)*(1-smooth(1.17,1.64,f)):0
    const lift=smooth(-0.15,0.017,jumpTime)
    const land=smooth(travel-0.03,travel+0.164,jumpTime)
    const airborne=lift*(1-land)
    const prep=bell(-0.49,0.035,jumpTime),brace=bell(travel-0.01,travel+0.315,jumpTime)
    const rise=4.905*max(0,jumpTime*(travel-jumpTime))
    // Preserve the parabolic flight and its take-off / touchdown velocity.
    // The leg spring travels a short distance on either side of flight,
    // instead of stopping the chest instantly on the first landing frame.
    const impact=4.905*travel,loadSpan=min(.102,.672*H/impact)
    const dt=max(0,-jumpTime,jumpTime-travel)
    const absorb=-impact*dt*clamp(1-dt/loadSpan)**2
    const breath=interpolate(sin(3.37*time+phase),sin(2.32*time+phase),nap)
    const run=running?weight:0
    const sniff=dog&&(mode==='walk'||mode==='idle')?clamp(frame.sniff??0):0
    const wildForageTrack=clamp(frame.sniff??0)>0&&(mode==='walk'||mode==='idle')?
      sampleWildPredatorTrack(key,'forage',frame.actionTime??time,wildTrack):null
    const wildForage=wildForageTrack?clamp(frame.sniff??0):0
    const foraging=wildForage?wildForage*(1-.846*wildTrack.level):0
    const forageBend=foraging?foraging*(fox?.153+.16*wildTrack.shoulder:
      bear?.083+.22*wildTrack.shoulder:.062+.223*wildTrack.shoulder):0
    const sniffPhase=sniff?mod((frame.actionTime??time)/(puppy?.8:3.34),1):0
    const scentHeight=sniff?puppy?.000844*readTrack(puppySniff,sniffPhase,1,true):
      .157+.000613*readTrack(groundScent,sniffPhase,1,true):0
    const searchTurn=sniff&&!puppy?sniff*(.00125*readTrack(groundScent,sniffPhase,2,true)-.261):0
    const prowlPhase=feline&&stalk?clamp((frame.actionTime??time)/2.4):0
    const dip=max(clamp(frame.lookDown??0),companionLookDown(key,mode,frame.actionTime??time),sniff)
    const foxTilt=foxHeadDip(key,mode,frame.actionTime??time)
    const crouch=(herding?.31:approach?.41:sniff?short?.358:puppy?.674:.589:1)*smooth(0.25,1,dip)*(1-0.8*brace)*(1-airborne)
    const trotting=mode==='trot'
    // The following hind paw must not clip the hand as it leaves
    // the same track. Use a constant stance offset, not a velocity
    // correction that would move the foot after contact.
    const spacing=catJog?clamp(
      .42*felineTrotTravel(key)+.214*H-(legs[0][3].x-legs[2][3].x),0,.258*H)*weight:
      strideFit&&trotting?clamp(
        .53*(path?canidTravel(key,mode):speed*period)+.259*H-(legs[0][3].x-legs[2][3].x),0,.393*H)*weight:0
    const track=running?(feline?catRun:dogRun):trotting?trot:step
    const unit=mod(cycleAt,1)
    // A watch dog barks from a planted stance. Once it faces the
    // observer its stride clock stops, while the two calls continue.
    // Retain the lab's paired-call clock, mapping frames 57 and 72 to
    // the two calls. Closing the jaw lags the upward pitch of the muzzle.
    const barkPhase=barking?clamp((mod(frame.actionTime==null?time/tempo+phase/TAU:frame.actionTime/1.12,1)-.185)*39/28+.25):0
    const barkPulse=barking?clamp((.01*readTrack(barkCycle,barkPhase,0)-.249)/.751):0
    const callAngle=barking?.001*readTrack(barkCycle,barkPhase,1):0
    const power=run*trackPower
    const drive=strideFit?weight*trackPower:0
    const retreat=running?.062:catJog?.063:trotting?.017:0
    const rumpShift=rac?.001*weight*readTrack(rac.back,unit,1,true):
      ursine?weight*bearLift(mode,unit,1):strideFit?drive*(.00091*readTrack(strideFit.back,unit,1,true)-retreat):
      running?power*readTrack(track.back,unit,1,true):0
    const withersShift=rac?.001*weight*readTrack(rac.back,unit,0,true):
      ursine?weight*bearLift(mode,unit,0):strideFit?drive*(.00091*readTrack(strideFit.back,unit,2,true)-retreat):
      running?power*readTrack(track.back,unit,2,true):0
    const pollShift=rac?0:ursine?weight*bearLift(mode,unit,2):running?power*readTrack(track.back,unit,3,true):strideFit?.736*withersShift:0
    const stepping=feline&&mode==='walk'
    const hindLead=trotting?gait[4]:fox?.259:kitten?.143:stepping?.217:siam?.208:gait?.[4]??0
    const hindBeat=beat+TAU*hindLead
    const vertical=stepping?H*weight*trackPower:0
    const pelvisRise=-vertical*.0302*cos(2*hindBeat-.672)
    const chestRise=vertical*.0264*cos(2*hindBeat-.319)
    const bob=stepping?.5*(pelvisRise+chestRise):running||timing?.5*H*(rumpShift+withersShift):
      -H*trackPower*weight*(trotting?.046:stalk?.014:.022)*cos(beat*2-(trotting?2.534:1.923))
    const restLevel=short?.707:bear?.747:bandit?.692:canine?.643:persian?.729:forest?.625:kitten?.618:.571
    const napLevel=bed?.level??(bear?anchors.restHeight??.709:.66)
    let h=H+bob+poseScale*(.0017*breath-(herding?.018:approach?.03:.043)*stalk+.009*barkPulse
      +(rac?.029*stalk*weight:0)-(short?.04:.07)*prep-(short?.018:.053)*brace+.01*airborne-.031*crouch)+rise+absorb
      +H*((restLevel-1)*sit+(napLevel-1)*nap)
    if(mousing){
      // A fixed launch clock is optional. Substitute the host's flight
      // height without changing fore/hind timing or the loaded hocks.
      const offset=rise-4.905*foxFlight**2*max(0,f*(1-f))
      const idle=H+.0017*breath*poseScale-.031*crouch*poseScale
      h=interpolate(idle,H*dive.height+offset,diveMix)
    }
    if(vault)h=H*(1-.139*prep-.119*brace)+rise+absorb+.0017*breath*poseScale
    if(spanning){
      // A preparatory crouch, followed by a much smaller compression
      // between the first and last contacts. Preserve flight velocity.
      const compress=(persian?.226:.386)*bell(-1.771,.014,f)+(persian?.099:forest?.124:.145)*bell(.997,2.015,f)
      h=H*(1-compress)+rise+absorb+.0017*breath*poseScale*(1-cross)
    }
    if(leap){
      // Remove the reference parabola (300 ms at 540 mm) before applying
      // the host's ballistics. The measured shoulder / pelvis difference
      // still drives pitch and the compression just after touchdown.
      const level=.001*readTrack(hurdle.back,spinal,0)
      const refRise=.8175*max(0,f*(1-f))
      // The torso markers sit above the anatomical limb sockets. Settle
      // into the hocks and allow the shoulders to carry the first impact.
      const offset=.107*bell(-11,13,tick)+.058*bell(27,42,tick)
      h=interpolate(h,rise+H*(level-refRise-offset)-half.y,leap)
    }
    pose.position.addScaledVector(pose.up,h)
    pose.seconds=frame.seconds
    pose.gait=mode
    pose.rise=rise
    pose.heading=heading
    pose.uv??=new Vector2()
    pose.uv.copy(here)
    pose.state=restPose?restPose.stage:jumping?(jumpTime< -0.47?'watching':jumpTime<0?'crouching':f<0.44?'launch':f<1?'reaching':
      jumpTime<travel+0.32?'landing':'watching'):mode
    pose.action=({stretching:'Stretching',lying:'Lying down',waking:'Waking up',sitting:'Sitting down',settling:feline?'Sitting down':'Lying down',rising:'Getting up',rear:'Standing up',pant:'Panting',bark:'Barking',herd:'Herding',walk:'Walking',stalk:'Stalking',trot:'Trotting',run:'Running',sit:'Sitting',sleep:'Sleeping',groom:'Grooming',idle:'Listening',
      watching:'Watching',crouching:'Crouching',launch:'Leaping',reaching:'Reaching',landing:'Landing'})[pose.state]
    if(rac&&trotting){
      pose.state='fast-walk'
      pose.action='Fast walk'
    }
    if(ursine&&mode!=='walk'){
      pose.state=running?'cantering':'running-walk'
      pose.action=running?'Cantering':'Running walk'
    }
    // Pelvis and scapula move out of phase. Use the horizontal body frame
    // for the pads, leaving the back and the neck free to flex independently.
    const nod=vault||mousing?0:interpolate((short?.593:1)*(airborne*(.36-.98*smooth(.024,1.13,f))+.08*prep-.19*brace),
      pounce?.001*readTrack(pounceTrack,launch,0):0,pounce)
    const launchPitch=diveMix?diveMix*dive.pitch:spanning?cross*(.001*readTrack(gapLeap.body,stretch,0)-Math.atan2(chest.y-hips.y,2*restSpan)
      +(persian?kitten?.36:.309:forest?.108:.036)*bell(.839,1.976,f)):
      leap?interpolate(nod,.001*backScale*readTrack(hurdle.back,spinal,1)
      -Math.atan2(chest.y-hips.y,2*restSpan),leap):nod
    const pitch=launchPitch+sitPitch*sit+clamp(leg,.621,1)*(-.064*stalk-.19*crouch*(1-diveMix)+.057*barkPulse)+1.146*rear
      -(herding?.000376*readTrack(colliePressure,herdPhase,0):0)-forageBend
      -(feline&&stalk?.000522*readTrack(catStalk,prowlPhase,0)-.057:0)
      -(sniff?sniff*(puppy?.00032*readTrack(puppySniff,sniffPhase,0,true)-.054:
        (short?.000144:.000341)*readTrack(groundScent,sniffPhase,0,true)-(short?.043:.069)):0)
    const twist=weight*(stepping?.059:running?.018:trotting?.043:kitten?.089:persian?.079:siam?.057:.071)*sin(beat+.23)
    const pelvicRoll=stepping?-.097*weight*sin(beat+.077):twist
    const pelvicYaw=stepping?.072*weight*cos(beat-.931):-twist
    const fold=diveMix?diveMix*(.077*bell(-.613,.016,f)+.091*bell(-.26,1.219,f)+.12*bell(.879,1.712,f)):rac?.001*weight*readTrack(rac.back,unit,3,true):
      cross?.001*cross*readTrack(gapLeap.body,stretch,1):
      leap?leap*backScale*clamp(.000814*readTrack(hurdle.back,spinal,2),-.046,.099):
      strideFit?-.000715*drive*readTrack(strideFit.back,unit,0,true):
      running&&!ursine?(1-readTrack(track.back,unit,0,true))*power:pounce?.283*pounce*(1-.001*readTrack(pounceTrack,launch,5)):0
    const wide=restSpan*(1-fold)
    const centreX=half.x+H*diveMix*(.038*bell(-.49,.136,f)+.059*bell(.892,1.51,f))-(1-cos(pitch))*wide*rear+H*(.047*sit-.076*rear)+H*(restPose?.lean??0)
    const centreY=sin(pitch)*wide*rear-H*foraging*(fox?.127:bear?.041:.076)
    hip.set(centreX+.008*sit*scale-cos(pitch)*wide,hips.y+centreY-sin(pitch)*wide,-twist*wide)
    rib.set(centreX-.02*sit*scale+cos(pitch)*wide,chest.y+centreY+sin(pitch)*wide+.002*breath*scale,twist*wide)
    // The pelvis gathers under the trunk as the hands take weight.
    // In a walk the two ends of the spine change height in opposition.
    const counter=stepping?.5*(chestRise-pelvisRise):H*(running||timing?.5*(withersShift-rumpShift):
      (trotting?.009:.027)*weight*trackPower*sin(beat*2-.506))
    rib.y+=counter
    hip.y-=counter
    if(sit){
      hip.y=H*(short?.501:bear?(anchors.restHip??.581):bandit?(key==='raccoon'?.599:.582):key==='border-collie'?.38:berner?.402:puppy?.407:terrier?.381:canine?.363:persian?kitten?.565:.532:forest?kitten?.445:.413:kitten?.354:key==='wildcat'?.363:.33)-h
      if(restPose){
        const lift=((nap?napLevel:1)-restLevel)*sit
        hip.y=interpolate(hips.y+H*lift,hip.y,sit)
        if(canid)hip.y+=H*sit*(drop?.024:.012)
      }
      if(anchors.haunchClearance)hip.y=max(hip.y,anchors.haunchClearance-h)
      hip.x-=H*.059*sit
      rib.y+=H*(short?.028:bear?.019:bandit?.069:canine?.074:.137)*sit
    }
    if(restPose){
      // Transfer the hindquarter roll and the two different elbow
      // timings through a short thoracic shift, keeping the pads free.
      hip.z+=H*restPose.lateral
      hip.y+=H*.12*(rest-restPose.hip)
      const reach=rest-.5*(restPose.elbows[0]+restPose.elbows[1])
      rib.y+=H*(.27*reach-.698*restPose.shoulder)
      rib.x+=H*.083*reach
    }
    if(nap&&bed)hip.y+=nap*bed.hip
    if(recline){
      const offset=nap-restPose.hip
      rib.y+=.031*nap*H
      hip.y+=H*.052*restPose.gather
      if(sit){
        hip.y+=H*sit*(1-sit)*.031
      }else{
        hip.y+=(H*(1-napLevel)-bed.hip)*offset
        rib.y+=H*(1-napLevel)*(nap-restPose.rib)
      }
    }
    mid.copy(hip).lerp(rib,0.5)
    mid.y+=scale*(0.007*rest+0.013*(prep+brace)+0.011*run)+H*.557*fold-H*.052*nap
    if(leap)mid.y+=leap*(H*.0006*readTrack(hurdle.back,spinal,3)-.013*scale*(prep+brace)-H*.557*fold)
    if(rac)mid.y+=H*weight*(running?.013:.063)
    if(spanning)mid.y-=.013*scale*(prep+brace)
    const slope=Math.atan2(rib.y-hip.y,rib.x-hip.x)-Math.atan2(chest.y-hips.y,chest.x-hips.x)
    delta(0,hips,hip,pelvicRoll,pelvicYaw,slope*.77+.977*fold)
    delta(1,half,mid,0,-twist,slope,size.set(1-fold*.816,1+0.012*breath,1+0.01*breath))
    delta(2,chest,rib,stepping?-.414*pelvicRoll:-twist,twist,slope*.7-.677*fold)
    // In a face wash the elbow stays down and the nose comes to the
    // paw. Solving backwards from the head puts the carpus on top of
    // the shoulder and makes the elbow swing across the ribcage.
    const washing=feline&&groom
    const groomPhase=washing?mod((frame.actionTime??time)/3.2+phase/TAU,1):0
    const sweep=washing?.01*readTrack(groomCycle,groomPhase,0,true):0
    const liftPaw=washing?.01*readTrack(groomCycle,groomPhase,1,true):0
    const nodPaw=washing?.01*readTrack(groomCycle,groomPhase,2,true):0
    const cheek=washing?clamp(.01*readTrack(groomCycle,groomPhase,3,true)):0
    const wash=washing?clamp(.011*readTrack(groomCycle,groomPhase,4,true)):groom*(.5+.5*sin(7.14*time+phase))
    const turnPaw=washing?.01*readTrack(groomCycle,groomPhase,5,true):0
    if(washing) {
      const [a,b,c,d]=legs[1]
      // Lower the elbow first, then roll the carpus up along the cheek.
      // Moving the arm by joint angles keeps all three segment lengths.
      const swing=.098+.067*sweep-.025*liftPaw
      const raise=.492+.218*liftPaw+.071*cheek
      armA.copy(a).applyMatrix4(skin[2])
      armA.x+=.048*H
      // A short-faced adult Persian raises its forearm a little higher
      // to meet the cheek rather than folding the chin into the ruff.
      armA.y+=H*(persian&&!kitten?.119:.057)
      armA.z+=.038*H
      armB.set(sin(swing),-cos(swing),.123+.07*cheek).setLength(a.distanceTo(b)).add(armA)
      armC.set(cos(raise),sin(raise),-.05+.265*cheek).setLength(b.distanceTo(c)).add(armB)
      armD.set(.893+.147*sweep,-.38-.204*cheek,-.287+.258*cheek).setLength(c.distanceTo(d)).add(armC)
    }
    // At rest a cat fixes on a point. One ear catches the cue before
    // the head turns, then the scruff takes up the remaining rotation.
    const listening=feline&&(!nap||recline)&&!washing&&!jumping&&!gait&&frame.lookYaw==null
    let listen=0,swivel=0,tiltHead=0,follow=0
    if(listening) {
      const u=time*attentionRate+phase*1.73
      const beat=mod(u,5.83),bank=Math.floor(u/5.83)
      const seed=sin(2.647*bank+phase)
      const direction=cos(bank*2.39+phase)<0?-1:1
      const delay=1.98+.53*seed
      const strength=direction*(.327+.123*seed)
      const orient=smooth(.49,.843,beat)
      const release=smooth(delay,delay+.765,beat)
      const glance=bell(3.43,4.78,beat)
      listen=strength*(orient-release-.39*glance)+.011*sin(time*2.13+phase)
      follow=strength*(smooth(.59,1.02,beat)-smooth(delay+.11,delay+.9,beat)-.31*glance)
      swivel=direction*(bell(.218,.755,beat)-.59*bell(3.26,3.83,beat))
      tiltHead=.041*direction*bell(.817,delay+.17,beat)
      if(recline){
        const r=restPose.cover
        listen=interpolate(listen,-.152-.151*chin,r)
        follow=interpolate(follow,listen,r)
        swivel*=1-.772*r
        tiltHead*=1-r
      }
    }
    const search=sin(1.37*time+phase)*0.43+0.57*sin(0.82*time-0.24)
    const interest=jumping?1-airborne:1-weight
    const look=diveMix?(1-diveMix)*(frame.lookYaw??.45*interest*search):washing?-.31+.188*cheek-.044*turnPaw:listening?listen:(frame.lookYaw??((.07+.38*interest)*search))*(1-chin)-chin*(canid?.534:thickNeck?bear?.11:.31:.82)-groom*.32+searchTurn
      +(wildForage&&frame.lookYaw==null?wildForage*clamp((wildTrack.turn+(fox?.083:bear?.041:.143))*2.49,-.277,.277):0)
    if(washing){
      // Paw and muzzle have different clocks within a stroke. Let the raised
      // foreleg pass outside the whiskers while the chin dips underneath.
      target.copy(armC).lerp(armD,.381-.284*sweep+.355*cheek)
      target.x+=H*(.047+.056*cheek)
      target.y+=H*(.153+.07*nodPaw-.064*liftPaw-.079*cheek-.044*wash)
      target.z-=H*(.043+.284*cheek)
      const gaze=-.664+.132*nodPaw-.073*cheek
      delta(4,nose,target,-.098+.141*turnPaw+.159*cheek,look,gaze)
      skull.copy(head).applyMatrix4(skin[4])
      // A Persian's short muzzle and a kitten's long skull cannot both
      // hit the exact projected point. Give up depth before neck length.
      temp.copy(skull).sub(rib)
      const stretch=temp.length()/neckReach
      if(stretch<.89||stretch>1.1) {
        temp.setLength(neckReach*clamp(stretch,.89,1.1)).add(rib)
        delta(4,head,skull.copy(temp),-.098+.141*turnPaw+.159*cheek,look,gaze)
      }
    } else {
      const reach=(1-.8*pounce)*airborne*(.015+.022*smooth(0,.5,f))
      skull.copy(rib)
      skull.x+=head.x-chest.x+poseScale*(-.051*sit+.015*stalk+reach-.018*nap-.016*wash-.012*dip-.052*rear)
      skull.y+=head.y-chest.y+poseScale*(.041*sit-.064*nap-.047*stalk-.066*airborne-.092*dip+.063*rear
        -.045*groom-.018*wash-.004*sin(beat*2)*weight+.006*interest*sin(1.92*time))
      skull.y+=H*(pollShift-withersShift)-.62*counter*(1-run)
      skull.x+=H*.12*power
      if(chin&&!recline)skull.y=interpolate(skull.y,(bed?.chin??H*(bear?anchors.restHead??.487:.406))-h,chin)
      if(thickNeck)skull.x+=H*(bear?.137:.094)*nap
      if(nap&&anchors.chinDepth)skull.y=max(skull.y,anchors.chinDepth-h)
      if(listening){
        const radius=(head.x-chest.x)*.46
        skull.x-=radius*(1-cos(follow))
        skull.z-=radius*sin(follow)
      }else skull.z-=scale*(.039*sin(look)+.026*nap-.022*groom)
      let gaze=-.031+(drop?.064:0)+callAngle*.683-.094*power+.042*(withersShift-rumpShift)+.207*rear+.08*pant-.079*stalk-(short?.072:.124)*nap
        -.35*groom-.29*wash-(approach?.109:.57)*dip-.57*foxTilt-.109*airborne+.04*sin(time*2.7+phase)*interest+.02*weight*cos(beat*2)
        -(wildForage?wildForage*(wildTrack.headDip*(fox?4.44:bear?3.691:3.208)+.179):0)
        +(pounce?pounce*(.061+.000657*readTrack(pounceTrack,launch,4)):0)
        +(herding?.33*(.615-.001*readTrack(colliePressure,herdPhase,2)):pant?.001*readTrack(pantBreath,pantPhase,1,true):0)
      if(leap){
        // The markers lie on the temple and high on the withers. Transfer
        // their excursion from the neutral angle of this neck. Otherwise
        // the muzzle drops into the wrists on short, thick-necked breeds.
        const neutral=Math.atan2(head.y-chest.y,head.x-chest.x)
        const angle=.312+.214*(neutral-.541)+headDir*backScale
        temp.set(cos(angle),sin(angle),0).multiplyScalar(neckReach).add(rib)
        skull.lerp(temp,leap)
        gaze=interpolate(gaze,-.114+.564*headDir,leap)
      }
      if(diveMix){
        // Allow for the apparent shortening as the head tips down.
        // Leave a path behind the chin for the folded wrists.
        const tuck=bell(.009,1.396,f)
        const tilt=dive.neck+.357*tuck+.144*bell(.742,1.208,f)
        temp.set(cos(tilt),sin(tilt),0).multiplyScalar(neckReach*(1+.068*tuck)).add(rib)
        skull.lerp(temp,diveMix)
        gaze=interpolate(gaze,dive.gaze+.196*tuck+.158*bell(.78,1.141,f),diveMix)
      }
      if(cross){
        const angle=.158+.000743*readTrack(gapLeap.body,stretch,2)
          +(persian?.184:forest?.099:0)*bell(.939,1.764,f)
          +(persian?.127:forest?.052:0)*bell(-.115,1.01,f)
        temp.set(cos(angle),sin(angle),0).multiplyScalar(neckReach).add(rib)
        skull.lerp(temp,cross)
        gaze=interpolate(gaze,.001*readTrack(gapLeap.body,stretch,3),cross)
      }
      if(rac){
        const angle=.001*readTrack(rac.back,unit,2,true)-.009*stalk
        const reach=sqrt(max(0,neckReach**2-(skull.z-rib.z)**2))
        skull.x=interpolate(skull.x,rib.x+reach*cos(angle),weight)
        skull.y=interpolate(skull.y,rib.y+reach*sin(angle),weight)
        gaze=interpolate(gaze,.001*readTrack(rac.back,unit,4,true)-.106*stalk,weight)
      }
      if(restPose&&canid){
        skull.y+=H*.296*restPose.turn
        gaze+=.453*restPose.turn
        const reach=temp.subVectors(skull,rib).length()
        if(reach>neckReach*1.117)skull.copy(temp.setLength(neckReach*1.117)).add(rib)
      }
      if(restPose&&feline){
        skull.y+=H*(restPose.turn-.967*restPose.dip)
        const d=temp.subVectors(skull,rib).length()
        if(d>neckReach*1.12)skull.copy(temp.setLength(neckReach*1.12)).add(rib)
        gaze-=restPose.dip*1.67
        if(recline&&restPose.cover){
          const q=restPose.cover
          const reach=sqrt(max(0,neckReach**2-(skull.z-rib.z)**2))
          const height=interpolate(H*1.155+head.y,bed.chin+H*cushion,restPose.lower)+H*restPose.lift
          const y=-greater(-.956*reach,-greater(height-rib.y-h,-.693*reach,.086*H),.094*H)
          skull.y=interpolate(skull.y,rib.y+y,q)
          skull.x=interpolate(skull.x,rib.x+sqrt(max(0,reach**2-y*y)),q)
          gaze=interpolate(gaze,-.173-.183*restPose.lower+.611*restPose.lift,q)
        }
      }
      delta(4,head,skull,listening?tiltHead:.068*search*interest*(1-nap)*(1-diveMix)+.064*nap,look,
        listening?gaze-.034*sin(time*2.7+phase)+.083*Math.abs(follow):gaze)
      if(diveMix&&f>.786){
        // The film ends in soft snow. On firm terrain keep the nose at
        // the surface and flex the neck through the remaining impact.
        temp2.copy(nose).applyMatrix4(skin[4]).sub(skull)
        const engage=smooth(.874,1.039,f)*diveMix
        const reach=sqrt(max(0,neckReach**2-(skull.z-rib.z)**2))
        const initial=skull.x
        const dy=skull.y-rib.y
        for(let i=0;i<2;i++){
          const sx=skull.x+temp2.x,sz=skull.z+temp2.z
          ground.point(x+c*sx-s*sz,z+s*sx+c*sz,time,world)
          const floor=world.sub(pose.position).dot(pose.up)
          const fall=floor+H*.102-rib.y-temp2.y
          const height=greater(dy,fall,.041*H)
          const y=clamp(interpolate(height,fall,engage),-.986*reach,.826*reach)
          skull.y=interpolate(rib.y+dy,rib.y+y,diveMix)
          skull.x=interpolate(initial,rib.x+sqrt(max(0,reach**2-y*y)),engage)
        }
        delta(4,head,skull,.068*search*interest*(1-diveMix),look,gaze)
      }else if(wildForage){
        // Fit the projected paw-to-nose distance with a constant neck
        // radius. A ledge in the raccoon clip hides both forefeet.
        // Query the actual ground in front of this animal at that point.
        temp2.copy(nose).applyMatrix4(skin[4]).sub(skull)
        const height=H*(fox?.082+.841*wildTrack.level:bear?.082+.347*wildTrack.level:.111+.793*wildTrack.level)
        const neckSpan=sqrt(max(0,neckReach**2-(skull.z-rib.z)**2))
        const dy=skull.y-rib.y,startX=skull.x
        for(let i=0;i<2;i++){
          const sx=skull.x+temp2.x,sz=skull.z+temp2.z
          ground.point(x+c*sx-s*sz,z+s*sx+c*sz,time,world)
          const floor=world.sub(pose.position).dot(pose.up)
          const drop=clamp(height+floor-rib.y-temp2.y,-.812*neckSpan,.72*neckSpan)
          const y=interpolate(dy,drop,wildForage)
          skull.y=rib.y+y
          skull.x=interpolate(startX,rib.x+sqrt(max(0,neckSpan**2-y*y)),smooth(0,.35,wildForage))
        }
        delta(4,head,skull,.068*search*interest*(1-wildForage),look,gaze)
      }else if(approach||sniff>0){
        // Intersect the calibrated muzzle line with the neck sphere. Even
        // a low approach needs the eyes on the quarry, not on the ground.
        temp2.copy(nose).applyMatrix4(skin[4]).sub(skull)
        const grade=herding?.001*readTrack(colliePressure,herdPhase,1):
          approach?.00054*readTrack(catStalk,prowlPhase,1)+.14*dip:0
        const reach=neckReach*neckReach-(skull.z-rib.z)**2
        const dy=approach?-grade*temp2.x-temp2.y:
          interpolate(skull.y-rib.y,H*scentHeight-h-rib.y-temp2.y,sniff)
        const span=1+grade*grade
        const dx=(grade*dy+sqrt(max(0,span*reach-dy*dy)))/span
        const blend=approach?1:smooth(0,.271,sniff)
        skull.x=interpolate(skull.x,rib.x+dx,blend)
        skull.y=interpolate(skull.y,rib.y+dy-grade*dx,blend)
        delta(4,head,skull,.068*search*interest,look,gaze)
      }
    }
    const neckYaw=listening?.24*follow+.12*look:look*.48
    const neckAngle=Math.atan2(skull.y-rib.y,skull.x-rib.x)-Math.atan2(head.y-chest.y,head.x-chest.x)
    scruff.copy(rib).lerp(skull,0.428)
    scruff.y-=0.003*scale
    if(feline&&(!nap||recline)){
      // Distribute motion across the same material point on the ribs and
      // skull. The chin can turn without dragging a strip of chest sideways.
      temp.copy(neck).applyMatrix4(skin[2])
      temp2.copy(neck).applyMatrix4(skin[4])
      scruff.lerp(temp.lerp(temp2,.43),washing?.24:.5)
    }
    delta(3,neck,scruff,tiltHead*.27,neckYaw,neckAngle*(feline&&(!nap||recline)?.53:.68))
    const blink=max(smooth(.39,.944,chin),washing?.608+.334*max(cheek,wash):.54*wash,bell(0.1,0.267,mod(time+phase+1.54,4.173)),bell(2.1,2.27,mod(time+phase,7.621)))
    for(let i=0;i<2;i++) {
      const side=i*2-1
      const twitch=bell(0,0.263,mod(time+1.37*i+phase,3.892))
      const pull=stalk*0.25+airborne*0.34+nap*0.24+barkPulse*.31
      const turn=swivel*(swivel*side<0?.29:.085)
      const swing=drop?weight*(.079+.107*run)*sin(beat-.64+side*.31):0
      const folded=drop||short
      delta(5+i,ears[i],ears[i],-side*(folded?-.032+.118*twitch+.104*pull:.041+.23*twitch+pull),-.41*look+side*.13*twitch+turn,
        (listening?.033:.092)*sin(1.4*time+i)+swing+(folded?.39:1)*pull-.34*Math.abs(turn)).premultiply(skin[4])
      // Retract the glint into the eyelids, especially on the last
      // frames of a blink seen at grazing incidence.
      temp.copy(eyes[i])
      temp.y-=.000794*scale*blink
      temp.x-=.000776*scale*blink
      temp.z-=side*.000438*scale*blink
      delta(7+i,eyes[i],temp,0,0,0,size.set(1,1-.981*blink,1)).premultiply(skin[4])
    }
    delta(9,jaw,jaw,0,0,-.16*wash-(feline?.07:.147)*run-.106*(frame.bite??0)-.268*pant-.422*barkPulse).premultiply(skin[4])
    if(tongue){
      if(washing&&wash>0){
        // Locate the contact on the actual moving wrist. Do not copy the
        // projected chin's depth into a long-haired cat or a smaller kitten.
        target.copy(armC).lerp(armD,.32-.25*sweep)
        target.y+=.047*H
        temp.copy(tongue).applyMatrix4(skin[9])
        target.sub(temp).clampLength(0,.129*H).multiplyScalar(smooth(.04,.77,wash)).add(temp)
        axis.copy(target).sub(temp)
        skin[38].copy(skin[9])
        skin[38].elements[12]+=axis.x
        skin[38].elements[13]+=axis.y
        skin[38].elements[14]+=axis.z
      }else if(pant){
        const lag=.001*readTrack(pantBreath,pantPhase,2,true)
        target.copy(tongue)
        const length=nose.x-head.x
        target.x+=.185*length
        target.y-=length*(.223+lag)
        delta(38,tongue,target,0,0,-.958+lag*2).premultiply(skin[9])
      }else skin[38].copy(skin[9])
    }
    // The tail is an eight-link chain. Each tangent is evaluated at a
    // delayed phase. Maintain length and lift the tip clear of the ground.
    hinge.copy(tail)
    const tailBase=leap?.001*readTrack(hurdle.back,spinal,5):0
    const tailTip=leap?.001*readTrack(hurdle.back,spinal,6):0
    tip.copy(hinge).applyMatrix4(skin[0])
    const tailHeight=tip.y+h
    for(let i=0;i<8;i++) {
      const u=(i+0.5)/8
      const quiet=canine||bandit||bear?
        (short?-.04:terrier?.551:lab?-.18:puppy?.19:fox?-.54:key==='shepherd-dog'?-.518:dog?-.633:bear?-.742:-.872)
          +(key==='shepherd-dog'?.241*u+.864*u*u:.346*u)+.076*cos(time*2.761-u*2.87):
        key==='lynx'?-.64+.157*sin(time*1.72):
        persian?-.631+.153*u+.118*sin(1.186*time-u*2.091+phase):
        forest?-.534+.334*u+.217*sin(1.123*time-2.821*u+phase):
        (siam?.336:kitten?.289:-.17)+1.12*u+.57*sin(1.13*time-u*3.04+phase)
      const carry=feline&&trotting?interpolate(quiet,-.76+.199*u+.057*sin(beat-2.27*u),weight*.81):quiet
      const trail=interpolate(carry,-.16-.18*cos(Math.PI*u)+run*(.214*sin(beat-2.1*u)+.133*u),max(stalk,run,.877*crouch))
      // The traced tail base overtakes the pelvis during the descent.
      // Its tip follows with a lag instead of rotating as a single rod.
      const lag=smooth(-.21,1,f-.37*u)
      const spring=!feline?.31+.37*sin(f*Math.PI-u*2.26):
        .821+1.244*lag-.618*u+.281*sin(f*3.56-3.49*u)
      const follow=smooth(-.147+.045*u,.048+.064*u,jumpTime)*
        (1-smooth(travel-.053+.062*u,travel+.172+.072*u,jumpTime))
      let pitch=interpolate(trail,spring,follow*(feline?1:.76))
      if(pounce){
        const rootPitch=.001*readTrack(pounceTrack,clamp(launch-.25*u),6)
        const tailLift=kitten?.63*bell(.21,1.585,f-.17*u):0
        pitch=interpolate(pitch,rootPitch+tailLift+.171*u,pounce)
      }
      if(rac){
        const lag=unit-.184*u
        const tilt=running?-.26+.191*sin(TAU*lag+.962):-.818+.178*u+.051*cos(2*TAU*lag)
        pitch=interpolate(pitch,tilt,weight)
      }
      if(diveMix)pitch=interpolate(pitch,interpolate(dive.brush,dive.tip,smooth(.152,.874,u)),diveMix)
      if(leap)pitch=interpolate(pitch,interpolate(tailBase,tailTip,smooth(.178,.812,u)),leap)
      if(cross){
        const at=clamp((44+65*f)/143)
        const base=readTrack(gapLeap.tail,at,0),tip=readTrack(gapLeap.tail,at,1)
        pitch=interpolate(pitch,.001*interpolate(base,tip,smooth(.168,.951,u)),cross)
      }
      pitch=interpolate(pitch,-.657+.713*u,tailRest)
      const wave=(persian?.117:feline?.239:.157)*sin(2.62*time-3.8*u+phase)+.12*weight*sin(beat-3.5*u)+
        (short&&!gait&&mode!=='jump'?(1-rest)*(.00074+.00062*u)*readTrack(tailWag,mod(time*1.63-.193*u+phase/TAU,1),0,true):
         dog?(.141+.513*pant)*sin(10.47*time-u*1.93+phase):0)
      const yaw=wave*(1-.724*leap)*(1-.871*tailRest)+tailRest*(.12+(canid?2.176:2.724)*smooth(-.043,.927,u))
        +(persian?.119:forest?.259:feline?.47:.193)*u*u*sin(time*4.43-u*2.75)*(1-tailRest*.854)
      const clearance=anchors.brush?anchors.brush*(short?1.12:persian||forest?1.537:feline?1.158:berner?1.53:1.284):scale*(fox?.049:.018)
      if(tailRest&&bed){
        // Lay the brush down progressively. A fixed angular curl can
        // leave a short canine tail suspended alongside the haunch.
        const lower=tailHeight-clearance
        const reach=clamp(2.195*lower/(8*link),.524,1)
        const height=clearance+lower*(1-smooth(-.212,reach,(i+1)/8))
        const drop=Math.asin(clamp((height-h-tip.y)/link,-.921,.48))
        pitch=interpolate(pitch,drop,tailRest*.87)
      }
      pitch=max(pitch,Math.asin(clamp((clearance-h-tip.y)/link,-1,1)))
      target.set(-cos(yaw)*cos(pitch),sin(pitch),sin(yaw)*cos(pitch)).multiplyScalar(link).add(tip)
      temp.copy(hinge)
      temp.x-=link
      segment(10+i,hinge,temp,tip,target)
      tip.copy(target)
      hinge.copy(temp)
    }

    for(let i=0;i<4;i++) {
      const [a,b,c0,d]=legs[i],fore=i<2,side=i%2?1:-1,id=18+i*4
      A.copy(a).applyMatrix4(skin[fore?2:0])
      const pad=paws[i],sole=d.y-model.foot
      const pivot=!!rac||!!ursine&&fore
      const paw=fore&&recline?restPose.paw[i]:0
      const reachArc=paw?restPose.arc[i]*smooth(0,.026,paw)*smooth(1,.974,paw):0
      pad.up.copy(pose.up)
      toeHeading.copy(pose.forward)
      let roll=0,flex=0,planted=true,carpus=0,arc=0,limbPhase=0
      const ref=strideFit?.limbs[i]
      let loadPhase=0,free=0
      const strideX=d.x+(fore?(feline?.017:.002):(key==='shepherd-dog'?-.064:canine?-.026:stepping?0:.012))*H*weight
        +(fore?.476:-.524)*spacing
        +(rac?(fore?running?-.14:-.09:running?.098:.048)*weight*H:0)
        +(ursine?(fore?running?-.414:trotting?-.371:-.318:-.061)*weight*H:0)
      const strideZ=d.z*(1-(fore?(fox?.343:canine?.241:kitten?.207:.179):fox?.052:canine?.061:kitten?-.073:.082)*weight)
        +(ref&&trotting?(fore?-side:side)*(catJog?.035:.022)*weight*H:0)
        // A galloping cat lands with its hind prints outside the forefeet.
        +(running&&feline?side*(fore?-.023:.126)*weight*H:0)
        +(rac?side*(fore?-.056:running?.094:.027)*weight*H:0)
        +(ursine?side*(fore?.097:.051)*weight*H:0)
      if(gait&&weight>0) {
        const duty=timing?timing.duty[i]:(stepping?fore?.526:.541:gait[fore?2:3])+(running?(feline?0:.025):
          persian?.027:kitten?.016:siam?-.011:0)
        // A kitten starts with the hind paws further out and a more
        // lateral sequence. Adult cats track closer to the front prints.
        const lead=timing?-timing.land[i]:running?-track.land[i]:(i%2?.5:0)+(fore?0:hindLead)
        const u=limbPhase=mod(cycleAt+lead,1)
        const t=time+(duty*.5-u)*period
        support(t,strideX,strideZ,world,pad.up,toeHeading,path?.stance?.(i,u,duty,t))
        planted=u<=duty
        if(ursine||rac){
          loadPhase=min(1,u/duty)
          free=planted?0:(u-duty)/(1-duty)
        }
        let lift=0
        if(!planted) {
          const s=(u-duty)/(1-duty),swingTrack=rac?fore?rac.hand:rac.heel:ref?ref.swing:fore?track.front:stepping?catHindStep:track.hind
          const swing=ursine?bearSwing(fore,s,0):(rac||ref)?.001*readTrack(swingTrack,s,0):readTrack(swingTrack,s,0)+(running?
            (fore?.045*bell(.38,1,s):-.146*bell(-.021,.597,s)*smooth(0,.113,s))*trackPower:0)
          support(t+period,strideX,strideZ,target,contactNormal,nextHeading)
          pad.up.lerp(contactNormal,swing).normalize()
          toeHeading.lerp(nextHeading,swing)
          world.lerp(target,swing)
          const wave=sin(s*Math.PI)
          const amount=weight*(stalk?.618:1)
          flex=wave*wave*weight
          arc=smooth(0,.224,s)*(1-smooth(.763,1,s))*weight
          // The roll raises the ankle above the toe. Keep the remaining
          // measured clearance independent of pad length on a wide paw.
          if(ursine){
            lift=H*amount*ursine.gain*max(0,bearSwing(fore,s,1))
            if(!fore){
              roll=-.48*amount*bell(0,.84,s)
              carpus=-.267-.676*wave
            }
          }else if(rac){
            lift=H*amount*rac.lift*max(0,.001*readTrack(swingTrack,s,1))
            carpus=.001*readTrack(swingTrack,s,2)
          }else if(ref){
            const soft=smooth(0,catJog?.254:.177,s)*(1-smooth(.794,1,s))
            const load=amount*trackPower
            roll=clamp(.001*readTrack(swingTrack,s,2),-2.57,.431)*soft*amount*rollScale*(fore?.579:.48)
            lift=H*load*max(0,.001*readTrack(swingTrack,s,1))
          }else{
            roll=readTrack(swingTrack,s,2)*rollScale*amount*(running?(fore?.754:.704):trotting?.663:.609)
            if(!fore&&running)roll*=.461+.539*smooth(.116,.431,s)
            if(stepping&&!fore)roll=readTrack(swingTrack,s,2)*amount*rollScale
            carpus=stepping&&!fore?0:readTrack(swingTrack,s,3)
            if(!fore&&running){
              // A low hock trails the stifle, then folds towards the pad
              // under the abdomen. Keep the ankle behind the knee.
              carpus+=(feline?.368:.484)*bell(-.041,.416,s)
                -(feline?.284:.723)*bell(.315,.948,s)
            }
            if(stepping&&!fore){
              // The reconstructed curve measures total ankle elevation.
              const rollHeight=max(0,sole*(cos(roll)-1)-toeLength[i]*sin(roll))
              lift=max(0,readTrack(swingTrack,s,1)*H*amount-rollHeight)
            }else lift=max(0,readTrack(swingTrack,s,1))*H*amount*(running?(fore?persian?.561:.732:.523):trotting?(fore?.814:.584):fore?.805:.516)
          }
        }
        if(rac){
          // Spread a small heel rise over the end of stance. Keep
          // the digits fixed until the paw is free of the terrain.
          const hold=smooth(fore?.718:.553,1,loadPhase)*(1-smooth(.032,.657,free))
          roll=-weight*((fore?.396:.49)*hold+(fore?.137:.226)*flex)
        }
        if(ursine&&fore){
          // The hand turns inward before taking weight. Hold that yaw
          // throughout stance, even on a changing heading.
          const yaw=ursine.fore[10][5]*.000578*(1-.64*flex)
          toeHeading.applyAxisAngle(pad.up,side*weight*yaw)
          roll=weight*bearRoll(ursine.fore,loadPhase,free)
        }
        local(D,world)
        D.y+=sole+lift+(pivot?0:max(0,sole*(cos(roll)-1)-toeLength[i]*sin(roll)))
        if(!planted)D.z=interpolate(D.z,d.z+side*flex*H*((ref||feline)&&(trotting||running)?fore?-.01:.133:fore?.039:.078),arc)
        if((ref||feline||rac)&&!fore&&!planted&&(trotting||running)){
          // Passing feet share most of their silhouette in the side
          // view. Put only the free hind pad outside the front print.
          // Ease out before touchdown so the held station is unchanged.
          local(temp2,paws[i-2].position)
          const across=side*(D.z-temp2.z)
          const gap=clamp((bandit?.224:feline&&running?.233:.19)*H-across,0,feline||bandit?.219*H:.17*H)
          const near=smooth(.52,.189,Math.abs(D.x-temp2.x)/H)*
            smooth(.392,.118,Math.abs(D.y-sole-temp2.y)/H)
          const u=(limbPhase-duty)/(1-duty)
          D.z+=side*gap*near*weight*smooth(0,.2,u)*(1-smooth(.813,1,u))
        }
      } else if(jumping) {
        const leave=mousing?travel*(fore?-2.793+.088*side:-.112+.112*side)/11.7:spanning?travel*gapLeap.leave[i]:vault?travel*hurdle.leave[i]/36:fore?-.159-.015*side:0
        const touch=mousing?travel*(fore?11.907+.134*side:17.137+.392*side)/11.7:spanning?travel*gapLeap.touch[i]:vault?travel*hurdle.touch[i]/36:travel+(fore?striking?.014*(1+side):.009*side:.105+.012*side)
        const base=time-jumpTime-takeoff
        const before=mousing?smooth(leave,leave+travel*(fore?.173:.145),jumpTime):
          spanning?smooth(leave,leave+travel*(fore?.284:.216),jumpTime):
          vault?smooth(hurdle.leave[i],hurdle.leave[i]+(fore?8:7),tick):smooth(leave,leave+.14,jumpTime)
        const after=mousing?smooth(touch-travel*(fore?.119:.341),touch,jumpTime):
          spanning?smooth(touch-travel*(fore?.226:.418),touch,jumpTime):
          vault?smooth(hurdle.touch[i]-(fore?7:13),hurdle.touch[i],tick):smooth(touch-(striking&&fore?.104:.134),touch,jumpTime)
        const extend=smooth(-0.025,travel*0.78,jumpTime)
        const heel=d.x
        const held=jumpTime<=leave+1e-9
        planted=held||jumpTime>=touch-1e-9
        if(planted) {
          if(held)support(base+.45,heel,d.z,world,pad.up,toeHeading)
          else {
            // Turn in a sequence of planted diagonal pairs with distinct
            // heel lifts. The last station is also the next jump's first.
            const turn=clamp((time-base-2.07)/(cycle-2.15),0,1)*3
            const step=min(2,Math.floor(turn))
            const lag=i===1||i===2?0.44:0.018
            const u=clamp((turn-step-lag)/0.532)
            const a=base+2.07+step*(cycle-2.15)/3
            support(a,heel,d.z,world,pad.up,toeHeading)
            support(a+(cycle-2.15)/3,heel,d.z,target,contactNormal,nextHeading)
            const weight=smooth(0,1,u)
            world.lerp(target,weight)
            pad.up.lerp(contactNormal,weight).normalize()
            toeHeading.lerp(nextHeading,weight)
            world.addScaledVector(pose.up,0.023*scale*bell(0,1,u))
            roll=-0.26*bell(0,0.7,u)
            planted=u===0||u===1
          }
          local(D,world)
          D.y+=sole
        } else {
          support(base+.45,heel,d.z,world,pad.up,toeHeading)
          local(D,world)
          D.y+=sole
          const launchFloor=D.y
          let clearance=0
          const tuck=bell(0.59,1.34,f)
          if(mousing){
            arc=before*(1-after)
            const paired=fore?smooth(.085,.669,f):0
            carpus=fore?dive.frontTilt-.168*paired:dive.backTilt
            target.copy(fore?rib:hip)
            target.x+=H*((fore?dive.frontX-.222*paired-.093*bell(.798,1.101,f):dive.backX)+side*.023)
            target.y-=H*(fore?dive.frontDown+.163*paired:dive.backDown)
            target.z=d.z+side*H*(fore?.035+.084*paired+.036*bell(.808,1.124,f):.051)
          }else if(vault){
            // Preserve a separate humerus, radius and carpus direction (or
            // thigh, shank and hock) even when the paw crosses the elbow.
            // Recompose with this rig's lengths, then solve the actual print.
            const rows=fore?hurdle.front:hurdle.rear
            const u=clamp(fore?(tick+18)/54:(tick+3)/51)
            const lane=i%2*3
            const upper=.001*readTrack(rows,u,lane),lower=.001*readTrack(rows,u,lane+1)
            carpus=-.001*readTrack(rows,u,lane+2)
            const gap=.001*readTrack(rows,u,6)
            const ab=a.distanceTo(b),bc=b.distanceTo(c0),cd=c0.distanceTo(d)
            target.copy(A)
            target.x+=ab*sin(upper)+bc*sin(lower)-cd*sin(carpus)
            target.y-=ab*cos(upper)+bc*cos(lower)+cd*cos(carpus)
            target.z=interpolate(d.z,side*H*gap,fore?.496:.619)
            // The hound's radius and tibia are much longer relative to the
            // proximal bones than those of the shorter-legged variants.
            // Retain pad reach and height as well as the segment directions.
            const slot=i%2?9:7
            const length=.001*readTrack(rows,u,slot)
            const above=.001*readTrack(rows,u,slot+1)
            target.x=interpolate(target.x,(fore?rib:hip).x+H*length,fore?.669:.856)
            clearance=H*max(0,above-.021)+(rise-.8175*H*max(0,f*(1-f)))

            arc=before*(1-after)
          }else if(spanning){
            const lane=fore?4:7
            const length=a.distanceTo(b)+b.distanceTo(c0)+c0.distanceTo(d)
            const x=.001*readTrack(gapLeap.body,stretch,lane)
            const y=.001*readTrack(gapLeap.body,stretch,lane+1)
            carpus=.001*readTrack(gapLeap.body,stretch,lane+2)
            arc=before*(1-after)
            target.copy(A)
            const open=fore?bell(-.476,1.189,f):0
            target.x+=length*(x*(1+.133*open)+side*.036)
            // Keep the moving wrist outside the long hair under the chin.
            const guard=fore?(persian?.182:forest?.105:0)*bell(-.759,.036,f)
              +(persian&&kitten?.065:0)*open:0
            target.y-=length*(y+(fore?.044:.019)+guard)
            target.z=interpolate(d.z,side*H*(fore?.091:.155),.619)
          }else if(fore&&striking){
            // In the side view the two wrists converge at full reach and
            // split again on landing. A frontal kitten view supplies the
            // lateral spread. Approach the planted point only at the end.
            const gap=.001*readTrack(pounceTrack,launch,3)
            const x=.001*readTrack(pounceTrack,launch,1)-side*.357*gap
            const y=.001*readTrack(pounceTrack,launch,2)
            target.set(1.766*x*H,-(.153+.916*y)*H,side*H*.073*bell(.14,1.235,f)).add(A)
          }else target.set((fore?.051+.096*extend:-.163+.132*tuck)*scale,
            (fore?-.076-.064*extend:-.139+.082*extend-.041*tuck)*scale,0).add(A)
          D.lerp(target,before)
          support(base+2.07,heel,d.z,world,contactNormal,nextHeading)
          pad.up.lerp(contactNormal,smooth(0,1,f)).normalize()
          toeHeading.lerp(nextHeading,smooth(0,1,f))
          local(temp2,world)
          temp2.y+=sole
          if(!spanning&&!vault&&!mousing&&fore&&after>0){
            // A ground target is stationary only from contact onwards.
            // Retain the remaining body travel until the wrist opens.
            route(time+touch-jumpTime,then)
            const lead=(then.x-here.x)*c+(then.y-here.y)*s
            temp2.x-=lead*(1-smooth(touch-.037,touch,jumpTime))
          }
          D.lerp(temp2,after)
          if(!vault&&!spanning&&!mousing)D.y+=.019*scale*(bell(0,1,before)+bell(0,1,after))
          D.y=max(D.y,interpolate(launchFloor,temp2.y,smooth(0,1,f)))
          flex=before*(1-after)
          roll=flex*(fore?-0.7+0.43*extend:-1.84+0.86*tuck)
          if(mousing){
            roll=flex*(fore?-.649-.824*carpus:-1.958-.947*carpus)
            const floor=interpolate(launchFloor,temp2.y,smooth(0,1,f))
            const toes=max(0,sole*(cos(roll)-1)-toeLength[i]*sin(roll))
            D.y=greater(D.y,floor+toes+(fore?.016:.081)*H*flex,(fore?.012:.034)*H*flex)
          }
          if(fore&&striking)roll=flex*(-.307+.231*bell(.087,1.18,f))
          if(spanning){
            roll=flex*(fore?-.768-.82*carpus:-1.067-.62*carpus)
            const height=interpolate(launchFloor,temp2.y,smooth(0,1,f))
            const lifting=max(0,sole*(cos(roll)-1)-toeLength[i]*sin(roll))
            D.y=max(D.y,height+lifting+H*.047*flex)
          }
          if(vault){
            const curl=smooth(0,fore?7:11,tick-hurdle.leave[i])*(1-after)
            roll=curl*(fore?-.496-.557*carpus:-1.491-.628*carpus)
            const height=interpolate(launchFloor,temp2.y,smooth(0,1,f))
            const release=smooth(0,3.75,tick-hurdle.leave[i])*smooth(0,5.15,hurdle.touch[i]-tick)
            const tuck=max(0,sole*(cos(roll)-1)-toeLength[i]*sin(roll))
            const lift=release*max(.027*H,clearance)
            D.y=interpolate(height+lift+(fore?.297:.765)*tuck,D.y,flex*(fore?.613:.352))
            // The ruff occupies more of the folded wrist's arc on these builds.
            if(fore)D.y-=H*arc*(bandit?.263:berner?.206:.137)*bell(-17,21,tick)
          }
        }
      } else {
        const step=restPose?.feet[i]??rest
        const seat=restPose?.print[i]??sit
        const bedX=fore&&bed?bed.reach:d.x+(fore?bear?.091:.049:bear?.084:.043)*scale
        const restingX=interpolate(recline?fore?d.x+.077*H:bedX+.133*H:bedX,fore?seatFore:seatHind,seat)
        let px=interpolate(d.x,restingX,step)
        if(paw)px=interpolate(px,a.x+.108*H+(persian?.919:forest?.954:.979)*(a.distanceTo(b)+b.distanceTo(c0)+c0.distanceTo(d)),paw)
        const pz=d.z*(1+interpolate(recline&&fore?.163:.481,fore?.027:.115,seat)*step)+side*H*(.071*paw+.116*reachArc-.052*smooth(.464,1,paw))
        support(time,px,pz,world,pad.up,toeHeading)
        if(recline&&fore)toeHeading.applyAxisAngle(pad.up,side*(.732*(1-paw)-.103*paw)*(1-seat)*step)
        if(paw&&paw<1){
          planted=false
          world.addScaledVector(pose.up,.094*H*reachArc)
          roll=.379*reachArc
        }
        const motion=seat>0&&seat<1?seat:step
        if(restPose&&motion>0&&motion<1){
          const arc=4*motion*(1-motion)
          world.addScaledVector(pose.up,H*(fore?.091:.116)*arc*(seat>0&&seat<1?.481:1))
          roll=-(fore?.211:.14)*arc
          planted=false
        }
        local(D,world)
        D.y+=sole
        if(rear>0&&fore){
          target.set(.044,-.138,.014*side).multiplyScalar(scale).add(A)
          D.lerp(target,rear)
          roll=-.624*rear
          flex=.329*rear
          planted=false
        }else if(washing&&i===1) {
          D.copy(armD)
          roll=-.176-.207*cheek-.051*wash
          toeHeading.copy(pose.forward).addScaledVector(pose.across,-.369).normalize()
          planted=false
        }else if(groom&&i===1) {
          D.copy(nose)
          D.x-=.012*scale;D.y-=.013*scale;D.z=.014*scale
          D.applyMatrix4(skin[4])
          D.y-=scale*(0.012+0.014*(1-wash))
          roll=0.42+0.21*wash
          planted=false
        }
      }
      if(!planted&&jumping){
        const y=ground.point(here.x,here.y,time,temp).sub(pose.position).dot(pose.up)
        D.y=max(D.y,y+sole+max(0,sole*(cos(roll)-1)-toeLength[i]*sin(roll)))
      }
      // Keep the whole paw facing its planted heading, even when the spine
      // is travelling round a bend. Rotate around the ankle on release.
      offset(pad.position,pose,D.x,D.y-sole,D.z)
      contactNormal.set(pad.up.dot(pose.forward),pad.up.dot(pose.up),pad.up.dot(pose.across))
      if(toeHeading.lengthSq()<1e-8)toeHeading.copy(pose.forward)
      foreAxis.set(toeHeading.dot(pose.forward),toeHeading.dot(pose.up),toeHeading.dot(pose.across))
        .projectOnPlane(contactNormal).normalize()
      sideAxis.crossVectors(foreAxis,contactNormal)
      D.y-=sole
      D.addScaledVector(contactNormal,sole)
      target.copy(foreAxis).multiplyScalar(cos(roll)).addScaledVector(contactNormal,sin(roll))
      heel.copy(contactNormal).multiplyScalar(cos(roll)).addScaledVector(foreAxis,-sin(roll))
      if(pivot&&roll){
        // Rotate about the grounded toe. Both components are in the
        // footprint basis, so a change of incline cannot drag the claw.
        D.addScaledVector(foreAxis,toeLength[i]).addScaledVector(target,-toeLength[i])
        D.addScaledVector(heel,sole).addScaledVector(contactNormal,-sole)
        temp.copy(D).addScaledVector(heel,-sole)
        offset(pad.position,pose,temp.x,temp.y,temp.z)
      }
      const transform=skin[id+3].makeBasis(target,heel,sideAxis)
      axis.copy(d).applyMatrix4(transform)
      transform.setPosition(axis.subVectors(D,axis))
      // The scapula slides on the rib cage while the pad travels. The
      // socket and the elbow do not rotate around the same point.
      const excursion=D.x-A.x
      if(ursine&&fore)A.x+=.024*H*weight
      else if(ref&&fore) {
        const slide=H*.001*readTrack(ref.joints,limbPhase,2,true)
        A.x+=interpolate(clamp(excursion,-.158*scale,.158*scale)*.337,slide,drive*.891)
      }else A.x+=clamp(excursion,-.158*scale,.158*scale)*(fore?striking?.276:.337:catJog?.261:.137)*(1-.913*rest)*(1-(fore?.723:.836)*arc)
      A.y+=H*(fore?.052:.018)*flex*trackPower
      if(paw){A.y+=.038*H*reachArc;A.x+=.028*H*paw}
      if(nap&&fore&&!bed)A.y+=H*(short?.041:bear?(anchors.restElbow??.009):bandit?.048:canine?.018:.074)*nap
      if(nap&&!fore)A.y+=H*nap*(siam?kitten?.048:.094:fox?.073:0)
      if(sit&&fore)A.y+=H*(short?.042:bear?.019:bandit?.065:canine?.077:.111)*sit
      if(restPose&&fore)A.y+=H*.095*(rest-restPose.elbows[i])
      const shin=c0.distanceTo(d)
      let tilt=(fore?-.283:-.449)-flex*(fore?.348:.267)+
        clamp(-excursion/scale*(fore?4.6:3.37),-.64,1.02)-nap*.861
      if(fore&&sit&&!groom)tilt=interpolate(tilt,-.131,sit)
      if(!fore&&(rest||restPose))tilt=interpolate(tilt,-1.271-.219*sit,restPose?.hock??rest)
      if(fore&&bed&&nap){
        if(recline){
          // Solve the folded wrist from elbow height. Using the same
          // angle for every chest lifts the elbow above a Siamese shoulder.
          const tuck=smooth(.324,.939,min(nap,restPose.rib))
          const upper=a.distanceTo(b),forearm=b.distanceTo(c0)
          const drop=-greater(-.876*upper,H*(persian?.166:.127)-A.y-h,.096*H)
          const dx=A.x-D.x-sqrt(max(0,upper**2-drop**2))
          const dy=A.y-D.y-drop
          const d2=dx*dx+dy*dy
          const alpha=Math.acos(clamp((d2+shin**2-forearm**2)/(2*shin*sqrt(max(d2,1e-10))),-.96,.98))
          const folded=clamp(Math.atan2(dx,dy)+alpha,-1.421,.826)
          tilt=interpolate(tilt,folded,tuck)
          if(paw)tilt=interpolate(tilt,-1.36,smooth(0,.241,paw))
        }else tilt=interpolate(tilt,bed.angle,nap)
      }
      if(fore&&restPose&&canid)tilt+=.571*(rest-restPose.elbows[i])
      // The centre of a folded hock still needs room for skin and fur.
      // Keep that clearance without raising a planted paw off the floor.
      if((rest||restPose)&&!fore&&anchors.hockRadius){
        const lift=clamp((anchors.hockRadius-sole)/shin,0,.92)
        tilt=max(tilt,-Math.acos(lift))
      }
      if(ref&&drive){
        const distal=.001*readTrack(ref.joints,limbPhase,0,true)
        const proximal=.001*readTrack(ref.joints,limbPhase,1,true)
        const preferred=trackedTilt(a,b,c0,shin,A,D,fore,distal,proximal,feline)
        tilt=interpolate(tilt,preferred,(fore?.924:.933)*drive)
      }else if(arc)tilt=interpolate(tilt,carpus,vault||mousing||spanning?arc:arc*(fore?.851:.891)*trackPower)
      if(rac&&!fore){
        // A low heel rolls off behind the hip before swinging forward.
        const level=running?-.873:-1.043
        tilt=interpolate(tilt,level+.421*smooth(.464,.979,loadPhase)*(1-smooth(.09,.547,free)),weight*(1-arc))
      }
      if(stepping&&!fore&&weight) {
        const axisBeat=TAU*limbPhase
        const reach=readTrack(catAngles,limbPhase,0,true)*angleUnit
        const ab=readTrack(catAngles,limbPhase,3,true)*angleUnit
        // The socket advances together with its own side of the pelvis.
        // Fine adjustment follows the measured hip rather than the pad.
        const thigh=a.distanceTo(b),axis=2.031+.052*cos(2*axisBeat+.393)-reach
        const slide=H*.06*cos(axisBeat+.333)
        const x=hip.x+a.x-hips.x+slide
        const y=hip.y+a.y-hips.y+.0156*H*cos(axisBeat+.126)
        A.x=interpolate(A.x,x,weight)
        A.y=interpolate(A.y,y,weight)
        A.z+=side*H*weight*(.032*sin(axisBeat+1.079)+.114*(ab-.081))
        const preferred=hindTilt(A,D,thigh,b.distanceTo(c0),shin,limbPhase)
        // Retarget a smaller portion of the hip arc after the effective
        // reach has been set by the ground. Do not prescribe a root path.
        const kneeX=A.x+thigh*sin(axis)
        const kneeY=A.y-thigh*cos(axis)
        target.set(kneeX,kneeY,A.z+side*thigh*sin(ab))
        elbow(b,c0,d,target,D,temp2,true,side,0,false,true)
        const follow=Math.atan2(temp2.x-D.x,temp2.y-D.y)
        tilt=interpolate(tilt,preferred+.191*clamp(follow-preferred,-.26,.26),weight)
      }
      const dz=c0.z-d.z,planar=timing||vault||mousing||spanning?sqrt(max(0,shin*shin-dz*dz)):shin
      C.set(planar*sin(tilt),planar*cos(tilt),dz).add(D)
      const reach=a.distanceTo(b)+b.distanceTo(c0)
      // During compression the scapula glides above the loaded elbow.
      if(fore&&diveMix){
        const pinch=(.391-.027*smooth(.902,1.12,f))*H-A.y+C.y
        A.y+=.5*(pinch+sqrt(pinch*pinch+H*H*.004))*diveMix
      }
      if(fore&&spanning){
        const compression=smooth(.914,1.241,f)*(1-smooth(1.426,1.937,f))
        const pinch=.366*H-A.y+C.y
        A.y+=.5*(pinch+sqrt(pinch*pinch+H*H*.0031))*compression
      }
      if(fore&&!ursine&&(running||vault)){
        // When the carpus comes back under a compact rib cage, allow
        // upward scapular glide before the elbow can fold through itself.
        const pinch=(vault?.075+.26*smooth(22,40,tick):rac?.326:.219)*H-A.y+C.y
        A.y+=.5*(pinch+sqrt(pinch*pinch+H*H*.0031))*(vault?leap:weight)
      }
      if(washing&&i===1) {
        A.copy(armA)
        B.copy(armB)
        C.copy(armC)
      } else if(ursine&&fore&&weight>0){
        bearFore(ursine,i===0,loadPhase,free,weight,legs[i],A,B,C,D)
      } else {
        extend(A,C,D,reach,shin)
        elbow(a,b,c0,A,C,B,fore,side,.51*rest,groom&&i===1,!!gait||vault||mousing||spanning||!fore&&!!(rest||restPose),
          recline&&i===2?.704*restPose.gather:0)
        if(paw&&B.y+h<H*(persian?.209:.169)){
          // Change the bend plane as the elbow opens. The inside of the
          // arm clears the breast before the toes settle on the deck.
          const phase=smooth(0,.154,paw)
          axis.subVectors(C,A).normalize()
          hinge.subVectors(B,A).projectOnPlane(axis)
          const radius=hinge.length()
          temp.copy(B).sub(hinge)
          const y=sqrt(max(1e-8,1-axis.y*axis.y))
          const elbowY=-h+H*(persian?.166:.127)
          const height=clamp((greater(elbowY,B.y,.041*H)-temp.y)/y,-.998*radius,.998*radius)
          target.set(0,1,0).projectOnPlane(axis).normalize()
          sideAxis.crossVectors(axis,target)
          target.multiplyScalar(height).addScaledVector(sideAxis,side*sqrt(max(0,radius*radius-height*height)))
          hinge.lerp(target,phase).setLength(radius)
          B.copy(temp).add(hinge)
        }
      }
      // In projection the near and far paws can merge. Guard against the
      // resulting high-knee solution with a second two-link solve from the
      // thigh to the fixed pad. Preserve the three segment lengths.
      if(gait&&!fore&&B.y>A.y-.317*H){
        const dz=B.z-A.z
        const reach=a.distanceTo(b)
        const drop=min(.59*reach,H*(feline?.181:.216))
        const strength=smooth(.317*H,drop-.074*H,A.y-B.y)
        target.set(sqrt(max(0,reach*reach-dz*dz-drop*drop)),-drop,dz).add(A)
        elbow(b,c0,d,target,D,temp2,true,side,0,false,true)
        if(temp2.y>D.y){
          C.lerp(temp2,strength*smooth(0,.098*H,temp2.y-D.y))
          C.sub(D).setLength(shin).add(D)
          elbow(a,b,c0,A,C,B,false,side,0,false,true)
        }
      }
      if(skin.length>=38) {
        const top=fore?chest:hips
        const root=fore?rib:hip
        const shoulder=axis.subVectors(A,fore?rib:hip).sub(temp.subVectors(a,top))
        shoulder.multiplyScalar(.419).add(root)
        const swing=Math.atan2(B.x-A.x,A.y-B.y)-Math.atan2(b.x-a.x,a.y-b.y)
        delta(34+i,top,shoulder,stepping&&!fore?.684*pelvicRoll:0,fore?-twist:pelvicYaw,.741*slope+(fore&&approach?.166:.36)*swing)
      }
      segment(id,a,b,A,B)
      segment(id+1,b,c0,B,C)
      segment(id+2,c0,d,C,D)
      target.copy(pad.bindToe).applyMatrix4(skin[id+3])
      offset(pad.toe,pose,target.x,target.y,target.z)
      if(bear||key==='raccoon')pad.toeDown=planted
      pad.planted=planted&&!(pivot&&roll)
    }
    return pose
  }
}

return {carnivoreActions,carnivoreGaits,makeCarnivore}
})();
// animaJS/src/meadow-tracks.js
const m_meadow_tracks=(()=>{
const {readTrack}=m_stride_tracks;

// Rabbit eye height and retraction, ear angle and shoulder height at
// 80 ms intervals. Subtract the rump landmark before normalizing the
// three displacements by the observed eye lift. The two pauses survive
// retiming to the kit's shorter body and the giant breed's longer one.
const listen=[
  [    0,   96,    0,    0], [    6,   98,   -3,    0],
  [   66,  104,    2,   10], [  208,  149,   27,   37],
  [  347,  161,   73,   76], [  409,  113,  100,   91],
  [  410,  108,  103,   93], [  421,  118,  109,   99],
  [  493,  116,  139,  131], [  611,  100,  195,  184],
  [  715,   60,  254,  211], [  754,   52,  283,  212],
  [  746,   49,  283,  206], [  743,   42,  283,  207],
  [  749,   36,  289,  218], [  771,   11,  306,  235],
  [  850,  -25,  347,  249], [  943,  -70,  397,  255],
  [ 1001, -101,  427,  250], [ 1013, -105,  435,  242],
  [  983,  -98,  428,  238], [  968,  -99,  423,  236],
  [  964, -101,  422,  236]
]
// Thirteen short grazing bouts aligned to a downward displacement
// of the eye. Use cheek separation as a jaw proxy under the grass.
const nibble=[
  [394,0],[261,235],[127,387],[28,578],[-150,1000],
  [-169,996],[-246,996],[-20,832],[123,809],[272,482]
]
function rabbitLift(t,lane){
  return .001*readTrack(listen,Math.min(1,Math.max(0,t/1.76)),lane)
}
function rabbitBite(phase,lane){
  return .001*readTrack(nibble,phase,lane,true)
}

// A cautious step in the litter. Shoulder-to-rump pitch and span,
// centre height and lead, then nose elevation relative to the shoulders.
// 17 intervals at 29.97 Hz, detrended before closing the cycle.
const trail=[
  [125,-124,-61,63,54],[136,-107,-52,38,78],[127,-85,-30,9,95],
  [117,-56,-4,-16,94],[113,-17,3,-37,99],[112,28,-5,-48,123],
  [101,62,-9,-53,132],[72,87,-3,-54,93],[40,95,10,-50,-16],
  [0,94,17,-37,-120],[-72,81,18,-18,-154],[-171,65,25,5,-136],
  [-240,53,37,20,-116],[-244,36,44,29,-105],[-184,-11,37,38,-85],
  [-76,-79,6,49,-43],[43,-123,-34,61,7]
]
function rabbitStep(q,lane){
  return .001*readTrack(trail,q,lane,true)
}
// Touchdown and release (in the following cycle where necessary).
// One paw reaches again just as the long hind feet come through.
const trailContact=[[.224,.786],[.549,1.235],[.963,1.617],[.998,1.699]]

// European brown hare crossing ploughed soil. Ten strides aligned to
// hind contact. The last three lanes are the projected near/far forepaw
// and rear-pair reach, in thousandths of the filmed shoulder-rump span.
const lope=[
  [  -17, -114,  -22,  -10,   30, -299, -384,  446], [   20,  -96,  -25,   -9,   63, -252, -333,  430],
  [   62,  -63,  -18,   -8,   79, -179, -240,  327], [  100,  -25,  -10,   -1,   75,  -72, -148,  226],
  [  120,   13,   -6,    9,   67,   52,  -34,  183], [  119,   46,   -5,   13,   45,  120,   68,  138],
  [  103,   70,   -4,   15,   11,   78,  121,   85], [   74,   86,    1,   17,  -22,    4,  126,   31],
  [   40,   93,    8,   14,  -52,  -66,   96,  -11], [   -5,   88,   14,    3,  -66, -132,   50,  -41],
  [  -62,   77,   15,   -9,  -66, -198,  -11,  -61], [ -102,   57,   16,  -14,  -52, -270,  -79,  -47],
  [ -124,   26,   16,  -17,  -30, -339, -160,   29], [ -125,  -19,   11,  -18,  -18, -381, -247,  151],
  [  -96,  -69,    1,  -14,  -18, -374, -328,  280], [  -52, -107,  -10,  -10,   -8, -333, -384,  379]
]
function hareLope(q,lane){
  return .001*readTrack(lope,q,lane,true)
}
const lopeContact=[[.332,.794],[.433,.908],[0,.461],[.013,.475]]

// Subset visible throughout the rabbit push, alongside the body.
// Projected spine angle (mrad), back span and hind reach (pixels).
// The far foot is hidden for part of its swing, so only the contact
// portion drives the action. The laboratory ankle fit remains separate.
const spring=[
  [  631,  263,  181], [  586,  268,  179],
  [  523,  281,  175], [  454,  295,  173],
  [  377,  313,  156], [  315,  332,  150],
  [  266,  349,  126], [  237,  368,  112],
  [  198,  373,   89], [  114,  400,   53],
  [   14,  415,   40], [  -75,  440,   22],
  [ -129,  441,   -6], [ -286,  419,  -51],
  [ -385,  378,  -99]
]
function rabbitPush(t,lane){
  return readTrack(spring,t,lane)
}


// The camera follows the brown rat through the pebbles. Remove the
// background motion and linear trend before mapping the remaining
// pitch, centre height, eye travel and back span onto the smaller rigs.
// Angles in mrad, distances relative to visible back length, x 1000.
const ratWalk=[
  [   -5,  -10,    2,  -35], [    4,  -15,  -19,   37],
  [    1,   -6,   12,   62], [    7,    4,   37,   33],
  [    6,    6,  -14,   28], [   -6,    6,  -45,  -14],
  [   -3,   15,   -1,  -63], [  -11,    9,    2,   -3],
  [   12,    1,   24,   -5]
]
function ratStep(phase,lane){
  return readTrack(ratWalk,phase,lane,true)*.001
}

// Guinea pig. Median of seven cycles, chin relative to the nostril,
// followed by the corresponding horizontal excursion in pixels x 100.
const cavy=[
  [1000,-438],[981,-320],[788,-90],[519,141],[450,341],[45,625],
  [0,634],[232,240],[490,-129],[671,-163],[807,-285],[834,-390]
]
function cavyChew(phase,lane){
  return readTrack(cavy,phase,lane,true)*.001
}

// A mouse reaches up against a corn cob. Eye travel relative to one
// kernel, in the 2x working image. Use only the change in posture.
const corn=[
  [    0,    0], [  -27,  -18],
  [  -29,  -22], [  -44,  -24],
  [  -33,  -31], [  -35,  -16],
  [  -29,  -29], [  -30,  -27],
  [  -32,  -28], [  -44,  -17],
  [  -44,  -23], [  -44,  -25],
  [  -43,  -17], [  -44,  -26],
  [  -37,  -30], [  -29,  -34],
  [  -44,  -26]
]
function mouseReach(t,lane){
  const u=Math.min(1,Math.max(0,t/7.68))
  return -.001*readTrack(corn,u,lane)*(1-u**6)
}

// Side projection of two bounds in snow, with repeated playback
// frames removed. Align by toe-off, full reach and forepaw impact.
// Shoulder pitch (mrad), front and rear reach and height. Foreshortened
// legs use the existing sagittal pole and individual segment lengths.
const flight=[
  [  300,  -38, -478, -352, -263], [  137,  108, -447, -594, -421],
  [    2,  279, -433, -785, -524], [  -64,  469, -417, -720, -405],
  [ -159,  566, -365, -590, -334], [ -255,  585, -358, -493, -366],
  [ -316,  573, -353, -521, -394], [ -346,  481, -367, -359, -473],
  [ -382,  398, -412, -119, -568]
]
function rabbitAir(t,lane){
  return .001*readTrack(flight,t,lane)
}

// The guinea pig runs across the enclosure in eight 25 Hz frames.
// Detrend the two dorsal edges against the sloping path before using
// their pitch, mean height and silhouette width as a compression cue.
const cavyRun=[
  [-6,9,81],[-3,9,8],[0,0,-41],[31,-12,-4],[20,-12,-56],[-27,-9,-74],[-28,1,-53],[2,15,32]
]
function cavyStep(phase,lane){
  return .001*readTrack(cavyRun,phase,lane,true)
}

// A mouse leaving food. Vertical positions of the neck and eyes,
// measured relative to the tail base as the first dash begins.
const dart=[
  [2,44],[-19,23],[-13,27],[-36,6],[-35,-11],[3,33],[39,78],[47,86],[46,94]
]
function mouseStart(t,lane){
  const u=Math.min(1,Math.max(0,t/.32))
  // Fade back into the steady gait. Do not replay the departure on
  // every footfall.
  return (dart[0][lane]-readTrack(dart,u,lane))*(1-u**4)/290
}

// Nose-to-eye and nose-to-ear excursions in a hedgehog searching
// the litter. A projected turn, not an estimate of absolute yaw.
const snout=[
  [   98,   76,  173], [  101,   82,  184],
  [  105,   87,  196], [  112,   94,  211],
  [  117,  100,  222], [  120,   99,  227],
  [  121,   98,  229], [  121,   99,  229],
  [  123,   97,  229], [  119,   98,  225],
  [  115,  102,  221], [  114,  103,  221],
  [  102,  119,  208], [   94,  129,  199],
  [   90,  134,  193], [   75,  142,  172],
  [   71,  146,  167], [   70,  145,  165],
  [   69,  146,  163], [   71,  150,  165]
]
function hedgehogSearch(t,lane){
  // Recover during a pause, then look back across the same arc.
  const u=Math.min(1,t/6.84)
  const v=t<6.84?u:Math.max(0,(8-t)/1.16)
  return readTrack(snout,t<6.84?v:v*v*(3-2*v),lane)
}

// Beaver. Crest pitch, exposed profile depth and nose height above
// the lower silhouette, relative to visible head length. Remove the
// pan and the gradual change in perspective. Feet were under water.
const crest=[
  [    0,   -1,    4], [    3,  -21,    0],
  [   33,    8,   22], [   -3,  -19,   -2],
  [   18,    6,   24], [  -24,   -6,   -7],
  [  -23,  -24,  -15], [   11,   -7,    3],
  [  -17,  -25,  -21], [  -16,  -30,  -21],
  [  -10,   -8,   -2], [    2,    4,   11],
  [  -12,  -14,  -11], [   -9,   -4,  -15],
  [   -4,  -10,  -12], [   24,   -3,   -7],
  [   17,   23,    7], [   11,    8,    5],
  [   34,    5,   -2], [  -21,   30,    3],
  [  -18,   14,   -3], [   21,   33,   23],
  [   -3,   35,   16], [  -13,    6,   -1]
]
function swimmingCrest(u,lane){
  return .001*readTrack(crest,u,lane,true)
}

// Red squirrel bounding through snow. Shoulder-to-hip pitch, projected
// separation (pixels), then three successive tangents along the brush.
// Snow hides the feet, so the support solver owns the contacts.
const snow=[
  [   87,   46,  418,   83, -765], [  189,   48,  160,  130, -638],
  [  153,   53, -160, -107, -437], [  -19,   53, -464, -185, -588],
  [ -239,   42, -502, -294, -530], [ -396,   47, -409, -588, -484],
  [ -399,   41, -381, -381, -625], [ -432,   29,  397, -188, -838],
  [ -311,   29,  607, -158, -866], [  -53,   19,  627, -108, -804]
]
function squirrelBound(u,lane){
  return readTrack(snow,u,lane,true)
}

// A head check between two digs. Eye height above snow and projected
// reach from the shoulder. The paws remain hidden by the edge of the snow.
const uncover=[
  [    0,    0], [    0,    0],
  [    0,    0], [    0,    0],
  [   14,   69], [  403,  222],
  [  542,  292], [  569,  278],
  [  528,  292], [  528,  306],
  [  542,  306], [  431,  264],
  [  125,  139], [   42,   69],
  [   28,  111], [   83,  167],
  [  236,  222], [  278,  236],
  [  278,  264], [  292,  236],
  [  292,  250], [  333,  222],
  [   97,   69], [    0,    0]
]
function squirrelLook(t,lane){
  return .001*readTrack(uncover,t,lane)
}

return {rabbitLift,rabbitBite,rabbitStep,trailContact,hareLope,lopeContact,rabbitPush,ratStep,cavyChew,mouseReach,rabbitAir,cavyStep,mouseStart,hedgehogSearch,swimmingCrest,squirrelBound,squirrelLook}
})();
// animaJS/src/woodland.js
const m_woodland=(()=>{
const {Matrix4,Vector2,Vector3}=three;
const {clamp,makeFrame,makeSurface,mod,offset,orient,smooth,TAU}=m_frame;
const {solver,greater}=m_joints;
const {boundMeasures:gaits}=m_wildlife_gaits;
const {hareLope,lopeContact,hedgehogSearch,rabbitAir,rabbitBite,rabbitLift,rabbitPush,rabbitStep,trailContact,squirrelBound,squirrelLook}=m_meadow_tracks;

const hoppers = Object.freeze([
  'brown-hare', 'wild-rabbit', 'red-squirrel', 'leveret', 'rabbit-kit',
  'mountain-hare', 'domestic-rabbit', 'lop-rabbit',
  'german-giant','dwarf-rabbit','domestic-rabbit-kit',
])
const hopperActions = Object.freeze(['bound', 'forage', 'alert', 'run', 'idle'])
const leporidActions=Object.freeze(['bound','walk','forage','alert','run','idle'])
const hedgehogActions = Object.freeze(['walk', 'forage', 'idle', 'curl'])
const {sin,cos,min,max,PI,atan2,round,floor}=Math
const v=p=>new Vector3().fromArray(p)
const bell=(a,b,t)=>sin(PI*clamp((t-a)/(b-a)))**2
const mix=(a,b,t)=>a+(b-a)*t
const absCycle=q=>Math.abs(q-round(q))
// Repeatable draw in [0,1) for the side and strength of each alert cue.
const grain=(n,s)=>{const x=sin(n*127.1+s*311.7)*43758.5453;return x-floor(x)}

// Cubic fit of the metatarsal angle during stance. Hall et al. (2022),
// six animals weighted equally after resampling 49 contact intervals.
// The fitted end slopes also drive the recovery on either side of stance.
const metatarsus=u=>.368+u*(-1.165+u*(5.608-2.658*u))
const rollOff=u=>-1.128*smooth(.278,1.099,u)

function woodlandGaits(key) {
  if (key === 'hedgehog') return hedgehogActions
  if (hoppers.includes(key)) return key==='red-squirrel'?hopperActions:leporidActions
  throw new RangeError('Unknown woodland mammal ' + String(key))
}

function makeWoodland({ model, ground = makeSurface(), phase = 0, path, activity } = {}) {
  const key = model?.key
  if (!Object.hasOwn(gaits, key) || model?.anchors?.legs?.length !== 4 || !Number.isFinite(phase))
    throw new TypeError('Expected a woodland mammal and a finite phase')
  const actions = woodlandGaits(key), hog = key === 'hedgehog', squirrel = key === 'red-squirrel'
  const hare = ['brown-hare', 'leveret', 'mountain-hare'].includes(key)
  const rabbit=!squirrel&&!hog
  const H=-model.foot,nose=v(model.anchors.nose)
  const [boundTime,step,dash,shortStep]=gaits[key]
  const laps=hog?round(16/boundTime):round(16/(.567*(H/.102)**.297))
  const hops=hare?6:boundTime<.51?5:boundTime<.647?4:3
  const sprint=round(16/(.398*(H/.151)**.23))
  let mode,heading,period,angle,cycle,speed,spacing
  let moving,running,walking,loping,locked,time,onTrunk
  const hips = v(model.anchors.hips), chest = v(model.anchors.chest), neck = v(model.anchors.neck)
  const head = v(model.anchors.head), ears = model.anchors.ears.map(v)
  const eyes = model.anchors.eyes.map(v), tail = v(model.anchors.tail)
  const brush = (model.anchors.brush ?? []).map(v), legs = model.anchors.legs.map(row => row.map(v))
  const restAngles=squirrel?brush.slice(1).map((b,i)=>PI-atan2(b.y-brush[i].y,b.x-brush[i].x)):null
  const half = hips.clone().lerp(chest, 0.47)
  const skin = Array.from({ length: model.anchors.skin ?? 34 }, () => new Matrix4())
  const { delta, segment, elbow, extend, hock } = solver(skin)
  const paws=legs.map(()=>({position:new Vector3(),toe:new Vector3(),up:new Vector3(),planted:true}))
  const solePivot=legs.map(l=>l[3].clone().setY(model.foot))
  const toes=legs.map((l,i)=>l[4].clone().setY(model.foot).add(new Vector3((l[3].y+H)*(hog?.961:rabbit&&i>1?.976:1.274),0,0)))
  const footprint=makeFrame(),toeMatrix=new Matrix4()
  const foreAxis=new Vector3(),sideAxis=new Vector3(),roof=new Vector3(),toeWorld=new Vector3()
  const liftOff=new Vector3(),liftNormal=new Vector3()
  const pose = Object.assign(makeFrame(), {
    phase, skin, transforms: { body: new Matrix4() }, paws, rise: 0, flight: 0,
  })

  const here = new Vector2(), then = new Vector2(), before = new Vector2(), after = new Vector2()
  const front = new Vector3(), across = new Vector3(), normal = new Vector3(), temp = new Vector3()
  const hip = new Vector3(), rib = new Vector3(), mid = new Vector3(), skull = new Vector3(), scruff = new Vector3()
  const size = new Vector3(), A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3()
  const world = new Vector3(), target = new Vector3(), desired = new Vector3(), P = new Vector3(), Q = new Vector3()

  const noseOffset=nose.clone().sub(head)
  pose.uv=new Vector2()

  // In the study, three to five bounds alternate with a listening pause.
  // Stop during double support. Distance, pitch, flight and foot contacts
  // all use this same clock, including across the loop boundary.
  function clock(t) {
    if(running||walking||hog||path)return t/period+phase/TAU
    const u=t+.13*phase,f=(mod(u,4)-.411)/period
    const ramp=.173
    const q=f<ramp?max(0,f)**2/(2*ramp):f<hops?f-.5*ramp:
      hops-max(0,hops+ramp-f)**2/(2*ramp)
    return floor(u/4)*hops+q-(loping?-.443:rabbit?.217:.126)
  }
  function route(t,q,out) {
    if(path) {
      const result=path(t,out)
      if(result&&result!==out)out.copy(result)
      return
    }
    if(!moving)return out.set(0,0)
    const actual=hog||walking||loping?q:q+(rabbit?(running?.069:.279)*sin(TAU*(q-.084)):(running?.131:.538)*sin(TAU*(q-.326)))/TAU
    const a=phase+actual*angle,r=spacing/angle
    return out.set(sin(a)*r,-cos(a)*r)
  }
  function direction(t,q) {
    if(locked)return heading
    if(!path) {
      if(!moving)return phase
      return phase+angle*(hog||walking||loping?q:q+(rabbit?(running?.069:.279)*sin(TAU*(q-.084)):(running?.131:.538)*sin(TAU*(q-.326)))/TAU)
    }
    route(t-.005,q,before)
    route(t+.005,q,after)
    return after.distanceToSquared(before)>1e-14?
      atan2(after.y-before.y,after.x-before.x):heading
  }
  function support(q,x,z,out,pin,reach=0) {
    const t=time+(q-cycle)*period
    const a=pin?.heading??direction(t,q),c=cos(a),s=sin(a)
    if(pin)then.set(pin.x,pin.z)
    else route(t,q,then)
    let u=then.x+c*x-s*z
    // Leave room for the toes when a print straddles the floor and bark.
    if(onTrunk)u=u<0?min(u,-c*reach):max(u,-c*reach)
    ground.sample(u,then.y+s*x+c*z,time,footprint)
    footprint.forward.multiplyScalar(c).addScaledVector(footprint.across,s).normalize()
    return out.copy(footprint.position)
  }
  function local(out,point) {
    temp.subVectors(point,pose.position)
    return out.set(temp.dot(pose.forward),temp.dot(pose.up),temp.dot(pose.across))
  }
  function clearPlane(sole,tip,point,up) {
    const gap=temp.subVectors(sole,point).dot(up)+min(0,tip.dot(up))
    if(gap<0)sole.addScaledVector(up,-gap)
  }
  // Lay out opposing prints in distance along the trunk. At the top,
  // both pairs are in support before the diagonal pairs turn in place.
  // Evaluating from the chart also works on a first sample mid-turn.
  const grip={x:0,z:0,heading:0}
  let stationCount,stepLength,turning,stationPhase,origin
  function gripAt(k,bias,x,z,reach,out) {
    const n=k===0||k===stationCount?k:k+bias
    grip.heading=turning?PI*n/stationCount:heading
    grip.x=turning?here.x:origin+stepLength*n
    support(cycle,x,z,out,grip,reach)
  }
  function climbPaw(i,d,pad) {
    const fore=i<2
    const delay=turning?(i===0||i===3?.014:.514):(fore?.011:.511)+.042*(i%2)
    const length=turning?.465:.419,bias=delay+length*.5-.5
    const k=min(stationCount-1,floor(stationPhase)),u=clamp((stationPhase-k-delay)/length)
    const reach=toes[i].x-d.x,x=d.x-(fore?.04:.078)*H,z=d.z*(fore?1.06:1.101)
    gripAt(k+(u===1?1:0),bias,x,z,reach,world)
    pad.up.copy(footprint.up)
    toeWorld.copy(footprint.forward)
    if(u<=0||u>=1)return 0
    liftOff.copy(world);liftNormal.copy(pad.up)
    gripAt(k+1,bias,x,z,reach,target)
    const gain=smooth(0,1,u)
    const flex=(turning?.69:.79)*sin(PI*u)**1.712
    world.lerp(target,gain)
    pad.up.lerp(footprint.up,gain).normalize()
    toeWorld.lerp(footprint.forward,gain).normalize()
    world.addScaledVector(pad.up,H*(fore?.38:.47)*flex)
    // The rolling tip sweeps a wider arc than the pad. Test both
    // planes at the corner before solving the leg.
    const roll=-(fore?.42:.58)*flex
    sideAxis.crossVectors(toeWorld,pad.up).normalize()
    foreAxis.crossVectors(pad.up,sideAxis).multiplyScalar(cos(roll))
      .addScaledVector(pad.up,sin(roll)).multiplyScalar(reach)
    clearPlane(world,foreAxis,liftOff,liftNormal)
    clearPlane(world,foreAxis,target,footprint.up)
    return flex
  }

  return function sample(frame={}) {
    time=frame.seconds
    if(!Number.isFinite(time))throw new RangeError('Expected a finite sample time')
    mode=frame.gait??activity??(hog?'walk':'bound')
    if(!actions.includes(mode))mode='idle'
    running=mode==='run'
    walking=rabbit&&mode==='walk'
    loping=hare&&mode==='bound'
    moving=running||mode==='walk'||mode==='bound'
    heading=frame.heading??phase
    locked=frame.heading!=null
    spacing=running?dash:walking?shortStep:step
    period=path&&frame.strideSeconds!=null?frame.strideSeconds:
      running?16/sprint:hog||walking?16/laps:boundTime
    if(!(period>0&&Number.isFinite(period)))throw new RangeError('Expected a positive cycle duration')
    angle=TAU/(hog?laps:walking?laps/2:running?sprint/3:4*hops)
    cycle=frame.stridePhase??clock(time)
    if(!Number.isFinite(cycle))throw new RangeError('Expected a finite cycle count')
    route(time,cycle,here)
    heading=direction(time,cycle)
    const c=cos(heading),s=sin(heading)
    const dx=.618*H,dz=.517*H
    ground.point(here.x,here.y,time,pose.position)
    ground.point(here.x+dx*c,here.y+dx*s,time,front).sub(ground.point(here.x-dx*c,here.y-dx*s,time,temp))
    ground.point(here.x-dz*s,here.y+dz*c,time,across).sub(ground.point(here.x+dz*s,here.y-dz*c,time,temp))
    orient(pose,normal.crossVectors(across,front),front)
    pose.uv.copy(here)
    pose.heading=heading

    if(path&&moving){
      route(time-.005,cycle,before)
      route(time+.005,cycle,after)
      speed=before.distanceTo(after)*100
    }else speed=moving?spacing/period:0
    const strideWeight=clamp(frame.strideWeight??1)
    onTrunk=squirrel&&frame.onTrunk
    const gaitWeight=onTrunk?strideWeight:strideWeight*smooth(.001,.137*H,speed)
    const cling=squirrel?clamp(frame.climbing??0):0
    const brace=squirrel?clamp(frame.climbCorner??0):0
    if(onTrunk){
      turning=heading>1e-6&&heading<PI-1e-6
      const top=onTrunk.pivot??onTrunk.length
      const distance=max(H,top+onTrunk.lead)
      stationCount=turning?3:max(1,round(distance/(2.45*H)))
      origin=heading<PI*.5?-onTrunk.lead:top
      stepLength=(heading<PI*.5?1:-1)*distance/stationCount
      stationPhase=stationCount*clamp(turning?heading/PI:(here.x-origin)/(stepLength*stationCount))
      cycle=stationPhase
    }
    const t=time+.19*phase
    const breathing=sin(t*(hog?4.7:3.72))
    const scan=sin(1.954*t+phase)*.178+cos(.928*t)*.166
    const forage=mode==='forage'?1:0,alert=mode==='alert'?1:0
    const resting=mode==='idle'?1:0
    // An alert hopper reacts to separate sounds instead of sweeping. Each
    // cue has a seeded side and strength. The near ear turns first and the
    // far ear follows. The head gathers, orients, holds still and then
    // settles partway back. A squirrel glances in two quick steps.
    let heed=0,aimNear=0,aimFar=0,prick=0,lift=0,freeze=0,gather=0,settle=0,beat=-1,cock=0,cueSide=0
    let shoulder=0,poise=0,watch=0,neckLift=0,earSlope=0,retreat=0
    if(alert){
      const young=key==='leveret'||key==='rabbit-kit'||key==='domestic-rabbit-kit',lop=key==='lop-rabbit'
      const pace=squirrel?.62:(hare?1:key==='german-giant'?1.09:key==='dwarf-rabbit'?.739:.86)*(young?1.15:1)
      const span=(squirrel?4.3:hare?6.4:5.6)+(young?.7:0)
      const u=rabbit&&frame.actionTime!=null?frame.actionTime/span:time/span+phase/TAU+.31
      const k=floor(u),w=(u-k)*span
      const r1=grain(k,phase),r2=grain(k+.5,phase),r3=grain(k+.25,phase)
      cueSide=r1<.5?-1:1
      const bearing=cueSide*(.3+.34*r2)*(squirrel?1.15:hare?1:.9)*(young?.58:1)*(r3<.28?.4:1)
      const lead=(squirrel?.1:hare?.3:.22)*(young?1.2:1),d=squirrel?.2:.42*pace
      const turn=squirrel?.62*smooth(lead,lead+d,w)+.38*smooth(lead+.38,lead+.38+d,w):
        smooth(lead,lead+d,w)+.08*bell(lead+.6*d,lead+1.9*d,w)
      const release=lead+d+(1.2+.9*r3)*pace+(young?.6:0)
      const back=smooth(release,release+1.3*pace,w),fade=1-smooth(span-1.2,span-.05,w)
      if(rabbit){
        // Chest and crest arrive at different times. Keep the standing
        // contact frame constant throughout both pauses and the release.
        const dt=w*.86/pace,weight=1-back
        neckLift=rabbitLift(dt,0)*weight
        earSlope=(rabbitLift(dt,1)-.096)*weight
        watch=rabbitLift(dt,2)*weight
        retreat=rabbitLift(dt,3)*weight
      }
      freeze=smooth(.5*lead,lead+d,w)*(1-smooth(release-.1,release+.7,w))
      const cue=bearing*turn*(1-.72*back)*fade,drift=.015*(1-freeze)*sin(.47*t+phase)
      heed=cue+drift
      const hear=smooth(.02,.2*pace,w)*fade,follow=smooth(.14*pace,.46*pace,w)*fade
      // Ear aims are relative to the head and cancel the usual ear lag. A
      // host-driven lookYaw keeps that lag and gets no extra swivel.
      const free=frame.lookYaw==null?1:0
      // The weight shift trails the ears and gaze. A brief hesitation
      // in the forearms breaks the symmetry of the two hanging wrists.
      shoulder=free*bearing*smooth(lead+.34*d,lead+1.53*d,w)*(1-.83*back)*fade
      const swivel=(squirrel?.45:lop?.3:hare?1:.85)*(young?.7:1)
      // The neutral drift is side-independent, so both ears share it and a
      // near/far swap at a cue boundary cannot make the ears jump.
      const shared=(.489-.775*swivel)*drift
      aimNear=free*(swivel*(bearing*hear*(1-.6*back)-cue)+.489*cue+shared)
      aimFar=free*(.55*swivel*(bearing*follow*(1-.6*back)-cue)+.489*cue+shared)
      prick=hear*(1-.7*back)
      lift=(squirrel?.06:lop?.04:hare?.16:.13)*(young?.7:1)
      gather=bell(.03,lead+.5*d,w)*(young?.6:1)
      settle=bell(release,release+1.4*pace,w)
      poise=(young?.58:1)*(.064*freeze-.04*gather-.073*settle)
      cock=squirrel?.12*cueSide*freeze:0
      beat=w
    }
    const hush=1-alert*(.55+.4*freeze)
    const curling=hog&&mode==='curl'?(path?1:
      smooth(.163,1.064,mod(time,6))*(1-smooth(4.275,5.619,mod(time,6)))):0
    const bitePhase=rabbit&&forage?mod(t*5.25+phase/TAU,1):0
    const sniff=hog&&forage,uncover=squirrel&&forage&&frame.lookDown==null
    const age=frame.actionTime??t,forageAt=mod(age+phase,8)
    const dip=sniff?(hedgehogSearch(forageAt,1)-76)/74:0
    const sideReach=sniff?(hedgehogSearch(forageAt,0)-97)*.012:0
    const lifted=uncover?squirrelLook(mod(age,2)/2,0):0
    const probe=rabbit&&forage?.751+.416*rabbitBite(bitePhase,0):
      sniff?.196+.698*dip:uncover?.948-1.397*lifted:
      .5-.5*cos(3.127*t+phase+.019*breathing)
    const lookDown=clamp(frame.lookDown??(forage?.803+.174*probe:resting?.17:.018))
    // Let the chin lead the pivot on the trunk. The shoulders follow,
    // while the heavy end of the brush keeps its previous heading.
    const pivot=onTrunk&&turning?sin(heading):0
    const leadTurn=pivot*(1+.43*c)
    const lookYaw=(frame.lookYaw??(sniff?sideReach:alert?heed:scan))*(1-.791*gaitWeight)*(1-curling)-
      (frame.lookYaw==null?.49*leadTurn:0)
    const hop=!hog&&moving&&!walking&&!loping,q=mod(cycle,1)
    const creep=walking?gaitWeight:0
    const lope=loping?gaitWeight:0
    const bound=squirrel&&hop&&!onTrunk?gaitWeight*(1-cling):0
    const flightAt=mod(q+.12,1)
    const arch=bound?squirrelBound(flightAt,0)*.001:0
    const stretch=bound?clamp((squirrelBound(flightAt,1)-42)/42,-.322,.262):0
    const takeoff=running?.086:rabbit?.177:.123,touch=running?.56:rabbit?.529:.588
    const flying=hop&&q>=takeoff&&q<touch
    const f=clamp(((q>.846?q-1:q)-takeoff)/(touch-takeoff))
    const launchPhase=q>.846?q-1:q
    const arc=hop?smooth(takeoff-.112,takeoff+.083,launchPhase)*
      (1-smooth(touch-.083,touch+.183,launchPhase)):0
    const airborne=arc*gaitWeight*(1-.89*cling)
    const airFit=rabbit&&hop?smooth(0,.208,f)*smooth(1,.861,f)*(running?.704:.472):0
    const flightTime=min(boundTime,period)*(touch-takeoff)
    const leap=flying?4.905*flightTime*flightTime*f*(1-f)*gaitWeight*(1-.89*cling):0
    // Continue the ballistic velocity into stance before and after the
    // flight. At both ends a cubic compression tapers to zero velocity.
    const impact=hop&&!flying?min(absCycle(q-takeoff),absCycle(q-touch)):1
    const width=min(.118,.157*H/(max(.00001,flightTime)*period))
    const cushion=impact<width?
      4.905*flightTime*period*impact*(1-impact/width)**2*gaitWeight:0
    const coil=hop?bell(-.196,.139,mod(q+.246,1)-.246)*gaitWeight:0
    const landing=hop?bell(touch-.024,touch+.261,q)*gaitWeight:0
    const quiet=squirrel&&resting?.5+.5*sin(time*1.6+phase+.48):0
    const upright=(alert*(squirrel?1.012:hare?.76:.881)+.685*quiet)*(1-gaitWeight)
    const bob=hog?.041*sin(2*TAU*cycle)*gaitWeight:creep?(.976*rabbitStep(q,2)-.026)*creep:
      lope?(1.14*hareLope(q,2)-.009)*lope:0
    // Keep the lowest pad under the knee. The hedgehog transfers its
    // weight to the rounded back before its front feet disappear.
    const tuck=min(.62*curling,.187-.097*curling)
    const loadRear=rabbit&&hop?bell(running?.709:.647,1.139,q<.25?q+1:q)*gaitWeight:0
    // The pelvis catches up late. Retarget the filmed push to the
    // duration of the loaded hind feet, with a continuous release into
    // flight. Keep the world-space toe and ballistic interval intact.
    const loadedAt=running?.828:.716
    const thrust=rabbit&&hop?(q<.46?q+1:q)-loadedAt:0
    const drivePhase=clamp(thrust/(1+takeoff-loadedAt))
    const drive=rabbit&&hop?gaitWeight*smooth(0,.271,drivePhase)*
      (1-smooth(takeoff+.015,takeoff+.209,thrust+loadedAt-1)):0
    const pitchGuide=drive?drive*(rabbitPush(drivePhase,0)*.001-.16):0
    const extension=drive?drive*(rabbitPush(drivePhase,1)-351)/351:0
    const toeTravel=drive?drive*(181-rabbitPush(drivePhase,2))/280:0
    const setOff=rabbit&&hop?smooth(takeoff-.238,takeoff+.051,launchPhase)*
      (1-smooth(takeoff+.062,touch+.093,launchPhase))*gaitWeight:0
    const h=H+leap-cushion+H*(.011*breathing+.354*setOff-(squirrel?.044:.076)*coil-(squirrel?.047:.079)*landing-
      (hog?.064:squirrel?.094:.137)*forage-.081*resting-.114*curling-tuck+bob+.16*brace)
    pose.position.addScaledVector(pose.up,h)
    pose.seconds=time
    pose.rise=leap
    pose.flight=Number(flying||loping&&q>.908)*gaitWeight*(1-.89*cling)
    pose.gait=mode
    pose.curl=curling

    if(hog)pose.state=mode==='curl'?curling>.75?'curled':'uncurling':
      mode==='walk'&&gaitWeight>.08?'ambling':mode==='forage'?'sniffing':'listening'
    else pose.state=creep>.08?'ambling':mode==='forage'?'sniffing':mode==='alert'?'watching':
      resting||gaitWeight<.08?quiet>.35?'watching':'listening':
      leap>.0006||lope>.08?'bounding':coil>.12?'crouching':landing>.08?'landing':
        running?'running':'listening'
    pose.action=({ambling:'Walking',sniffing:'Sniffing',listening:'Listening',watching:'Alert',
      bounding:'Bounding',running:'Running',crouching:'Crouching',landing:'Landing',
      curled:'Curled up',uncurling:'Uncurling'})[pose.state]??'Idle'

    const climbingStep=cling*gaitWeight
    const load=climbingStep*(.5+.5*cos(TAU*(q-.84)))
    let pitch=upright*(rabbit&&alert?.644+.824*watch:1)+poise+airborne*
      mix(.219-.492*smooth(.081,.931,f),airFit?rabbitAir(f,0):0,airFit)+
      (running?.206:.324)*pitchGuide+.086*coil-.167*landing-(hog?.046:.241)*forage+.031*curling-.131*load
    if(bound)pitch=mix(pitch,.638*arch+.049*coil-.046*landing,.746*bound)
    if(creep)pitch+=.812*rabbitStep(q,0)*creep
    if(lope)pitch+=lope*(.949*hareLope(q,0)-.107)
    const wave=hog?.058*gaitWeight*sin(TAU*cycle):(.041*alert*hush+.011)*sin(t*1.21)-.142*shoulder+.114*leadTurn
    const length=chest.x-hips.x
    const demand=H*(.153*airborne-.082*coil-.059*landing+.106*climbingStep-.232*load+.267*extension+.473*bound*stretch)+
      (creep?.391*length*rabbitStep(q,1)*creep:lope?.476*length*hareLope(q,1)*lope:0)
    // Keep the flexion of the back distinct from camera foreshortening.
    // Smooth saturation avoids a sudden stop at maximum extension.
    const limit=length*(squirrel?.095:.097)
    const reach=hop?demand/Math.sqrt(1+(demand/limit)**2):demand
    const axisLength=length+reach*2
    const anchor=(1-cos(pitch))*length
    hip.copy(hips)
    hip.x+=.417*anchor*(1-upright)-reach+.741*H*curling
    hip.y-=length*.437*sin(pitch)*(1-upright)-.023*H*resting
    if(squirrel&&hop){
      hip.y+=H*(.094*coil+.04*landing)
      hip.x+=H*.126*bell(touch-.121,touch+.156,q)*gaitWeight
    }
    if(creep)hip.x+=length*rabbitStep(q,3)*creep
    if(lope){
      hip.x+=length*hareLope(q,3)*lope
      hip.y+=.077*H*lope
    }
    if(brace) {
      hip.x+=.24*H*brace
      hip.y+=.16*H*brace
    }
    if(rabbit&&hop){
      hip.y+=H*(.15*gaitWeight+.157*setOff+.139*loadRear)
      hip.x+=H*(.213*setOff+.077*toeTravel-.054*loadRear+.113*bell(touch-.161,touch+.184,q)*gaitWeight)
    }
    hip.z-=wave*length*.5
    rib.copy(chest)
    rib.x=hip.x+cos(pitch)*axisLength-.963*H*curling
    rib.y=hip.y+chest.y-hips.y+sin(pitch)*axisLength+(squirrel?.095*H*landing:0)-H*(.162*loadRear+.129*setOff)-(hog?.043:squirrel?.031:.099)*H*forage-.214*H*curling
    rib.z+=wave*length*.5
    mid.copy(hip).lerp(rib,.47)
    mid.y+=H*(.081*coil+.048*landing+.009*breathing+.172*curling+.167*load)
    const squash=1-.312*curling
    delta(0,hips,hip,wave,-wave,pitch*.61+.191*airborne+.891*curling,
      size.set(squash,1,.999+.093*curling))
    delta(1,half,mid,0,-wave,pitch,
      size.set((axisLength/length)*squash,1+.013*breathing+.094*curling,1+.012*breathing+.091*curling))
    delta(2,chest,rib,-wave,-wave+.092*shoulder,pitch*.771-.909*curling,size.set(squash,1,1+.056*curling))

    const nod=.043*hush*cos(time*6.54)-.132*airborne+.078*alert+
      (lope?.81*lope*hareLope(q,4):0)+(creep?.636*creep*rabbitStep(q,4):0)-
      (hog?.234:.791)*lookDown-.53*curling+.06*gather-.05*settle-.134*cling+.173*load
      +.367*lifted+(sniff?.088*(.428-dip):0)
    skull.subVectors(head,chest).add(rib)
    skull.x+=H*(.177*airborne-.431*upright+.111*forage-.802*curling+(rabbit&&alert?.144-.597*retreat:0)-.03*gather-.096*brace)
    skull.y+=H*(.188*upright-.27*airborne-.217*lookDown-.507*curling+.021*hush*sin((hog?11.2:6.23)*time)+
      (rabbit&&alert?.286*(neckLift-.975):0)+.03*gather-.015*settle+.068*extension-.068*cling+.46*brace)
    if(sniff)skull.x+=H*.0022*(hedgehogSearch(forageAt,2)-199)
    if(uncover)skull.x+=H*.26*squirrelLook(mod(age,2)/2,1)
    skull.z-=H*.324*sin(lookYaw)
    if(forage) {
      const gap=H*((hog?.139:squirrel?.162:key==='leveret'?.161:hare?.124:.158)+.109*(1-probe)+1.015*lifted+.014*sin(11*t))
      skull.y=mix(skull.y,gap-h-noseOffset.y*cos(nod)-noseOffset.x*sin(nod),.958)
    }
    if(curling){
      skull.x=mix(skull.x,.254*H,curling)
      skull.y=mix(skull.y,-.239*H,curling)
    }
    scruff.copy(rib).lerp(skull,.47)
    scruff.y+=.078*H*(1-curling)
    const tilt=atan2(skull.y-rib.y,skull.x-rib.x)-atan2(head.y-chest.y,head.x-chest.x)
    delta(3,neck,scruff,0,lookYaw*.46,.793*tilt,size.set(squash,1,1))
    delta(4,head,skull,.138*lookYaw+cock,lookYaw,nod,size.set(1-.723*curling,1-.632*curling,1-.491*curling))

    const blink=max(bell(0,.168,mod(time+phase+.61,3.994)),
      bell(0,.18,mod(time+phase+.71,7.263)),curling*.94)
    for(let i=0;i<2;i++){
      const side=i*2-1
      const listen=alert?0:bell(.437,.757,mod(t+.34+2.42*i,4.916))
      // Positive yaw faces -z, so the ear on the far side of +z is nearer.
      const near=ears[i].z*cueSide<0
      const lay=moving&&!hog?max(.713*airborne+.139*toeTravel,running?.635*gaitWeight:0):0
      const fold=hog?curling*.851:key==='lop-rabbit'?.03*alert:
        (hare?1.091:key==='german-giant'?1.012:key==='dwarf-rabbit'?.701:.846)*lay+.353*forage
      delta(5+i,ears[i],ears[i],side*(.064+.073*hush*sin(1.15*t+i)+.059*alert),
        .147*hush*sin(1.78*t+2*i)-lookYaw*.489+side*.37*listen+(near?aimNear:aimFar),
        fold+earSlope*(key==='lop-rabbit'?.16:1)+.264*listen+(i?.071:-.105)+.086*hush*cos(2.36*t)-lift*prick*(near?1:.6)+.4*lift*settle)
        .premultiply(skin[4])
      delta(7+i,eyes[i],eyes[i],0,0,0,size.set(1,1-.96*blink,1)).premultiply(skin[4])
    }
    const chewing=forage?(rabbit?rabbitBite(bitePhase,1):.5+.5*sin(time*17.96)):0
    delta(9,head,head,0,0,-.013-.041*chewing-.035*curling)
      .premultiply(skin[4])

    if (squirrel) {
      const rootAngle=bound?.001*squirrelBound(flightAt,2):0
      const midAngle=bound?.001*squirrelBound(flightAt,3):0
      const tipAngle=bound?.001*squirrelBound(flightAt,4):0
      P.copy(tail).applyMatrix4(skin[0])
      for (let i = 0; i < 8; i++) {
        const u = (i + 1) / 8
        const lag = moving?gaitWeight*(.526-.303*cos(TAU*(q-.84-.088*u))+.071*sin(t*4.3-u*1.531)):0
        const flick = bell(1.67, 1.95, mod(time - 0.294 * u + phase, 2.77))
        const sweep = (0.106 + 0.224 * u) * sin(t * 3.48 - 2.27 * u) + 0.15 * sin(t * 1.49)
        // Alarm flicks run down the brush when a cue arrives.
        const burst = alert ? bell(.05, .3, beat - .07 * u) + .6 * bell(.42, .66, beat - .07 * u) : 0
        let drift = (0.093 * sin(1.74 * t - 1.6 * u) + 0.45 * flick) * hush +
          1.006 * lag * (0.714 + 0.344 * u) + 0.071 * quiet + 0.12 * alert + 0.38 * burst -
          (.88-.51*u)*brace
        if(bound){
          // The brush straightens at take-off. The wave reaches its
          // tip after landing. Preserve the length of every link.
          const aim=mix(mix(rootAngle,midAngle,smooth(.14,.54,u)),tipAngle,smooth(.54,.91,u))
          const room=(P.y+h-.302*H)/brush[i].distanceTo(brush[i+1])
          const angle=max(-Math.asin(clamp(room)),.79*aim+.132)
          drift=mix(drift,restAngles[i]-angle,bound*.961)
        }
        const trail=pivot*(.19+.595*u)*(1-.32*c)
        delta(10 + i, brush[i], P, sweep * 0.367 * hush, -sweep * hush+trail, drift)
        Q.copy(brush[i + 1]).applyMatrix4(skin[10 + i])
        P.copy(Q)
      }
    } else {
      target.copy(tail).applyMatrix4(skin[0])
      delta(10, tail, target, 0, 0.07 * sin(5 * t + phase),
        0.38 * airborne + 0.14 * bell(.314,.554,mod(t,2.165)) + 0.15 * alert - 0.08 * curling)
    }

    for(let i=0;i<4;i++){
      const sign=i%2?1:-1,fore=i<2,id=18+i*4
      const [a,b,c0,d]=legs[i],sole=d.y-model.foot
      A.copy(a).applyMatrix4(skin[fore?2:0])
      // The short forearm needs the scapula to absorb the very first
      // part of contact before the torso has settled between the paws.
      if(squirrel&&hop&&fore)A.y+=H*.053*bell(touch-.091,touch+.127,q)*gaitWeight
      const pad=paws[i]
      let roll=0,flex=0,planted=true,ankle=0,rock=0,loaded=0
      const longFoot=rabbit&&!fore&&(hop||loping)&&gaitWeight>.001
      if(onTrunk){
        flex=climbPaw(i,d,pad)
        planted=flex===0
        roll=-(fore?.42:.58)*flex
        if(!fore)ankle=.218+.97*flex
        local(D,world)
        D.y+=sole
      }else if(moving&&gaitWeight>.001){
        // Hares and rabbits land forefeet first and bring both long
        // hind feet underneath them. The shank loads and then unrolls
        // through a paired toe-off. A hedgehog steps in diagonal pairs.
        const begin=loping?lopeContact[i][0]:walking?trailContact[i][0]:hog?(fore?0:.216)+(i%2?.5:0):
          fore?touch+(i===1?.061:0):running?.828:rabbit?.716:.811
        const end=loping?lopeContact[i][1]:walking?trailContact[i][1]:hog?begin+.663:fore?running?.758+.061*i:.893+.053*i:1+takeoff
        const duty=end-begin,u=mod(cycle-begin,1)
        const station=cycle-u+.5*duty
        const baseX=hog?d.x:walking?(fore?a.x+.023*H:a.x+.151*H):
          loping?a.x+(fore?-.211:.117)*H:fore?a.x+H*(running?.032:.176):
          squirrel?d.x+.452*H:a.x+.431*H-(toes[i].x-d.x)
        const baseZ=d.z*(hog?.973:fore?.948:1.101)
        support(station,baseX,baseZ,world,path?.stance?.(i,u,duty,time+(station-cycle)*period))
        pad.up.copy(footprint.up)
        toeWorld.copy(footprint.forward)
        planted=u<=duty
        if(planted){
          local(D,world)
          D.y+=sole
          if(longFoot) {
            ankle=metatarsus(u/duty)-PI*.5
            roll=rollOff(u/duty)*gaitWeight
            rock=loaded=1
          }else if(!fore&&!hog) {
            const w=u/duty
            ankle=walking?-.99+.251*smooth(0,.61,w)+.892*smooth(.53,1,w):
              .218-.134*bell(0,.671,w)+.684*smooth(.538,1,w)
          }
        }else{
          const sw=(u-duty)/(1-duty),arc=sin(PI*sw)**1.712
          support(station+1,baseX,baseZ,target)
          const gain=smooth(0,1,sw)
          world.lerp(target,gain)
          pad.up.lerp(footprint.up,gain).normalize()
          toeWorld.lerp(footprint.forward,gain).normalize()
          local(D,world)
          D.y+=sole
          if(walking){
            // Low forepaw lift over the path, followed by a much
            // shorter rear recovery. Rotate about the pad, never the hip.
            const sweep=arc*gaitWeight
            D.y+=H*sweep*(fore?i===0?.178:.138:.199)
            flex=sweep
            roll=-(fore?.286:.41)*sweep
            if(!fore)ankle=.153-1.143*gain+.436*sweep
          }else if(hog) {
            D.y+=H*.186*arc*gaitWeight
            flex=arc*gaitWeight
            roll=-.316*flex
          }else{
            const load=smooth(0,fore&&running?.166:.261,sw)*(1-smooth(fore?.824:.691,1,sw))
            const floorY=D.y
            let x,y
            if(fore) {
              x=-.279+.978*smooth(.154,.814,sw)
              y=-.552+.107*sin(TAU*sw)-.233*smooth(.371,.968,sw)
              roll=-.852*bell(0,.789,sw)+.131*bell(.66,1,sw)
            }else{
              x=-1.643+2.184*smooth(.183,.904,sw)
              y=-.886+.218*arc-.216*bell(.794,1.08,sw)
              if(longFoot){
                const release=(1-duty)/duty,follow=1-smooth(.16,.887,sw)
                const plant=metatarsus(1)+2.08*release*sw*(1-smooth(0,.208,sw))
                const recover=metatarsus(0)+1.165*release*(1-sw)*smooth(.714,1,sw)
                ankle=mix(recover,plant,follow)-PI*.5
                roll=(rollOff(1)*(1-smooth(.241,.767,sw))-.896*bell(0,.586,sw))*gaitWeight
                rock=1-smooth(0,.328,sw)
                loaded=1-smooth(.09,.374,sw)+smooth(.58,.954,sw)
              }else{
                ankle=.902+1.216*bell(0,.651,sw)-.684*smooth(.494,.861,sw)
                roll=-1.963*bell(0,.746,sw)+.063*bell(.809,1,sw)
              }
            }
            if(loping){
              const reach=hareLope(q,fore?5+i:7)*length/H
              x=fore?reach-.081:reach-.074
              y=fore?-.802+.127*arc:-.934+.154*arc
              if(fore)roll*=.64
            }else if(airFit){
              // Normalize the projected reaches to this animal's own
              // lever lengths. Stance and toe roll are solved separately.
              const scale=(fore?1.31:1.88)
              x=mix(x,scale*rabbitAir(f,fore?1:3),airFit)
              y=mix(y,scale*rabbitAir(f,fore?2:4),airFit)
            }
            desired.set(A.x+x*H,A.y+y*H,d.z+sign*H*(fore?.041:.113))
            D.lerp(desired,load*gaitWeight)
            const tipFloor=floorY+(1-rock)*(max(0,-sin(roll))*(toes[i].x-d.x)+sole*(cos(roll)-1))
            D.y=greater(D.y,greater(floorY+H*arc*.249*gaitWeight,tipFloor,H*.08*arc),H*.15*load)
            flex=arc*gaitWeight
          }
        }
      }else{
        const x=d.x+(fore?-.079*H*forage:.104*H*upright)
        support(cycle,x,d.z,world)
        pad.up.copy(footprint.up)
        toeWorld.copy(footprint.forward)
        local(D,world)
        D.y+=sole
        if(fore&&alert) {
          // Place the wrist in front of the sternum, with the elbow
          // resting along the outside of the rib cage. The hind feet
          // retain their stations even at the peak of a listening turn.
          const tuck=sign*shoulder+.31*sign+.32*gather
          A.x+=H*.034
          A.y-=H*(.09-.025*tuck)
          A.z+=sign*H*.027
          D.set(rib.x+H*((squirrel?.645:.546)+.052*tuck),
            rib.y-H*((squirrel?.562:.726)-.105*tuck-.68*poise),
            rib.z+d.z*(squirrel?.65:.91)-H*.107*shoulder)
          flex=.24+.13*tuck
          roll=(squirrel?-1.026:-1.22)-.155*tuck
          planted=false
        }else if(fore&&upright>.05) {
          desired.set(.283*H,-.614*H,d.z*.831).add(A)
          desired.z=d.z*.819
          D.lerp(desired,smooth(.05,.695,upright))
          flex=.473*upright
          roll=-.649*upright
          planted=false
        }else if(curling) {
          D.lerp(desired.set(H*(fore?.21:-.31),-.183*H,.317*sign*H),smooth(.21,.932,curling))
          flex=curling*.454
          roll=-.63*curling
          planted=false
        }
      }

      // Keep the sole tangent to its station, including on an inverted
      // chart. A turning torso must not drag the long toes around the heel.
      foreAxis.set(toeWorld.dot(pose.forward),toeWorld.dot(pose.up),toeWorld.dot(pose.across))
      roof.set(pad.up.dot(pose.forward),pad.up.dot(pose.up),pad.up.dot(pose.across))
      sideAxis.crossVectors(foreAxis,roof).normalize()
      foreAxis.crossVectors(roof,sideAxis)
      const foot=skin[id+3].makeBasis(foreAxis,roof,sideAxis).multiply(toeMatrix.makeRotationZ(roll))
      // Roll about the same toe print. Blend back to a free heel once
      // the rear feet have left the ground and fold into the next stride.
      if(rock>0){
        temp.subVectors(toes[i],d).applyMatrix4(foot)
        temp.multiplyScalar(-1).addScaledVector(foreAxis,toes[i].x-d.x)
          .addScaledVector(sideAxis,toes[i].z-d.z)
        temp.y-=sole
        D.addScaledVector(temp,rock)
      }
      if(onTrunk||planted&&!longFoot){
        foot.setPosition(temp.copy(solePivot[i]).applyMatrix4(foot).negate().add(D).addScaledVector(normal.set(0,1,0),-sole))
        D.copy(d).applyMatrix4(foot)
      }else foot.setPosition(temp.copy(d).applyMatrix4(foot).negate().add(D))
      A.x+=H*.964*Math.tanh((D.x-A.x)/H)*(fore?.238:longFoot?.059:.133)
      const shin=d.distanceTo(c0)
      const restTilt=atan2(c0.x-d.x,c0.y-d.y)
      const tilt=longFoot||walking&&!fore?mix(restTilt,ankle,gaitWeight):restTilt+(fore?-.639*flex:hog?.182*flex:ankle)-
        clamp((D.x-d.x)/H*.431,-.533,.516)*(fore?1:hog?.637:.092)
      if(!fore&&!hog)hock(a,b,c0,d,A,C,D,tilt,loaded*gaitWeight)
      else{
        C.set(shin*sin(tilt),shin*cos(tilt),c0.z-d.z).add(D)
        extend(A,C,D,a.distanceTo(b)+b.distanceTo(c0),shin)
      }
      elbow(a,b,c0,A,C,B,fore,sign,.336*(1-airborne),false,!hog)
      if(fore&&(alert||bound)){
        // Rotate the bend around the shoulder-wrist line, keeping both
        // segment lengths. A planar elbow would pass through the chest.
        temp.subVectors(C,A).normalize()
        const out=alert?(squirrel?.59:.54):bound*.456
        B.sub(A).applyAxisAngle(temp,-sign*out).add(A)
      }
      segment(id,a,b,A,B)
      segment(id+1,b,c0,B,C)
      segment(id+2,c0,d,C,D)
      pad.toeDown=planted
      pad.planted=planted&&Math.abs(roll)<1e-8
      temp.copy(solePivot[i]).applyMatrix4(foot)
      offset(pad.position,pose,temp.x,temp.y,temp.z)
      temp.copy(toes[i]).applyMatrix4(foot)
      offset(pad.toe,pose,temp.x,temp.y,temp.z)
    }
    pose.transforms.body.copy(skin[1])
    return pose
  }
}

return {woodlandGaits,makeWoodland}
})();
// animaJS/src/footfall.js
const m_footfall=(()=>{
const {Matrix4,Vector2,Vector3}=three;
const {makeFrame,orient,smooth,TAU}=m_frame;
const {cos,sin,atan2,hypot}=Math

// Place a foot on a trajectory, in metres in the caller's ground chart.
// The two stations bracketing the swing are sampled at mid-stance, so a
// paw stays on one patch of ground even if the body turns above it.
function footfall(ground,path,phase,holdSurface=false) {
  const centre=new Vector2(),before=new Vector2(),after=new Vector2()
  const a=new Vector2(),b=new Vector2(),uv=new Vector2()
  const heading=new Vector3(),tmp=new Vector3(),frame=makeFrame()
  const forward=new Vector3(),up=new Vector3(),side=new Vector3(),tip=new Vector3()
  let now,period,yaw,rate,radius,pose,override,index
  function route(t,out) {
    if(path){
      const p=path(t,out)
      if(p&&p!==out)out.copy(p)
    }
    else out.set(radius*sin(phase+t*rate),-radius*cos(phase+t*rate))
    if(!Number.isFinite(out.x+out.y))throw new RangeError('Expected finite path coordinates in metres')
  }
  function direction(t){
    if(override!=null)return override
    if(!path)return phase+t*rate
    route(t-.002,before);route(t+.002,after)
    return atan2(after.y-before.y,after.x-before.x)
  }
  function start(body,input,seconds,cycle,distance,turnRadius){
    pose=body
    index=0
    now=seconds
    period=cycle
    rate=distance/cycle/turnRadius
    radius=distance?turnRadius:0
    override=input.heading
    route(now,centre)
    yaw=direction(now)
    ground.sample(centre.x,centre.y,now,frame)
    pose.position.copy(frame.position)
    pose.heading=yaw
    pose.uv??=new Vector2()
    pose.uv.copy(centre)
    heading.copy(frame.forward).multiplyScalar(cos(yaw)).addScaledVector(frame.across,sin(yaw))
    orient(pose,frame.up,heading)
    if(!path)return distance/cycle
    route(now-.002,before);route(now+.002,after)
    return hypot(after.x-before.x,after.y-before.y)*250
  }
  function station(t,x,z,out,pin){
    const facing=pin?.heading??direction(t)
    if(pin)out.set(pin.x,pin.z)
    else route(t,out)
    const c=cos(facing),s=sin(facing)
    out.x+=c*x-s*z;out.y+=s*x+c*z
    return facing
  }
  function local(out,v){
    return out.set(v.dot(pose.forward),v.dot(pose.up),v.dot(pose.across))
  }
  function place(paw,x,z,beat,duty,lift,weight=1,sweep=0,advance=smooth(duty,1,beat)){
    const t=now+(duty*.5-beat)*period
    const alpha=station(t,x,z,a,path?.stance?.(index++,beat,duty,t))
    const beta=advance>0?station(t+period,x,z,b):alpha
    const f=alpha+atan2(sin(beta-alpha),cos(beta-alpha))*advance
    uv.copy(a)
    if(advance>0)uv.lerp(b,advance)
    if(weight<1){
      station(now,x,z,b)
      uv.lerp(b,1-weight)
    }
    uv.x-=sin(f)*sweep;uv.y+=cos(f)*sweep
    const stamp=holdSurface&&weight>0?t+advance*period:now
    ground.sample(uv.x,uv.y,stamp,frame)
    paw.toe.copy(frame.position).addScaledVector(frame.up,lift)
    paw.up.copy(frame.up)
    paw.planted=paw.toeDown=lift<1e-8&&(beat<=duty||!weight)
    heading.copy(frame.forward).multiplyScalar(cos(f)).addScaledVector(frame.across,sin(f))
    local(forward,heading);local(up,paw.up)
    side.crossVectors(forward,up).normalize()
    forward.crossVectors(up,side)
    local(tip,tmp.subVectors(paw.toe,pose.position))
    return tip
  }
  const pitch=new Matrix4()
  function roll(matrix,pivot,angle){
    matrix.makeBasis(forward,up,side).multiply(pitch.makeRotationZ(angle))
    matrix.setPosition(tmp.copy(pivot).applyMatrix4(matrix).negate().add(tip))
  }
  return {start,place,roll}
}

return {footfall}
})();
// animaJS/src/mustelid-tracks.js
const m_mustelid_tracks=(()=>{
const {readTrack}=m_stride_tracks;
const {clamp,mod,smooth}=m_frame;
const {otterMealSeconds}=m_wildlife_gaits;

// Dickerson et al., Fig. 1c. A three-harmonic fit to the midpoints
// of the plotted fur-marker bars, resampled every .05 cycles. The
// underlying spine estimate in the paper is almost purely sinusoidal.
const coat=[
  [-50],[275],[586],[827],[964],[992],[931],[799],[602],[337],
  [15],[-329],[-638],[-857],[-960],[-957],[-877],[-747],[-572],[-341]
]

// Hz from the coat radius behind the shoulder, in cm (see MOTION.md).
// Columns after Hz are fitted wind-up, active and repeat seconds,
// followed by the peak skull roll in radians. A thin mustelid shakes
// faster and finishes the same number of reversals in less time.
const dryOff={
  badger:[5.331,.236,1.012,5.4,.455],otter:[5.928,.209,.931,5,.493],
  'pine-marten':[8.257,.182,.641,4.4,.472],'stone-marten':[8.07,.188,.653,4.3,.481],
  polecat:[8.559,.168,.627,4.1,.471],stoat:[17.432,.105,.307,3.7,.449],
  'least-weasel':[22.144,.103,.246,3.4,.424]
}

function wring(m,x,extra=0){
  if(!m||x<=0)return 0
  const d=m[2]+extra,y=x-m[1]
  if(y>=d)return 0
  if(y<0)return -.215*m[4]*Math.sin(Math.PI*x/m[1])**2
  // Only the loose ear and brush inherit the marker asymmetry.
  const cycle=m[0]*y
  const roll=extra?.001*readTrack(coat,mod(cycle+.008,1),0,true):Math.sin(2*Math.PI*cycle)
  return m[4]*roll*smooth(0,.247,cycle)*Math.exp(-1.274*y/d)*(1-smooth(.515*d,d,y))
}

// One pass in Lagrasse, not a periodic beat. After fitting the apparent
// body line, take the three tangent angles of a quadratic through the
// rear six stations, then the back and nose residuals. Every fourth
// 30 Hz frame, 360–464. Milliradians and thousandths of projected length.
const steering=[
  [151,106,60,-5,-25],[80,108,135,0,-23],[20,118,211,-1,-11],
  [10,98,182,-2,-7],[0,53,105,-2,1],[-45,4,52,-3,14],
  [-50,-3,44,0,17],[-27,-36,-45,3,18],[-18,-45,-72,3,10],
  [-44,-82,-120,5,10],[-59,-147,-234,5,12],[-37,-161,-283,1,11],
  [49,-96,-239,-7,22],[144,103,63,-14,12],[242,247,252,-13,-18],
  [121,184,245,-5,-4],[92,132,171,-2,2],[82,48,15,2,-1],
  [2,-26,-53,1,4],[-95,-36,23,4,0],[-124,-66,-8,6,5],
  [-84,-60,-36,2,-4],[-30,-50,-69,4,-11],[-88,-93,-98,6,1],
  [-66,-48,-30,2,-20],[-60,-88,-116,2,-18],[-93,-109,-125,4,-5]
]
function otterSteer(t,lane){
  const u=mod(t,4)
  return .001*readTrack(steering,clamp(u*30/104),lane)*smooth(0,.27,u)*(1-smooth(3.12,3.47,u))
}

// Korkeasaari Zoo. Projected hind toe behind and below the visible
// haunch. Retain the timing and curvature of the sweep only. This
// animal turns toward the camera, so the apparent limb length changes.
const kick=[
  [43,11],[42,8],[41,6],[36,7],[36,12],[31,16],
  [21,17],[20,18],[21,17],[19,19],[12,21],[10,25],
  [1,30],[12,39],[20,33],[32,19],[27,1]
]
function otterKick(phase,lane){
  const q=readTrack(kick,phase,lane,true)
  return lane?clamp((q-1)/38):clamp((q-1)/42)
}

// The fish first appears between the paws just after 1 s in the Gijón
// recording. Use that time as zero. After the visible gape at 3.00–3.04,
// the projected distance from muzzle to fish drops 202, 186, 120, 81,
// 56 px at 3.00, 3.04, 3.08, 3.20 and 3.40 s. Do not infer a chew rate
// through the occlusion. The rise out of the water and release are fitted.
function otterMeal(out,t) {
  const close=.067*smooth(1.7,2,t)+.098*smooth(2,2.04,t)+.424*smooth(2.04,2.08,t)+
    .25*smooth(2.08,2.2,t)+.161*smooth(2.2,2.4,t)
  out.rise=smooth(.03,.53,t)*(1-smooth(2.561,otterMealSeconds,t))
  out.paws=smooth(.047,.472,t)*(1-smooth(2.52,2.991,t))
  out.transfer=smooth(.372,.561,t)*(1-smooth(2.351,2.554,t))
  out.raise=smooth(.493,.921,t)*(1-close)
  out.gape=.39+.193*smooth(.414,.491,t)-.583*smooth(.55,.672,t)+
    .849*smooth(1.887,2,t)*(1-smooth(2.04,2.368,t))+
    .344*smooth(2.077,2.341,t)*(1-smooth(2.459,2.851,t))
  out.swallow=smooth(2.387,2.903,t)
  return out
}

// The two visits to the log occur at different heights. Nose-to-paw
// gap in image pixels and vertical muzzle offset per 100 eye widths.
// Use the face and the paws: the shoulder label flips to the spine.
const log=[
  [75,46],[62,46],[41,45],[30,42],[33,40],
  [44,42],[55,44],[62,42],[68,42],[66,44],
  [63,45],[53,48],[44,50],[35,46],[26,42],
  [21,39],[21,43],[26,47],[35,51],[53,48],
  [67,47],[75,49],[84,49],[88,47],[87,45]
]
function martenProbe(seconds,lane=0){
  const x=readTrack(log,mod(seconds,4)/4,lane,true)
  return lane?(x-45)*.008:clamp((85-x)/59)
}

// Lubo Ondrasko, four-frame spacing from 1061 to 1209 at 25 Hz.
// Muzzle height in the frame and projected nose-to-ear separation.
// The contraction of that line marks the turn towards the camera.
const watch=[
  [124,42],[119,42],[96,32],[96,41],[94,46],[90,41],
  [88,43],[87,45],[86,46],[84,44],[82,45],[76,38],
  [80,35],[83,38],[84,38],[76,38],[63,27],[58,19],
  [62,23],[71,29],[88,40],[96,42],[103,41],[104,46],
  [102,44],[98,46],[90,44],[76,55],[64,50],[55,51],
  [56,45],[64,47],[73,56],[77,51],[79,45],[81,53],
  [83,49],[86,58]
]
function badgerScan(t,lane=0){
  const u=clamp(t/5.92),v=readTrack(watch,u,lane)
  return lane?clamp((50-v)/31):clamp((123-v)/68)
}

return {dryOff,wring,otterSteer,otterKick,otterMeal,martenProbe,badgerScan}
})();
// animaJS/src/mustelids.js
const m_mustelids=(()=>{
const {Matrix4,Quaternion,Vector3}=three;
const {solver}=m_joints;
const {clamp,makeFrame,makeSurface,mod,offset,smooth,TAU}=m_frame;
const {footfall}=m_footfall;
const {prowlMeasures}=m_wildlife_gaits;
const {badgerScan,martenProbe,otterKick,otterSteer,otterMeal,dryOff,wring}=m_mustelid_tracks;

const mustelidActions=Object.freeze([
  'walk','trot','run','bound','forage','alert','idle','rest','swim','shake',
])

const {sin,cos,max,min,sqrt,atan2,round,abs,tanh}=Math
const v=p=>new Vector3().fromArray(p)
const bell=(a,b,t)=>sin(Math.PI*clamp((t-a)/(b-a)))**2
const pulse=(period,start,duration,t)=>bell(start,start+duration,mod(t,period))
const states={swim:'swimming',forage:'foraging',alert:'watching',rest:'resting',bound:'bounding',
  run:'running',trot:'trotting',walk:'walking',idle:'idle',shake:'shaking'}
const labels={swimming:'Swimming',digging:'Digging',foraging:'Foraging',watching:'Alert',
  resting:'Resting',bounding:'Bounding',running:'Running',trotting:'Trotting',walking:'Walking',idle:'Idle',
  shaking:'Shaking'}

const lead=.35

// Distance column, period ratio, front/hind contact fractions, peak lift,
// then touchdown times for left/right fore and left/right hind.
const cycles={
  walk: [1,1,.654,.672,.139,0,.5,.748,.248],
  trot: [2,.684,.443,.458,.218,0,.5,.529,.029],
  run:  [3,.518,.309,.344,.296,0,.143,.638,.523],
  bound:[4,.554,.277,.262,.312,0,.051,.421,.463],
  swim: [5,1.083,0,0,0,0,.5,.684,.184]
}

function makeMustelid({model,ground=makeSurface(),water=ground,path,activity='walk',phase=0,loopSeconds=0}={}) {
  const key=model?.key,c=model?.anchors,motion=prowlMeasures[key]
  if(c?.legs?.length!==4||!motion||!Number.isFinite(phase)||!(loopSeconds>=0&&Number.isFinite(loopSeconds)))
    throw new TypeError('Expected a mustelid, finite phase and a non-negative loop length')
  const brock=key==='badger',otter=key==='otter',small=key==='stoat'||key==='least-weasel'
  const marten=key.endsWith('marten'),span=model.span,H=-model.foot
  const hips=v(c.hips),chest=v(c.chest),neck=v(c.neck),head=v(c.head),jaw=v(c.jaw),nose=v(c.nose)
  const ears=c.ears.map(v),eyes=c.eyes.map(v),eyeH=c.eyeSize[1],legs=c.legs.map(row=>row.map(v))
  const tail=v(c.tail),link=c.tailLength/8,spine=hips.clone().lerp(chest,.5)
  const backLength=hips.distanceTo(chest),neckLength=chest.distanceTo(head)
  const skin=Array.from({length:34},()=>new Matrix4())
  const {delta,shaft,segment,elbow,extend}=solver(skin)
  const paws=legs.map(()=>({position:new Vector3(),toe:new Vector3(),up:new Vector3(),planted:false}))
  const pose=Object.assign(makeFrame(),{phase,skin,transforms:{body:new Matrix4()},paws,rise:0,flight:0})
  const hip=new Vector3(),rib=new Vector3(),mid=new Vector3(),skull=new Vector3(),scruff=new Vector3()
  const A=new Vector3(),B=new Vector3(),C=new Vector3(),D=new Vector3(),tip=new Vector3()
  const size=new Vector3(),q=new Vector3(),r=new Vector3(),temp=new Vector3(),next=new Vector3()
  const previous=path?null:skin.map(()=>new Matrix4())
  let before=null,transition=-Infinity,lastTime=-Infinity,lastMode='',phaseOffset=phase/TAU,lastPeriod=1
  const left=new Quaternion(),right=new Quaternion(),other=new Vector3()
  let along,speed,now,facing
  // The host may supply a path. Outside the lab the fallback route is a
  // broad meander. The lab closes it inside the preview clearing.
  function trail(t,out){
    const d=along+speed*(t-now)
    const drift=span*(.80*(sin(d/(span*3.8)+phase*.29)-sin(phase*.29))+
      .25*(sin(d/(span*2.15)-phase*.41)-sin(-phase*.41)))
    return out.set(d*cos(facing)-drift*sin(facing),d*sin(facing)+drift*cos(facing))
  }
  const route=path||(loopSeconds?null:trail)
  const land=footfall(ground,route,phase,true),pool=otter?footfall(water,route,phase):null
  const catchPose=otter&&c.lip?{grip:new Vector3()}:null
  const heel=c.legs.map(row=>v(row[4]).setY(model.foot))
  const claws=heel.map((a,i)=>a.clone().add(new Vector3(c.pawLength*.786+c.clawLength*(i>=2&&brock?.472:.865),0,0)))

  return frame=>{
    const t=now=frame.seconds
    if(!Number.isFinite(t))throw new RangeError('Expected a finite sample time')
    let mode=frame.gait||activity||'walk'
    if(!mustelidActions.includes(mode)||mode==='swim'&&!otter)mode='idle'
    const swim=mode==='swim'||otter&&!!frame.afloat
    const gait=swim?cycles.swim:cycles[mode],bound=mode==='bound',run=mode==='run'
    const rest=mode==='rest'?1:0,dig=mode==='forage'&&brock
    const sniffAt=frame.actionTime??t+phase*4/TAU
    const probing=mode==='forage'&&(marten||key==='polecat')
    const feed=mode==='forage'?probing?.092+.908*martenProbe(sniffAt):1:0
    const watch=mode==='alert'?1:clamp(frame.alarm??0)
    // The local alert interval on the NRW least-weasel clip rises at about
    // .25 s, holds upright through 1.75 s, then lowers toward the ground.
    const alertAge=max(0,frame.actionTime??t)
    const rearCue=small&&mode==='alert'?smooth(0,.25,alertAge)*(1-smooth(1.75,2.25,alertAge)):0
    const rear=rearCue*(key==='least-weasel'?1:key==='stoat'?.5:0)
    // The roll travels from the head to the hips in 0.6 of a cycle while
    // the root, heading and planted paws stay where the host put them.
    const wet=mode==='shake'&&!swim?dryOff[key]:null
    const since=wet?mod(t+phase*wet[3]/TAU,wet[3])-lead:0
    const lag=wet?.6/wet[0]:0
    const brace=wet?smooth(0,wet[1],since)*(1-smooth(wet[1]+.7*wet[2],wet[1]+wet[2]+lag,since)):0
    const rollHead=wring(wet,since),rollNeck=.93*wring(wet,since-.12*lag)
    const rollRib=.802*wring(wet,since-.4*lag),rollMid=.54*wring(wet,since-.7*lag)
    const rollHip=.34*wring(wet,since-lag)
    const collar=brock?(mode==='walk'?2.98:mode==='trot'?3.64:0):0
    const pace=collar?2/collar:swim?.936:gait?motion[0]*gait[1]:1
    const period=frame.strideSeconds>0?frame.strideSeconds:loopSeconds?
      loopSeconds/max(1,round(loopSeconds/pace)):pace
    const drive=gait?clamp(frame.strideWeight??1):0
    const distance=gait?motion[gait[0]]*drive:0
    speed=distance/period
    along=frame.pathDistance??speed*t
    facing=frame.heading??phase
    if(t<lastTime-1e-6){
      transition=-Infinity
      lastMode=''
      phaseOffset=phase/TAU
    }else if(previous&&lastMode&&lastMode!==mode&&t>lastTime&&t-lastTime<.126){
      before??=previous.map(m=>m.clone())
      for(let j=0;j<34;j++)before[j].copy(previous[j])
      transition=t
      phaseOffset+=t/lastPeriod-t/period
    }
    const cycleAt=frame.stridePhase??t/period+phaseOffset
    const unit=mod(cycleAt,1),beat=TAU*unit
    const length=speed*loopSeconds
    const radius=length>0?length/(TAU*max(1,round(length/(TAU*span*(swim?1.08:1.55))))):1
    const rig=swim?pool:land
    const measured=rig.start(pose,frame,t,period,distance,radius)
    const power=drive*(path?smooth(.0001,.032*span,measured):1)
    const gaitPower=swim?0:power
    const wave=sin(beat*2-.386),breathe=sin(t*(rest?1.53:small?5.39:3.26)+phase)
    const steerAt=t+phase*4/TAU
    const immersion=swim?clamp(frame.submerged??0):0
    const meal=catchPose&&swim&&frame.feedingFish?otterMeal(catchPose,sniffAt):null
    if(otter)pose.meal=meal
    const handle=meal?.rise??0
    const jawAim=otter?clamp(frame.jawAim??0):0,gape=otter?clamp(meal?.gape??frame.bite??0):0
    const dive=immersion*power,surface=swim?(1-immersion)*power:0
    const steerRoot=surface?otterSteer(steerAt,0)*surface:0
    const steerMid=surface?otterSteer(steerAt,1)*surface:0
    const steerTip=surface?otterSteer(steerAt,2)*surface:0
    const kick=dive*(bell(.03,.383,unit)-.87*bell(.554,.969,unit))
    // Approximate two heave pulses per stride at the collar. Convert
    // mean |a| of a sinusoid to displacement at its measured frequency.
    const heave=collar?min(.109*H,(mode==='walk'?.336:.792)*9.81/(4*TAU*collar*collar))*wave*gaitPower:0
    const airborne=bound?bell(.724,1,unit)+.226*bell(.328,.421,unit):
      run?bell(.452,.523,unit)*.129:
      mode==='trot'?(brock?.008:.186)*bell(.455,.5,mod(unit,.5)):0
    const spring=(bound||run)?gaitPower:0
    const tuck=bell(.076,.711,unit)*spring
    const rise=H*(bound?.243:run?.111:.046)*airborne*power
    const flex=(brock?.115:otter?.189:.263)*tuck
    const bodyH=H*(1-(brock?.314:otter?.251:small?.312:.416)*rest-
      (brock?.157:otter?.068:.119)*feed-.034*brace+.016*breathe+
      (collar?0:gaitPower)*((mode==='trot'?.047:.022)*cos(beat*2-2.37))+.081*tuck)+rise+.458*heave
    const height=swim?-H*(.262+.967*immersion)+H*((.034*sin(beat)+.013*sin(beat*2+.7))*surface+.008*breathe):bodyH
    pose.position.addScaledVector(pose.up,height)
    pose.seconds=t
    pose.gait=mode
    pose.rise=rise
    pose.flight=airborne*power
    pose.state=dig?'digging':mode==='walk'&&!power?'idle':mode==='shake'&&swim?'swimming':states[mode]
    pose.action=meal?meal.raise>.44?'Holding fish':'Feeding':swim&&immersion>.55?'Diving':labels[pose.state]

    const seek=mod(alertAge,8)
    const scan=brock&&watch?watch*badgerScan(seek)*(1-smooth(6.51,7.85,seek)):watch
    const spanX=chest.x-hips.x
    const nod=spring*(.171*cos(beat+.775)-.086*tuck)
    const twist=swim?.034*surface*sin(beat-.8)-.176*steerRoot:.068*gaitPower*sin(beat+.45)+.032*feed*sin(t*4.3)
    const push=H*((small?.083:marten?.323:.174)*scan-.116*feed-.039*rest)
    const counter=collar?-.542*heave:H*(.044*wave*gaitPower+.021*surface*sin(beat)+.096*kick)
    hip.copy(hips)
    rib.copy(chest)
    hip.x+=spanX*flex*.5
    rib.x-=spanX*flex*.5+.22*push
    hip.y+=counter-.376*spanX*nod
    rib.y+=push-counter+.558*spanX*nod
    hip.z-=twist*spanX*.38
    rib.z+=twist*spanX*.42
    // Hips carry the weight. Rotate a fixed-length trunk over them
    // instead of lifting a shoulder point straight up from its rest X.
    if(rear){
      const theta=atan2(rib.y-hip.y,rib.x-hip.x)+1.373*rear
      rib.x=hip.x+backLength*cos(theta)
      rib.y=hip.y+backLength*sin(theta)
    }
    if(handle){
      // The hindquarters sink a little while the forefeet come together.
      const lean=atan2(rib.y-hip.y,rib.x-hip.x)+.286*handle
      hip.y-=H*.201*handle
      rib.x=hip.x+backLength*cos(lean)
      rib.y=hip.y+backLength*sin(lean)
      meal.grip.set(rib.x+H*1.011,rib.y+H*.236,rib.z)
    }
    mid.copy(hip).lerp(rib,.5)
    mid.y+=H*(.014*breathe+.277*tuck+.04*surface*sin(beat*2)-.154*kick)
    if(surface)mid.z+=span*otterSteer(steerAt,3)*surface
    const slope=atan2(rib.y-hip.y,rib.x-hip.x)-atan2(chest.y-hips.y,spanX)
    delta(0,hips,hip,twist*.42+rollHip,-twist,slope*.723+.589*flex-.21*kick)
    delta(1,spine,mid,rollMid,-twist*.72,slope,size.set(1-flex*.857,1+.013*breathe,1+.02*breathe))
    delta(2,chest,rib,-twist*.55+rollRib,twist*.35,slope*.731-.654*flex)

    const inspect=.097*sin(t*1.243+phase)+.073*sin(t*.71-.3)
    const turn=brock&&watch?.484*badgerScan(seek,1)*scan:0
    let look=frame.lookYaw??(inspect*(1-.37*scan-.76*rest)*(1-.8*brace)*(1-immersion)+turn+
      (surface?surface*otterSteer(steerAt,4)*2.65:0))
    if(handle)look+=(.121*meal.raise-look)*handle
    const sniff=.5+.5*sin(t*(small?7.891:4.71)+phase)
    const dip=clamp(frame.lookDown??feed)
    const rearView=brock&&mode==='alert'?1-scan:0
    const gather=(brock?.121:.168)*gaitPower*cos(beat-1.11)
    skull.copy(head).add(q.subVectors(rib,chest))
    skull.x+=H*(.037*scan-.046*rest+.031*gather-.062*rearView)
    skull.y+=H*(.043*breathe+(collar?0:.044)*wave*gaitPower+.13*scan-.116*rest-.219*tuck-.052*brace)
    skull.z-=H*(.391*sin(look)+.021*sin(t*3.8+phase))
    if(small&&mode==='alert'){
      const tilt=atan2(head.y-chest.y,head.x-chest.x)+.179+.876*rear
      const length=sqrt(max(0,neckLength**2-(skull.z-rib.z)**2))
      skull.x=rib.x+length*cos(tilt)
      skull.y=rib.y+length*sin(tilt)
    }
    let gaze=(brock?-.124:-.076)+.028*sin(3.21*t+phase)+.084*gather+.121*scan-.151*rest-.11*brace
    if(rear)gaze+=rear*(.161+.074*sin(t*4.138+phase))
    if(swim){
      skull.y+=H*(.131*(1-immersion)-.021*surface*sin(beat)-.21*dip+.143*jawAim)
      gaze=.024+.029*surface*sin(beat-1.12)-.719*dip+.18*scan-.057*kick+.062*jawAim
      if(handle){
        // Keep the eye on the food, folding at the base of the neck.
        const theta=.891+.384*meal.raise
        const reach=sqrt(max(0,neckLength**2-(skull.z-rib.z)**2))
        skull.x+=handle*(rib.x+reach*cos(theta)-skull.x)
        skull.y+=handle*(rib.y+reach*sin(theta)-skull.y)
        gaze+=handle*(-.728+.616*meal.raise-gaze)
      }
    }else if(dip||rearView||rest){
      const angle=-(brock?.769:otter?.64:.861)-.057*sniff-(probing?martenProbe(sniffAt,1):0)
      const amount=dip+rearView*.838
      gaze+=(angle-gaze)*amount
      const snout=H*(.122+.036*sniff)+c.noseSize*.446
      const target=snout-height-(nose.x-head.x)*sin(gaze)-(nose.y-head.y)*cos(gaze)
      skull.y+=(target-skull.y)*amount
      skull.x-=H*.212*amount
      if(rest){
        skull.y=H*(otter?.501:brock?.482:small?.511:marten?.408:.474)-height
        gaze+=.038
      }
    }
    scruff.copy(neck)
    scruff.lerp(q.copy(neck).add(temp.subVectors(rib,chest)),.512)
    scruff.addScaledVector(temp.subVectors(skull,head),.488)
    const lean=atan2(skull.y-rib.y,skull.x-rib.x)-atan2(head.y-chest.y,head.x-chest.x)
    delta(3,neck,scruff,rollNeck,look*.49,lean*.816)
    delta(4,head,skull,.041*sin(t*.907+phase)+rollHead,look,gaze)
    const blink=max(.978*rest,.9*brace,.969*pulse(4.87,.11+phase,.19,t),.943*pulse(7.11,3.02+phase,.16,t))
    // Ears trail the skull by a quarter cycle and ring out after it stops.
    const flop=wet?(brock?.4:marten?.75:.55)*(wring(wet,since-.25/wet[0]-.012,1.6/wet[0])-rollHead):0
    for(let i=0;i<2;i++){
      const side=i?1:-1,twitch=pulse(4.33,.12+i*1.55+phase,.3,t)
      delta(5+i,ears[i],ears[i],flop-side*(.04+.261*twitch+.108*scan+.2*brace+(swim?.28:0)),
        -.23*look+side*.214*twitch,.078*sin(t*1.4+i)-.113*rest).premultiply(skin[4])
      q.copy(eyes[i]);q.y-=eyeH*.279*blink
      delta(7+i,eyes[i],q,0,0,0,size.set(1,1-.962*blink,1)).premultiply(skin[4])
    }
    delta(9,jaw,jaw,0,0,-.038*sniff*feed-.011*rest-(c.lip?.444:.152)*gape).premultiply(skin[4])

    tip.copy(tail).applyMatrix4(skin[0])
    q.copy(tail)
    for(let i=0;i<8;i++){
      const u=(i+.5)/8
      const quiet=brock?-.661+.591*u:otter?-.284+.359*u:marten?-.496+.477*u:-.428+.384*u
      // A steer is independent of the paw cycle. Submerged, a vertical
      // wave travels from the pelvis toward the tip, then the back
      // straightens at half a cycle. The return wave is deeper.
      let pitch,yaw
      if(swim){
        const z=2*u-1
        yaw=steerMid+.5*z*(steerTip-steerRoot)+z*z*(.5*(steerRoot+steerTip)-steerMid)
        const delay=.195*u
        pitch=(-.064+.026*sin(beat-u*2.83))*surface+
          dive*(.401*bell(.008+delay,.306+delay,unit)-.526*bell(.548+delay,.831+delay,unit))
      }else{
        pitch=quiet+.058*sin(t*1.117-u*2.137+phase)+.288*spring*sin(beat-2.4*u)+.149*spring+.219*scan+.056*feed
        yaw=(marten?.312:otter?.238:.16)*sin(t*2.412-u*3.414+phase)+
          .129*spring*sin(beat-2.112*u)+(rest?1.48*max(.093,u*1.75):0)+
          (wet?(otter?.5:brock?.7:1)*(.45+.85*u)*wring(wet,since-lag*(1+.9*u),.3/wet[0]):0)
      }
      next.set(-cos(yaw)*cos(pitch),sin(pitch),sin(yaw)*cos(pitch)).multiplyScalar(link).add(tip)
      if(!swim){
        const radius=otter?.397-.282*u:marten?.302:brock?.231:.192
        next.y=max(next.y,-height+H*(radius*(1-u**5)+.058))
      }
      r.copy(q);r.x-=link
      segment(10+i,q,r,tip,next)
      tip.copy(next)
      q.copy(r)
    }

    for(let i=0;i<4;i++){
      const [a,b,c0,d]=legs[i],fore=i<2,side=i%2?1:-1,id=18+i*4
      const pad=paws[i],joint=fore?2:0
      A.copy(a).applyMatrix4(skin[joint])
      let flexion=0,roll=0
      const tuckPaw=fore&&rear?rearCue:0
      const carry=fore&&meal?meal.paws:0
      if(swim){
        const at=mod(unit-.5*(i%2),1)
        if(fore){
          // Keep the shoulder socket under the pelt as the elbow folds.
          A.z-=side*H*.131
          // The forefeet reach briefly before the wrists tuck back.
          // In the submerged glide the forearms stay alongside the ribs.
          const sweep=surface*bell(.36,.762,at)
          D.set(A.x-H*(.377-.615*sweep+.319*dive),A.y-H*(.499+.257*sweep-.208*dive),
            side*H*(.504+.151*sweep-.048*dive))
          roll=-2.307+1.131*sweep-.19*dive
          flexion=.449+.241*(1-sweep)
          if(carry){
            // Roll the pads inward, carrying the fish across the wrists.
            A.x+=H*.088*carry
            D.lerp(q.copy(meal.grip).add(temp.set(-.151*H,-.164*H,side*.253*H)),carry)
            roll+=(.528-roll)*carry
          }
        }else{
          // Surface: alternate. Under water: kick together through
          // poses A-C, coast in D, draw the heels forward in E-G.
          const back=otterKick(at,0),down=otterKick(at,1)
          const stroke=smooth(.024,.367,unit)*(1-smooth(.557,.934,unit))
          const push=surface*back+dive*stroke
          const depth=surface*down+dive*(.29*bell(.004,.365,unit)+.767*bell(.572,.993,unit))
          D.set(A.x-H*(.128+.669*push),A.y-H*(.28+.546*depth-.214*stroke*dive),
            A.z+side*H*(.088+.133*depth))
          roll=-1.263-1.358*push-.196*dive
          flexion=.591-.325*push
        }
        delta(id+3,d,D,0,side*(.167+.172*flexion+.413*carry),roll)
        pad.planted=pad.toeDown=false
        pad.up.copy(pose.up)
      }else{
        const duty=gait?gait[fore?2:3]:1
        const part=gait?mod(cycleAt-gait[5+i],1):0
        const air=clamp((part-duty)/max(.001,1-duty))
        const arc=sin(air*Math.PI)**2
        const scrape=dig&&fore
        const scoop=scrape?mod(t*1.776+.5*i+phase,1):0
        const sweep=scrape?sin(scoop*TAU):0
        const tip0=claws[i]
        const x=tip0.x+H*((fore?-.112:.094)*gaitPower+(fore?.089:.314)*rest+
          (scrape?.322*sweep-.048:0))
        const z=tip0.z*(1+.138*rest)
        const lift=arc*(gait?H*gait[4]*power:0)*(fore?1:.876)+
          (part>duty?rise:0)+(scrape?.199*H*bell(.491,.997,scoop):0)
        rig.place(pad,x,z,part,duty,lift,power,side*H*(.047*arc*gaitPower+.051*sweep))
        const pushOff=smooth(duty*.671,duty,part)*(1-smooth(.09,.74,air))
        roll=-gaitPower*((fore?.429:.553)*pushOff+(fore?.745:.466)*bell(.016,.738,air))-
          (scrape?.481*(.5+.5*cos(scoop*TAU)):0)
        roll-=tuckPaw*(.744+.087*sin(t*5.31+phase+side*.54))
        rig.roll(skin[id+3],tip0,roll)
        D.copy(d).applyMatrix4(skin[id+3])
        pad.planted=pad.toeDown&&abs(roll)<1e-8&&!scrape
        if(scrape)pad.toeDown=false
        if(tuckPaw){
          // The shoulder carries the forearm. Fold the wrist loosely
          // below the sternum as the support transfers to the hind feet.
          q.set(A.x-a.x+H*.17*tuckPaw,A.y-a.y+H*(.118*tuckPaw-.081),0)
          q.y+=H*.019*tuckPaw*sin(4.2*t+side)
          q.z+=side*H*.047*tuckPaw
          D.add(q)
          temp.setFromMatrixPosition(skin[id+3]).add(q)
          skin[id+3].setPosition(temp)
          pad.planted=pad.toeDown=false
        }
        flexion=arc*gaitPower+.536*abs(sweep)
      }
      // Slide the top of the limb inside its own fur sleeve and keep
      // the wrist-to-pad segment straight across the plantar pivot.
      const wanted=D.x-d.x
      if(!swim)A.x+=H*.32*tanh(wanted*(fore?1.262:.618)/H)*(1-tuckPaw)
      const tilt=atan2(c0.x-d.x,c0.y-d.y)
      const angle=tilt+(fore?-.615:.794)*roll-(fore?.271:.199)*flexion
      const shank=d.distanceTo(c0)
      C.set(D.x+sin(angle)*shank,D.y+cos(angle)*shank,D.z+c0.z-d.z)
      const reach=a.distanceTo(b)+b.distanceTo(c0)
      if(swim){
        const fold=fore?-.361-1.955*carry:.556
        C.set(sin(fold),cos(fold),side*(fore?-.231+.809*carry:.116)).setLength(shank).add(D)
        extend(A,C,D,reach,shank)
      }else{
        q.subVectors(C,A)
        const over=q.length()-reach*.939
        const give=.5*(over+sqrt(over*over+H*H*.0037))
        A.addScaledVector(q.normalize(),give)
      }
      elbow(a,b,c0,A,C,B,fore,side,rest,false,true,tuckPaw*.66+.778*carry)
      shaft(id,a,b,A,B)
      shaft(id+1,b,c0,B,C)
      shaft(id+2,c0,d,C,D)
    }
    // A wildlife actor already blends between activities. Standalone
    // samplers interpolate on a contiguous timeline and reset on seek.
    if(previous){
      const blend=transition>-Infinity?smooth(transition,transition+.28,t):1
      if(transition>-Infinity&&blend<1)for(let i=0;i<skin.length;i++){
        if(!blend){skin[i].copy(before[i]);continue}
        before[i].decompose(q,left,size)
        skin[i].decompose(r,right,other)
        skin[i].compose(q.lerp(r,blend),left.slerp(right,blend),size.lerp(other,blend))
      }
      for(let j=0;j<34;j++)previous[j].copy(skin[j])
    }
    for(let i=0;i<4;i++){
      const pad=paws[i]
      q.copy(heel[i]).applyMatrix4(skin[21+i*4])
      offset(pad.position,pose,q.x,q.y,q.z)
      q.copy(claws[i]).applyMatrix4(skin[21+i*4])
      offset(pad.toe,pose,q.x,q.y,q.z)
      if(previous&&t<transition+.28)pad.planted=pad.toeDown=false
    }
    lastTime=t
    lastPeriod=period
    lastMode=mode
    return pose
  }
}

return {mustelidActions,makeMustelid}
})();
// animaJS/src/hoof-breeds.js
const m_hoof_breeds=(()=>{
// Shared by the offline sculptor and the allocation-free motion sampler.
// Anchor types describe anatomy; catalog keys describe the chosen breed.
const rows={
  equine:['bay','grey','draft','pony','foal','donkey','haflinger','friesian','mule','donkey-foal','pony-foal'],
  cattle:['holstein','fleck','highland','bull','buffalo','dairy-calf','swiss','angus','galloway','limousin','jersey','fleck-calf','highland-calf','buffalo-calf'],
  sheep:['sheep','wool-ram','lamb','heath','merino','blackhead','shorn'],
  goat:['dairy','billy','kid','pygmy','boer-goat','alpine-goat'],
  camelid:['alpaca','llama','alpaca-cria','llama-cria'],
  pig:['sow','boar','piglet','mangalica','vietnamese','miniature-pig'],
}
const juvenile=new Set(['foal','donkey-foal','pony-foal','dairy-calf','fleck-calf','highland-calf','buffalo-calf','lamb','kid','piglet','alpaca-cria','llama-cria'])
const portraits={
  haflinger:'draft',friesian:'bay',mule:'donkey','donkey-foal':'donkey','pony-foal':'foal',
  swiss:'bull',angus:'bull',galloway:'bull',limousin:'bull',jersey:'bull',
  'fleck-calf':'dairy-calf','highland-calf':'highland','buffalo-calf':'buffalo',
  heath:'sheep',merino:'sheep',blackhead:'sheep',shorn:'sheep',
  pygmy:'billy','boer-goat':'dairy','alpine-goat':'dairy',
  mangalica:'sow',vietnamese:'boar','miniature-pig':'sow','alpaca-cria':'alpaca','llama-cria':'llama',
}
const traits=new Map()
for(const [family,types] of Object.entries(rows))for(const type of types)
  traits.set(type,Object.freeze({family,young:juvenile.has(type),portrait:portraits[type]??type}))
const other=Object.freeze({family:'wild',young:false})
const hoofBreed=type=>traits.get(type)??other

// Reuse the same optical family for the close coat and silhouette hairs.
function hoofCoat({key,anchors:m}){
  const family=m.family??hoofBreed(m.type).family
  if(m.type==='shorn')return 'short'
  if(family==='sheep'||family==='camelid'||m.type==='mangalica')return 'fleece'
  if(family==='pig'&&key!=='wild-boar'&&key!=='boar-piglet')return 'hide'
  if(family==='equine'||family==='cattle'&&!['highland','highland-calf','galloway'].includes(m.type))return 'short'
  return 'fur'
}

// The pose solver and headless simulation must agree on head elevation.
const nursingPitch=(height,neck,muzzle)=>Math.max(.093,Math.min(.762,.567+1.04*height/(neck+muzzle)))

const farmStockKeys=Object.freeze([
  'haflinger','friesian','mule','donkey-foal','pony-foal',
  'brown-swiss','angus','galloway','limousin','jersey','simmental-calf','highland-calf','buffalo-calf',
  'heath-sheep','merino','blackhead-sheep','shorn-sheep','pygmy-goat','boer-goat','alpine-goat',
  'mangalica','vietnamese-pig','miniature-pig','alpaca-cria','llama-cria',
])

return {hoofBreed,hoofCoat,nursingPitch,farmStockKeys}
})();
// animaJS/src/stock-repose.js
const m_stock_repose=(()=>{
const {Vector3}=three;
const {hoofBreed}=m_hoof_breeds;
const {pastureRest,restTempo}=m_wildlife_gaits;
const {clamp,mod,offset,smooth}=m_frame;
const {readTrack}=m_stride_tracks;
const {greater}=m_joints;

const {sin,cos,sqrt,atan2,max,min,asin,PI}=Math
const mix=(a,b,t)=>a+(b-a)*t

// Wageningen, 25 Hz. Fourth-frame intervals. Separate descent and
// ascent, including the pause on the carpi and the small second dip.
// The first two channels are fractions of the available sacral and
// thoracic travel. The remaining channels steer translation and pitch
// of the neck and head. See docs/MOTION.md for views and inferred parts.
const lie=[
  [0,0,0,-936,-498], [0,0,24,-947,-515], [0,0,67,-898,-485],
  [0,49,116,-824,-421], [0,58,162,-837,-429], [18,61,239,-879,-448],
  [35,119,284,-831,-457], [31,128,349,-849,-447], [18,164,407,-791,-403],
  [9,272,474,-694,-363], [18,423,522,-653,-347], [35,553,554,-596,-291],
  [88,718,574,-552,-246], [140,754,606,-509,-227], [193,758,641,-498,-208],
  [263,819,685,-465,-213], [439,851,755,-444,-198], [632,881,848,-383,-173],
  [912,937,924,-288,-149], [1000,971,980,-134,-124], [1000,991,996,7,-90],
  [1000,1000,1000,103,-63], [1000,1000,1000,132,-48]
]
const rise=[
  [1000,1000,1000,132,-48], [1000,975,1011,144,-74], [1000,843,1043,83,-115],
  [1000,757,1043,62,-57], [975,657,983,-26,21], [924,643,839,-216,56],
  [797,700,717,-335,29], [570,686,642,-282,66], [367,686,623,-249,104],
  [228,671,623,-207,66], [101,629,623,-188,17], [25,600,632,-159,-68],
  [0,557,642,-164,-109], [0,529,670,-139,-129], [0,514,698,-108,-139],
  [0,457,717,-151,-36], [0,414,698,-103,41], [0,343,632,-29,107],
  [13,229,557,-39,124], [25,129,491,-91,64], [25,57,406,-118,23],
  [51,14,349,-129,-34], [57,0,311,-127,-55], [42,0,236,-105,-57],
  [38,8,170,-98,-49], [21,0,123,-68,-35], [4,0,75,-44,-13],
  [0,0,38,-27,-6], [0,0,0,0,0]
]

// Vertical room below the pelvis and brisket, and carpal padding,
// in thousandths of wither height. Measured on the weighted coat,
// including the udder. Do not transfer a dairy calf’s clearance to a Highland cow.
const travel={
  holstein:[377,463,31],fleck:[322,418,32],highland:[181,277,36],
  bull:[315,287,39],'dairy-calf':[502,493,29],buffalo:[253,302,39],
  swiss:[336,429,32],angus:[287,338,37],galloway:[255,302,38],
  limousin:[347,392,33],jersey:[382,459,29],'fleck-calf':[516,510,29],
  'highland-calf':[413,398,30],'buffalo-calf':[488,474,31],
  sheep:[316,353,33],'wool-ram':[344,316,37],lamb:[428,402,32],
  heath:[355,378,31],merino:[279,316,36],blackhead:[315,348,34],
  shorn:[393,453,32],dairy:[401,477,30],billy:[404,419,34],
  kid:[505,544,30],pygmy:[294,371,39],'boer-goat':[339,418,37],
  'alpine-goat':[430,505,30],alpaca:[406,425,32],llama:[428,448,30],
  'alpaca-cria':[524,525,29],'llama-cria':[542,554,28],
  sow:[326,287,40],boar:[331,296,40],piglet:[403,388,37],
  mangalica:[282,248,43],vietnamese:[170,142,47],'miniature-pig':[282,247,40],
  'wild-boar':[351,288,42],'wild-sow':[375,330,41],'boar-piglet':[399,339,39],
  stag:[560,516,25],hind:[582,551,25],calf:[605,580,26],
  roe:[603,573,25],doe:[601,576,25],fawn:[621,604,26],
  fallow:[558,521,25],dama:[583,554,25],sika:[541,503,25],
  elk:[571,553,25],caribou:[520,459,28],
  bay:[487,487,32],grey:[500,502,32],draft:[430,424,37],
  pony:[402,393,35],foal:[608,622,31],donkey:[473,471,31],
  haflinger:[453,449,35],friesian:[470,468,33],mule:[522,510,31],
  'donkey-foal':[585,597,31],'pony-foal':[555,555,32]
}

// Efrem Efre, 25 Hz. Frames 246–338, every fourth frame.
// A separate back contour helps where the coat hides the sacrum.
// The two extra channels describe the tail and the turn of the head.
const goatLie=[
  [0,0,0,-937,-147,1764,-34],[10,29,19,-966,-172,1732,-107],[14,48,29,-983,-197,1625,-266],
  [32,48,55,-995,-200,1449,-427],[53,91,135,-890,-165,1522,-512],[95,126,245,-798,-136,1609,-523],
  [130,139,328,-767,-116,1483,-445],[147,169,365,-743,-105,1496,-391],[171,224,369,-687,-97,1250,-327],
  [205,313,332,-604,-85,1046,-254],[244,422,295,-471,-65,773,-291],[304,498,292,-447,-102,649,-348],
  [424,561,379,-491,-178,569,-398],[596,675,509,-430,-201,538,-440],[776,806,686,-231,-157,461,-451],
  [882,868,804,-84,-104,543,-414],[962,884,881,-46,-74,653,-403],[1000,893,954,-21,-44,867,-432],
  [1000,895,999,5,-5,943,-418],[1000,898,1006,63,48,919,-405],[1000,896,983,115,57,918,-429],
  [995,927,974,105,57,887,-442],[996,983,991,95,22,876,-438],[1000,1000,1000,132,-48,879,-413]
]
// Zoo Augsburg, 25 Hz. Frames 148–200 then a return to the
// upright neck instead of continuing onto the side to dust bathe.
const alpacaLie=[
  [0,0,0,-391,-63],[0,28,10,-300,-9],[0,5,13,-230,73],
  [50,126,99,-177,-50],[152,395,271,-107,-41],[142,569,357,-219,-88],
  [141,728,407,-341,-190],[215,797,441,-497,-206],[432,912,588,-722,-146],
  [707,932,751,-951,-212],[796,851,788,-925,-240],[841,893,869,-824,-245],
  [900,900,933,-829,-216],[988,971,1000,-825,-201],[1000,995,1000,-741,-127],
  [1000,1000,1000,-538,-65],[1000,1000,1000,-204,-46],[1000,1000,1000,-11,-62],
  [1000,1000,1000,82,-34]
]
// Ira Lem, 29.97 Hz. Frames 326–398 and a brief exit to neutral.
const llamaRise=[
  [1000,1000,1000,82,-34],[927,1000,939,-9,126],[871,947,863,-100,222],
  [843,885,805,-182,211],[820,795,704,-291,181],[780,640,568,-461,110],
  [700,547,447,-614,95],[619,583,347,-651,94],[496,592,271,-595,92],
  [338,535,217,-499,110],[219,489,183,-392,123],[137,423,160,-304,137],
  [74,336,147,-265,133],[45,258,140,-274,136],[27,173,117,-307,114],
  [22,111,74,-333,99],[32,59,52,-350,117],[18,22,32,-375,100],
  [0,0,0,-384,76],[0,0,0,-227,-24],[0,0,0,-42,0],
  [0,0,0,0,0]
]

// Channels are indexed by actual trial time. Each pair marks release
// and transfer of support for one foot, far fore, near fore, far hind,
// near hind. A carpus can support the chest while the hoof is folded.
const cattle={
  down:lie,up:rise,lead:.94,...pastureRest.bull,
  fold:[.136,1.404,1.412,1.891,-.168,.313,.361,.795],
  stand:[2.79,3.425,2.04,2.68,3.184,3.578,3.873,4.391]
}
const caprine={
  down:goatLie,up:rise,lead:.793,...pastureRest['billy-goat'],
  fold:[.72,1.247,1.491,1.797,.054,.422,.628,1.013],
  stand:[1.417,1.743,1.032,1.348,1.593,1.816,1.957,2.211]
}
const ovine={...caprine,...pastureRest.ram}
const camelid={
  down:alpacaLie,up:llamaRise,lead:.469,...pastureRest.alpaca,
  fold:[.254,.739,.783,1.244,-.201,.237,.334,.753],
  stand:[1.617,2.146,1.192,1.456,1.156,1.491,1.595,1.974]
}
// USDA pasture sequence. Frames 7468–7555 at 30000/1001 fps,
// every third frame and a short return to the resting head position.
// The last column follows the turn of the snout.
const pigRise=[
  [1000,1000,1000,-86,-77,96],[1000,989,1000,-78,-72,100],[1000,945,1000,-72,-80,110],
  [1000,906,995,34,12,137],[1000,883,959,63,36,199],[1000,872,890,6,-13,261],
  [1000,868,839,-24,-39,325],[1000,846,865,109,77,376],[996,806,919,248,197,409],
  [992,773,922,278,223,382],[998,780,897,255,203,340],[993,767,810,277,222,243],
  [980,697,708,351,290,168],[971,553,613,377,326,109],[980,370,509,330,271,54],
  [990,215,403,229,181,36],[998,121,318,165,125,39],[994,57,252,57,31,56],
  [961,15,182,-115,-118,79],[804,9,85,-320,-296,116],[551,46,33,-450,-408,159],
  [419,46,49,-349,-320,169],[418,8,67,-211,-201,166],[378,11,41,-181,-175,210],
  [251,80,40,-191,-184,291],[103,164,65,-140,-139,277],[19,170,69,-18,-34,238],
  [1,184,55,136,99,188],[0,120,9,74,47,119],[0,73,0,-38,-53,77],
  [0,28,0,-32,-28,43],[0,6,0,-11,-7,14],[0,0,0,0,0,0]
]
// Stabilized side view, 60 Hz, frames 84-184 of a pig that lies down
// while it is rubbed. It supplies the order and the shape: the shoulder
// drops onto the carpi, pauses, and the croup follows. The interval is
// stretched for voluntary rest, with the longer kneeling phase from
// Mumm et al. (2020). Neck and snout channels are inferred.
const pigLie=[
  [0,0,0,0,0,0],[0,12,24,-61,-73,71],[4,71,66,-117,-128,119],
  [11,214,118,-97,-88,128],[23,391,169,-42,-31,116],[41,489,214,3,8,101],
  [68,537,262,21,29,89],[104,571,313,29,38,74],[163,604,367,37,46,61],
  [251,641,431,42,49,52],[367,692,511,45,47,47],[493,751,603,44,41,46],
  [631,816,702,39,34,51],[768,883,801,27,21,61],[879,938,887,6,1,72],
  [953,976,951,-28,-29,83],[991,995,988,-62,-58,91],[1000,1000,1000,-86,-77,96]
]
const porcine={
  down:pigLie,up:pigRise,lead:.428,...pastureRest.pig,
  fold:[.284,.793,.846,1.397,2.063,2.571,2.718,3.264],
  stand:[.762,1.098,1.174,1.574,1.413,1.738,2.034,2.455]
}
// Bui My, red deer, trail camera, 30 Hz. Frames 340–436, every fourth.
// The shoulder drops in two stages, one for each carpus, before the
// croup follows. Shoulder and eye are traced, the croup is estimated.
// The kneeling shoulder is raised so the pelvis can stay over the hocks.
const deerLie=[
  [0,0,0,-800,-60], [2,35,48,-867,-77], [4,95,95,-890,-93], [6,215,142,-870,-110],
  [9,400,190,-823,-133], [11,545,245,-820,-156], [13,575,300,-860,-179], [15,575,343,-807,-196],
  [40,630,387,-733,-207], [62,745,430,-640,-218], [85,810,473,-747,-229],
  [125,825,517,-860,-240], [165,833,560,-980,-235], [218,842,617,-1033,-230],
  [270,850,673,-1058,-225], [385,870,730,-1055,-220], [560,890,787,-1052,-198],
  [720,920,843,-1017,-175], [870,950,900,-950,-152], [960,975,950,-843,-130],
  [1000,1000,1000,-713,-114], [1000,1000,1000,-560,-97], [1000,1000,1000,-313,-81],
  [1000,1000,1000,-83,-64], [1000,1000,1000,132,-48]
]
// Inferred descent. The horse gathers its hind feet, sinks onto both
// carpi and drops the croup soon after.
const horseLie=[
  [0,0,0,-1010,-260], [18,14,27,-1007,-252], [36,27,54,-1003,-243], [63,65,81,-998,-235],
  [92,110,108,-944,-226], [126,190,155,-890,-218], [164,298,218,-835,-209],
  [208,425,281,-772,-198], [262,546,352,-709,-186], [339,621,449,-677,-174],
  [440,673,546,-650,-163], [602,732,643,-623,-151], [754,801,732,-563,-135],
  [892,875,813,-499,-117], [957,934,894,-435,-100], [992,978,965,-324,-82],
  [1000,995,992,-209,-65], [1000,1000,1000,-94,-52], [1000,1000,1000,-41,-42],
  [1000,1000,1000,9,-31], [1000,1000,1000,60,-20]
]
// Hanging With Horses, “Bob”, 30 Hz. Both shoes are braced ahead of the
// chest before it lifts. One quick push raises the pelvis. Intervals
// of 0.1 s with the lead-in, neck and hidden feet inferred.
const horseRise=[
  [1000,1000,1000,60,-20], [1000,1000,1000,40,-28], [1000,1000,1000,20,-36],
  [1000,1000,1000,-50,-44], [1000,1000,1000,-120,-52], [1000,1000,1000,-190,-60],
  [1000,1000,1000,-225,-53], [1000,1000,1000,-260,-47], [1000,970,975,-205,-40],
  [1000,940,950,-150,-7], [1000,865,925,-60,27], [1000,790,900,30,60], [1000,700,850,50,53],
  [992,610,800,70,47], [985,515,750,-10,40], [940,420,700,-90,10], [830,327,600,-215,-20],
  [660,235,500,-340,-50], [470,172,400,-375,-80], [300,110,317,-410,-70], [170,72,233,-345,-60],
  [80,35,150,-280,-50], [25,17,107,-200,-40], [0,0,63,-120,-30], [0,0,20,-80,-20],
  [0,0,10,-40,-10], [0,0,0,0,0]
]
const cervine={
  down:deerLie,up:rise,lead:.533,...pastureRest['red-deer'],
  fold:[.27,.67,.87,1.27,1.58,1.99,2,2.43],
  stand:[1.509,1.856,1.099,1.436,1.696,1.934,2.084,2.355]
}
const equine={
  down:horseLie,up:horseRise,lead:.63,...pastureRest.horse,
  fold:[.33,.83,.84,1.3,-.23,.12,.13,.49],
  stand:[.32,.76,.93,1.39,1.13,1.39,1.4,1.66]
}
const byFamily={cattle,sheep:ovine,goat:caprine,camelid,pig:porcine,equine,deer:cervine}

function makeRepose({m,key,cervid,pose,feet,toes,parts,hips,chest,spine,chain,solve,support,local,relative}){
  const {height:H,type}=m,fit=travel[key]??travel[type]
  if(!fit)return null
  const {delta,shaft,elbow,extend}=solve
  const {skin,paws}=pose
  const breed=hoofBreed(type),track=byFamily[cervid?'deer':breed.family]??cattle
  const pig=track===porcine,young=breed.young||cervid&&(type==='calf'||type==='fawn')
  const {upTime,downTime,lead}=track
  const tempo=restTempo(track,young)
  const A=new Vector3(),B=A.clone(),C=A.clone(),D=A.clone(),K=A.clone(),point=A.clone(),tmp=A.clone()
  const bodyLength=chest.x-hips.x
  const headDrop=key==='boar-piglet'?.255:young?.166:type==='vietnamese'?.183:
    key==='wild-boar'||key==='wild-sow'?.091:type==='miniature-pig'?.069:type==='mangalica'?.033:0
  const slide=min((pig?.271:.466)*H,.583*bodyLength)
  const wrist=fit[2]*.001*H
  const posture={eyes:0,neck:0,face:0,weight:0,grazing:0,turn:0,dock:0,legs}
  let back,front,clock,up,phase,weight,roll,lean
  function move(age,left){
    const scale=clamp((age+left-.51)/((upTime+downTime)*tempo),.572,1)*tempo
    up=left<=upTime*scale
    clock=up?upTime-left/scale:age/scale-lead
    phase=clamp(clock/(up?upTime:downTime-lead))
    const curve=up?track.up:track.down
    back=clamp(.001*readTrack(curve,phase,0))
    // The short rise has more pelvic travel per second. Spread the
    // main push over the adjacent phases while both wrists support it.
    if(up&&(track===caprine||track===ovine||track===cervine)&&phase<.5){
      const blend=.265*(1-smooth(.393,.5,phase))
      const sides=readTrack(curve,max(phase-.079,0),0)+readTrack(curve,phase+.079,0)
      back=clamp(back+blend*(.001*sides-2*back))
    }
    front=clamp(.001*readTrack(curve,phase,1))
    weight=up?1-smooth(upTime-.43,upTime,clock):smooth(-lead,-.082,clock)
    if(weight<=0)return null
    const retreat=slide*(pig?.536*.001*readTrack(curve,phase,2)+.464*back:.001*readTrack(curve,phase,2))
    const beats=up?track.stand:track.fold
    const lock=up?1-smooth(.002,.1295*upTime,clock):smooth(.799,.977,phase)
    const sway=up?.052*sin(PI*smooth(beats[2]-.16,beats[3]+.106,clock))-.036*sin(PI*smooth(beats[0]+.08,beats[1]+.047,clock)):
      .046*sin(PI*smooth(beats[0]-.073,beats[1]-.068,clock))-.043*sin(PI*smooth(beats[2]-.149,beats[3]+.052,clock))
    const hipDrop=H*fit[0]*.001*back,ribDrop=H*fit[1]*.001*front
    const bend=.117*H*front*(1-front)
    const pitch=asin(clamp((hipDrop-ribDrop-bend)/bodyLength,-.74,.74))
    const shorten=.5*bodyLength*(1-cos(pitch))
    lean=pitch
    roll=.049*lock+sway
    A.copy(hips).applyMatrix4(skin[0])
    B.copy(chest).applyMatrix4(skin[2])
    A.x+=shorten-retreat
    B.x-=shorten+retreat
    A.y-=hipDrop
    B.y-=ribDrop+bend
    A.z+=roll*.33*H
    B.z+=sway*.684*H
    delta(0,hips,A,roll,0,pitch*.663)
    K.copy(A).lerp(B,.536)
    if(type==='vietnamese'){
      // Under load the low belly broadens without pulling the back
      // towards the ground. Keep the two limb girdles rigid.
      const compress=.159*(.51*back+.49*front)
      K.y+=.36*H*compress
      delta(1,spine,K,.66*roll,0,pitch,tmp.set(1,1-compress,1+.637*compress))
    }else delta(1,spine,K,.66*roll,0,pitch)
    delta(2,chest,B,.76*sway,0,pitch*.826)
    posture.neck=.001*readTrack(curve,phase,3)-(pig?0:.137*front*(1-back))
    posture.face=.001*readTrack(curve,phase,4)
    // The goat turns its head as the far carpus drops and briefly
    // raises the tail. Only the goat builds have an upright dock.
    const turning=curve===goatLie
    posture.turn=pig?.001*readTrack(curve,phase,5):turning?.001*readTrack(curve,phase,6):track===caprine||track===ovine?-.413*lock-.61*sway:.413*lock-.61*sway
    posture.dock=track===caprine?weight*(up?.879*(1-smooth(.067,.626,phase)):.001*readTrack(curve,phase,5)):0
    posture.grazing=up||track!==cattle?0:weight*(1-smooth(2.31,3.535,clock))
    if(pig){
      const tuck=headDrop*front
      posture.neck-=tuck
      posture.face-=.862*tuck
      posture.eyes=up?1-smooth(.011,.248,clock):smooth(.846,1,phase)
    }
    posture.weight=weight
    pose.state=up?'rising':phase>=1?'resting':'settling'
    pose.action=up?'Getting up':phase>=1?'Resting':'Lying down'
    return posture
  }
  return (time,mode,age,left)=>{
    if(mode==='rise'){
      const t=mod(time,16)
      age=t-.38
      left=8.41+upTime*tempo-t
    }else if(left==null||age+left<.572*(downTime+upTime)*tempo+.51)return null
    return move(age,left)
  }

  // The barrel moves past three different supports. A flexed front
  // cannon points backwards from a fixed carpus. On the way out the hoof
  // swings forwards beyond the wrist before taking the load from it.
  function legs(time){
    const t=clock,beats=up?track.stand:track.fold
    for(let i=0;i<4;i++){
      const fore=i<2,near=i%2,side=near?1:-1,id=18+i*4
      const [a,b,h,d]=parts[i],f=feet[i],contact=paws[i]
      const lower=h.distanceTo(d),upper=b.distanceTo(a)+h.distanceTo(b)
      const theta=atan2(h.x-d.x,h.y-d.y)
      const swingPhase=smooth(beats[2*i],beats[2*i+1],t)
      const step=up?1-swingPhase:swingPhase
      const folded=fore?step:0
      const swing=sin(PI*step)
      const spread=fore?.024:track===cattle?.036:.018
      point.copy(f)
      point.x-=slide*step*(fore?pig?.763:.362:track===cattle?.468:pig?.309:.415)
      point.z+=H*step*side*spread
      support(time,point,K,contact.up)
      local(point,K)
      relative(tmp,contact.up)
      const tiltX=atan2(tmp.z,tmp.y),tiltZ=-atan2(tmp.x,tmp.y)
      const loaded=step<=0||!fore&&step===1
      const kick=up&&fore?swing*smooth(.87,.211,step):0
      const pitch=fore?tiltZ*(1-folded)-1.967*folded+.326*kick:
        tiltZ-.471*swing
      let angle=fore?mix(theta,1.818,folded)-1.314*kick:
        mix(theta,-1.318,back)-.169*swing-.256*front*(1-back)
      // Work from the individual sloping print. Move only the swinging
      // foot off the soil. All four links share exact end points.
      K.copy(point)
      if(!fore)K.y+=H*.094*swing
      delta(id+3,f,K,tiltX*(1-folded),0,pitch)
      D.copy(d).applyMatrix4(skin[id+3])
      // The hind cannon folds along the ground. Work back from the
      // planted toe so the hock can settle without the hoof sliding.
      if(!fore){
        const y=point.y+wrist+(pig?-.009*H:0)+H*(young&&track===cattle?.017:.004)
        const flank=-Math.acos(clamp((y-D.y)/lower,-.42,.997))
        angle=mix(angle,flank,smooth(.282,.953,back))
      }
      C.set(sin(angle)*lower,cos(angle)*lower,h.z-d.z).add(D)
      if(fore&&folded>0){
        const lift=.078*swing+.026*kick
        const height=point.y+mix(h.y-f.y,wrist,folded)+H*lift
        const x=point.x+(h.x-f.x)*(1-folded)+H*(.043*swing+.054*kick)
        tmp.set(x-C.x,height-C.y,0)
        K.add(tmp);C.add(tmp);D.add(tmp)
        // Keep the outside of the cloven tip above the pasture as it
        // turns through the vertical on the way to the ground.
        const extent=H*.069*(Math.hypot(sin(pitch),.065)-.065)
        const clearance=greater(0,point.y-K.y+extent,H*.096*swing)
        C.y+=clearance;D.y+=clearance;K.y+=clearance
        delta(id+3,f,K,tiltX*(1-folded),0,pitch)
      }
      A.copy(a).applyMatrix4(skin[fore?2:0])
      if(fore){
        A.y+=H*(.118*back+.016*swing)
        A.x+=H*(.053*folded-.053*back+.041*kick)
      }else A.y+=H*(young&&track!==cattle?.046:.019)*back
      if(pig&&!fore){
        // Keep the folded stifle above the hock as the upper body
        // braces. A raised chest changes the effective thigh clearance.
        A.y+=.045*H*back*(1-front)
      }
      A.z+=H*(fore?.005*front:.034*back)*side
      if(fore){
        const dist=A.distanceTo(C)
        if(dist>upper*.911){
          const soft=upper*(.911+.077*(1-Math.exp((.911-dist/upper)/.077)))
          A.lerp(C,1-soft/dist)
        }
      }else extend(A,C,D,upper,lower)
      elbow(a,b,h,A,C,B,fore,side,.19,false,true)
      tmp.copy(a).applyMatrix4(skin[fore?2:0]).lerp(A,fore?.846:.661)
      delta(14+i,a,tmp,roll,0,.673*lean+(fore?-.214*folded:.386*back))
      shaft(id,a,b,A,B)
      shaft(id+1,b,h,B,C)
      shaft(id+2,h,d,C,D)
      contact.planted=contact.toeDown=loaded
      tmp.copy(toes[i]).applyMatrix4(skin[id+3])
      offset(contact.toe,pose,tmp.x,tmp.y,tmp.z)
      offset(contact.position,pose,K.x,K.y,K.z)
    }
    // From the tail head to the switch, keep each joint attached as
    // the hair settles to one side of the hocks.
    if(chain&&back>0){
      A.copy(chain[0]).applyMatrix4(skin[0])
      let angle=0
      for(let j=0;j<chain.length-1;j++){
        const id=j?33+j:10,length=chain[j].distanceTo(chain[j+1])
        B.copy(chain[j+1]).applyMatrix4(skin[id]).sub(A).setLength(length).add(A)
        const floor=feet[0].y+H*(.062-j*.009)
        const y=max(floor,B.y)
        const tilt=clamp((y-A.y)/length,-.996,.45)
        const run=length*sqrt(1-tilt*tilt)
        const bend=1.122+.101*sin(time*1.573-j*.39)
        C.set(-run*cos(bend),length*tilt,run*sin(bend)).add(A)
        B.lerp(C,smooth(.044,.751,back)).sub(A).setLength(length).add(A)
        angle=atan2(B.x-A.x,A.y-B.y)
        shaft(id,chain[j],chain[j+1],A,B)
        A.copy(B)
      }
      delta(37,chain[4],A,0,.28*back,angle)
    }
  }
}

return {makeRepose}
})();
// animaJS/src/equine-strides.js
const m_equine_strides=(()=>{
// E. Muybridge, Animal Locomotion 598, 621 and 626. The canter fit
// also uses RDNE Stock project's filmed side pass (Pexels 8624901).
// Source details, timing and coordinate transforms are in docs/MOTION.md.
// A stroke runs from breakover to the next print in thousandths:
// travel between prints, clearance in wither heights, foot pitch and
// angle of the cannon measured upwards from the fetlock (milliradians).

const trotFore=[
  [0,0,-1019,607],[26,33,-1322,701],[88,73,-1415,844],
  [176,109,-1420,981],[278,125,-1420,1034],[384,118,-1420,933],
  [491,93,-1420,671],[601,64,-1395,311],[711,43,-1223,-47],
  [815,32,-785,-326],[904,26,-291,-493],[970,17,47,-558],
  [1000,0,145,-559]
]

const trotHind=[
  [0,0,-1167,401],[30,27,-1347,316],[94,63,-1413,229],
  [174,93,-1397,189],[260,99,-1259,159],[359,84,-936,45],
  [476,74,-535,-196],[605,81,-223,-497],[726,92,-92,-730],
  [825,84,-69,-812],[904,53,-12,-765],[968,20,101,-675],
  [1000,0,149,-612]
]

const horseTrot={
  timing:[0.5,0,0,0.5],duty:[0.47,0.47,0.418,0.418],
  advance:[0.054,0.054,-0.031,-0.031],
  limbs:[trotFore,trotFore,trotHind,trotHind],
  // Spine pitch, vertical travel, poll lift, reach, head pitch.
  body:[
    [1,18,6,-12,-37],[-16,12,14,-7,-12],[5,4,3,3,7],
    [11,-8,-4,-12,14],[-5,-17,-4,0,-11],[-21,-14,1,22,-2],
    [-1,-1,-2,5,37],[25,14,-7,-7,-4]
  ]
}

const canterFore=[
  [0,0,-1128,785],[35,61,-1356,928],[113,105,-1419,1051],
  [212,129,-1420,1059],[324,142,-1420,949],[444,149,-1409,689],
  [560,132,-1327,359],[661,94,-1090,71],[757,58,-747,-176],
  [845,45,-424,-399],[918,30,-216,-516],[974,17,-7,-518],
  [1000,0,128,-447]
]

const canterLeadFore=[
  [0,0,-1140,728],[33,67,-1359,874],[101,108,-1419,952],
  [180,107,-1420,932],[268,108,-1420,835],[362,112,-1420,722],
  [466,118,-1410,551],[573,108,-1331,289],[685,86,-1082,22],
  [792,68,-714,-210],[890,52,-406,-450],[966,33,-159,-610],
  [1000,0,21,-630]
]

const canterHind=[
  [0,0,-979,468],[29,47,-1266,443],[98,79,-1401,327],
  [195,98,-1410,162],[307,97,-1293,-109],[421,90,-913,-312],
  [536,89,-639,-550],[651,96,-411,-758],[758,96,-241,-875],
  [850,80,-123,-908],[918,59,13,-815],[972,30,60,-708],
  [1000,0,71,-627]
]

const canterLeadHind=[
  [0,0,-447,292],[27,46,-842,271],[86,92,-1245,180],
  [170,108,-1327,5],[281,100,-1055,-247],[400,87,-701,-523],
  [507,90,-443,-759],[603,113,-212,-924],[694,128,-79,-1025],
  [792,119,44,-1078],[891,89,136,-1056],[968,47,155,-974],
  [1000,0,155,-889]
]

const horseCanter={
  timing:[0.232,0.429,0,0.232],duty:[0.309,0.378,0.389,0.329],
  advance:[0.004,0.048,-0.064,0.034],
  limbs:[canterFore,canterLeadFore,canterHind,canterLeadHind],
  // Spine pitch, vertical travel, poll lift, reach, head pitch.
  body:[
    [14,32,1,-14,-100],[52,16,-1,-38,-86],[79,-1,-4,-46,-43],
    [82,-18,-8,-41,12],[64,-35,-7,-34,56],[39,-49,0,-30,72],
    [23,-53,4,-25,64],[16,-47,-1,-12,51],[7,-33,-12,8,50],
    [-14,-18,-18,27,59],[-45,-3,-12,37,64],[-73,11,5,40,52],
    [-84,26,20,42,22],[-77,40,22,43,-17],[-55,47,14,36,-57],
    [-24,44,5,15,-88]
  ]
}

const gallopFore=[
  [0,0,-1209,880],[32,135,-1374,1208],[103,252,-1419,1367],
  [197,309,-1420,1388],[295,302,-1420,1355],[389,254,-1419,1144],
  [490,188,-1389,681],[602,138,-1194,189],[718,133,-722,-206],
  [824,146,-161,-521],[913,125,110,-745],[974,65,145,-766],
  [1000,0,114,-607]
]

const gallopLeadFore=[
  [0,0,-1211,961],[34,176,-1375,1209],[112,342,-1419,1362],
  [212,415,-1420,1387],[317,388,-1420,1310],[420,327,-1419,957],
  [523,264,-1344,573],[626,204,-1020,294],[727,170,-693,-6],
  [822,173,-388,-394],[906,164,-57,-716],[971,98,123,-799],
  [1000,0,154,-695]
]

const gallopHind=[
  [0,0,-668,581],[22,121,-1195,764],[63,253,-1395,938],
  [128,322,-1400,936],[223,300,-1390,621],[336,236,-1367,89],
  [451,183,-1112,-399],[562,158,-624,-734],[668,164,-260,-986],
  [770,181,-112,-1155],[872,162,12,-1145],[960,91,128,-976],
  [1000,0,154,-810]
]

const gallopLeadHind=[
  [0,0,-748,662],[33,126,-1222,870],[103,267,-1396,970],
  [182,309,-1391,810],[275,239,-1367,333],[391,179,-1188,-286],
  [508,187,-750,-756],[605,212,-294,-1021],[699,223,-30,-1225],
  [804,236,106,-1368],[901,218,149,-1320],[970,127,143,-1109],
  [1000,0,101,-917]
]

const horseGallop={
  timing:[0.299,0.499,0,0.174],duty:[0.226,0.278,0.256,0.23],
  advance:[0.031,0.057,-0.033,-0.048],
  limbs:[gallopFore,gallopLeadFore,gallopHind,gallopLeadHind],
  // Spine pitch, vertical travel, poll lift, reach, head pitch.
  body:[
    [-18,29,13,-44,9],[-25,18,10,-15,-13],[-29,4,3,18,-26],
    [-26,-9,0,42,-38],[-13,-20,2,46,-54],[8,-28,-1,36,-67],
    [28,-30,-16,24,-68],[36,-27,-33,20,-53],[31,-19,-37,22,-28],
    [16,-12,-19,22,-2],[3,-6,8,14,20],[-2,0,24,-1,42],
    [0,8,20,-20,62],[1,20,8,-38,71],[-2,30,2,-52,63],
    [-9,34,7,-56,38]
  ]
}

// Two filmed jumps and Daisy's lateral exposures. Register the clocks
// at final hind release and first fore contact. Non-looping curves.
// Body: thoracic pitch, poll elevation, neck reach, muzzle pitch, dock elevation.
// Feet: reach in heights, depth in limb lengths, cannon, hoof roll,
// half-difference in reach and depth of the visible pair. Thousandths.
const horseJump={
  body:[
    [52,73,1,-31,889],[92,85,-10,-12,927],[152,78,-7,7,1041],
    [188,81,3,11,1197],[202,100,11,-15,1300],[219,79,10,-34,1323],
    [234,55,2,-46,1291],[259,41,-3,-50,1250],[287,31,4,-59,1243],
    [267,39,9,-52,1269],[201,65,-7,-14,1291],[131,100,-34,25,1278],
    [51,153,-45,65,1236],[-40,191,-37,118,1233],[-119,186,-28,149,1334],
    [-182,182,-31,145,1509],[-225,162,-33,109,1706],[-256,101,-30,43,1925],
    [-279,12,-24,-36,2169],[-285,-48,-26,-80,2420],[-257,-77,-26,-87,2654],
    [-195,-91,-23,-106,2805],[-124,-91,-22,-106,2773],[-62,-49,-51,-50,2551],
    [-18,6,-91,-14,2301]
  ],
  fore:[
    [-251,879,564,-972,68,111],[-192,768,564,-1346,-1,136],[-126,601,679,-1522,-50,118],
    [-63,512,670,-1625,-61,91],[19,429,651,-1637,-41,65],[65,435,683,-1562,-1,61],
    [89,495,639,-1482,32,46],[72,544,487,-1567,74,3],[59,532,535,-1607,94,4],
    [41,512,530,-1640,98,38],[42,544,451,-1616,113,69],[118,556,267,-1466,127,81],
    [254,652,214,-1177,125,70],[299,774,153,-715,96,57],[302,909,105,-274,58,28],
    [275,964,-154,-115,91,-6],[211,985,-337,38,155,-13]
  ],
  hind:[
    [-438,988,408,-863,80,5],[-456,943,463,-1041,74,15],[-484,890,551,-1213,61,22],
    [-514,840,549,-1232,49,23],[-538,770,367,-1364,40,21],[-473,708,136,-1506,29,9],
    [-406,630,17,-1606,21,4],[-367,564,-53,-1646,22,9],[-345,515,-131,-1653,23,14],
    [-334,473,-207,-1652,17,14],[-313,452,-269,-1620,12,9],[-237,476,-431,-1470,18,3],
    [-182,537,-620,-1238,30,-2],[-137,616,-759,-956,21,6],[-30,722,-807,-662,4,6],
    [56,827,-645,-275,16,2],[111,926,-544,-11,49,-7]
  ]
}

return {horseTrot,horseCanter,horseGallop,horseJump}
})();
// animaJS/src/stock-strides.js
const m_stock_strides=(()=>{
// Fitted in profile from timed exposures (E. Muybridge, plates
// 672, 675 and 678) with separate modern stance measurements.
// Swing: print-to-print progress, toe lift as a fraction of height,
// shoe pitch and lower joint angle. The body repeats at each beat.
// Units are thousandths as in equine-strides.js. See docs/MOTION.md.
const diagonal=(front,rear,body,offset,foreDuty,hindDuty,reach)=>({
  timing:[.5,0,offset,.5+offset],
  duty:[foreDuty,foreDuty,hindDuty,hindDuty],
  advance:[reach,reach,-reach,-reach],
  limbs:[front,front,rear,rear],
  body,
})

const cattleFront=[
  [0,0,-871,731],[22,19,-1177,866],[69,42,-1421,1004],[136,61,-1452,1081],
  [218,69,-1452,1076],[310,66,-1452,982],[407,53,-1451,804],[512,36,-1347,556],
  [629,22,-1091,266],[756,14,-684,-25],[877,10,-224,-272],[965,6,142,-440],
  [1000,0,153,-519]
]
const cattleRear=[
  [0,0,-901,339],[29,7,-994,312],[93,13,-1043,222],[177,14,-1014,62],
  [273,12,-929,-140],[372,11,-808,-345],[468,14,-657,-516],[561,22,-476,-632],
  [656,30,-270,-696],[759,35,-62,-724],[868,30,115,-737],[960,17,153,-744],
  [1000,0,153,-747]
]
const cattleBody=[
  [2,12,-1,18,8],[1,15,2,5,40],[-2,8,8,-7,42],[-7,0,1,-7,5],
  [-6,-6,-9,-7,-30],[1,-13,-7,-10,-31],[6,-14,3,-4,-21],[4,-2,4,12,-13]
]
const cattleTrot=diagonal(cattleFront,cattleRear,cattleBody,.082,.561,.585,.062)

const pigFront=[
  [0,0,-1093,956],[36,73,-1117,1036],[127,145,-1181,1105],[234,182,-1288,1125],
  [326,176,-1407,1070],[405,140,-1452,915],[488,99,-1452,651],[591,74,-1321,311],
  [711,68,-1067,-35],[830,69,-745,-310],[923,60,-414,-472],[979,32,-127,-528],
  [1000,0,59,-531]
]
const pigRear=[
  [0,0,-1281,260],[35,29,-1260,177],[109,49,-1159,105],[194,60,-974,42],
  [287,66,-755,-54],[394,72,-557,-196],[518,76,-408,-353],[651,75,-295,-477],
  [776,66,-184,-531],[875,49,-51,-516],[941,30,94,-465],[981,12,153,-417],
  [1000,0,153,-392]
]
const pigBody=[
  [2,-1,-13,11,-31],[13,10,-22,6,-25],[15,10,-14,-4,14],[8,10,-1,-7,41],
  [-1,9,7,-6,25],[-10,-3,15,-5,-1],[-16,-19,19,-1,-8],[-11,-17,8,7,-15]
]
const pigTrot=diagonal(pigFront,pigRear,pigBody,.081,.56,.56,.018)

const goatFront=[
  [0,0,-467,698],[24,22,-824,794],[77,55,-1184,895],[152,87,-1395,968],
  [237,111,-1452,1012],[324,122,-1452,1037],[411,119,-1452,1042],[502,102,-1452,1004],
  [604,76,-1163,879],[725,47,-695,637],[853,22,-207,298],[958,7,126,-62],
  [1000,0,153,-318]
]
const goatRear=[
  [0,0,136,337],[17,2,-84,410],[42,8,-397,528],[80,17,-662,658],
  [143,25,-777,742],[231,27,-729,724],[331,23,-580,581],[438,16,-402,346],
  [559,11,-226,83],[695,8,-51,-152],[836,6,116,-337],[952,3,153,-482],
  [1000,0,153,-581]
]
const goatBody=[
  [3,-1,3,-6,-9],[13,-3,5,0,-36],[13,-2,5,0,-32],[1,-3,0,-3,5],
  [-9,-2,-6,1,30],[-10,2,-7,8,22],[-6,5,-3,5,11],[-4,3,1,-5,8]
]
const goatTrot=diagonal(goatFront,goatRear,goatBody,.057,.508,.492,.057)

// Wool hides the hip in the lamb films. The diagonal leg guide is
// transferred at lower strength and keeps a separate contact clock.
const sheepTrot=diagonal(goatFront,goatRear,goatBody,.023,.482,.461,.062)

// Two consecutive, uneven bounds of a kid. The first foreleg lands
// after a short hind-only push and a clear flight interval. The last
// fore contact overlaps the beginning of the next cycle.
const kidBound={
  timing:[.681,.791,.116,0],foreDuty:.293,hindDuty:.401,
  body:[
    [-87,-40,-21,57,-71],[-3,-41,17,51,-64],[84,-35,65,34,-46],
    [151,-22,98,20,-31],[183,-6,95,15,-22],[181,10,56,17,-9],
    [156,24,3,20,13],[121,36,-38,14,41],[77,44,-53,-4,62],
    [20,46,-46,-33,67],[-49,37,-33,-62,61],[-120,21,-23,-77,49],
    [-173,1,-21,-67,32],[-198,-15,-27,-34,5],[-191,-27,-35,8,-28],
    [-153,-35,-37,43,-58]
  ],
  fore:[
    [-281,6,296],[-253,38,381],[-207,107,493],[-150,171,518],
    [-67,215,374],[46,236,117],[121,228,-111],[161,209,-279],
    [164,182,-338],[129,146,-320],[86,96,-313],[43,42,-297],
    [3,10,-264]
  ],
  hind:[
    [-163,7,88],[-182,28,111],[-197,60,86],[-199,98,45],
    [-195,120,16],[-185,129,-6],[-147,127,-54],[-77,112,-152],
    [15,91,-294],[107,67,-415],[170,48,-489],[211,28,-539],
    [231,8,-563]
  ]
}

// The free calf provides the clearest pair of limbs. Align the
// poses by the first rear contact, then pool the two swing paths.
// Back pitch, rise, muzzle height and reach drive the axial chain.
const calfRun={
  timing:[.471,.636,0,.112],foreDuty:.304,hindDuty:.342,
  body:[
    [116,-16,-8,-25],[173,-24,-12,-15],[208,-27,-18,-10],[209,-19,-21,-12],
    [168,-1,-20,-12],[97,18,-14,-3],[23,34,-7,15],[-33,48,-3,35],
    [-74,53,1,45],[-119,45,10,42],[-173,19,21,29],[-214,-13,28,11],
    [-210,-36,26,-8],[-151,-38,16,-25],[-57,-26,4,-35],[38,-16,-4,-34]
  ],
  fore:[
    [-217,0,505],[-130,81,459],[-15,188,338],[80,289,236],
    [135,355,171],[166,383,76],[235,400,-165],[348,413,-514],
    [409,385,-704],[408,303,-706],[368,194,-596],[301,83,-455],
    [240,0,-368]
  ],
  hind:[
    [-175,0,-3],[-166,61,-43],[-161,116,-63],[-114,162,-120],
    [11,213,-349],[189,267,-704],[358,305,-988],[474,316,-1116],
    [524,288,-1103],[521,228,-965],[479,146,-737],[425,62,-548],
    [381,0,-456]
  ]
}

const cattleRun={
  ...calfRun,
  body:[
    [57,-2,-8,-42],[101,-2,-20,-26],[143,-14,-21,-16],[161,-14,-25,-13],
    [142,2,-36,-10],[96,22,-41,-1],[48,32,-34,12],[10,34,-21,21],
    [-32,40,-15,27],[-89,49,-15,34],[-151,42,-6,43],[-185,7,22,43],
    [-167,-40,59,25],[-107,-69,77,-8],[-40,-60,61,-39],[14,-27,24,-50]
  ]
}

// American bison profile. Only the upper outline and the horn base
// are resolved reliably. Transfer the bovine limb arcs at lower gain.
const bisonRun={
  ...calfRun,
  body:[
    [-9,3,-11,13],[10,-15,-18,14],[24,-20,-20,7],[27,-14,-17,-6],
    [22,-3,-8,-21],[12,4,4,-31],[4,-1,14,-32],[2,-14,19,-23],
    [6,-28,18,-7],[9,-32,13,8],[7,-21,6,18],[-3,2,2,19],
    [-18,28,1,15],[-30,43,1,10],[-34,42,0,8],[-27,26,-4,10]
  ]
}

// Two Swedish cows on pasture. Same paired foot channels as lambJump,
// with muzzle height and reach centred on each animal's neutral pose.
const cattleJump=[
  [-82,45,145,-266,898,418,185,1064,-406],[-56,52,116,-256,909,408,207,1034,-419],
  [6,49,75,-216,906,355,207,1001,-403],[63,33,29,-178,854,346,173,953,-370],
  [75,15,-24,-146,798,349,113,908,-293],[69,-6,-69,-86,756,282,36,874,-156],
  [54,-18,-93,-22,774,85,-35,856,3],[27,-30,-84,19,803,-179,-71,841,98],
  [-3,-46,-68,30,822,-298,-81,844,105],[-27,-60,-53,24,838,-281,-90,870,63],
  [-69,-66,-34,4,855,-190,-81,900,4],[-125,-59,-13,-22,864,-137,-49,925,-66],
  [-188,-32,6,-65,850,-122,9,953,-154],[-246,9,24,-136,816,-76,86,974,-252],
  [-269,48,24,-235,786,33,132,977,-319],[-236,55,-5,-332,784,199,151,974,-369],
  [-208,10,24,-361,796,319,168,991,-382]
]

// A single obstacle clearance, seen in profile. The camera ends
// before the hind feet return. Blend out after front contact.
// As with cattleJump, head channels are offsets from the first pose.
const pigJump=[
  [11,0,0,-207,987,-18,329,926,-838],[91,-2,-28,-210,933,12,302,859,-754],
  [227,-16,-60,-175,792,-158,178,742,-571],[358,-61,-97,-82,586,-520,26,634,-269],
  [407,-108,-133,-59,515,-307,-39,658,-66],[355,-147,-143,-80,560,458,3,835,-98],
  [227,-180,-157,-34,608,474,15,1015,-28],[101,-209,-175,91,683,-297,-2,1102,92],
  [27,-246,-188,156,782,-721,-10,1110,134],[-48,-256,-207,133,875,-722,-3,1058,-9],
  [-154,-230,-231,65,955,-624,21,957,-303],[-273,-180,-226,-23,980,-436,55,835,-541],
  [-385,-135,-232,-117,977,-188,83,721,-691],[-494,-109,-219,-215,899,-45,74,666,-717],
  [-596,-107,-167,-327,745,18,37,643,-564],[-662,-135,-138,-416,605,78,47,649,-463],
  [-691,-156,-124,-467,527,193,77,697,-470]
]

// Two pigs rounding onto a straight, recorded at 25 fps. The near
// frames on the grass contribute only to the carpus recovery shape.
// Confidence drops for the rear pair near the rail and in the turn.
const pigRun={
  timing:[.524,.659,0,.108],foreDuty:.269,hindDuty:.305,
  body:[
    [-80,-29,64,-21,-87],[-19,-32,127,-20,-80],[49,-35,174,-6,-65],
    [106,-35,185,15,-38],[138,-29,149,33,2],[141,-13,75,40,50],
    [120,10,-15,31,94],[83,35,-92,11,121],[43,53,-137,-10,123],
    [4,58,-145,-23,99],[-33,48,-127,-23,55],[-68,29,-100,-13,5],
    [-101,6,-76,-2,-39],[-127,-12,-56,3,-68],[-136,-23,-32,-2,-84],
    [-122,-28,7,-13,-89]
  ],
  fore:[
    [-271,0,354],[-358,9,539],[-443,34,753],[-487,82,936],
    [-482,141,1063],[-416,191,1095],[-265,228,956],[-25,246,562],
    [219,237,47],[379,195,-387],[436,133,-624],[400,62,-625],
    [330,0,-525]
  ],
  hind:[
    [-210,0,66],[-282,44,231],[-343,87,365],[-355,116,374],
    [-326,133,284],[-277,143,140],[-215,147,-31],[-147,145,-210],
    [-79,137,-376],[-8,121,-518],[75,93,-648],[174,49,-780],
    [256,0,-885]
  ]
}

// Guanaco bound through tall grass. Two stretches of the same
// approach aligned by rear push and reach. Head and trunk on landing
// also use an alpaca at a turn. Low parts of the legs are inferred.
const camelJump=[
  [-160,96,160,-408,808,958,159,968,-596],[-149,71,168,-441,887,1046,143,1015,-468],
  [-106,63,159,-401,899,1045,236,1026,-649],[-53,58,138,-337,891,975,323,1015,-814],
  [6,30,81,-277,929,837,347,1026,-823],[50,4,20,-218,919,743,285,1013,-572],
  [77,-18,-17,-119,876,512,196,960,-284],[90,-36,-39,26,877,10,144,942,-254],
  [94,-56,-51,134,870,-303,62,963,-218],[79,-66,-55,208,850,-463,-57,985,-66],
  [35,-64,-58,225,861,-484,-199,989,201],[-34,-39,-38,165,895,-372,-337,990,447],
  [-92,19,-5,27,928,-240,-434,990,548],[-122,67,28,-91,972,-219,-443,983,482],
  [-131,98,57,-135,1001,-214,-387,992,335],[-116,106,98,-190,1001,-128,-281,996,126],
  [-82,96,142,-284,980,33,-158,980,-93]
]

// Four alpacas, asymmetrical gait. Phase from first hind contact.
// Fore delay 1 − .74 from ipsilateral pair lag, front and rear lags
// .39 and .31 respectively. Arc shape from guanaco plate 743.
const camelRun={
  timing:[.26,.65,0,.31],foreDuty:.331,hindDuty:.341,
  body:[
    [41,13,39,-54],[77,27,15,-64],[84,27,-5,-74],[66,11,-16,-72],
    [36,-12,-15,-46],[11,-30,-9,4],[1,-34,-4,68],[5,-21,-5,124],
    [11,1,-9,151],[6,20,-13,141],[-16,25,-8,99],[-48,15,6,43],
    [-75,-3,28,-7],[-81,-18,50,-38],[-57,-20,61,-49],[-10,-7,57,-51]
  ],
  fore:[
    [-338,11,454],[-351,51,660],[-361,109,885],[-342,157,984],
    [-260,190,929],[-128,212,777],[3,220,575],[104,203,323],
    [186,163,25],[241,115,-219],[245,74,-332],[189,36,-359],
    [121,8,-358]
  ],
  hind:[
    [-351,5,401],[-331,24,295],[-294,55,119],[-245,80,-72],
    [-174,86,-244],[-79,77,-405],[10,63,-548],[62,51,-657],
    [88,42,-734],[103,35,-775],[104,27,-766],[75,15,-694],
    [27,4,-602]
  ]
}

return {cattleTrot,pigTrot,goatTrot,sheepTrot,kidBound,calfRun,cattleRun,bisonRun,cattleJump,pigJump,pigRun,camelJump,camelRun}
})();
// animaJS/src/pasture-tracks.js
const m_pasture_tracks=(()=>{
// Side-view walk traces measured from licensed footage. One row is one
// equally spaced phase sample; `front` and `hind` use local touchdown phase.
const PASTURE_BODY = Object.freeze({ pitch: 0, pelvisY: 1, shoulderY: 2, noseY: 3 });
const PASTURE_LIMB = Object.freeze({ reach: 0, clearance: 1, upperAngle: 2, lowerAngle: 3 });

const pastureWalk = Object.freeze({
  // Wild boar on an incline, Gevelsberg 477–542. Remove the slope
  // separately between the two print positions of each tracked foot.
  wildBoar: Object.freeze({
    period: 1.174, foreTD: .244, confidence: 'medium', age: 'adult',
    frontConfidence: 'medium', hindConfidence: 'medium', foreConfidence: 'medium',
    body: [
      [-.006,-.001,-.006,-.045],[.027,-.017,.01,-.042],[.027,-.017,.01,-.047],
      [.007,-.004,.002,-.041],[-.003,.007,.003,-.006],[.012,.005,.019,.051],
      [.038,-.007,.034,.095],[.041,-.014,.03,.095],[.009,-.006,.003,.051],
      [-.039,.012,-.03,-.009],[-.065,.024,-.044,-.048],[-.049,.018,-.032,-.055]
    ],
    front: [
      [.096,.004,-1.03,-1.266],[.088,-.003,-1.175,-1.128],[.033,-.018,-1.268,-1.182],
      [-.028,-.027,-1.317,-1.351],[-.095,-.029,-1.362,-1.509],[-.183,-.021,-1.42,-1.576],
      [-.285,-.023,-1.576,-1.562],[-.37,-.02,-1.703,-1.645],[-.43,-.004,-1.75,-1.857],
      [-.436,.016,-1.616,-2.152],[-.332,.014,-1.32,-2.112],[-.088,.01,-1.007,-1.751]
    ],
    hind: [
      [.364,.027,-1.824,-1.115],[.332,.004,-1.848,-1.187],[.241,.003,-1.969,-1.351],
      [.208,.024,-2.07,-1.303],[.16,.043,-2.094,-1.356],[.111,.043,-2.1,-1.447],
      [.032,.037,-2.145,-1.56],[-.011,.025,-2.163,-1.631],[-.059,.021,-2.194,-1.722],
      [-.031,.041,-2.182,-1.687],[.078,.045,-2.115,-1.519],[.252,.038,-2,-1.25]
    ]
  }),
  // Calf K, frames 82–138. Stop before the turn to camera.
  calf: Object.freeze({
    period: .998, foreTD: .223, confidence: 'high', age: 'juvenile',
    frontConfidence: 'high', hindConfidence: 'high', foreConfidence: 'high',
    body: [
      [.011,.003,.017,-.024],[.027,-.013,.015,-.015],[.02,-.008,.012,.004],
      [.001,.007,.006,.015],[-.009,.01,.001,.008],[-.002,.005,.001,-.004],
      [.006,-.009,-.005,-.006],[.013,-.021,-.011,.002],[.003,-.017,-.016,.014],
      [-.019,.003,-.017,.018],[-.034,.021,-.01,.004],[-.017,.02,.008,-.016]
    ],
    front: [
      [.229,.009,-.987,-1.132],[.147,-.004,-1.158,-1.129],[.048,-.009,-1.297,-1.224],
      [-.051,-.009,-1.407,-1.357],[-.181,.01,-1.502,-1.521],[-.284,.025,-1.668,-1.622],
      [-.372,.027,-1.801,-1.735],[-.444,.034,-1.883,-1.889],[-.488,.05,-1.837,-2.112],
      [-.42,.069,-1.531,-2.285],[-.213,.083,-1.142,-2.036],[.027,.077,-.91,-1.514]
    ],
    hind: [
      [.456,.009,-1.547,-.94],[.394,-.008,-1.676,-1.001],[.295,-.008,-1.853,-1.101],
      [.174,.006,-2.004,-1.246],[.038,.024,-2.144,-1.382],[-.049,.004,-2.188,-1.501],
      [-.14,-.001,-2.262,-1.663],[-.216,.006,-2.331,-1.79],[-.219,.031,-2.358,-1.806],
      [-.109,.06,-2.363,-1.599],[.066,.062,-2.283,-1.327],[.285,.053,-1.97,-1.029]
    ]
  }),
  sheep: Object.freeze({
    period: .806,
    foreTD: .167,
    confidence: 'medium',
    frontConfidence: 'medium',
    hindConfidence: 'high',
    foreConfidence: 'medium',
    age: 'adult',
    body: [
      [.022,-.010,.018,-.008],[.021,-.009,.015,.019],[.001,.010,.010,.032],[.005,.013,-.003,.015],
      [.016,.002,.005,-.010],[.014,-.014,.008,-.031],[.007,-.012,.008,-.018],[.003,-.002,-.007,.070],
      [-.028,.017,-.015,.028],[-.030,.015,-.029,-.019],[-.020,.012,-.015,-.018],[.013,-.021,.004,-.022]
    ],
    front: [
      [.282,.100,-1.098,-1.105],[.194,.078,-1.300,-1.146],[.127,.048,-1.403,-1.273],[.076,.040,-1.500,-1.439],
      [-.020,.030,-1.637,-1.569],[-.117,.053,-1.815,-1.723],[-.247,.052,-2.023,-1.929],[-.310,.076,-1.983,-2.320],
      [-.219,.073,-1.579,-2.426],[-.031,.083,-1.252,-2.026],[.129,.105,-1.018,-1.669],[.290,.120,-.987,-1.172]
    ],
    hind: [
      [.146,.033,-1.800,-.866],[.052,.020,-1.968,-.995],[-.022,.015,-2.098,-1.125],[-.113,.005,-2.256,-1.253],
      [-.174,-.015,-2.258,-1.439],[-.276,-.010,-2.343,-1.596],[-.360,.020,-2.400,-1.772],[-.385,.052,-2.370,-1.860],
      [-.362,.073,-2.354,-1.861],[-.228,.071,-2.353,-1.506],[-.052,.037,-2.204,-1.079],[.202,.027,-1.683,-.838]
    ]
  }),
  // Released forehooves repeat after about .917 s on the pygmy doe.
  // The kids mask the rear contacts. Keep the rig's support order.
  // The historical lateral view supplies the back and hindleg shape.
  adultGoat: Object.freeze({
    period: .917,
    foreTD: null,
    confidence: 'medium',
    frontConfidence: 'medium',
    hindConfidence: 'medium',
    foreConfidence: 'low',
    age: 'adult',
    body: [
      [.015,-.001,.01,.01],[.04,-.018,.011,.013],[.011,-.006,.003,.008],[-.01,.002,-.006,-.005],
      [-.021,.007,-.009,-.01],[-.019,.013,-.001,-.007],[.015,-.001,.01,.01],[.04,-.018,.011,.013],
      [.011,-.006,.003,.008],[-.01,.002,-.006,-.005],[-.021,.007,-.009,-.01],[-.019,.013,-.001,-.007]
    ],
    front: [
      [.457,0,-1.125,-1.017],[.339,0,-1.18,-1.17],[.217,0,-1.251,-1.34],[.077,0,-1.389,-1.508],
      [-.043,0,-1.519,-1.638],[-.1,0,-1.722,-1.594],[-.2,0,-1.829,-1.712],[-.306,0,-1.86,-1.899],
      [-.389,0,-1.95,-2.021],[-.046,.012,-1.39,-1.947],[.289,.07,-1.1,-1.743],[.491,.047,-1.146,-1.276]
    ],
    hind: [
      [.301,.002,-1.484,-.893],[.206,0,-1.539,-1.06],[.094,0,-1.654,-1.203],[-.011,0,-1.734,-1.407],
      [-.092,0,-1.772,-1.616],[-.198,0,-1.954,-1.595],[-.284,0,-2.107,-1.564],[-.348,.004,-2.175,-1.645],
      [-.402,.031,-2.178,-1.84],[-.288,.056,-2.09,-1.695],[-.064,.037,-1.899,-1.333],[.178,.017,-1.631,-1.022]
    ]
  }),
  goat: Object.freeze({
    period: .801,
    foreTD: .236,
    confidence: 'low',
    frontConfidence: 'medium',
    hindConfidence: 'low',
    foreConfidence: 'medium',
    age: 'juvenile',
    body: [
      [-.127,.003,-.074,-.02],[-.046,-.007,-.034,.052],[.005,-.014,-.009,.075],[.024,-.018,.002,.051],
      [.001,-.017,-.024,-.019],[-.023,-.004,-.036,-.073],[-.047,.02,-.035,-.112],[0,-.007,-.016,-.104],
      [.036,-.01,.017,-.05],[.06,.012,.065,.052],[.058,.014,.066,.076],[.058,.027,.08,.072]
    ],
    // Clearer than the earlier cross-body view. Stance and recovery
    // from opposite forefeet at frames 345–370 and 352–370.
    front: [
      [.189,.018,-1.203,-1.274],[.118,.003,-1.355,-1.345],[.071,-.001,-1.439,-1.433],
      [.027,-.005,-1.522,-1.518],[-.014,.004,-1.606,-1.589],[-.041,.022,-1.64,-1.657],
      [-.06,.02,-1.667,-1.701],[-.191,.009,-1.778,-2.101],[-.216,.01,-1.645,-2.369],
      [-.107,.016,-1.324,-2.265],[.106,.032,-.955,-1.832],[.239,.043,-.949,-1.386]
    ],
    hind: [
      [-.047,.137,-2.025,-1.492],[-.056,.114,-2.144,-1.377],[-.006,.083,-2.071,-1.229],[.102,.046,-1.806,-1.047],
      [-.003,.035,-2.011,-1.204],[-.101,.063,-2.158,-1.382],[-.19,.13,-2.247,-1.582],[-.083,.133,-2.074,-1.435],
      [.021,.115,-1.91,-1.265],[.124,.077,-1.756,-1.074],[.076,.08,-1.769,-1.184],[.027,.094,-1.785,-1.312]
    ]
  }),
  // Near fore plants at frames 3 and 24, near hind at 18 (30 fps).
  // Use projected angle *changes* only. The approach is oblique.
  pig: Object.freeze({
    period: .7,
    foreTD: 6/21,
    confidence: 'medium',
    frontConfidence: 'medium',
    hindConfidence: 'medium',
    foreConfidence: 'medium',
    age: 'adult',
    body: [
      [.006,-.02,-.013,-.05],[.037,-.051,-.007,-.047],[.043,-.053,-.001,-.014],[.017,-.024,-.003,.011],
      [-.02,.015,-.01,.005],[-.038,.034,-.011,-.02],[-.025,.027,-.002,-.028],[.002,.01,.013,0],
      [.013,.005,.022,.045],[.001,.017,.018,.067],[-.019,.026,.004,.042],[-.019,.014,-.009,-.011]
    ],
    front: [
      [.271,.017,-.606,-.617],[.183,-.004,-.673,-.678],[.063,-.014,-.79,-.728],[-.012,-.004,-.818,-.758],
      [-.048,.001,-.898,-.849],[-.097,0,-1.068,-1.047],[-.159,.006,-1.24,-1.155],[-.236,.019,-1.397,-1.353],
      [-.309,.053,-1.309,-1.814],[-.145,.08,-.926,-1.289],[.053,.083,-.814,-.733],[.19,.046,-.736,-.627]
    ],
    hind: [
      [.189,.021,-.435,-.564],[.132,.007,-.589,-.608],[.115,.012,-.639,-.666],[.04,.003,-.698,-.764],
      [-.046,-.002,-.847,-.787],[-.172,-.007,-1.01,-.925],[-.278,-.019,-1.108,-1.058],[-.306,-.032,-1.157,-1.108],
      [-.212,-.013,-.902,-.993],[-.085,.06,-.637,-.713],[.051,.07,-.491,-.554],[.168,.046,-.418,-.524]
    ]
  }),
  camelid: Object.freeze({
    period: 1.28,
    foreTD: .125,
    confidence: 'medium',
    frontConfidence: 'medium',
    hindConfidence: 'medium',
    foreConfidence: 'medium',
    age: 'adult',
    body: [
      [.137,-.08,.06,.12],[.119,-.072,.052,.102],[.061,-.023,.042,.089],[.017,0,.02,.045],
      [-.009,.002,-.005,-.005],[-.04,-.015,-.056,-.053],[-.013,-.029,-.041,-.089],[-.014,-.043,-.056,-.102],
      [-.055,.003,-.055,-.068],[-.087,.067,-.026,-.02],[-.081,.106,.019,-.004],[-.037,.083,.045,-.016]
    ],
    front: [
      [.187,.107,-1.507,-1.104],[.111,.076,-1.6,-1.208],[.036,.04,-1.714,-1.327],[-.016,.021,-1.738,-1.444],
      [-.078,.005,-1.814,-1.583],[-.115,-.003,-1.915,-1.572],[-.163,-.006,-1.972,-1.678],[-.216,.029,-2.067,-1.732],
      [-.29,.088,-2.081,-1.959],[-.235,.169,-1.697,-2.276],[-.085,.177,-1.281,-2.097],[.139,.207,-1.138,-1.503]
    ],
    hind: [
      [.074,.041,-1.618,-1.3],[.001,.051,-1.714,-1.397],[-.044,.044,-1.751,-1.517],[-.103,.031,-1.862,-1.577],
      [-.197,.005,-2.057,-1.598],[-.193,-.018,-2.111,-1.554],[-.233,-.032,-2.045,-1.689],[-.278,-.028,-2.122,-1.756],
      [-.293,.004,-2.216,-1.709],[-.302,.081,-2.307,-1.648],[-.274,.145,-2.4,-1.488],[-.055,.166,-2.166,-1.033]
    ]
  }),
  donkey: Object.freeze({
    period: 1,
    foreTD: .125,
    confidence: 'high',
    frontConfidence: 'high',
    hindConfidence: 'high',
    foreConfidence: 'high',
    age: 'adult',
    body: [
      [.005,-.019,-.013,-.09],[-.002,-.022,-.025,-.052],[-.019,-.016,-.039,-.013],[-.044,0,-.054,.028],
      [-.032,.012,-.029,.013],[-.006,.006,-.004,-.01],[.035,-.019,.021,-.04],[.039,-.016,.027,-.007],
      [.027,.001,.032,.028],[-.001,.032,.034,.066],[-.006,.023,.022,.05],[.003,.018,.027,.027]
    ],
    front: [
      [.241,.007,-.91,-1.44],[.177,.029,-1.187,-1.321],[.097,.029,-1.418,-1.35],[0,.008,-1.603,-1.529],
      [-.062,.051,-1.706,-1.643],[-.129,.073,-1.797,-1.786],[-.202,.073,-1.876,-1.959],[-.256,.063,-1.947,-2.048],
      [-.3,.069,-2,-2.141],[-.335,.091,-2.035,-2.239],[-.255,.092,-1.803,-2.209],[-.128,.107,-1.424,-2.172]
    ],
    hind: [
      [.148,.04,-1.651,-.912],[.063,.036,-1.777,-1.036],[-.015,.014,-1.888,-1.174],[-.085,-.027,-1.986,-1.326],
      [-.078,.021,-2.023,-1.258],[-.102,.05,-2.05,-1.312],[-.157,.059,-2.069,-1.489],[-.237,.065,-2.188,-1.676],
      [-.249,.07,-2.257,-1.679],[-.194,.072,-2.277,-1.499],[-.069,.079,-2.171,-1.172],[.05,.088,-1.924,-1.005]
    ]
  })
});

// `phase` is cyclic and measured in cycles. Returns one lane from a curve
// without allocating; wrapping lets callers pass negative or unbounded phase.
function readPasture(track, phase, lane) {
  if (!track || !track.length || !Number.isFinite(phase) || !Number.isInteger(lane)) return 0;
  const n = track.length;
  if (lane < 0 || lane >= track[0].length) return 0;
  const p = (phase - Math.floor(phase)) * n;
  const i = Math.floor(p), t = p - i;
  const a = track[(i + n - 1) % n][lane];
  const b = track[i][lane];
  const c = track[(i + 1) % n][lane];
  const d = track[(i + 2) % n][lane];
  return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

return {PASTURE_BODY,PASTURE_LIMB,pastureWalk,readPasture}
})();
// animaJS/src/hoof-tracks.js
const m_hoof_tracks=(()=>{
// Fitted over eleven complete cycles of the unrestrained Warmblood in
// Byström et al. (2018), S1 Video, CC BY. See docs/MOTION.md for credit,
// measurements and limits. Lengths are thousandths of wither height and
// rotations are milliradians. No footage or tracking model is needed at run time.

// Trot, left hind touchdown. Equal weight per horse, mirrored half cycles,
// fitted to the first three odd harmonics of 1,651 normalised strides.
// Byström et al. (2023), Supplementary Data 1. See docs/MOTION.md.
const trotRoll=[
  [26],[21],[11],[22],[44],[62],[72],[70],[43],[-1],
  [-26],[-21],[-11],[-22],[-44],[-62],[-72],[-70],[-43],[1]
]

// From left hind touchdown, thorax / hindquarter heave, unilateral iliac
// rise and hip advance, then poll heave and reach.
const horseBack=[
  [8,-14,-7,14,-11,7],
  [12,-23,-1,15,-23,13],
  [8,-19,10,13,-21,12],
  [0,-3,18,7,-7,4],
  [-8,14,16,-1,11,-7],
  [-12,23,8,-7,23,-13],
  [-8,19,4,-10,21,-12],
  [0,3,6,-12,7,-4],
  [8,-14,7,-14,-11,7],
  [12,-23,1,-15,-23,13],
  [8,-19,-10,-13,-21,12],
  [0,-3,-18,-7,-7,4],
  [-8,14,-16,1,11,-7],
  [-12,23,-8,7,23,-13],
  [-8,19,-4,10,21,-12],
  [0,3,-6,12,7,-4]
]

// From touchdown of the limb in question, the anteroposterior and vertical
// travel of its socket and first joint, then the inclinations of the
// cannon and pastern from vertical.
const horseFore=[
  [46,3,96,-13,-399,371],
  [40,-3,69,-12,-298,377],
  [28,-6,41,-10,-238,379],
  [27,4,39,3,-71,384],
  [31,21,41,19,103,300],
  [25,22,28,20,159,149],
  [12,5,5,15,247,87],
  [-5,-8,-28,10,376,48],
  [-30,-12,-59,4,457,3],
  [-55,-12,-85,1,579,-120],
  [-67,-11,-103,-1,703,-538],
  [-59,-11,-89,-9,683,-959],
  [-34,-9,-46,-12,578,-925],
  [-8,1,-8,-3,361,-746],
  [14,9,26,-1,-66,-357],
  [34,8,73,-10,-405,122]
]
const horseHind=[
  [21,-30,99,-7,-456,573],
  [20,-36,79,-23,-432,846],
  [11,-12,49,-12,-328,835],
  [3,20,24,11,-204,656],
  [-5,34,1,20,-100,588],
  [-10,30,-23,17,18,561],
  [-11,23,-36,13,139,535],
  [-8,11,-38,4,263,423],
  [-8,-8,-47,-13,403,259],
  [-11,-24,-69,-23,459,7],
  [-14,-23,-83,-19,379,-247],
  [-13,-10,-71,-9,252,-808],
  [-4,3,-36,0,81,-623],
  [5,13,8,9,-170,-205],
  [9,13,52,18,-374,101],
  [14,-4,89,14,-441,508]
]

// Swing travel per stride, vertical clearance and rotation of the hoof.
const horseStepF=[
  [0,0,-638],
  [56,50,-1020],
  [140,59,-1310],
  [246,58,-1380],
  [346,53,-1240],
  [441,48,-1120],
  [535,46,-1040],
  [628,48,-935],
  [723,54,-650],
  [819,56,-310],
  [906,46,-12],
  [979,24,109],
  [1000,0,0]
]
const horseStepH=[
  [0,0,-543],
  [28,39,-826],
  [64,56,-1129],
  [125,62,-1278],
  [209,60,-1178],
  [314,56,-967],
  [427,53,-797],
  [535,52,-681],
  [646,50,-484],
  [765,44,-248],
  [878,31,-41],
  [968,15,44],
  [1000,0,0]
]

// Phase-averaged left and right distal-limb angles. Digitised from
// Tijssen et al. (2021), Fig. 7, CC BY. Referenced to midstance and
// converted to milliradians in the +X, Y-up coordinate system. Sample
// from the touchdown of this limb. Join the ends before wrapping.
const cattleCannon=[
  [-386,-382],[-396,-377],[-372,-372],[-317,-344],[-249,-283],
  [-180,-205],[-107,-109],[-34,-11],[41,86],[118,182],
  [198,283],[275,374],[367,456],[520,497],[750,440],
  [773,303],[564,60],[108,-225],[-266,-370],[-423,-404]
]

// Short arcs under the body, guided by the score-0 side view in
// Higaki et al. (2025), supplementary video 1. Hoof travel is measured
// between world contacts, with the animal's translation restored.
const cattleStepF=[
  [0,0,-432],[51,47,-879],[164,72,-1152],[307,76,-1007],
  [452,63,-808],[601,48,-526],[765,47,-213],[924,36,47],[1000,0,0]
]
const cattleStepH=[
  [0,0,-399],[39,32,-631],[149,51,-808],[271,54,-841],
  [419,47,-776],[578,39,-584],[767,34,-322],[927,26,-67],[1000,0,0]
]

// Roe deer, four consecutive bounds. Pitch (mrad), back span,
// muzzle height and reach relative to the neck, in thousandths of
// the projected back length. The two leg curves start at toe-off
// and end on contact. Reach, depth below the withers / pelvis and
// lower-leg inclination are guides, not absolute stations.
const roeBack=[
  [  127,  -90,   87,  -13], [  196,  -54,   90,   12],
  [  232,   -5,   77,   24], [  226,   40,   35,   36],
  [  210,   58,  -16,   36], [  168,   74,  -37,   26],
  [   85,   76,  -43,   26], [   -2,   66,  -64,   14],
  [  -88,   59,  -66,    6], [ -161,   58,  -57,   16],
  [ -223,   50,  -63,    3], [ -242,   38,  -48,    1],
  [ -215,  -31,  -30,  -29], [ -167, -102,   14,  -58],
  [ -121, -125,   47,  -59], [  -25, -111,   76,  -41]
]
const roeFore=[
  [ -408,  433,  651], [ -392,  457,  751],
  [ -382,  474,  732], [ -344,  488,  676],
  [ -253,  441,  799], [ -140,  386, 1037],
  [  -57,  348, 1136], [    7,  331,  969],
  [   59,  330,  412], [  108,  369, -161],
  [  175,  416, -437], [  240,  446, -704],
  [  272,  436, -872]
]
const roeHind=[
  [ -241,  463,  691], [ -289,  468,  689],
  [ -318,  470,  678], [ -303,  477,  586],
  [ -219,  486,  343], [  -94,  493,   23],
  [   36,  478, -275], [  111,  453, -507],
  [  173,  445, -716], [  232,  459, -868],
  [  285,  463,-1038], [  315,  439,-1223],
  [  312,  430,-1273]
]

// Stabilised broadside walk, frames 558–623 (20 fps). As in
// pasture-tracks.js, fore and hind begin on their own touchdowns.
const fallowWalk={
  period:1.28,foreTD:.254,confidence:'medium',age:'adult',
  body:[
    [-.002,-.001,-.006,-.031],[.009,-.009,0,-.05],[0,-.004,-.003,-.06],
    [-.014,.008,-.005,-.057],[-.021,.018,-.002,-.051],[-.01,.015,.005,-.004],
    [.008,.002,.006,.034],[.022,-.015,.006,.037],[.015,-.006,.008,.045],
    [.001,.007,.003,.067],[-.009,.009,-.006,.06],[-.015,.007,-.013,.015]
  ],
  front:[
    [.078,.008,-.902,-1.307],[.072,-.001,-1.054,-1.246],[.01,-.007,-1.212,-1.265],
    [-.064,-.009,-1.328,-1.312],[-.142,-.005,-1.398,-1.403],[-.216,-.004,-1.512,-1.48],
    [-.29,-.004,-1.634,-1.565],[-.354,-.003,-1.72,-1.701],[-.394,.005,-1.672,-1.938],
    [-.344,.019,-1.367,-2.156],[-.177,.03,-1.045,-1.99],[-.002,.026,-.887,-1.556]
  ],
  hind:[
    [.375,.007,-1.958,-.928],[.367,-.01,-1.94,-.929],[.306,-.014,-2.015,-1.016],
    [.238,-.012,-2.11,-1.129],[.168,-.01,-2.152,-1.24],[.091,-.01,-2.122,-1.37],
    [.006,-.016,-2.172,-1.528],[-.072,-.017,-2.27,-1.673],[-.122,-.005,-2.331,-1.775],
    [-.107,.012,-2.414,-1.719],[.034,.03,-2.413,-1.442],[.242,.031,-2.185,-1.112]
  ]
}

// All running guides start at the first hind touchdown. Torso pitch,
// heave and muzzle elevation / reach (mrad and thousandths); the lamb
// includes back span. Free hoof paths give reach, clearance and cannon
// angle. Rescale at the target, preserving both world contacts.
// Muybridge 679. The catalogue records 29 ms between exposures.
const caprineRun={
  timing:[.201,.472,0,.185],foreDuty:.314,hindDuty:.292,
  body:[
    [36,6,7,-8],[53,12,15,-12],[65,10,16,-16],
    [77,-3,17,-21],[72,-18,24,-20],[58,-28,25,-13],
    [36,-30,17,-4],[4,-22,10,5],[-28,-13,5,13],
    [-54,-3,1,16],[-61,11,-19,15],[-61,28,-44,14],
    [-73,29,-37,16],[-73,17,-20,11],[-47,6,-12,4],
    [-4,0,-5,-2]
  ],
  fore:[
    [-429,17,898],[-422,101,1295],[-379,144,1445],[-282,155,1483],
    [-172,155,1478],[-76,149,1302],[22,122,1003],[137,77,600],
    [273,49,137],[411,62,-226],[523,62,-515],[569,40,-621],
    [567,7,-533]
  ],
  hind:[
    [-650,5,595],[-616,30,587],[-551,33,477],[-463,38,244],
    [-370,68,10],[-277,86,-172],[-176,94,-334],[-68,89,-457],
    [37,69,-526],[128,61,-550],[188,40,-541],[207,12,-529],
    [192,1,-535]
  ]
}

// Two lambs. Repeated level gallops guide the torso, and the change
// of footing on a grassy bank reveals the carpal and hock reversals.
const ovineRun={
  timing:[.437,.594,.086,0],foreDuty:.301,hindDuty:.313,
  body:[
    [23,29,24,12,-41],[78,28,37,12,-26],[112,16,50,12,-9],
    [119,0,58,5,1],[102,-9,53,-7,17],[73,-8,35,-18,34],
    [37,-8,10,-18,43],[-7,-11,-15,-13,45],[-45,-16,-33,-14,48],
    [-69,-21,-42,-18,49],[-82,-21,-49,-13,35],[-90,-12,-53,0,2],
    [-91,-1,-48,13,-31],[-82,5,-32,18,-49],[-62,12,-9,16,-54],
    [-27,22,11,15,-51]
  ],
  fore:[
    [-363,4,268],[-380,24,436],[-368,63,636],[-327,106,800],
    [-283,138,828],[-204,157,685],[-85,175,437],[33,182,130],
    [113,180,-171],[164,171,-372],[193,138,-470],[186,79,-461],
    [154,22,-409]
  ],
  hind:[
    [-96,13,120],[-102,42,148],[-99,66,143],[-96,93,102],
    [-68,135,14],[22,182,-144],[157,204,-340],[271,193,-522],
    [332,173,-639],[371,160,-729],[402,137,-759],[401,83,-706],
    [366,23,-608]
  ]
}

// A lamb on a bank in Dartmoor, 25 Hz, frames 352–368. Withers-to-
// sacrum pitch, muzzle height and reach, then paired fore and hind
// reach, length relative to standing height and lower-leg angle.
// Projected coordinates, 1/1000 of a back length, ratio or radian.
const lambJump=[
  [-165,-80,571,-193,882,-50,128,1050,-246],[-150,-62,553,-249,861,101,248,991,-445],
  [13,-56,514,-296,901,298,269,923,-327],[178,-18,459,-273,974,388,252,930,-400],
  [328,58,395,-225,1017,438,186,890,-377],[458,114,365,-103,994,450,92,877,-228],
  [516,75,337,6,961,258,-3,928,-32],[480,54,344,82,834,-52,-82,931,147],
  [349,59,369,129,727,-254,77,969,-127],[232,49,376,143,818,-287,345,994,-551],
  [170,2,396,125,965,-312,591,1012,-788],[193,-68,429,83,1043,-324,620,939,-758],
  [131,-92,462,0,1046,-253,542,956,-744],[70,-58,525,-74,1046,-179,414,961,-586],
  [35,-64,587,-184,1010,-81,228,1026,-437],[95,-71,590,-303,1021,192,144,1014,-361],
  [99,-88,559,-361,1000,530,73,1058,-294]
]

// Gathered take-off and reach from two filmed deer. The short fallow
// fawn sequence supplies the shoulder rise and late hind fold. The
// grassland views resolve the landing. See docs/MOTION.md.
const deerJump=[
  [16,0,18,-388,919,514,316,843,-577],[101,1,1,-355,851,710,409,836,-747],
  [177,-2,-17,-290,800,776,399,847,-784],[224,-6,-25,-204,749,761,296,881,-639],
  [254,-15,-38,-68,660,631,140,919,-365],[279,-27,-54,60,564,269,-48,940,-62],
  [301,-40,-60,112,534,-154,-233,913,199],[298,-53,-62,113,526,-248,-350,836,324],
  [281,-57,-69,141,509,-211,-358,762,321],[257,-57,-79,224,516,-296,-283,743,302],
  [216,-63,-88,312,571,-512,-226,769,290],[165,-70,-88,345,659,-696,-238,810,307],
  [96,-78,-87,317,746,-719,-308,858,410],[3,-86,-88,209,829,-621,-389,874,516],
  [-103,-81,-79,5,901,-395,-419,817,520],[-182,-69,-55,-220,935,-85,-365,770,368],
  [-224,-63,-39,-366,935,153,-298,780,225]
]

// Two roe deer, different strides. A short gap between hind prints,
// substantial overlap between the push and the first foreleg strike,
// then a gathered suspension. Body and swing units use standing height.
const roeGather={
  timing:[.256,.352,0,.057],foreDuty:.234,hindDuty:.235,
  body:[
    [231,2,19,-40,-25],[297,-56,26,-54,-4],[308,-96,32,-60,19],
    [244,-105,29,-63,45],[114,-96,13,-64,66],[-40,-86,-11,-54,74],
    [-167,-78,-33,-26,63],[-237,-58,-43,18,37],[-252,-16,-43,59,7],
    [-231,40,-33,80,-17],[-195,86,-19,77,-32],[-150,108,-3,62,-41],
    [-93,109,11,45,-48],[-25,102,19,29,-52],[55,88,20,8,-50],
    [143,55,17,-17,-41]
  ],
  fore:[
    [-532,29,561],[-495,101,726],[-416,165,781],[-331,210,752],
    [-240,250,722],[-120,280,602],[44,301,297],[230,323,-137],
    [376,350,-543],[469,363,-795],[541,341,-963],[565,233,-1003],
    [520,70,-908]
  ],
  hind:[
    [-301,23,374],[-393,102,487],[-447,217,548],[-425,290,495],
    [-347,304,342],[-221,304,123],[-88,308,-99],[40,312,-323],
    [176,306,-541],[306,280,-708],[406,210,-799],[462,108,-809],
    [473,27,-799]
  ]
}

// Antelope stot. Back angle, dorsal arch, change in muzzle angle
// and projected fore / rear toe reach. The feet leave the frame on
// landing, so support times remain independent of this guide.
const stotProfile=[
  [-207,153,154,76,82],[-218,144,182,33,37],[-178,135,172,-26,-4],
  [-99,133,123,-91,-32],[-16,139,51,-152,-45],[36,150,-24,-201,-40],
  [35,163,-85,-229,-17],[-12,172,-121,-233,19],[-75,174,-134,-211,63],
  [-121,170,-131,-168,109],[-132,164,-119,-109,149],[-110,160,-101,-44,177],
  [-82,159,-72,17,190],[-76,161,-28,65,185],[-105,162,32,94,162],
  [-159,160,98,97,126]
]

// Fallow stag in a diagonal trot, 55–130. Pool the opposing diagonals
// at half-cycle spacing. Each free limb is measured from its own print.
const fallowTrot={
  timing:[.5,0,0,.5],foreDuty:.396,hindDuty:.404,
  body:[
    [-13,23,-7,0,-11],[-23,-4,-4,-6,-6],[-16,-32,-3,-7,3],
    [3,-35,-10,-2,12],[19,-16,-3,3,13],[20,6,9,4,3],
    [10,23,8,1,-8],[0,31,-1,1,-12]
  ],
  fore:[
    [-271,0,663],[-245,21,728],[-192,25,784],[-112,32,767],
    [-26,48,667],[48,57,516],[123,62,336],[216,66,172],
    [305,65,4],[369,58,-177],[409,54,-383],[409,35,-558],
    [375,0,-617]
  ],
  hind:[
    [-398,0,520],[-409,39,506],[-385,56,419],[-302,61,261],
    [-173,60,57],[-81,51,-72],[-61,32,-48],[29,32,-124],
    [226,69,-483],[393,82,-763],[467,61,-833],[478,32,-801],
    [454,0,-746]
  ]
}

// Nicky Pe, 337–371. The rock step has unequal take-off and landing
// heights. Remove the slope between the prints. Use only the reaching
// forelimbs and timing relative to the body, with no imported jump height.
// Reach, depth, cannon angle, muzzle reach / drop and back pitch.
const kidReach=[
  [-230,930,24,523,99,28],[-212,979,74,508,89,82],[-217,1007,226,492,83,124],
  [-187,987,303,477,81,140],[-98,955,204,463,82,141],[18,929,7,452,93,150],
  [151,919,-254,452,106,165],[275,934,-508,458,117,177],[358,959,-644,462,130,170],
  [408,966,-715,451,137,133],[427,936,-769,439,129,55],[427,873,-788,433,108,-44],
  [379,825,-749,433,106,-137]
]

return {trotRoll,horseBack,horseFore,horseHind,horseStepF,horseStepH,cattleCannon,cattleStepF,cattleStepH,roeBack,roeFore,roeHind,fallowWalk,caprineRun,ovineRun,lambJump,deerJump,roeGather,stotProfile,fallowTrot,kidReach}
})();
// animaJS/src/stock-actions.js
const m_stock_actions=(()=>{
// Compact motion measurements. Times are seconds or normalized phase.
// Values are dimensionless, not metric depth. See docs/MOTION.md for
// footage, landmark choices and the limits of each transfer.
const {readTrack}=m_stride_tracks;

// Aperture relative to the upper muzzle: cattle, sheep, goat. The last
// two channels measure transverse travel (frontal goat) and retraction
// (profile ewe). Align each cycle at maximum opening before pooling.
const jaw=[
  [ 1000, 1000, 1000, -376, -969], [  886,  955,  914,  316,-1000],
  [  303,  734,  698,  893, -680], [   42,  474,  493, 1000, -173],
  [    0,  306,  361,  839,  229], [   15,  243,  232,  582,  343],
  [   48,  191,  117,  208,  432], [   76,  113,   26, -121,  486],
  [   84,   38,    0, -434,  498], [   80,    0,    4, -767,  405],
  [   45,   17,   36, -980,  453], [   27,   67,  110,-1000,  524],
  [   65,  125,  236, -748,  429], [  218,  323,  440, -597,   85],
  [  519,  558,  676, -454, -377], [  839,  803,  927, -295, -686]
]

function jawMotion(phase,lane){
  return .001*readTrack(jaw,phase,lane,true)
}

// One pass, sampled relative to the dam rather than the camera. Each
// pair holds vertical / horizontal displacement in thousandths of the
// young animal's visible height. Lamb Y is shoulder relative to hip.
// Ears and skin can move substantially farther than a joint centre.
const latch=[
  [    0,    0,    0,    0,    0,    0,    0,    0], [  -43,  -13,   -8,   73,   16,    7,    3,   14],
  [  -41,   -9,    7,   36,  -57,  -69,    6,   -8], [  -32,  -21,   10,  -71,  -38,  -75,    4,  -18],
  [  -27,  -21,    4, -101,  -12,  -38,    8,  -10], [  -24,  -21,    2,  -41,   31, -110,   15,  -19],
  [  -32,  -17,   74,   55,   88, -204,   13,  -31], [  -14,    2,   43,    0,  103, -243,   14,  -23],
  [    8,   10,   27,  -63,    4, -305,   16,  -38], [   13,   18,   34,  -22,   77, -285,   16,  -47],
  [   -5,   20,  -42,   49,   95, -230,   16,  -55], [  -12,   27,    7,  128,   55, -287,   19,  -44],
  [  -21,   28,   -1,   86,   75, -258,   31,  -51], [  -31,   25,   16,   -4,  118, -214,   36,  -57],
  [  -38,   22,   10,  -31,   92, -335,   34,  -50], [  -42,   19,   18,   43,   97, -331,   39,  -39],
  [  -45,   14,    1,  127,   57, -355,   35,  -46]
]
// Calf cheek relative to the contact point. Peak separation is ~25
// frames at 50 Hz. This is a pressure cue, not visible tongue motion.
const pull=[[979],[950],[865],[726],[558],[390],[191],[43],[0],[75],[232],[440],[685],[857],[943],[1000]]
// Tail-tip elevation from the lamb profile at 5-frame intervals.
// Occasional foreshortening is resolved by yaw in the rig.
const wag=[[74],[82],[29],[69],[58],[87],[70],[63],[91],[11],[19],[89],[70],[71],[-24],[1],
  [34],[50],[79],[23],[81],[107],[99],[87],[29],[-14],[56],[77],[101],[73],[82],[59]]

function milkMotion(out,family,age,amount){
  const lane=family==='equine'?2:family==='sheep'?4:family==='goat'?6:0
  const seconds=lane===2?4.8:lane===4?5.4:lane===6?4.08:5.52
  const t=Math.max(0,age),u=Math.min(1,t/seconds)
  const x=readTrack(latch,u,lane+1),y=readTrack(latch,u,lane)
  out.push=amount*x*(lane===2?.00024:lane===4?-.000105:-.00056)
  out.dip=amount*y*(lane===2?.00027:lane===4?.00026:.00052)
  out.pull=.001*readTrack(pull,(2*t)%1,0,true)
  out.tail=lane===4?.0174533*readTrack(wag,Math.min(1,t/6.2),0):0
  return out
}

// Rooting. Eye relative to a clod (px), angle of the ear bases (mrad)
// and tip deflection relative to each base (px). The hidden snout stays
// on a ground constraint. Fade to neutral in the gap between bouts.
const scoop=[
  [    0,   -7, -128,  -19,    2], [    0,   -5,  -64,  -20,   -6],
  [   10,    3, -123,    0,   12], [    3,    1,  -15,  -19,    0],
  [    6,    3,  -62,   -8,    0], [    2,    2,  -23,  -16,    7],
  [    3,    2,    2,  -15,   -3], [    5,    0, -111,  -11,    1],
  [    7,    3, -107,  -13,    2], [    9,    3,  -68,  -11,   -3],
  [   10,    3, -148,   -6,   -1], [   10,    7,  -74,    0,    6],
  [    9,    4,   33,   10,   -3], [   -4,  -25,  -28,   32,    6],
  [   -4,  -22,    4,   20,    4], [    0,  -20,    0,   10,    0],
  [    4,  -16,   21,    9,   -8], [   -9,  -10,  115,   17,   -2],
  [  -23,   -4,  204,    8,   -2], [  -23,    0,  151,    4,    2],
  [  -17,   -2,  112,    0,   -8], [  -21,   -2,   26,    0,   -4],
  [  -24,    0,  328,   11,    3], [  -18,    3,  144,   23,    3],
  [  -15,    4,  228,   20,   -2]
]
// Wild boar. Orbital and cheek translation in the stabilised crop,
// cheek angle and ear tilt in milliradians. The snout passes behind
// debris, so its vertical limit comes from the actual ground.
const forestRoot=[
  [7,12,0,75],[4,8,2,49],[0,4,-9,10],[-3,3,-41,-27],
  [-6,4,-67,-50],[-6,5,-68,-49],[-6,6,-57,-38],[-6,7,-43,-30],
  [-5,7,-25,-34],[-5,7,-15,-45],[-3,9,18,-23],[0,11,50,4],
  [-3,16,26,-11],[-8,24,-9,-42],[-14,36,-34,-71],[-18,45,-47,-86],
  [-19,48,-54,-97],[-20,48,-60,-107],[-20,47,-64,-112],[-19,47,-67,-115],
  [-18,46,-65,-108],[-11,40,-66,-75],[-3,23,-94,-35],[2,7,-128,-10],
  [3,1,-127,-6],[4,-3,-128,-6],[4,-4,-117,-6],[2,-4,-99,-4],
  [0,-3,-90,-8],[-1,-1,-87,-9],[-2,0,-86,-10],[-3,-1,-67,-10],
  [-4,-2,-33,-4],[-8,-4,-20,-21],[-8,-3,-2,-12],[-6,-1,14,11],
  [-3,1,34,4],[1,3,65,6],[5,1,66,6],[8,-1,60,14],
  [9,-2,52,23]
]
function boarMotion(out,phase){
  const u=Math.min(1,phase*1.001)
  const k=Math.min(1,12*u,12*(1-u)),a=k*k*(3-2*k)
  const x=readTrack(forestRoot,u,0)
  const lean=readTrack(forestRoot,u,2)
  const ear=readTrack(forestRoot,u,3)
  out.lift=a*.000863*readTrack(forestRoot,u,1)
  out.pitch=-.000721*a*lean
  out.reach=-.00115*a*x
  out.near=.001*a*ear
  // Only the near ear is visible. Mirror it at lower amplitude and
  // keep inferred lateral movement small on this side-on view.
  out.far=.572*out.near
  out.yaw=.00239*a*x
  out.bank=-.00027*a*lean
  return out
}

function rootMotion(out,phase){
  const u=Math.min(1,phase*1.0656)
  const k=Math.min(1,16*u,16*(1-u)),a=k*k*(3-2*k)
  out.pitch=out.reach=0
  out.yaw=.0058*a*readTrack(scoop,u,0)
  out.lift=-.00138*a*readTrack(scoop,u,1)
  out.bank=.00058*a*readTrack(scoop,u,2)
  out.near=.0108*a*readTrack(scoop,u,3)
  out.far=.0118*a*readTrack(scoop,u,4)
  return out
}

// Rear 3/4 view. Pelvis-to-belly direction, then the two hoof
// distances from the rump. The turn and the failed push both run at
// one sample per three source frames. Reverse the side, not time.
const crossing=[
  [    0,  330,  490], [   68,  444,  420],
  [  123,  216,  321], [  226,  196,  201],
  [  333,  384,  271], [  360,  631,  462],
  [  346,  853,  862], [  304,  820,  884],
  [  243,  511,  581], [  280,  374,  367],
  [  442,  261,  303], [  556,  245,  242],
  [  643,  262,  218], [  715,  266,  318],
  [  796,  372,  435], [  884,  462,  559],
  [  945,  402,  636], [  978,  378,  599],
  [  992,  334,  577], [ 1000,  330,  490]
]
const rocking=[
  [    0,  330,  490], [   11,  259,  406],
  [   72,  254,  222], [  227,  194,   40],
  [  392,   76,   20], [  450,  142,   20],
  [  400,  375,  180], [  324,  790,  459],
  [  275,  744,  270], [  261,  371,   86],
  [  310,  289,   20], [  370,  175,   91],
  [  420,  238,  244], [  460,  228,  255],
  [  463,  284,  344], [  397,  331,  395],
  [  288,  502,  396], [  186,  669,  261],
  [  101,  769,  407], [    0,  330,  490]
]

// The near shoe reaches out first. The shoulder comes up before the
// croup. These 4-frame stations are fitted in a separate side view.
// Poll slope and muzzle counter-rotation are in milliradians.
// Last two lanes describe progress out of the fore and hind fold.
const rising=[
  [282, 89,0,0],[201, 60,0,0],[ 81, -7,0,0],[  6,-42,0,0],
  [-71,-71,0,0],[-132,-23,0,0],[-207,105,0,0],[-239,136,0,0],
  [-94,141,0,0],[379,170,0,0],[617,302,0,0],[696,382,0,0],
  [762,414,0,0],[808,264,29,0],[763, 95,274,26],[648, 63,657,137],
  [539, 19,942,362],[594, 50,989,728],[655, 32,1000,962],[660,0,1000,1000]
]

function horseRoll(out,t,end,release){
  const first=t<5.43,back=t>=7.72
  const curve=first||back?crossing:rocking
  const start=first?3.12:back?7.72:5.43
  const phase=Math.min(1,Math.max(0,(t-start)/(first?2.068:back?2.015:1.961)))
  const turn=readTrack(curve,phase,0)*.001
  out.turn=release*(first?turn:1-turn)
  const left=readTrack(curve,phase,1)*.001,right=readTrack(curve,phase,2)*.001
  const swap=Math.min(1,Math.max(0,(t-5.22)/.205))
  out.a=left+(right-left)*swap
  out.b=right+(left-right)*swap
  // Local time of the rise, from breast down to the first free step.
  const u=Math.min(1,Math.max(0,(end-10.423)/3.231))
  out.poll=.001*readTrack(rising,u,0)
  out.nose=.001*readTrack(rising,u,1)
  out.fore=.001*readTrack(rising,u,2)
  out.hind=.001*readTrack(rising,u,3)
  return out
}

// The shoulder drops onto the wet bank before the extended forefoot
// sweeps across. First lane: roll about the trunk (fitted mrad). The
// others are near/far foreleg reach, nose dip and head turn. The view
// crops the snout during the drop. Keep it low until visible again.
const wallow=[
  [0,0,0,0,0],[114,126,0,171,-46],[203,338,0,332,-97],[315,594,8,517,-127],
  [478,821,77,675,-139],[842,918,185,781,-101],[1438,967,546,859,19],
  [1671,875,792,941,119],[1460,668,517,996,192],[992,419,155,1000,241],
  [665,186,95,947,347],[497,71,22,978,321],[367,25,0,991,256],
  [288,4,0,921,201],[165,0,0,713,186],[119,0,0,441,203],
  [85,0,0,126,63],[0,0,0,0,0]
]
// A second, frontal recording isolates the return swing of the muzzle.
const nuzzle=[
  [0,0],[-68,-176],[-125,-194],[-84,-183],[91,-123],[182,58],[127,42],[19,37],
  [-85,57],[-125,88],[-142,93],[-167,90],[-172,71],[-162,52],[-131,20],[0,0]
]
function pigRoll(out,t,release){
  const u=Math.min(1,Math.max(0,t<4.88?(t-1.42)/3.191:(t-4.88)/2.839))
  const s=Math.min(1,Math.max(0,(t-7.559)/3.741))
  const weight=.001*release
  out.turn=weight*readTrack(wallow,u,0)
  out.a=weight*readTrack(wallow,u,1)
  out.b=weight*readTrack(wallow,u,2)
  out.dip=weight*readTrack(wallow,u,3)
  out.yaw=weight*(readTrack(wallow,u,4)+readTrack(nuzzle,s,0))
  out.nose=weight*readTrack(nuzzle,s,1)
  return out
}

// Red stag. Nose elevation, side excursion and visible jaw gap from
// alternate frames of a call. Fade the final sideways glance to neutral.
// The gape leads the lift and the neck turns as the head comes down.
const bellow=[
  [    0,    0,    0], [   19,   49,   74],
  [   41,   86,  257], [  103,  136,  566],
  [  174,  148,  765], [  264,  185,  926],
  [  461,  235,  978], [  670,  284,  897],
  [  848,  370,  897], [  979,  481,  971],
  [ 1009,  543,  897], [  998,  605,  890],
  [  954,  716,  941], [  885,  815,  993],
  [  674,  901,  941], [  292,  770,  551],
  [  100,  593,  257], [   19,  405,  125],
  [    0,  200,   59], [    0,    0,    0]
]
function stagCall(phase,lane){
  return .001*readTrack(bellow,phase,lane)
}

// Three pulls at a grass stem, relative to the upper lip. First
// angular opening, then separation, then the return along the muzzle.
// Use phase only. The close recording has no reliable scale or rate.
const incisors=[
  [    0,    0,  458], [   50,  104,  347],
  [  176,  240,  203], [  352,  338,   25],
  [  556,  461, -193], [  768,  481, -381],
  [ 1000,  460, -542], [  950,  625, -409],
  [  721,  608, -197], [  883,  817, -148],
  [  816,  980, -167], [  751,  935, -122],
  [  588, 1000, -105], [  314,  733,    9],
  [   87,  197,  305], [   16,   23,  458]
]
// Detrended eye travel relative to a planted forefoot. The Breton's
// headcollar gives the face angle. The cow turns towards the lens, so
// keep the ear axis but leave the hidden side of the muzzle to the IK.
// Columns: equine x/y/face/ear, bovine x/y/ear. Values x 1000.
const pasture=[
  [    0,    0,    0,    0,    0,    0,    0],
  [    9,    6,   95,   95,   21,  -23,  141],
  [  -26,   -6,  140,  118,  -21,  -19,   62],
  [  -69,   21,   66,   54,  -83,  -17,  -18],
  [ -119,   12,   80,   86,  -62,  -30,  -19],
  [  -86,   20,  138,   25,   27,  -31,  172],
  [  -35,   22,   26, -112,   34,  -44,  187],
  [  -36,   12,    5, -104,  111,   18,   17],
  [  -22,   21,  -71, -126,  110,   -3,   62],
  [  -39,   24,  -40, -123,   95,  -24,  126],
  [   21,   23,  -57,  -49,   99,   23, -151],
  [    8,    6,  -31, -105,  138,   25, -232],
  [   60,   17, -180, -174,  132,   13, -160],
  [   70,    9, -273, -172,  121,    4, -121],
  [   24,   -2,  -80, -230,  115,   15, -247],
  [   72,    6, -147, -106,   97,   -6, -183],
  [   68,    8, -247, -152,  108,   11,   -5],
  [   39,    1, -230, -165,   76,   47,    5],
  [   38,   27, -215, -185,   36,   70,  174],
  [   11,   11, -123, -141,   -1,   54,   89]
]
// Near-side ewe, alpaca and turning goat. The first two tracks are
// detrended and periodic. The goat moves on to another patch, so taper
// that one reach before the next bite instead of joining opposite poses.
const ewe=[
  [  -13,   -8,   -3,   28], [   -7,    5,   28,   20],
  [   -6,   17,   12,  -49], [    1,   17,   97,  -50],
  [    3,   14,   40,    6], [   -4,    7,   76,  -24],
  [  -10,    1,   54,  -12], [  -16,   -8,   74,    5],
  [  -21,  -12,   53,   18], [  -13,   -1, -103,   48],
  [   -7,    8, -157,   34], [   12,    6,  -51,   10],
  [   24,   -7,    5,  -12], [   31,  -15,  -17,  -52],
  [   29,  -16,  -35,  -37], [   11,   -2,  -71,   38]
]
const alpaca=[
  [   32,    5,   91,  -91], [   26,   -4,  156, -154],
  [   23,  -17,  198, -135], [   23,  -25,  197,  -57],
  [   -3,  -47, -169,  198], [   -6,  -30, -136,   80],
  [  -24,  -18,   21,   36], [  -19,   16,  106,   -2],
  [   -8,   20,  -10,   35], [    5,   19,  -86,    4],
  [   -3,    3,  -76,  -30], [  -44,   -3, -341,  187],
  [  -22,   25, -141,   75], [  -17,   19,  -80,   63],
  [   -8,   15,   50,  -34], [   14,   16,  128,  -84]
]
const browseTurn=[
  [    1,  -44,  328,   59], [    3,  -48,  308,   41],
  [   16,  -43,  245,   16], [   25,  -30,  167,    0],
  [   32,  -35,  107,  -27], [   37,  -43,   47,  -27],
  [   44,  -39,   -1,   25], [   51,  -30,  -18,   26],
  [   55,  -15,   -9,  -18], [   64,    9,  -19,  -28],
  [   70,   46,   14, -132], [   55,   71,   50, -171],
  [   20,   93,  -67, -188], [  -49,   79, -147,  -32],
  [ -115,   39, -277,  106], [ -149,   10, -346,  154],
  [ -162,  -21, -379,  197]
]
// The moose's face axis was re-marked as stems passed in front of
// the nostril. On the ibex use horn pitch as the visible head guide.
const cervidBrowse=[
  [   -8,   19,   81,   70], [   13,   -2,  -65, -108],
  [   36,   -1, -211,  -61], [   42,    1, -105,   82],
  [   40,   -2,  -78,   69], [    2,   -7,  -27, -137],
  [    8,  -19, -106, -137], [    7,  -30,  -85,  -83],
  [   28,  -16,   -4,  159], [   -2,   -4,  165,  159],
  [  -42,   20,  156,  100], [  -40,   -7,   -3, -104],
  [  -28,    1,   59, -107], [  -17,    8,   61,   12],
  [  -20,    8,  101,    1], [  -10,   13,   60,   16]
]
const slopeBrowse=[
  [   27,   13,  -48], [   26,    6,   -7],
  [   17,   11,  -29], [   -2,   34,   69],
  [    7,   20,  157], [    0,   11,  182],
  [    1,   -1,   79], [  -33,   14,  -68],
  [  -56,    4,  -91], [  -43,  -10,  -99],
  [  -26,  -21,  -44], [   -7,  -34,  -38],
  [   15,  -30,   18], [    1,  -25,  -26],
  [   19,   -2,   -6], [   27,   -4,    0]
]
const byFamily={equine:pasture,cattle:pasture,sheep:ewe,goat:browseTurn,camelid:alpaca,
  cervid:cervidBrowse,climber:slopeBrowse}
function grazingMotion(out,u,family){
  const curve=byFamily[family],lane=family==='cattle'?4:0
  const loop=curve!==browseTurn
  const taper=loop?1:Math.min(1,9*u,5*(1-u))
  const scale=.001*taper*taper*(3-2*taper)
  out.reach=scale*readTrack(curve,u,lane,loop)
  out.lift=scale*readTrack(curve,u,lane+1,loop)
  out.face=lane?0:scale*readTrack(curve,u,2,loop)
  out.ear=curve===slopeBrowse?0:scale*readTrack(curve,u,lane?6:3,loop)
}

function horseBite(phase,lane){
  return .001*readTrack(incisors,phase,lane,true)
}

return {jawMotion,milkMotion,boarMotion,rootMotion,horseRoll,pigRoll,stagCall,grazingMotion,horseBite}
})();
// animaJS/src/ungulates.js
const m_ungulates=(()=>{
const {Matrix4,Vector2,Vector3}=three;
const {clamp,makeFrame,makeSurface,mod,offset,orient,smooth,TAU}=m_frame;
const {greater,solver}=m_joints;
const {makeRepose}=m_stock_repose;
const {gallopLength,hoofMeasures,trotLength}=m_wildlife_gaits;
const {horseJump,horseTrot,horseCanter,horseGallop}=m_equine_strides;
const {cattleJump,cattleRun,calfRun,bisonRun,kidBound,camelRun,camelJump,pigRun,pigJump,cattleTrot,goatTrot,pigTrot,sheepTrot}=m_stock_strides;
const {readTrack}=m_stride_tracks;
const {pastureWalk,readPasture,PASTURE_BODY:back,PASTURE_LIMB:leg}=m_pasture_tracks;
const {fallowTrot,stotProfile,deerJump,roeGather,kidReach,lambJump,caprineRun,ovineRun,fallowWalk,roeBack,roeFore,roeHind,trotRoll,horseBack,horseFore,horseHind,horseStepF,horseStepH,cattleCannon,cattleStepF,cattleStepH}=m_hoof_tracks;
const {hoofBreed,nursingPitch}=m_hoof_breeds;
const {boarMotion,grazingMotion,horseBite,horseRoll,jawMotion,milkMotion,pigRoll,rootMotion,stagCall}=m_stock_actions;

// The only time we need the support hull is when a horse rolls or a
// pig wallows. Derive and cache it once from the CPU-side skin data. No
// additional per-animal payload or work for a walking herd.
const bathHulls=new WeakMap()
function bathHull(model){
  const g=model.parts?.[0]?.geo??model.geometry
  if(!g)return null
  if(bathHulls.has(g))return bathHulls.get(g)
  const {position:p,skinIndex:_id,skinWeight:_w,_bones,_blend}=g.attributes
  const id=_id??_bones,w=_w??_blend
  if(!id||!w)return null
  const directions=[[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],
    [0,1,1],[0,1,-1],[0,-1,1],[0,-1,-1],
    [1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[1,0,-1],[-1,0,1],[-1,0,-1]]
  const groups=[]
  // A roll passes through all lateral normals. Resolve in-between
  // silhouettes as well as the axes, especially on a broad pig.
  for(let j=1;j<24;j++)if(j%3)directions.push([0,cos(j*TAU/24),sin(j*TAU/24)])
  for(let i=0;i<p.count;i++){
    let largest=0
    for(let j=1;j<4;j++)if(w.array[4*i+j]>w.array[4*i+largest])largest=j
    const bone=id.array[4*i+largest]
    // A soft socket rotates away from the adjacent rigid crest. Keep
    // both contours, even when they share the same dominant joint.
    const blend=bone===2||bone===3||bone===11
    const weight=w.array[4*i+largest],total=w.array[i*4]+w.array[i*4+1]+w.array[i*4+2]+w.array[i*4+3]
    const slot=bone*6+(blend?Math.floor(5*weight/(total||1)):0)
    const scores=groups[slot]??=directions.map(()=>({score:-Infinity,index:0,bone}))
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    for(let j=0;j<directions.length;j++){
      const d=directions[j],score=d[0]*x+d[1]*y+d[2]*z
      if(score>scores[j].score){scores[j].score=score;scores[j].index=i}
    }
  }
  const sources=new Map(groups.flatMap(rows=>rows.map(r=>[r.index,r.bone])))
  const hull=[...sources].map(([i,bone])=>{
    const ids=id.array.subarray(i*4,i*4+4),weights=w.array.subarray(i*4,i*4+4)
    const sum=weights[0]+weights[1]+weights[2]+weights[3]
    return {at:new Vector3().fromBufferAttribute(p,i),bone,ids,weights,inverse:sum?1/sum:0}
  })
  bathHulls.set(g,hull)
  return hull
}

const {sin,cos,hypot,sqrt,min,max,abs,atan2,PI}=Math
const v=p=>new Vector3().fromArray(p)
const pulse=(a,b,t)=>sin(PI*clamp((t-a)/(b-a)))**2
const mix=(a,b,t)=>a+(b-a)*t
const CYCLE=4,LAUNCH=.97
const hoofActions=Object.freeze(['walk','trot','gallop','jump','graze','alert','idle','rest'])
const ridingActions=Object.freeze(['walk','trot','canter','gallop','jump','graze','alert','idle','rest','roll','rise'])
const rootActions=Object.freeze([...hoofActions.map(a=>a==='graze'?'root':a),'rise'])
const wallowActions=Object.freeze([...rootActions,'wallow'])
const ruminantActions=Object.freeze([...hoofActions,'ruminate','rise'])
const deerActions=Object.freeze([...hoofActions,'rise'])
const stagActions=Object.freeze([...deerActions,'roar'])
const fallowActions=Object.freeze([...deerActions,'pronk'])
const ridingKeys=new Set(['horse','grey-horse','draft-horse','pony','foal','donkey','haflinger','friesian','mule','donkey-foal','pony-foal'])
const pigKeys=new Set(['pig','saddleback-pig','piglet','mangalica','vietnamese-pig','miniature-pig'])
const deerKeys=new Set(['red-hind','red-deer-calf','roe-deer','roe-doe','roe-fawn','sika-deer','eurasian-elk','reindeer'])
const chewingKeys=new Set(['cow','simmental-cow','highland-cow','bull','calf','water-buffalo','sheep','ram','lamb','goat','billy-goat','goat-kid','alpaca','llama',
  'brown-swiss','angus','galloway','limousin','jersey','simmental-calf','highland-calf','buffalo-calf','heath-sheep','merino','blackhead-sheep','shorn-sheep','pygmy-goat','boer-goat','alpine-goat','alpaca-cria','llama-cria'])
function hoofGaits(key) {
  if(ridingKeys.has(key))return ridingActions
  if(pigKeys.has(key))return wallowActions
  if(chewingKeys.has(key))return ruminantActions
  return ['wild-boar','wild-sow','boar-piglet'].includes(key)?rootActions:
    key==='red-deer'?stagActions:key==='fallow-deer'||key==='fallow-doe'?fallowActions:deerKeys.has(key)?deerActions:hoofActions
}

// Support order for the four hooves (left fore, right fore, left hind,
// right hind). A positive interval with no supporting limbs is ballistic.
const walk=[.237,.737,0,.5],trot=[.5,0,0,.5]
const pigWalk=[.164,.664,0,.5]
const cattleWalk=[.272,.772,0,.5]
const criaWalk=[.138,.638,0,.5]
const alpacaFast=[.127,.627,0,.5],llamaFast=[.084,.584,0,.5]
const warmbloodWalk=[.251,.751,0,.5],foalWalk=[.285,.785,0,.5],fawnWalk=[.263,.763,0,.5]
const gallop=[.238,.389,0,.159],lope=[.204,.417,0,.204],pronk=[.018,.018,0,0]
// The paired pushes of a running deer leave two short suspensions.
const deerRun=[.451,.584,0,.089]
function track(curve,t,index) {
  const x=clamp(t)*12,i=min(11,Math.floor(x)),f=x-i
  const a=curve[max(0,i-1)][index],b=curve[i][index],c=curve[i+1][index],d=curve[min(12,i+2)][index]
  return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
}
const pivot=[0,.5,.75,.25],TURN_START=2.147,TURN_END=3.981
const jumpDuration=(h,amount)=>sqrt(8*h*amount/9.81)
function ramp(t,flight,lead,brake) {
  const span=flight+(lead+brake)*.5
  return t<0?max(0,t+lead)**2/(2*lead*span):t<flight?(t+.5*lead)/span:
    1-max(0,brake+flight-t)**2/(2*brake*span)
}

function makeUngulate({model,ground=makeSurface(),path,activity='walk',phase=0}={}) {
  const {key,anchors:m,foot}=model
  const {height:H,period:walkTime,type}=m
  const breed=hoofBreed(type),pig=breed.family==='pig',bison=type==='bison'
  const roe=type==='roe'||type==='doe'||type==='fawn'
  const cervid=roe||['red-deer','red-hind','red-deer-calf','fallow-deer','fallow-doe','sika-deer','eurasian-elk','reindeer'].includes(key)
  const boundScale=roe?.936:type==='elk'?.626:.789
  const young=breed.young||type==='fawn'||type==='calf'
  const horse=breed.family==='equine',ox=breed.family==='cattle'
  const camel=breed.family==='camelid',wool=breed.family==='sheep',goat=breed.family==='goat'
  const donkey=key==='donkey'||key==='donkey-foal'||key==='mule'
  const mountain=type==='chamois'||type==='ibex'
  const flock=goat||mountain?caprineRun:wool||key==='mouflon'?ovineRun:null
  const spring=cervid?(roe?.873:type==='elk'?.545:.767):
    pig?(young?.844:.738):ox?(young?.907:.824):bison?.614:camel?.635:
    flock===ovineRun?young?.94:.746:flock===caprineRun?young?.779:.574:0
  const collected=key==='roe-doe'||key==='roe-fawn'||key==='red-deer-calf'
  const herdRun=collected?roeGather:pig?pigRun:camel?camelRun:ox?(young?calfRun:cattleRun):bison?bisonRun:goat&&young?kidBound:flock
  const jumpGuide=camel?camelJump:cervid?deerJump:pig?pigJump:ox||bison?cattleJump:lambJump
  const stockTrot=ox||bison?cattleTrot:pig?pigTrot:flock===caprineRun?goatTrot:flock===ovineRun?sheepTrot:null
  const brisk=key==='llama'||key==='llama-cria'?llamaFast:alpacaFast
  const deerWalk=key==='fallow-deer'||key==='fallow-doe'
  const wildPig=key==='wild-boar'||key==='wild-sow'||key==='boar-piglet'
  const trace=cervid?fallowWalk:ox&&young?pastureWalk.calf:wildPig?pastureWalk.wildBoar:
    pastureWalk[donkey?'donkey':goat&&!young?'adultGoat':breed.family]
  // On quartering views distal markers can cross. Keep the existing
  // footfall order when only the torso was clear.
  const influenceOf=level=>level==='high'?.817:level==='medium'?.681:0
  const scaleTrace=cervid&&!deerWalk?(roe?.61:.723):key==='mule'?.629:young&&trace!==pastureWalk.calf?.826:1
  const influence=trace?(influenceOf(trace.confidence)||.437)*scaleTrace:0
  const foreShare=trace?influenceOf(trace.frontConfidence??trace.confidence)*scaleTrace:0
  const hindShare=trace?influenceOf(trace.hindConfidence??trace.confidence)*scaleTrace:0
  const useTiming=trace&&influenceOf(trace.foreConfidence??trace.confidence)>0
  const gap=useTiming?clamp(mod(trace.foreTD,.5),.114,.299):0
  const tracedOrder=useTiming?[gap,gap+.5,0,.5]:null
  // Keep the relative pace of breeds and young animals. A host that
  // supplies distance or stance times still owns the speed of the walk.
  const source=cervid?'fallow-deer':wildPig?'wild-boar':donkey?'donkey':camel?'alpaca':wool?'sheep':goat?'pygmy-goat':'pig'
  const timeScale=(useTiming||trace===pastureWalk.adultGoat)&&trace.age==='adult'?clamp(trace.period/hoofMeasures[source][0],.75,1.22):1
  const previewWalk=trace===pastureWalk.calf?trace.period*walkTime/hoofMeasures.calf[0]:walkTime*mix(1,timeScale,cervid&&!deerWalk?0:key===source?1:influence)
  const milk={push:0,dip:0,pull:0,tail:0},root={pitch:0,reach:0,yaw:0,lift:0,bank:0,near:0,far:0}
  const browse={lift:0,reach:0,face:0,ear:0}
  const bath={turn:0,dip:0,yaw:0,a:0,b:0,poll:0,nose:0,fore:0,hind:0}
  // Fore and hind stance fractions. In particular cows load the front
  // longer, while a pig walks with less diagonal separation.
  const ponderous=['angus','galloway','buffalo','vietnamese','mangalica'].includes(type)
  const walkFore=deerWalk?.684:ox?young?.686:type==='jersey'?.664:ponderous?.697:.68:wool?type==='merino'?.66:.639:goat?type==='pygmy'?.655:type==='boer-goat'?.648:.621:wildPig?young?.606:.684:pig?young?.594:ponderous?.661:.628:horse?young?.643:type==='friesian'?.642:.625:.644
  const walkHind=deerWalk?.669:ox?young?.643:type==='jersey'?.62:ponderous?.654:.631:wool?type==='merino'?.639:.622:goat?type==='boer-goat'?.624:.598:wildPig?young?.575:.642:pig?young?.58:ponderous?.633:.608:horse?young?.61:type==='friesian'?.614:.598:.641
  const solid=ox||bison||type==='draft'||type==='haflinger'||type==='friesian'
  const chain=m.tailChain?.map(v)
  let bathPoints,bathSection
  const climber=mountain
  const grazer=climber?'climber':cervid?'cervid':bison?'cattle':breed.family
  const grazingLoops=goat?5:wool||camel||cervid||climber?2:1
  const tail=v(m.tail),jaw=v(m.jaw),nose=v(m.nose),head=v(m.head)
  const chest=v(m.chest),hips=v(m.hips),neck=v(m.neck),nape=v(m.nape)
  const spine=hips.clone().lerp(chest,.536)
  const ears=m.ears.map(v),eyes=m.eyes.map(v),feet=m.feet.map(v)
  const parts=m.legs.map(l=>l.map(v))
  // Print spacing is fixed per build. A short-backed foal must not
  // strike the heel of a departing forefoot with the following shoe.
  const shoe=m.toe??.045*H
  const trackSpace=feet[0].x-feet[2].x
  const trotDelay=stockTrot?.timing[3]??.476
  const trotBias=stockTrot?stockTrot.advance[0]-stockTrot.advance[2]:.085
  const trotSpace=horse||stockTrot?clamp(trotDelay*trotLength(key,m.stride)+(horse?2.53:3.425)*shoe
    -(trackSpace+trotBias*H),0,(horse?.254:.199)*H):0
  const toes=feet.map((f,i)=>{
    const tip=f.clone()
    tip.x+=m.toe??((f.x-parts[i][3].x)*(horse?1.983:pig?1.47:1.689))
    return tip
  })
  // A staggered stance leaves room for the muzzle to reach the ground.
  const brace=feet.map((f,i)=>f.clone().add(new Vector3(
    (i%2?1:-1)*H*(i<2?.112:.063),0,(i%2?1:-1)*H*.029)))
  const skin=Array.from({length:m.skin},()=>new Matrix4())
  const solve=solver(skin),{delta,segment,shaft,elbow,extend}=solve
  const paws=feet.map((f,i)=>({position:new Vector3(),up:new Vector3(),toe:new Vector3(),planted:true,toeDown:true,
    bindSole:f,bindToe:toes[i]}))
  const pose=Object.assign(makeFrame(),{phase,skin,transforms:{body:new Matrix4()},paws,rise:0,flight:0})
  const hip=new Vector3(),rib=hip.clone(),mid=hip.clone(),size=hip.clone()
  const poll=hip.clone(),base=hip.clone(),mane=hip.clone(),muzzle=hip.clone(),tmp=hip.clone(),dir=hip.clone()
  const A=hip.clone(),B=hip.clone(),C=hip.clone(),D=hip.clone(),K=hip.clone(),L=hip.clone()
  const u=hip.clone(),w=hip.clone(),point=hip.clone(),roof=hip.clone(),anchor=hip.clone(),target=hip.clone()
  const here=new Vector2(),before=here.clone(),after=here.clone(),then=here.clone(),sample=makeFrame()
  const yAxis=new Vector3(0,1,0),zAxis=new Vector3(0,0,1)
  const rollMatrix=new Matrix4(),rollRotation=new Matrix4()
  const flightTime=jumpDuration(H,pig?(young?.325:.271):bison||ox?.239:wool&&young?.249:camel?.301:climber?.626:roe?.597:horse?.293:.472)
  const jumpDistance=H*(pig?1.627:bison||ox?1.51:roe?2.871:wool&&young?1.731:camel?1.871:climber?2.03:horse?2.523:2.31)
  const leadTime=horse?.429*flightTime:.139,brakeTime=horse?.401*flightTime:.188
  const allowed=hoofGaits(key)
  let repose
  let mode,time,heading,period,speed,radius,turn,leap,airtime,launchAt
  // The study travels around a loop. A host path replaces horizontal
  // motion entirely, including the launch and landing points of a jump.
  function route(t,out) {
    if(path){path(t,out);return out}
    if(leap) {
      const yaw=launchAt==null?Math.floor(t/CYCLE)*PI/2:heading
      const elapsed=launchAt==null?mod(t,CYCLE)-LAUNCH:t-launchAt
      const f=ramp(elapsed,airtime,leadTime,brakeTime)-.5
      return out.set(f*cos(yaw)+.5*sin(yaw),f*sin(yaw)-.5*cos(yaw)).multiplyScalar(jumpDistance)
    }
    const a=phase+t*turn
    return out.set(radius*sin(a),-radius*cos(a))
  }
  function direction(t) {
    if(!path) return leap&&launchAt==null?(Math.floor(t/CYCLE)+smooth(2.254,3.854,mod(t,CYCLE)))*PI/2:
      speed?phase+t*turn:heading
    route(t-.005,before);route(t+.005,after)
    return after.distanceToSquared(before)>1e-14?atan2(after.y-before.y,after.x-before.x):heading
  }
  function support(t,f,out,normal,station,advance=0) {
    const a=station?.heading??direction(t),c=cos(a),s=sin(a)
    if(station)then.set(station.x,station.z)
    else route(t,then)
    const x=then.x+c*(f.x+advance)-s*f.z,z=then.y+c*f.z+s*(f.x+advance)
    if(!normal)return ground.point(x,z,time,out)
    ground.sample(x,z,time,sample)
    normal.copy(sample.up)
    return out.copy(sample.position)
  }
  function local(out,world) {
    tmp.subVectors(world,pose.position)
    return out.set(tmp.dot(pose.forward),tmp.dot(pose.up),tmp.dot(pose.across))
  }
  function relative(out,n) {
    return out.set(n.dot(pose.forward),n.dot(pose.up),n.dot(pose.across))
  }
  function gaitFor(frame) {
    mode=frame.gait??activity
    if(!allowed.includes(mode))mode=pig&&mode==='graze'?'root':'walk'
    leap=mode==='jump'
    airtime=frame.jumpSeconds??flightTime
    if(!(Number.isFinite(airtime)&&airtime>0))throw new RangeError('Expected positive jump duration')
    let length=0
    period=mode==='walk'&&!path?previewWalk:walkTime
    if(mode==='walk')length=m.stride
    if(mode==='trot'){
      period=horse?young?.621*Math.pow(H/1.074,.12):type==='draft'||type==='haflinger'?.746:type==='friesian'?.751:type==='mule'?.719:type==='pony'?.618:.688:
        type==='fawn'?.537:type==='calf'?.571:(solid?.631:pig?.564:wool?.552:.462)*Math.pow(H,.32)
      if(cervid)period=.625*Math.pow(H/.941,.224)
      if(ox||bison)period=(young?.627:.748)*Math.pow(H/(young?.848:1.482),.19)
      if(pig)period=young?.493:.624*Math.pow(H/.867,.237)
      if(flock===caprineRun)period=.441*Math.pow(H/.791,.206)
      if(flock===ovineRun)period=.62*Math.pow(H/.719,.276)
      if(camel)period=.728*Math.pow(H/.947,.342)
      length=trotLength(key,m.stride)
    }
    if(mode==='canter') {
      period=(type==='draft'?.616:.572)*Math.pow(H,.185)
      length=m.run*.747
    }
    if(mode==='gallop') {
      period=horse?(type==='draft'?.524:young?.493:.465)*Math.pow(H/1.617,.191):
        wool?.334*Math.pow(H/.416,.294):cervid?.469*Math.pow(H/.739,.191):(solid?.617:pig?.406:.478)*Math.pow(H,pig?.132:.191)
      // Playback periods remain independent of a supplied host clock.
      if(herdRun===kidBound)period=.408
      else if(collected)period=.518*Math.pow(H/.716,.219)
      else if(camel)period=.442*Math.pow(H/.947,.272)
      else if(pig)period=.283*Math.pow(max(H,.477)/.477,.394)
      else if(flock===caprineRun)period=.557*Math.pow(H/.791,.206)
      else if(ox)period=(young?.408:.476)*Math.pow(H/(young?.848:1.482),.184)
      else if(bison)period=.464
      length=gallopLength(key,m.run)
    }
    if(mode==='pronk') {
      period=.704*Math.pow(H,.265)
      length=1.417*H
    }
    if(!path)period=16/Math.round(16/period)
    speed=length/period
    // Close the 16 second clip while keeping the path tangent continuous.
    const turns=max(1,Math.round(16*speed/(TAU*H*(mode==='gallop'?4.83:2.619))))
    turn=turns*TAU/16
    radius=speed/turn
  }

  function twistNeck(id,a,b,angle){
    rollRotation.makeRotationAxis(dir.subVectors(b,a).normalize(),angle)
    rollRotation.setPosition(point.copy(a).applyMatrix4(rollRotation).negate().add(a))
    skin[id].premultiply(rollRotation)
  }
  // A sixteen second, directly seekable dust/mud bath. Rotate around the
  // barrel, fold the limbs first, and carry the lowest barrel point on the
  // soil. No root-motion integration or history is needed for replay.
  function bathe(mud,actionTime,remaining){
    const clock=actionTime??time,t=mod(actionTime??(time+phase*.14),16)
    const out=remaining==null?t:max(t,14-1.31*remaining)
    const release=remaining==null?1:1-smooth(8.76,9.86,out)
    if(mud)pigRoll(bath,t,remaining==null?1:release)
    else horseRoll(bath,t,out,release)
    const rising=smooth(9.43,10.48,out)
    const down=smooth(.41,2.77,t)*(mud?1-smooth(10.73,13.71,out):1-.29*bath.fore-.71*bath.hind)
    const folded=smooth(.09,2.06,t)*(mud?1-smooth(11.02,13.65,out):1-smooth(12.49,13.68,out))
    const fall=smooth(1.36,mud?2.585:3.19,t),up=mud?1-smooth(9.71,11.81,out):1-rising
    const rub=pulse(2.62,10.36,t)*release
    const oscill=mud?bath.dip:sin(PI*bath.turn)
    const angle=-(mud?bath.turn:PI*(.496+1.008*bath.turn))*fall*up
    const sway=(mud?.032:.019)*H*sin(2.31*clock)*rub+angle*H*(mud?.106:.141)
    // The cervical chain lies along the ground before the body rolls.
    // Leaving the standing neck pose intact would drive the poll and
    // muzzle through the floor as the back turns over.
    rollMatrix.copy(skin[4]).invert()
    A.copy(neck).applyMatrix4(skin[2])
    B.copy(nape).applyMatrix4(skin[3])
    C.copy(head).applyMatrix4(skin[11])
    const push=H*folded*(mud?.003-.028*oscill+.136*bath.nose:-.048+.119*oscill)
    const shake=H*(mud?-.086*bath.yaw:.036*rub*sin(clock*4.43))
    // The head braces against the ground, then lifts ahead of the
    // shoulder. Preserve both section lengths when changing posture.
    const nod=push*cos(angle),twist=shake-push*sin(angle)
    const start=mud?0:rising,arch=bath.poll+.19+.432*max(0,-bath.poll)
    target.set(A.x+neck.distanceTo(nape)*mix(.997,cos(arch),start),
      A.y+mix(nod,neck.distanceTo(nape)*sin(arch),start),A.z+twist)
    B.lerp(target,folded).sub(A).setLength(neck.distanceTo(nape)).add(A)
    target.set(B.x+nape.distanceTo(head)*mix(.997,cos(arch-.35),start),
      B.y+mix(H*.009+nod*.424,nape.distanceTo(head)*sin(arch-.35),start),B.z+twist*.653)
    C.lerp(target,folded).sub(B).setLength(nape.distanceTo(head)).add(B)
    segment(3,neck,nape,A,B)
    segment(11,nape,head,B,C)
    const counter=mud?-.714*angle:-.801*sin(angle)-.173*oscill
    twistNeck(3,A,B,counter*.24)
    twistNeck(11,B,C,counter*.72)
    delta(4,head,C,counter+.074*rub*sin(clock*2.7),mud?bath.yaw-.253*bath.turn:(-.244+.321*oscill)*fall*up,
      mud?(-.28*oscill+.27+bath.nose)*folded:
        mix(-.836*(m.skullTilt??-.976)-.193*oscill,bath.nose,start)*folded)
    rollMatrix.premultiply(skin[4])
    for(const id of [5,6,7,8,9,12,13])skin[id].premultiply(rollMatrix)
    if(horse)for(let i=0;i<2;i++)
      delta(5+i,ears[i],ears[i],0,(i?1:-1)*.18*folded,1.08*folded).premultiply(skin[4])
    for(let i=0;i<4;i++){
      const fore=i<2,sign=i%2?1:-1,id=18+i*4,[a,b,h,d]=parts[i],f=feet[i]
      A.copy(a).applyMatrix4(skin[fore?2:0])
      B.copy(b).applyMatrix4(skin[id])
      C.copy(h).applyMatrix4(skin[id+1])
      D.copy(d).applyMatrix4(skin[id+2])
      // Bend from the elbow through the carpus and pastern. Lead with
      // the front knees on the descent, then reach a forefoot out to rise.
      const offset=(fore?0:.45)+sign*.091
      const trail=fore?bath.fore:bath.hind
      const curl=smooth(.147+offset,1.947+offset,t)*
        (mud?1-smooth(10.981+offset,13.29+offset,out):1-trail-sign*.23*trail*(1-trail))
      const swing=i%2?bath.b:bath.a,pump=2*swing-1
      const reach=mud?swing*(fore?.801:.353):swing*(.64+.36*oscill)*fall*up*(fore?.76:1)
      const kick=H*(mud?.016*swing:.029)*fall*up*pump
      const upper=a.distanceTo(b),middle=b.distanceTo(h),lower=h.distanceTo(d)
      // One forefoot reaches forward while its partner still supports
      // the folded chest. The hind limbs extend only after that brace.
      const plant=!mud&&fore?smooth(12.211+sign*.091,12.694+sign*.091,out):0
      const bend=mud?fore?-.586+.417*reach:.679-.473*reach:
        fore?-.452+.361*reach-.243*plant:1.236-1.153*reach
      const pointing=mud?fore?1.046-.66*reach:-.99+.54*reach:
        fore?1.383-1.356*reach-.07*plant+.437*sin(PI*plant):-1.047+.959*reach
      const cannon=mud?fore?-1.773+1.231*reach:1.43-1.071*reach:
        fore?-1.825+1.589*reach+2.136*plant:1.256-1.207*reach-.184*smooth(12.229,12.524,out)
      target.set(A.x+upper*sin(bend),A.y-upper*cos(bend),A.z+sign*H*(.025+.021*reach))
      B.lerp(target,curl).sub(A).setLength(upper).add(A)
      target.set(B.x+middle*sin(pointing),B.y-middle*cos(pointing),B.z+sign*H*.016)
      C.lerp(target,curl).sub(B).setLength(middle).add(B)
      target.set(C.x+lower*sin(cannon),C.y-lower*cos(cannon)+kick,C.z+sign*H*.009)
      D.lerp(target,curl).sub(C).setLength(lower).add(C)
      segment(id,a,b,A,B)
      segment(id+1,b,h,B,C)
      segment(id+2,h,d,C,D)
      // Pivot the shoe with the fetlock. Turning it about the sole
      // would open a gap as the cannon folds back under the forearm.
      const tilt=(fore?-1.98+1.246*reach+1.836*plant:.189-.336*reach)*curl+.099*rub*sin(clock*4.3+i)
      delta(id+3,d,D,0,0,tilt)
      // The moving shoulder surface follows its folded upper arm.
      target.copy(a).applyMatrix4(skin[fore?2:0])
      delta(14+i,a,target,0,0,(fore?-.19:.14)*folded)
    }
    const center=spine.y+H*.026
    rollRotation.makeRotationX(angle)
    rollMatrix.makeTranslation(0,center,0).multiply(rollRotation)
    rollRotation.makeTranslation(0,-center,0)
    rollMatrix.multiply(rollRotation)
    for(const matrix of skin)matrix.premultiply(rollMatrix)
    const ry=m.barrel?.[0]??H*.205,rz=m.barrel?.[1]??H*.179
    const radiusY=sqrt((ry*cos(angle))**2+(rz*sin(angle))**2)
    const standing=-foot+center
    const clearance=mud?.008*H:.019*H
    const bodyHeight=mix(standing,radiusY+clearance,down)
    pose.position.addScaledVector(pose.up,bodyHeight-standing)
    pose.position.addScaledVector(pose.across,sway)
    // The projected forefoot reaches forward by ~0.4 wither heights.
    // Carry the shoulders over that support as the hind pair unfolds.
    if(!mud)pose.position.addScaledVector(pose.forward,
      -.414*H*smooth(.845,3.019,t)*(1-smooth(12.73,13.535,out)))
    ground.point(here.x,here.y,time,tmp)
    const floor=tmp.sub(pose.position).dot(pose.up)
    let low=Infinity
    for(let i=0;i<4;i++){
      target.copy(feet[i]).applyMatrix4(skin[21+4*i])
      low=min(low,target.y-.027*H*folded)
      target.copy(parts[i][2]).applyMatrix4(skin[19+4*i])
      low=min(low,target.y-.032*H)
    }
    target.copy(nose).applyMatrix4(skin[13]);low=min(low,target.y-.039*H)
    target.copy(head).applyMatrix4(skin[4]);low=min(low,target.y-.071*H)
    const correct=max(0,floor-low+H*.006*folded)
    pose.position.addScaledVector(pose.up,correct)
    bathPoints??=bathHull(model)
    let floorNow=floor-correct
    if(bathPoints&&folded>0){
      // Fit a common tangent under the front and back of the animal.
      // A height correction alone leaves the forelegs suspended while
      // the hind pair bears the full load during the kneel.
      bathSection??=new Float64Array(2*bathPoints.length)
      let n=0
      for(const row of bathPoints){
        if(chain&&(row.bone===10||row.bone>=34))continue
        let x=0,y=0
        for(let j=0;j<4;j++)if(row.weights[j]){
          const m=skin[row.ids[j]].elements,v=row.at
          x+=(m[0]*v.x+m[4]*v.y+m[8]*v.z+m[12])*row.weights[j]
          y+=(m[1]*v.x+m[5]*v.y+m[9]*v.z+m[13])*row.weights[j]
        }
        bathSection[n++]=x*row.inverse
        bathSection[n++]=y*row.inverse
      }
      let slope=0
      for(let pass=0;pass<3;pass++){
        let front=Infinity,rear=Infinity,fx=0,rx=0
        for(let k=0;k<n;k+=2){
          const x=bathSection[k],y=bathSection[k+1]+x*slope
          if(x>=0){if(y<front){front=y;fx=x}}
          else if(y<rear){rear=y;rx=x}
        }
        if(!Number.isFinite(front+rear)||fx-rx<H*.18)break
        slope=clamp(slope+(rear-front)/(fx-rx),-.31,mud?.31:.72)
      }
      const balance=smooth(.008,.193,folded)*(1-.37*smooth(.71,1.51,abs(angle)))
      const pitch=atan2(slope,1)*balance
      rollRotation.makeRotationZ(pitch)
      for(const matrix of skin)matrix.premultiply(rollRotation)
      const sn=sin(pitch),cs=cos(pitch)
      let minimum=Infinity
      for(let k=0;k<n;k+=2)minimum=min(minimum,bathSection[k]*sn+bathSection[k+1]*cs)
      const adjust=floorNow-minimum+H*.003
      const lift=max(0,adjust)+min(0,adjust)*smooth(.005,.159,folded)
      pose.position.addScaledVector(pose.up,lift)
      floorNow-=lift
    }
    // The projected reach ends at the plant. From there the shoe stays
    // fixed in the surface chart as the rest of the horse travels over
    // it. Re-solve the elbow from the shoulder and cannon, independently
    // on either side. Release gradually into the idle stance.
    if(!mud&&out>12.437&&out<13.75){
      for(let i=0;i<2;i++){
        const sign=i?1:-1,id=18+i*4,f=feet[i],[a,b,h,d]=parts[i]
        const lock=smooth(12.437+.167*i,12.646+.167*i,out)*(1-smooth(13.45,13.75,out))
        if(!lock)continue
        support(time,f,point,paws[i].up)
        local(K,point)
        relative(dir,paws[i].up)
        rollMatrix.copy(skin[id+3])
        delta(id+3,f,K,atan2(dir.z,dir.y),0,-atan2(dir.x,dir.y))
        A.copy(a).applyMatrix4(skin[id])
        B.copy(b).applyMatrix4(skin[id+1])
        C.copy(h).applyMatrix4(skin[id+2])
        D.copy(d).applyMatrix4(rollMatrix)
        target.copy(d).applyMatrix4(skin[id+3])
        // Interpolate around the fetlock rather than averaging matrices.
        const tilt=atan2(rollMatrix.elements[1],rollMatrix.elements[0])
        const goal=-atan2(dir.x,dir.y)
        target.lerp(D,1-lock)
        C.sub(D).add(target)
        extend(A,C,target,a.distanceTo(b)+b.distanceTo(h),h.distanceTo(d))
        elbow(a,b,h,A,C,tmp,true,sign,0,false,true)
        B.lerp(tmp,lock)
        segment(id,a,b,A,B)
        segment(id+1,b,h,B,C)
        segment(id+2,h,d,C,target)
        delta(id+3,d,target,lock*atan2(dir.z,dir.y),0,mix(tilt,goal,lock))
      }
    }
    if(chain&&down>0){
      A.copy(chain[0]).applyMatrix4(skin[0])
      const start=A.y
      let tangent=0
      for(let j=0;j<chain.length-1;j++){
        const id=j?33+j:10,length=chain[j].distanceTo(chain[j+1])
        B.copy(chain[j+1]).applyMatrix4(skin[id])
        const floorY=floorNow+H*(.071-j*.0042)
        const y=max(A.y-length*.866,floorY+max(0,start-floorY)*(1-(j+1)*.25)**3)
        const run=sqrt(max(length*length*.19,length*length-(A.y-y)**2))
        target.set(A.x-run,y,A.z+H*(.016+.012*sin(clock*2.7-j)))
        B.lerp(target,down)
        // The croup can still be low after the chest has risen.
        // Settle each link on the soil and let its tip continue the arc.
        B.y=max(B.y,floorY)
        tangent=atan2(B.x-A.x,A.y-B.y)
        shaft(id,chain[j],chain[j+1],A,B)
        A.copy(B)
      }
      delta(37,chain[4],A,0,.03*sin(clock*2.7),tangent)
    }
    pose.state=mud?'wallowing':'rolling'
    pose.action=mud?'Wallowing':'Rolling'
    pose.rise=pose.flight=0
    for(let i=0;i<4;i++){
      const contact=paws[i],id=21+4*i
      target.copy(feet[i]).applyMatrix4(skin[id])
      offset(contact.position,pose,target.x,target.y,target.z)
      target.copy(toes[i]).applyMatrix4(skin[id])
      offset(contact.toe,pose,target.x,target.y,target.z)
      contact.planted=contact.toeDown=folded<.002||!mud&&i<2&&out>=12.646+.167*i
    }
  }

  return function samplePose(frame) {
    time=frame.seconds
    heading=frame.heading??phase
    gaitFor(frame)
    // An explicit phase also seeks the hoof stations, independently of
    // the lab loop. A host path keeps its own clock and heading.
    launchAt=leap&&!path&&frame.jumpPhase!=null?time-frame.jumpPhase*airtime:null
    route(time,here)
    heading=direction(time)
    const actual=path?before.distanceTo(after)*100:speed
    const pace=speed>0?clamp(frame.strideWeight??smooth(.003*H,.164*H,actual)):0
    const hostStep=frame.pathDistance
    if(path&&frame.strideSeconds!=null&&speed)period=frame.strideSeconds
    else if(path&&hostStep!=null&&speed&&actual>.045*H) period=clamp(speed*period/actual,period*.7,period*1.52)
    const c=cos(heading),s=sin(heading),dx=H*.274,dz=H*.117
    const x=here.x,z=here.y
    ground.point(x,z,time,pose.position)
    ground.point(x+dx*c,z+dx*s,time,u).sub(ground.point(x-dx*c,z-dx*s,time,tmp))
    ground.point(x-dz*s,z+dz*c,time,w).sub(ground.point(x+dz*s,z-dz*c,time,tmp))
    orient(pose,roof.crossVectors(w,u),u)
    const localClock=mod(time,CYCLE)
    const jump=frame.jumpPhase!=null?frame.jumpPhase*airtime:localClock-LAUNCH
    const transfer=jump/airtime
    // Synchronise the last hind release and first front contact to
    // the host's flight. The pig film ends early in the landing.
    const jumping=leap?spring:0
    const filmed=!jumping?0:camel?(6.7+4.35*transfer)/16:cervid?(6+7*transfer)/16:pig?(5.48+7.61*transfer)/16:
      jumpGuide===cattleJump?(transfer+1.11)/2.77:(6.8+6.2*transfer)/16
    const skip=clamp(filmed)
    const jumpFit=jumping?smooth(0,.163,skip)*(1-smooth(pig?.802:.863,pig?1.158:cervid?1.12:1,filmed))*jumping:0
    const rocky=flock===caprineRun&&jumpFit?jumpFit*(young?.958:mountain?.691:.746):0
    const stretchPhase=rocky?clamp((transfer+.587)/1.603):0
    const hurdle=leap&&horse
    const clearance=hurdle?clamp((transfer+.914)/2.655):0
    const hurdleFit=hurdle?smooth(0,.141,clearance)*smooth(1,.861,clearance)*(young?.886:1):0
    const coil=leap?pulse(-.383,.077,jump):0
    const air=leap?smooth(-.119,.092,jump)*(1-smooth(airtime-.062,airtime+.105,jump)):0
    // Fast impact, a short hold and a longer recovery, timed against
    // UAL Jump_Land. A quadruped loads the forefeet before the pelvis.
    const impact=(jump-airtime)/Math.pow(H,.29)
    const hit=leap?smooth(-.027,.09,impact)*(1-smooth(.108,.451,impact)):0
    const hindHit=leap?smooth(.063,.192,impact)*(1-smooth(.193,.474,impact)):0
    const pivoting=leap&&!path&&launchAt==null&&localClock>=TURN_START&&localClock<TURN_END
    // The host's intermediate speed slot stays compatible with 'trot'.
    // Llamas and alpacas keep the lateral sequence of a fast walk.
    const fastWalk=camel&&mode==='trot'
    const fast=mode==='gallop',bouncy=mode==='pronk',trotNow=mode==='trot'&&!fastWalk
    const cantering=mode==='canter',drive=fast||bouncy||cantering
    const racingHorse=horse&&fast,bounding=cervid&&fast&&!herdRun
    const stride=horse?(fast?horseGallop:cantering?horseCanter:trotNow?horseTrot:null):trotNow?stockTrot:null
    const strideGain=!stride?0:horse?pace*(young?.762:donkey?.715:type==='draft'?.814:.954):
      pace*(young?.654:bison||mountain?.591:stride===sheepTrot?.574:pig?.703:.851)
    const deerTrot=cervid&&trotNow
    const run=deerTrot?fallowTrot:fast?herdRun:null
    const guidePower=run?pace*(deerTrot?(deerWalk?.914:.641):
      run===kidBound?.891:collected?(roe?.771:.611):pig?(young?.779:.658):camel?.74:ox?(young?.827:.671):bison?.584:
      young&&wool?.918:goat?.82:mountain?.619:.724):0
    const weight=mode==='walk'?pace*influence:fastWalk?pace*influence*.814:0
    const timing=stride?stride.timing:fastWalk?brisk:run?run.timing:bouncy?pronk:trotNow?trot:bounding?deerRun:fast?solid||pig?lope:gallop:
      tracedOrder??(pig?pigWalk:ox?cattleWalk:horse?young?foalWalk:warmbloodWalk:camel&&young?criaWalk:type==='fawn'||type==='calf'?fawnWalk:walk)
    const frontContact=run?run.foreDuty:fastWalk?.559:bouncy?.27:trotNow?solid?.519:goat?.378:young?.526:.461:
      bounding?.247:fast?pig||solid?.278:.222:walkFore
    const hindContact=run?run.hindDuty:fastWalk?.549:mode==='walk'?walkHind:bounding?.254:trotNow&&ox?.487:frontContact
    const cycle=frame.stridePhase??time/period+phase/TAU
    const beat=TAU*cycle,step=mod(cycle,1),launch=timing[1]+(stride?stride.duty[1]:frontContact)
    const guidePhase=deerTrot?mod(step*2,1):step
    const axialPhase=stride&&trotNow?mod(2*step,1):step
    const flying=drive?max(0,(step-launch)*period):0
    const suspended=bounding||run&&fast?max(0,(step-max(timing[2],timing[3])-hindContact)*period):0
    const airborneLegs=4.905*suspended*max(0,(timing[0]-step)*period)
    const ballistic=drive?(airborneLegs+4.905*flying*max(0,(1-launch)*period-flying))*pace:
      leap?max(0,4.905*jump*(airtime-jump)):0
    const ruminating=mode==='ruminate'
    const suckle=frame.suckle??0,age=frame.actionTime??localClock
    if(suckle)milkMotion(milk,breed.family,age,suckle)
    const kneel=wool?suckle:0
    // Close the 16 s preview at the nearest complete chewing cycle.
    const jawCycle=ruminating?mod(age*(ox?25:wool?31:goat?26:25)/16+phase/TAU,1):0
    const swallow=ruminating?pulse(10.49,12.31,mod(age+phase*.31,16)):0
    const opening=ruminating?clamp(jawMotion(jawCycle,ox?0:wool?1:2))*(1-.92*swallow):0
    const cross=ruminating?jawMotion(jawCycle,3)*(1-swallow):0
    const soft=mode==='rest'?1:ruminating?.37:0
    const wave=TAU*time/16
    pose.uv??=new Vector2()
    pose.uv.copy(here)
    pose.heading=heading
    const breath=sin(wave*(young?8:pig?7:5)+phase)
    const noseWork=mode==='root',browsing=mode==='graze'||noseWork
    if(noseWork){
      if(wildPig)boarMotion(root,mod(age/8,1))
      else rootMotion(root,mod(age*3/16,1))
    }
    const pasture=mode==='graze'&&grazer!=='wild'
    if(pasture)grazingMotion(browse,mod(age*grazingLoops/16+phase/TAU,1),grazer)
    const bitePhase=pasture?mod(age*(horse?18:wool?31:goat?26:25)/16+phase/TAU,1):0
    const feed=clamp(frame.lookDown??(noseWork?.991-1.91*max(0,root.lift):pasture?
      .993-max(0,browse.lift-(horse?.012:.018))*.789:browsing?
      .995-.034*cos(15*wave)-.335*pulse(2.92,4.317,mod(time+phase,16/3)):0))
    const call=mode==='roar'?clamp((age-.238)*15/38):0
    const roar=call?stagCall(call,0):0,gape=call?stagCall(call,2):0
    const alert=mode==='alert'?1:clamp(frame.alarm??0)
    // Withers rise over the loaded forelimb. The pelvic crest reaches
    // its high point near the trough of the thorax in a walk, while the
    // whole back rebounds together in a diagonal trot.
    const riding=horse&&mode==='walk',foal=type==='foal',isFawn=type==='fawn'||type==='calf'
    const attention=(.5+.5*sin(wave*3+phase-.93))**3
    const relaxed=riding?pace*(foal?.817:type==='draft'?.819:type==='donkey'?.709:.977)*
      (1-.594*attention):0
    const frontRise=riding?readTrack(horseBack,step,0,true)*.001399:0
    const backRise=riding?readTrack(horseBack,step,1,true)*.000817:0
    const diagonal=horse&&trotNow
    const cowWalk=ox&&mode==='walk'
    let bob=pace*(riding?.53*frontRise+.47*backRise:
      drive?-(cantering?.037:.046)*pulse(.031,launch-.017,step):cowWalk?.00157*cos(2*beat):
      trotNow&&horse?.034*cos(2*beat+.173):trotNow?-.018*sin(2*beat-1.5):-.0101*sin(beat*2-.46))
    const boundWeight=bounding?pace*boundScale:0
    let push=pace*(riding?(frontRise-backRise)*H/(chest.x-hips.x):
      bounding?readTrack(roeBack,step,0,true)*.001*boundScale:
      bouncy?.000629*readTrack(stotProfile,step,0,true):
      drive?(cantering?.103:horse?.083:.112)*sin(beat+.491):
      cowWalk?.0336*H/(chest.x-hips.x)*cos(beat*2+.047):trotNow?.018*sin(beat*2):.024*sin(beat+.32))
    if(run){
      const elevation=readTrack(run.body,guidePhase,1,true)*.001
      bob=mix(bob,pace*(deerTrot?.816*elevation:elevation-.016),guidePower)
      push=mix(push,pace*readTrack(run.body,guidePhase,0,true)*.001,guidePower)
    }
    if(stride){
      // A paired trot preserves the independently measured pelvic roll.
      // Keep the rise ballistic in suspension and fit the loaded back.
      const level=.001*readTrack(stride.body,axialPhase,1,true)
      if(!trotNow)bob=mix(bob,pace*(level-.017)-ballistic/H,.813*strideGain)
      else if(!horse)bob=mix(bob,pace*level,strideGain)
      push=mix(push,.001*readTrack(stride.body,axialPhase,0,true)*pace,.812*strideGain)
    }
    // The projected shoulder and hip track includes camera drift.
    // Dampen the common rise and preserve the uneven beats.
    let faceTravel=0
    if(weight){
      const pelvis=readPasture(trace.body,step,back.pelvisY)
      const shoulder=readPasture(trace.body,step,back.shoulderY)
      const noseLift=readPasture(trace.body,step,back.noseY)
      const gain=trace.age==='juvenile'&&!young?.757:1
      const lean=readPasture(trace.body,step,back.pitch)
      const pitchGuide=.5*((shoulder-pelvis)*H/(chest.x-hips.x)+lean)
      bob+=weight*(.032*Math.tanh((.53*shoulder+.47*pelvis)*gain/.038)-bob)
      push+=weight*(.069*Math.tanh(pitchGuide*gain/.085)-push)
      faceTravel=.074*Math.tanh((noseLift-shoulder)*gain/.094)
    }
    const bow=air*(.292-.556*smooth(-.04,1.04,transfer))+.079*coil-.104*hit+.046*hindHit
    let stance=hurdleFit?mix(bow,.001*readTrack(horseJump.body,clearance,0),hurdleFit):
      jumpFit?mix(bow,readTrack(jumpGuide,skip,0)*.001-(jumpGuide===lambJump?.058:0)-.049*hit,jumpFit):bow
    if(rocky)stance=mix(stance,.001*track(kidReach,stretchPhase,5),.418*rocky)
    const pitch=push+stance-.056*feed
      -(suckle?milk.dip+.29*kneel:0)*H/(chest.x-hips.x)
    // The sacrum rolls once per stride. Pitch follows both diagonal
    // supports. Keep the two signals separate from the thoracic sway.
    const rocking=diagonal?pace*(foal?.793:type==='draft'?.86:1):0
    const tuck=rocking*(.079*sin(2*beat-.411)-.012*sin(4*beat+.041))
    const rock=diagonal?readTrack(trotRoll,step,0,true)*.001*rocking:riding?readTrack(horseBack,step,2,true)*.0037*pace:
      cowWalk?.036*pace*sin(beat-.234):.0285*pace*sin(beat+.558)
    const bend=diagonal?-.042*rocking*cos(beat+.097):riding?-readTrack(horseBack,step,3,true)*.0034*pace:
      cowWalk?-.041*pace*cos(beat+.337):(drive?.054:.026)*pace*sin(beat+.229)
    // The sacrum starts rising before the hind hooves leave. A pure
    // rotation about mid-back would compress the hocks at maximum push.
    const thrust=jumping?smooth(-.23,-.006,jump)*(1-smooth(.019,airtime*.82,jump)):0
    // Continue the flight velocity into extension and compression.
    // The hooves oppose that impulse until the last hind toe releases
    // and again as the first front shoe meets the landing station.
    const loadTime=airtime*.194
    const springRise=hurdle?2.4525*airtime*loadTime*
      clamp(1+min(jump,airtime-jump)/loadTime)**2:0
    // On short pig legs a nose-down landing pivots about the loaded
    // shoulders. A mid-back pivot alone forces the wrist into the chest.
    const braceRise=pig&&leap?max(0,-sin(pitch))*.29*(chest.x-hips.x)*
      smooth(.806,1.121,transfer)*smooth(1.622,1.229,transfer):0
    const settle=springRise+braceRise+H*(.163*jumping*thrust+.0028*breath+bob-(hurdle?.052:.094)*coil-(hurdle?.027:.063)*hit-(hurdle?.009:.042)*hindHit-.026*feed-.008*soft)
    const rise=ballistic+settle-H*(suckle?.53*milk.dip+.144*kneel:0)
    pose.position.addScaledVector(pose.up,-foot+rise)
    pose.rise=ballistic
    pose.flight=ballistic>1e-6?1:0
    pose.seconds=time
    pose.state=leap?jump<0&&coil>.12?'gathering':jump>=0&&jump<airtime?'leaping':hit>.025?'landing':pivoting?'turning':'alert':
      ({walk:'walking',trot:'trotting',canter:'cantering',gallop:'galloping',pronk:'pronking',rest:'resting',root:'rooting',graze:'grazing',roar:'roaring',ruminate:'ruminating',idle:'watching'})[mode]??'alert'
    if(fastWalk)pose.state='walking'
    if(mode==='rise')pose.state='standing'
    pose.action=fastWalk?'Fast walk':pose.state[0].toUpperCase()+pose.state.slice(1)
    const spread=H*((run===roeGather||run===pigRun||run===ovineRun||run===kidBound||deerTrot?.000418*guidePower*readTrack(run.body,guidePhase,4,true):bounding?.000493*boundWeight*readTrack(roeBack,step,1,true):drive?.038*sin(beat+1.559)*pace:0)+air*.027-.029*coil)
      -(jumpFit+hurdleFit)*(chest.x-hips.x)*(1-cos(pitch))
    hip.copy(hips)
    rib.copy(chest)
    hip.x-=spread*.42;rib.x+=spread*.58
    if(suckle){
      hip.x+=H*.63*milk.push
      rib.x+=H*milk.push
    }
    hip.y-=.53*(chest.x-hips.x)*sin(pitch);rib.y+=.47*(chest.x-hips.x)*sin(pitch)
    rib.z+=rock*H*(diagonal?.138:.44);hip.z-=rock*H*(diagonal?.236:.42)
    mid.copy(hip).lerp(rib,.536)
    mid.y+=H*(.019*coil+.005*breath+pace*(cowWalk?.0074*cos(2*beat+.831):.008*cos(beat+.597)))
    if(bouncy)mid.y+=H*pace*.000343*(readTrack(stotProfile,step,1,true)-91)
    if(cowWalk)mid.z+=.019*H*pace*sin(beat+.159)
    delta(0,hips,hip,rock,bend,pitch*.802-.09*coil+tuck)
    delta(1,spine,mid,rock*.5,bend*.186,pitch,size.set(1+spread/(chest.x-hips.x),1+.011*breath,1+.012*breath))
    delta(2,chest,rib,diagonal?-.337*rock:-rock,-bend,pitch*.879)
    let lying=null
    if(mode==='rise'||mode==='rest'&&frame.actionRemaining!=null&&allowed.includes('rise')){
      repose??=makeRepose({m,key,cervid,pose,feet,toes,parts,hips,chest,spine,chain,solve,support,local,relative})
      lying=repose?.(time,mode,age,frame.actionRemaining)
    }

    // The cervical chain rotates from the withers. Counterrotation at
    // the poll damps the head travel. When grazing, solve to the actual
    // soil below the nose, including the incline in the direction of food.
    base.copy(neck).applyMatrix4(skin[2])
    const search=sin(wave*2+phase)*.121+sin(wave*6+.7*phase)*.093+(call?.359*stagCall(call,1):0)
    let scan=(1-suckle)*(frame.lookYaw??(noseWork?root.yaw:pasture?
      (horse?.482:.171)*search+(horse?.4:goat||climber?.889:camel?.52:-1.207)*browse.reach:
      (.943-.644*pace)*search+alert*.244*sin(5*wave+phase)+.087*feed*sin(wave*7)))
    const nod=(cantering?-.073*sin(beat-1.973):-.055*cos(2*beat+.792)+.032*sin(beat))*pace*(pig?.646:trotNow?.316:horse?1.219:1)
    let pitchHead=(.024*sin(wave*4+phase)+nod+.14*alert+.811*roar-.163*soft-.089*air-
      .149*pace*Number(drive)+.128*pitch)*(1-feed)-feed*(pig?.318:bison?.365:ox?.504:horse?.337:camel?1.007:.789)
    if(pasture)pitchHead+=feed*(horse?.423*browse.face:ox||bison?.264*browse.ear:
      (camel?.291:wool?.372:.276)*browse.face)
    if(ruminating)pitchHead+=-.041+.014*(opening-.5)+.034*swallow
    if(riding)pitchHead=mix(pitchHead,(foal?-.166:-.259)+.027*cos(2*beat-.343)+.074*alert,relaxed)
    const lift=(.044*sin(wave*3+phase)+(.049*(trotNow?.38:horse?1.263:1))*pace*cos(2*beat+.831)+.196*alert-(racingHorse?.426:cantering?.172:.303)*pace*Number(drive)
      -.126*soft+.149*roar+pitch*.45-.208*air-.056*coil)
    const span=neck.distanceTo(nape)+nape.distanceTo(head)
    const restAngle=atan2(head.y-neck.y,head.x-neck.x)
    let neckAngle=restAngle+lift,extension=1
    if(bouncy){
      // A stiff-legged bound arches the spine while the muzzle drops.
      // Keep the longer antelope's head motion inside the deer's reach.
      const dip=.001*readTrack(stotProfile,step,2,true)
      neckAngle=mix(neckAngle,restAngle-.553+.81*dip,pace)
      pitchHead+=pace*(-.271+.745*dip-.417*pitch)
    }
    if(hurdleFit){
      const high=.001*readTrack(horseJump.body,clearance,1)
      neckAngle=mix(neckAngle,restAngle-.163+high,hurdleFit)
      extension+=hurdleFit*.001*readTrack(horseJump.body,clearance,2)
      pitchHead=mix(pitchHead,.001*readTrack(horseJump.body,clearance,3),hurdleFit)
    }
    if(jumpFit){
      const high=readTrack(jumpGuide,skip,1)*.001
      const length=readTrack(jumpGuide,skip,2)*.001
      if(jumpGuide===pigJump){
        neckAngle=mix(neckAngle,restAngle+.391*high*H/span,jumpFit)
        pitchHead+=jumpFit*(.736*high-.278*pitch)
        extension+=jumpFit*.271*length
      }else if(jumpGuide===camelJump){
        neckAngle=mix(neckAngle,restAngle-.163+high,jumpFit)
        pitchHead+=jumpFit*(.716*high-.129*pitch)
        extension+=jumpFit*.327*length
      }else if(jumpGuide===deerJump){
        neckAngle=mix(neckAngle,restAngle-.163+high*H/span,jumpFit)
        pitchHead+=jumpFit*(.587*high-.297*pitch)
        extension+=jumpFit*.319*length
      }else if(jumpGuide===cattleJump){
        neckAngle=mix(neckAngle,restAngle-.231+high*H/span,jumpFit)
        extension+=.317*length*jumpFit
        pitchHead+=jumpFit*(high-.243*pitch)
      }else{
        const shortened=.553-length
        neckAngle=mix(neckAngle,restAngle-.151+1.068*high+.687*shortened,jumpFit)
        extension-=.439*shortened*jumpFit
        pitchHead+=jumpFit*(.741*high-.297*pitch)
      }
      if(rocky){
        const ahead=.001*track(kidReach,stretchPhase,3)
        const lowered=.001*track(kidReach,stretchPhase,4)
        neckAngle=mix(neckAngle,restAngle-.124-lowered,rocky)
        extension+=.586*rocky*(ahead-.455)
      }
    }
    if(bounding){
      const high=readTrack(roeBack,step,2,true)*.001
      const reach=readTrack(roeBack,step,3,true)*.001
      neckAngle=mix(neckAngle,restAngle-.27+high*1.387,boundWeight)
      extension-=reach*.632*boundWeight
      pitchHead+=boundWeight*(.063-.49*pitch+.337*high)
    }else if(run){
      const high=readTrack(run.body,guidePhase,2,true)*.001
      const forward=readTrack(run.body,guidePhase,3,true)*.001
      neckAngle=mix(neckAngle,restAngle+(deerTrot?.039:pig?-.109:-.245)+high*H/span*(pig?.541:1),guidePower)
      pitchHead+=guidePower*((deerTrot?.021:.051)-.417*pitch+.514*high)
      extension+=guidePower*.397*forward
    }
    if(riding){
      const vertical=readTrack(horseBack,step,4,true)*.001
      const length=readTrack(horseBack,step,5,true)*.001
      neckAngle=mix(neckAngle,(foal?.379:.164)+(vertical-frontRise)*H/span+.066*alert,relaxed)
      extension+=(length*.796-(foal?.042:.076))*relaxed
    }else if(cowWalk){
      const look=(1-.401*attention*attention)*(1-alert)*pace
      // Low, forward neck. The poll follows the thoracic motion with
      // a smaller independent bob instead of nodding around a long lever.
      const relaxedAngle=(young?.239:type==='highland'?.148:.086)+.008*cos(2*beat+.874)
      neckAngle=mix(neckAngle,relaxedAngle,look)
      pitchHead=mix(pitchHead,-.092+.041*cos(2*beat-.181)+.026*sin(beat+.7),look)
      extension+=look*(young?.037:.059)
    }else if(diagonal){
      neckAngle-=pace*(foal?.087:.173)
      pitchHead-=pace*(foal?.038:.103)
    }
    if(stride){
      const high=.001*readTrack(stride.body,axialPhase,2,true)
      const reach=.001*readTrack(stride.body,axialPhase,3,true)
      const head=.001*readTrack(stride.body,axialPhase,4,true)
      const tilt=!horse?(ox||bison?-.241:pig?-.086:-.12):racingHorse?-.404:cantering?-.138:-.164
      neckAngle=mix(neckAngle,restAngle+tilt+high*H/span,strideGain)
      extension+=strideGain*.61*reach
      pitchHead=mix(pitchHead,(trotNow?-.081:-.128)+head,strideGain)
    }
    if(weight){
      // A long camelid neck needs less rotation for the same nose travel.
      const neutral=horse?mix(restAngle,.201,relaxed):cowWalk?neckAngle:restAngle
      const follow=weight*(1-.65*attention)*(1-alert)*(wool?.46:1)
      neckAngle=mix(neckAngle,neutral+faceTravel*H/span,follow)
      pitchHead+=follow*(.628*faceTravel-.21*pitch)
    }
    if(feed>0) {
      if(noseWork){
        pitchHead+=feed*root.pitch
        base.x+=H*feed*root.reach
      }
      const projected=(pig?.849:solid?.84:horse?1.031:.94)*H
      ground.point(x+c*projected,z+s*projected,time,tmp)
      const floor=tmp.sub(pose.position).dot(pose.up)
      if(ox||horse){
        // Draw the base of the neck out over the leading foreleg. The
        // poll needs horizontal clearance as well as a target height.
        base.x+=H*feed*((ox?.063:.052)+(pasture?(ox?.119:.375)*browse.reach:0))
        base.y-=H*feed*(ox?.067:.041)
        if(ox)pitchHead+=feed*.138
      }
      muzzle.subVectors(nose,head).applyAxisAngle(zAxis,pitchHead)
      const height=floor+H*((m.muzzleClearance??(pig?.057:bison?.081:.039))+
        (noseWork?.58*root.lift:pasture?.496*browse.lift:.012*sin(15*wave)))-muzzle.y-base.y
      const forward=ox?.305*H:horse?.348*H:0
      const stretch=max(1,abs(height)/(span*.962),sqrt(height*height+forward*forward)/span)
      const reach=min(ox?1.235:1.181,stretch)
      const angle=Math.asin(clamp(height/(span*reach),-.987,.989))
      neckAngle=mix(neckAngle,angle,feed)
      extension=mix(1,reach,feed)
    }
    if(lying){
      const blend=lying.weight
      neckAngle=mix(neckAngle,restAngle+lying.neck+.027*sin(wave*5+phase),blend)
      pitchHead=mix(pitchHead,lying.face+.019*sin(wave*3+phase),blend)
      scan=mix(scan,lying.turn+.12*scan,blend)
      // The dairy cow crops close to the grass before going down. A
      // buffalo has more nose beyond its poll, and a calf less neck.
      const reaching=cervid||horse
      if(lying.grazing>0||reaching){
        muzzle.subVectors(nose,head).applyAxisAngle(zAxis,pitchHead).applyAxisAngle(yAxis,scan)
        const reach=span*cos(neckAngle)
        const X=base.x+reach*cos(.63*scan)+muzzle.x,Z=base.z-reach*sin(.63*scan)+muzzle.z
        ground.point(x+c*X-s*Z,z+s*X+c*Z,time,tmp)
        const floor=tmp.sub(pose.position).dot(pose.up)
        const dy=floor+.092*H-muzzle.y-base.y
        const grazing=Math.asin(clamp(dy/span,-.935,.939))
        if(reaching)neckAngle=greater(neckAngle,mix(-1.5,grazing,smooth(0,.41,blend)),.071)
        else{
          const guide=mix(neckAngle,grazing,.758*lying.grazing)
          neckAngle=greater(guide,grazing-.044-.86*(1-lying.grazing),.092)
        }
      }
    }
    const tilt=neckAngle-restAngle
    const headLean=noseWork?root.bank:(.092*scan+.032*sin(5*wave+phase))*(1-suckle)
    let yawHead=scan
    const flex=noseWork?.37*root.bank-.52*root.lift:.024*feed*sin(wave*9)
    mane.subVectors(nape,neck).multiplyScalar(extension).applyAxisAngle(zAxis,tilt+flex).applyAxisAngle(yAxis,.472*scan).add(base)
    poll.subVectors(head,nape).multiplyScalar(extension).applyAxisAngle(zAxis,tilt-flex).applyAxisAngle(yAxis,.747*scan).add(mane)
    if(suckle>0&&frame.milkPoint){
      // The lips reach up to the dam from the flank. Solve along the
      // two cervical segments and retain a little flexion at the poll.
      const suck=milk.pull
      const height=frame.milkPoint.y+foot-rise-base.y
      const length=nose.distanceTo(head)
      let pitch=nursingPitch(height,span,length)+.026*(suck-.5)
      const turn=clamp(1.38*atan2(frame.milkPoint.z,frame.milkPoint.x-base.x),-.471,.471)
      yawHead=mix(scan,-turn,suckle)
      if(kneel){
        // A kneeling lamb pushes its chest under the ewe. Solve the
        // muzzle angle on the higher branch of the reach circle before
        // that push can telescope the neck into the shoulder.
        const x=frame.milkPoint.x-base.x,z=frame.milkPoint.z-base.z
        const y=height-H*(.018-.011*suck)
        const along=x*cos(yawHead)-z*sin(yawHead)
        const ratio=(x*x+y*y+z*z+length*length-(.896*span)**2)/(2*length*max(.001,hypot(along,y)))
        pitch=max(pitch,min(1.16,atan2(y,along)+Math.acos(clamp(ratio,-1,1))))
      }
      pitchHead=mix(pitchHead,pitch-atan2(nose.y-head.y,nose.x-head.x),suckle)
      muzzle.subVectors(nose,head).applyAxisAngle(zAxis,pitchHead).applyAxisAngle(yAxis,yawHead)
      target.copy(frame.milkPoint)
      target.y-=-foot+rise+H*(.018-.011*suck)
      target.sub(muzzle)
      const reach=target.distanceTo(base)
      if(reach>span*1.14)target.sub(base).setLength(span*1.14).add(base)
      poll.lerp(target,suckle)
      target.copy(base).lerp(poll,.498)
      target.y-=H*(.047+.017*suck)
      mane.lerp(target,suckle)
    }
    // A flexed neck retains its girth. Compress along the shaft only.
    const cervical=suckle?shaft:segment
    cervical(3,neck,nape,base,mane)
    cervical(11,nape,head,mane,poll)
    delta(4,head,poll,headLean,yawHead,pitchHead)
    skin[12].copy(skin[4])
    delta(13,nose,nose,0,.018*sin(23*wave),.124*flex).premultiply(skin[4])
    // A lateral grind closes under load and then returns with an opening
    // jaw. A short bolus pause breaks the mechanical metronome.
    const cropping=pasture&&horse
    const chewing=suckle?suckle*(.16+.42*milk.pull):ruminating?opening:
      feed*(cropping?clamp(horseBite(bitePhase,0)):pasture?clamp(jawMotion(bitePhase,ox||bison?0:wool?1:2)):.5+.5*cos(wave*(pig?37:18)))
    const grind=ruminating?(goat?.074:wool?.051:.038)*cross:cropping?.034*feed*horseBite(bitePhase,1):.028*chewing
    target.copy(jaw)
    if(cropping)target.x+=H*.008*feed*horseBite(bitePhase,2)
    if(ruminating){
      target.z+=H*.0047*cross
      target.x-=H*.0053*jawMotion(jawCycle,4)*(1-swallow)
    }
    delta(9,jaw,target,.021*cross,grind,-(ruminating?goat?.119:wool?.096:.085:.066)*chewing-.321*gape-.006).premultiply(skin[4])
    const blink=max(lying?.eyes??0,pulse(0,.162,mod(time+phase+.348,4)),pulse(0,.185,mod(time+phase+1.528,16/3)))
    for(let i=0;i<2;i++) {
      const side=i*2-1,listen=pulse(.068,.552,mod(time+phase+i*1.456,4))
      delta(5+i,ears[i],ears[i],side*(.08*sin(10*wave+i)+alert*.127-.228*air),
        side*(.47*listen-.39*alert-.271*feed)+.203*cos(wave*7+3.99*i),
        (noseWork?(i?root.near:root.far):pasture?.263*listen+.67*browse.ear*feed:listen*.414)-.114*alert+.473*air+.184*pace*Number(drive)).premultiply(skin[4])
      delta(7+i,eyes[i],eyes[i],0,0,0,size.set(1,1-.963*blink,1)).premultiply(skin[4])
    }
    const flick=pulse(.15,.691,mod(time+.62*phase,3.2))
    if(chain){
      target.copy(chain[0]).applyMatrix4(skin[0])
      // The dock rises before take-off so the last links clear the
      // ground as the haunches compress, even on a short pony.
      const fan=leap?smooth(-.421,-.134,jump)*(1-smooth(.039,.342,jump)):0
      const trailing=(drive?(cantering?.746:horse?1.061:.814):trotNow?.33:.111)*pace+
        .562*air+.411*hit+(horse?.578:.783)*fan
      for(let j=0;j<chain.length;j++){
        const id=j?33+j:10,f=j/(chain.length-1)
        const delay=.189*f
        const swish=pulse(.15,.691,mod(time+.62*phase-delay,3.2))
        const counter=pulse(.551,1.076,mod(time+.62*phase-delay,3.2))
        const roll=(.11+.283*f)*(sin(10*wave-1.837*f)*.49+pace*.536*cos(beat-1.12*f))+
          (.344+.539*f)*(swish-.622*counter)
        // The dock is restrained by the croup. Let the free hair catch
        // up over the next links instead of hinging the entire tail.
        const sweep=horse?.692+.347*smooth(.0,.646,f):1-.277*f
        let trail=(-.171*swish+.049*sin(beat-1.814*f)*pace-trailing*sweep-
          .233*alert)*(horse?1:.709)
        if(hurdle){
          // The recorded horse has a short tail. Pass the dock's upward
          // impulse down the longer locks with lag and increasing droop.
          const follow=clamp(clearance-.146*f)
          const swing=.001*readTrack(horseJump.body,follow,4)
          const carry=smooth(0,.224,follow)*smooth(1,.847,clearance)
          const dock=min(1.429,swing*(.683+.173*sin(f*PI)))
          trail=mix(trail,-dock+.397*f*f,carry)
        }
        delta(id,chain[j],target,roll,bend*(1-f),trail+.047*sin(wave*8-1.162*f))
        if(j+1<chain.length)target.copy(chain[j+1]).applyMatrix4(skin[id])
      }
    }else{
      target.copy(tail).applyMatrix4(skin[0])
      const liftTail=kneel*(1.015+.758*milk.tail)
      delta(10,tail,target,.13*sin(wave*10)+.469*flick,kneel*.38*sin(13*age),
        -.139*flick-(pig?.531:.26)*alert-.188*air-liftTail+(lying?.dock??0))
    }

    if(lying){
      lying.legs(time)
      return pose
    }
    // Sample both ends of a swing in the chart. The stance midpoint stays
    // fixed while the body travels, even on a turning path or moving ground.
    for(let i=0;i<4;i++) {
      const fore=i<2,sign=i%2?1:-1,id=18+i*4
      const [a,b,h,d]=parts[i],f=feet[i],contact=paws[i]
      const carpus=fore&&kneel?kneel+sign*.214*sin(PI*kneel):0
      const gaitPhase=mod(cycle-timing[i],1)
      const share=weight?(fore?foreShare:hindShare)*pace:0
      const limb=share?(fore?trace.front:trace.hind):null
      const duty=stride?stride.duty[i]:fore?frontContact:hindContact
      const spreadPrint=trotNow&&stride?trotSpace:pig&&fast?.047*H:
        riding&&young?(foal?.145:.094)*H:mode==='walk'&&cervid?.058*H:0
      const advance=(stride?H*stride.advance[i]:0)+spreadPrint*(fore?.578:-.422)
      const stroke=stride?.limbs[i]
      const station=time+(.5*duty-gaitPhase)*period
      const pin=pace>0&&!leap?path?.stance?.(i,gaitPhase,duty,station):null
      let roll=0,flex=0,planted=true,liftFoot=0,fold=0,free=0,yaw=0,tipRoll=0,swing=0
      let arc=0,arcTime=0
      const jointTrack=hurdle?(fore?horseJump.fore:horseJump.hind):null
      const flightPhase=hurdle?clamp(fore?(transfer+.794)/1.864:(transfer+.052)/1.674):0
      let reaching=0
      if(leap&&!path&&launchAt==null&&localClock>=TURN_END) {
        support(time,f,point,contact.up)
        local(K,point)
      } else if(pivoting) {
        // Three short steps per limb. At each end of the turn all four
        // anchors agree with the static pose, even for the longest jump.
        const lap=time-localClock,span=.551,stepTime=TURN_START+span*pivot[i]
        const q=(localClock-stepTime)/span,index=Math.floor(q)
        const at=index<=0?TURN_START:index>=3?TURN_END:stepTime+span*(index-.275)
        support(lap+at,f,point,contact.up)
        if(q>=0&&q<3&&q-index<.49) {
          const to=index===2?TURN_END:stepTime+span*(index+.725)
          const swing=(q-index)/.49,a=smooth(0,1,swing)
          support(lap+to,f,target,dir)
          point.lerp(target,a)
          contact.up.lerp(dir,a).normalize()
          fold=sin(swing*PI)**1.5
          liftFoot=H*.055*fold
          fold*=.28
          roll=-.24*fold
          planted=false
        } else if(q>=0&&q<3) {
          const to=index===2?TURN_END:stepTime+span*(index+.725)
          support(lap+to,f,point,contact.up)
        }
        local(K,point)
      } else if(leap) {
        const off=hurdle?(fore?-.726+.057*sign:-.026+.026*sign)*airtime:
          fore?mix(-.171+.012*sign,(-.628+.067*sign)*airtime,jumping):0
        const lag=fore?.024*(1+sign):(pig?.529:cervid?.483:camel?.382:.157)+.036*sign
        const land=airtime+(hurdle?(fore?.047*(1+sign):.472+.041*sign)*airtime:
          mix(fore?0:.131+.013*sign,lag*airtime,jumping))
        const part=clamp((jump-off)/(land-off))
        const lift=smooth(0,fore?.231:.181+.103*jumping,part),place=smooth(fore?.819:.759,1,part)
        const launchTime=time-jump
        support(launchTime-leadTime,f,point,contact.up)
        local(K,point)
        if(part>0&&part<1) {
          // A raised carpus still sits below the brisket. The hind legs trail
          // after lift-off, then swing beneath the pelvis before landing.
          const gather=pulse(.023,1.031,part),reach=smooth(.517+.025*sign,.949,part)
          const draw=smooth(.256+.039*sign,.801,part)
          const limb=a.y-foot
          fold=(fore?.89*gather:.51*lift*(1-draw))*(1-place)
          const extension=fore?mix(-.031,.461,reach):mix(-.608,.196,draw)
          const depth=fore?.867-.171*gather+.023*reach:.845-.133*pulse(.294,.901,part)
          A.copy(a).applyMatrix4(skin[fore?2:0])
          target.set((extension+.038*sign*gather)*limb,-depth*limb,sign*.012*H).add(A)
          if(jumpFit){
            const lane=fore?3:6
            const stride=readTrack(jumpGuide,skip,lane)*.001
            const depth=readTrack(jumpGuide,skip,lane+1)*.001
            target.x=mix(target.x,A.x+stride*(chest.x-hips.x)+sign*.036*H*gather,jumpFit)
            const below=pig?1-(1-depth)*(fore?.73:.719):cervid&&fore?.261+.739*depth:depth
            target.y=mix(target.y,A.y-limb*below,jumpFit)
            if(rocky&&fore){
              reaching=part
              const x=.001*track(kidReach,part,0)
              const y=.001*track(kidReach,part,1)
              target.x=mix(target.x,A.x+(chest.x-hips.x)*x+sign*.026*H*gather,rocky)
              target.y=mix(target.y,A.y-limb*y,rocky)
            }
          }
          if(jointTrack){
            const along=readTrack(jointTrack,flightPhase,0)+sign*readTrack(jointTrack,flightPhase,4)
            const below=readTrack(jointTrack,flightPhase,1)+sign*readTrack(jointTrack,flightPhase,5)
            // The camera resolves the shoe in profile. The deeper flank
            // on this rig needs room for the hock to pass behind the rump.
            const tuck=fore?0:smooth(.708,.414,below*.001)
            target.x=mix(target.x,A.x+(along*.001-.065*tuck)*H,hurdleFit)
            target.y=mix(target.y,A.y-limb*(below*.001+.069*tuck),hurdleFit)
          }
          K.lerp(target,lift)
          roll=fore?-.79*fold+.161*reach*(1-place):-.987*lift*(1-place)*(1-.743*draw)
          planted=false
          free=smooth(0,.055,min(land-jump,jump-off))
          if(jointTrack)roll=mix(roll,.001*readTrack(jointTrack,flightPhase,3),hurdleFit)*lift*(1-place)
          liftFoot=H*.011*(pulse(0,1,lift)+pulse(0,1,place))
        }
        if(part>=.699) {
          support(launchTime+airtime+brakeTime,f,point,contact.up)
          local(L,point)
          K.lerp(L,place)
        }
      } else if(pace>0) {
        support(station,f,point,contact.up,pin,advance)
        const begin=pin?.heading??direction(station)
        // Breakover rolls the heel clear before the hoof leaves the
        // ground. In a turn the toe also keeps its own planted heading.
        const end=(riding?fore?.638:.543:cowWalk?fore?.432:.399:(fore?.31:.422)*(drive?1.46:trotNow?1.19:1))*pace
        const release=smooth(duty*(riding?fore?.892:.929:drive?horse?fast?.704:.793:.84:.822),duty,gaitPhase)
        yaw=heading-begin
        roll=-end*release
        tipRoll=release>0?1:0
        if(release>0)planted=false
        if(gaitPhase>duty) {
          const t=(gaitPhase-duty)/(1-duty)
          const measured=cowWalk?fore?cattleStepF:cattleStepH:fore?horseStepF:horseStepH
          swing=riding||cowWalk?readTrack(measured,t,0)*.001:smooth(0,1,t)
          if(stroke)swing=mix(swing,.001*readTrack(stroke,t,0),strideGain)
          if(limb){
            // Convert relative hoof reach to progress between the two
            // prints. Ease the correction to zero at both contacts.
            const start=readPasture(limb,duty,leg.reach),span=limb[0][leg.reach]-start
            const x=readPasture(limb,gaitPhase,leg.reach)
            const p=t*(1-duty)+duty*clamp((x-start)/max(.14,span))
            swing=mix(swing,p,.637*share*sin(PI*t)**2)
          }
          const swingAngle=direction(station+period)-begin
          yaw-=swing*Math.atan2(sin(swingAngle),cos(swingAngle))
          tipRoll=1-smooth(.011,.413,t)
          support(station+period,f,target,dir,null,advance)
          point.lerp(target,swing)
          contact.up.lerp(dir,swing).normalize()
          flex=sin(t*PI)**1.493
          fold=flex*(1-.83*smooth(.28,.92,t))
          roll=roll*tipRoll+(fore?-.881:-1.043)*fold+.216*flex*smooth(.49,.8,t)
          const cattleRunNow=fast&&(ox||bison)
          const height=bouncy?.041:cattleRunNow?(fore?.182:.139):
            fast?fore?.268:.235:cantering?fore?.214:.174:trotNow?.131:.076
          // The pig's delayed toe clearance moves toward mid-swing as
          // cadence rises. Phase skew preserves both touchdown stations.
          const liftPhase=pig?t-(fast?.092:trotNow?.226:.486)*t*(1-t):t
          const clearance=pig?sin(PI*liftPhase)**1.493:flex
          liftFoot=H*height*clearance*(pig?.748:1)*pace+(bouncy?ballistic:0)
          if(riding||cowWalk) {
            tipRoll=1-smooth(.012,.311,t)
            roll=readTrack(measured,t,2)*.001*pace
            const under=(fore?.045:.046)*max(0,-sin(roll))
            const flightArc=readTrack(measured,t,1)*.001*(foal?1.281:type==='friesian'?1.18:type==='mule'?.91:1)
            liftFoot=H*max(under,flightArc)*pace*(1-tipRoll)
          }
          if(limb){
            // Camera roll biases both end heights. Transfer only the
            // rise above the chord in free swing.
            const baseline=mix(readPasture(limb,duty,leg.clearance),limb[0][leg.clearance],t)
            const dy=readPasture(limb,gaitPhase,leg.clearance)-baseline
            const lift=.108*Math.tanh(max(0,dy)/.118)
            liftFoot+=H*share*lift*flex*(1-tipRoll)*.572
          }
          if(bounding){
            const curve=fore?roeFore:roeHind
            arcTime=t
            arc=smooth(0,.271,t)*smooth(1,.739,t)*boundWeight
            // Depth below the shoulder falls as the carpus folds.
            // Retain room for unseen grass and for the rotating toe.
            const depth=.001*track(curve,t,1)
            const groundLift=max(.049,.15+.858*(.472-depth))*H
            liftFoot=mix(liftFoot,groundLift,.706*arc)
          }else if(run){
            const curve=fore?run.fore:run.hind
            arcTime=t
            arc=smooth(0,.204,t)*smooth(1,.786,t)*guidePower
            const floor=H*.055*abs(sin(roll))
            // The long white markings reach well above the actual toes
            // in the grainy calf film. Scale that upper envelope to
            // the exposed shank so the wrist stays below the brisket.
            const gain=cattleRunNow?(bison?.418:fore?.543:.561):pig?.716:collected?.821:1
            liftFoot=mix(liftFoot,max(floor,gain*.001*H*track(curve,t,1)),.782*arc)
            // Clear the other heel during the very first part of the
            // fold, before the free hock can widen the landing track.
            if(fore&&run===ovineRun)liftFoot+=H*.018*pace*pulse(.0,.326,t)
          }else if(stroke){
            arcTime=t
            arc=smooth(0,.176,t)*smooth(1,.839,t)*strideGain
            roll=mix(roll,readTrack(stroke,t,2)*.001,arc)
            const clear=max(.051*abs(sin(roll)),.001*readTrack(stroke,t,1))
            liftFoot=mix(liftFoot,clear*H,arc)
          }
          if(bouncy){fold*=.174;roll*=.341}
          planted=false
        }
        local(K,point)
      } else {
        let rest=browsing&&!path?brace[i]:f
        if(suckle){
          // A foal takes one short step under the shoulder. A kid sets
          // its hocks behind the hips. The lamb lowers onto the carpi,
          // keeping each folded hoof clear below the abdomen.
          const step=horse&&i===0?smooth(1.284,1.606,age)*suckle:
            goat&&!fore?suckle:carpus
          if(step){
            rest=tmp.copy(f)
            if(kneel){
              rest.x-=.206*H*step
              rest.z+=sign*.023*H*step
              roll=-1.98*step
              liftFoot=H*(.095*step+.037*sin(PI*step))
            }else{
              rest.x+=H*step*(fore?.115:sign>0?-.099:-.129)
              liftFoot=.051*H*sin(PI*step)
            }
            planted=step===1&&!kneel
          }
        }
        support(time,rest,point,contact.up)
        local(K,point)
      }
      K.y+=liftFoot
      if(!planted&&!tipRoll) {
        // A rolled toe needs clearance above the terrain between contacts.
        ground.point(x+c*K.x-s*K.z,z+s*K.x+c*K.z,time,anchor)
        const low=anchor.sub(pose.position).dot(pose.up)+H*.058*abs(sin(roll))
        K.y=max(K.y,low)
      }
      if(swing>0) {
        // A straight chord between ground contacts cuts into the turn.
        // Steer only the airborne hoof beneath its own hip. The world
        // stations and their tangents stay intact at either end.
        const lateral=smooth(0,.134,swing)*smooth(1,.866,swing)
        const outward=!fore&&isFawn?.071:!fore&&foal?.054:fore?.011:.018
        // Let the carpus fold inside the hock before the hindlimb
        // recovers. Both corrections vanish before ground contact.
        const freePhase=(gaitPhase-duty)/(1-duty)
        const inside=fore&&!horse?H*(cervid?.038:wool?.055:pig&&fast?.057:.031)*
          smooth(0,.134,freePhase)*smooth(.651,.193,freePhase)*pace:0
        K.z=mix(K.z,f.z+sign*H*outward*flex,lateral)-sign*inside
        if((!horse||!riding||young)&&!fore){
          // A gathered gallop brings the two shoes close enough to
          // overlap in profile. Only the free hind foot can move out.
          local(L,paws[i-2].position)
          const side=sign*(K.z-L.z)
          const near=horse?smooth(.317,.092,abs(K.x-L.x)/H)*smooth(.323,.119,abs(K.y-L.y)/H):
            smooth(.437,.109,abs(K.x-L.x)/H)*smooth(.35,.113,abs(K.y-L.y)/H)
          const passage=horse?smooth(0,.204,freePhase)*smooth(1,.876,freePhase):
            smooth(0,.211,freePhase)*smooth(1,.882,freePhase)
          K.z+=sign*clamp((horse?2.35:2.656)*shoe-side,0,.137*H)*near*pace*passage
        }
        if(bouncy){
          const reach=H*.000782*readTrack(stotProfile,step,fore?3:4,true)
          const steer=smooth(0,.29,freePhase)*smooth(1,.719,freePhase)
          K.x=mix(K.x,f.x+reach,.871*pace*steer)
        }
        if(arc>0&&!stroke){
          if(bounding){
            const ref=fore?neck.x:hips.x
            const along=.001*track(fore?roeFore:roeHind,arcTime,0)
            K.x=mix(K.x,ref+(neck.x-hips.x)*along,.729*arc)
          }else if(run){
            const projection=run===ovineRun||deerTrot?chest.x-hips.x:H
            const along=track(fore?run.fore:run.hind,arcTime,0)*.001
            // A forward-folded calf hock can otherwise push the
            // stifle through the flank on a broad adult build.
            if(!fore&&(ox||bison)){
              const guided=hips.x+H*(along<=.321?along:.321+.056*(1-Math.exp((.321-along)/.056)))
              K.x=mix(K.x,guided,.837*arc)
            }else
              K.x=mix(K.x,(deerTrot?f.x:fore?chest.x:hips.x)+projection*along,(pig&&fore?.536:.697)*arc)
          }
        }
      }
      const n=relative(dir,contact.up)
      const slopeX=atan2(n.z,n.y),slopeZ=-atan2(n.x,n.y)
      if(tipRoll){
        // Blend the sole-centred target into a rotation about the
        // world-space toe. This also follows a curved moving surface.
        support(station,toes[i],target,null,pin,advance)
        local(L,target)
        delta(id+3,toes[i],L,slopeX,yaw,slopeZ+roll)
        u.copy(f).applyMatrix4(skin[id+3])
        support(station,f,target,null,pin,advance)
        local(L,target)
        K.addScaledVector(u.sub(L),tipRoll)
      }
      delta(id+3,f,K,slopeX,yaw,slopeZ+roll)
      D.copy(d).applyMatrix4(skin[id+3])
      // The hoof's orientation follows the soil. Flex the pastern about
      // its base independently of that contact, especially when loaded.
      if(m.coronet&&pace>0){
        const rest=atan2(f.x-d.x,d.y-f.y)
        let angle
        if(riding){
          const observed=readTrack(fore?horseFore:horseHind,gaitPhase,5,true)*.001
          angle=clamp(((observed-rest)*pace-roll)*1.448,-.887,.937)
        }else{
          // Ease into loading and onto the toe. The pastern must not
          // change angles at the switch from sole to toe support.
          if(leap)angle=0
          else {
            const u=clamp(gaitPhase/duty)
            const load=sin(PI*u)**1.813
            angle=pace*(.273*load-.117*smooth(.53,1,u)*(u<1?1:tipRoll)+.389*fold)
          }
        }
        tmp.copy(f).lerp(d,m.coronet/(d.y-f.y))
        D.copy(d).sub(tmp).applyAxisAngle(zAxis,angle).add(tmp).applyMatrix4(skin[id+3])
      }
      A.copy(a).applyMatrix4(skin[fore?2:0])
      const reach=a.distanceTo(b)+b.distanceTo(h),lower=h.distanceTo(d)
      // During a stot the feet hang below a bowed back. Open the knee
      // and the hock up to the individual chain's reach, easing out in
      // time to meet the next print on the actual terrain.
      const stiff=bouncy?smooth(.27,.463,step)*smooth(1,.773,step)*pace:0
      if(stiff&&swing>0){
        const span=(reach+lower)*(fore?.996:.957)
        const height=sqrt(max(0,span*span-(A.x-D.x)**2-(A.z-D.z)**2))
        ground.point(x+c*K.x-s*K.z,z+s*K.x+c*K.z,time,anchor)
        const space=K.y-anchor.sub(pose.position).dot(pose.up)-H*.062*abs(sin(roll))
        const drop=max(0,min(space,height+D.y-A.y))*stiff
        K.y-=drop
        D.y-=drop
        delta(id+3,f,K,slopeX,yaw,slopeZ+roll)
      }
      const load=clamp((D.x-d.x)/H,-.42,.42)
      // In a walk the observed shoulder blade travels before the elbow.
      // Use the fitted joint track to move the socket over the loaded
      // foot and steer the cannon, leaving terrain contact authoritative.
      const reachPhase=mod(cycle-timing[i],1)*TAU
      if(riding){
        const curve=fore?horseFore:horseHind
        const reachX=readTrack(curve,gaitPhase,0,true)*.001
        const reachY=readTrack(curve,gaitPhase,1,true)*.001
        const share=pace*(foal?.819:.947)
        A.x=mix(A.x,a.x+reachX*H,share)
        A.y=mix(A.y,a.y+reachY*H-rise,share)
        A.z+=sign*H*(fore?.014:.009)*fold
      }else{
        const slide=fore?horse?(hurdle?.158:.244):.216:.076
        A.x+=H*load*slide
        A.y+=H*pace*(fore?.018:.009)*sin(reachPhase-2.27)
        A.z+=sign*H*(fore?.01:.008)*fold
      }
      if(limb){
        // The socket follows the upper limb above the planted toe.
        const tilt=readPasture(limb,gaitPhase,leg.upperAngle)-readPasture(limb,duty*.5,leg.upperAngle)
        A.x+=H*share*(fore?.041:.022)*Math.tanh(tilt*1.72)
      }
      if(free>0) {
        // A ballistic torso can be well above the landing pad. Until the
        // hoof reaches it, keep the wrist within the free limb's reach.
        const span=reach+lower-H*.009,distance=D.distanceTo(A)
        // Ease into the reach limit, otherwise the extending carpus
        // changes speed abruptly when the cannon lines up for landing.
        const margin=hurdle?.051*H:pig?.039*H:cervid||camel?.05*H:0,extra=distance-span+margin
        if(extra>0){
          const excess=margin?extra-margin*(1-Math.exp(-extra/margin)):extra
          target.subVectors(A,D).multiplyScalar(free*excess/distance)
          D.add(target)
          K.add(target)
          delta(id+3,f,K,slopeX,0,slopeZ+roll)
        }
      }
      let angle=atan2(h.x-d.x,h.y-d.y)+(fore?1.09:-.83)*fold-(fore?1.748:.991)*load
      if(carpus)angle=mix(angle,1.938,carpus)
      if(!fore&&thrust)angle+=.331*jumping*thrust*(1-free)
      if(free&&jointTrack){
        const measured=.001*readTrack(jointTrack,flightPhase,2)
        angle=mix(angle,measured,.914*free*hurdleFit)
      }
      if(free&&jumpFit){
        const measured=.001*readTrack(jumpGuide,skip,fore?5:8)
        angle=mix(angle,measured,.791*free*jumpFit)
        if(reaching)angle=mix(angle,.001*track(kidReach,reaching,2),free*rocky)
      }
      if(riding) angle=mix(angle,readTrack(fore?horseFore:horseHind,gaitPhase,4,true)*.001,pace)
      if(cowWalk){
        // The IMU zero is midstance. A standing cow's rear cannon is
        // raked forward. Lead the measured retraction a little where
        // straightening of the arm would otherwise absorb the peak.
        const arc=readTrack(cattleCannon,gaitPhase,fore?0:1,true)*.001
        const reach=fore?.139*pulse(.602,.856,gaitPhase):.044*pulse(.498,.795,gaitPhase)
        angle=mix(angle,(fore?-.008:-.086)+arc+reach,pace)
      }
      if(limb){
        // The solver measures upwards from the hoof. Reverse the
        // direction of the distal angle relative to midstance.
        const mid=readPasture(limb,.5*duty,leg.lowerAngle)
        const drift=mid-readPasture(limb,gaitPhase,leg.lowerAngle)
        const targetAngle=atan2(h.x-d.x,h.y-d.y)+.647*Math.tanh(drift/.712)
        angle=mix(angle,targetAngle,share*(fore?.72:.607))
      }
      if(arc>0)angle=run?mix(angle,.001*track(fore?run.fore:run.hind,arcTime,2),.738*arc):
        bounding?mix(angle,.001*track(fore?roeFore:roeHind,arcTime,2),.772*arc):
        mix(angle,.001*readTrack(stroke,arcTime,3),arc)
      if(stiff)angle=mix(angle,atan2(A.x-D.x,A.y-D.y),stiff*(fore?.791:.439))
      C.set(sin(angle)*lower,cos(angle)*lower,h.z-d.z).add(D)
      if(riding){
        // The elbow / stifle was visible even when the lower leg passed
        // behind its partner. Guide the carpus / hock from both ends of
        // the chain and retain the original lengths after retargeting.
        const curve=fore?horseFore:horseHind
        target.copy(b)
        target.x+=H*.001*readTrack(curve,gaitPhase,2,true)
        target.y+=H*.001*readTrack(curve,gaitPhase,3,true)-rise
        target.sub(A).setLength(a.distanceTo(b)).add(A)
        elbow(b,h,d,target,D,tmp,!fore,sign,0,false,true)
        const ready=smooth(1.039,.924,D.distanceTo(target)/(lower+h.distanceTo(b)))
        const mixIn=pace*ready*(fore?.217:.532)
        C.lerp(tmp,mixIn).sub(D).setLength(lower).add(D)
      }
      extend(A,C,D,reach,lower)
      elbow(a,b,h,A,C,B,fore,sign,.19,false,true)
      // Bound the stifle arc in the torso frame. A high knee is
      // resolved by folding the hock to keep the knee inside the flank.
      // Preserve the length of the cannon.
      if(!fore&&!racingHorse&&!riding&&!cowWalk&&(jumpFit||hurdleFit||drive||trotNow||mode==='walk')){
        const thigh=a.distanceTo(b),swingMax=horse?.876:pig?.912:.9
        const reachAngle=atan2(B.x-A.x,A.y-B.y)
        const angle=clamp(reachAngle,hurdle?.098-.563*free:.098,swingMax)
        const limit=smooth(0,.27,abs(angle-reachAngle))
        if(limit>0){
          const z=B.z-A.z,flat=sqrt(max(0,thigh*thigh-z*z))
          target.set(flat*sin(angle),-flat*cos(angle),z).add(A)
          elbow(b,h,d,target,D,tmp,true,sign,0,false,true)
          const prepared=1-smooth(.796,.987,D.distanceTo(target)/(lower+h.distanceTo(b)))
          if(tmp.y>D.y&&prepared>0){
            C.lerp(tmp,prepared*limit*smooth(0,.116*H,tmp.y-D.y)).sub(D).setLength(lower).add(D)
            elbow(a,b,h,A,C,B,fore,sign,.19,false,true)
          }
        }
      }
      // The scapula glides under the withers. A separate, less mobile
      // hamstring volume carries the same movement into the rump.
      u.copy(a).applyMatrix4(skin[fore?2:0])
      u.lerp(A,fore?.846:.661)
      u.y+=H*(fore?.017:.01)*fold
      delta(14+i,a,u,fore?diagonal?-.337*rock:-rock:rock,fore?-bend:bend,
        pitch*.826+(fore?.55:.264)*load+(fore?0:.56*tuck))
      segment(id,a,b,A,B)
      segment(id+1,b,h,B,C)
      segment(id+2,h,d,C,D)
      contact.planted=planted
      contact.toeDown=planted||tipRoll>0&&gaitPhase<=duty
      target.copy(toes[i]).applyMatrix4(skin[id+3])
      offset(contact.toe,pose,target.x,target.y,target.z)
      offset(contact.position,pose,K.x,K.y,K.z)
    }
    if(mode==='roll'||mode==='wallow')bathe(mode==='wallow',frame.actionTime,frame.actionRemaining)
    return pose
  }
}

return {hoofActions,hoofGaits,makeUngulate}
})();
// animaJS/src/animal-motion.js
const m_animal_motion=(()=>{
const {animalSpecies}=m_animals;
const {makeFieldInsect}={};
const {makeBird}=m_birds;
const {makeMammal}={};
const {makeCarnivore}=m_carnivores;
const {makeTwilight}={};
const {makeFreshwater}={};
const {makeGastropod}={};
const {makeWoodland}=m_woodland;
const {makeBankMammal}={};
const {makeMustelid}=m_mustelids;
const {makeUngulate}=m_ungulates;
const {makeReptile}={};
const {makeLitter}={};
const {makeFrog}={};
const {makeSalamander}={};
const {makeBumblebee,makeDragonfly,makeGroundBeetle}={};
const {makeCaddisfly,makeDamselfly,makeHawkMoth,makeHoverfly,makeWhirligig}={};

const factories={dragonfly:makeDragonfly,bumblebee:makeBumblebee,'ground-beetle':makeGroundBeetle,
  damselfly:makeDamselfly,hoverfly:makeHoverfly,'hawk-moth':makeHawkMoth,'whirligig-beetle':makeWhirligig,
  caddisfly:makeCaddisfly}

function makeAnimalMotion(options={}) {
  const {model,phase=0}=options, key=model?.key
  if(!model?.parts || !Object.hasOwn(animalSpecies,key) || !Number.isFinite(phase)) throw new TypeError('Expected an animal model and a finite phase')
  const {pack,kind,motion}=animalSpecies[key]
  if (pack==='riverbank'||pack==='farmSmall'||pack==='burrows'&&motion==='amble') return makeBankMammal(options)
  if (pack==='mustelids') return makeMustelid(options)
  if (motion==='hoof') return makeUngulate(options)
  if (kind==='bird') return makeBird(options)
  if (pack==='twilight') return makeTwilight(options)
  if (pack==='freshwater') return makeFreshwater(options)
  if (pack==='gastropods') return makeGastropod(options)
  if (motion==='stride') return makeCarnivore(options)
  if (pack==='woodlandEdge'||motion==='bound') return makeWoodland(options)
  if (pack==='reptiles') return makeReptile(options)
  if (pack==='mammals') return makeMammal(options)
  if (pack==='litter') return makeLitter(options)
  if (animalSpecies[key].motion==='hop') return makeFrog(options)
  if (animalSpecies[key].motion==='crawl') return makeSalamander(options)
  if (pack==='core') return factories[key](options)
  return makeFieldInsect(options)
}

return {makeAnimalMotion}
})();
// animaJS/src/stride-blend.js
const m_stride_blend=(()=>{
const {Matrix4,Quaternion,Vector3}=three;
const {clamp,offset,smooth}=m_frame;
const {solver}=m_joints;

const {min,max,sqrt}=Math
const joint=p=>new Vector3().fromArray(p)

// Capture the outgoing palette only when an action changes. Interpolating
// palette translations directly makes the ankle orbit the rig origin and
// pulls the toe through the ground. Follow actual joints and the world-space
// point of contact instead.
function gaitTransition(model,motion,actor) {
  const anatomy=model.anchors,limbs=motion==='hoof'||motion==='stride'
  const H=-model.foot
  const legs=limbs?anatomy.legs.map(chain=>chain.map(joint)):null
  const toes=limbs?legs.map(()=>new Vector3()):null
  const pads=motion==='stride'
  let stance=0,hold=-1,landing=-1
  const prev=[],mix=[],poseSolver=limbs?solver(mix):null
  const cut=new Vector3(),q=new Quaternion(),r=new Quaternion()
  const t=new Vector3(),u=new Vector3(),s=new Vector3(),v=new Vector3()
  const A=new Vector3(),B=new Vector3(),C=new Vector3(),D=new Vector3()
  const axis=new Vector3(),pole=new Vector3(),pref=new Vector3(),pastern=new Vector3()
  let gait,wet,last,lastTime=-Infinity,start=-Infinity,span=0,fromHeight=0,height=0
  function begin(input) {
    const {seconds:now,gait:next,afloat}=input
    if(now<lastTime||now-lastTime>.124)start=-Infinity
    else if(last&&(gait!==next||wet!==afloat)) {
      for(let j=0;j<last.skin.length;j++) (prev[j]??=new Matrix4()).copy(last.skin[j])
      stance=0
      if(limbs)for(let i=0;i<4;i++){
        toes[i].copy(last.paws[i].toe)
        if(last.paws[i].planted)stance|=1<<i
      }
      start=now;fromHeight=height
      const eating=next==='graze'||next==='root'||next==='forage'
      const timed=pads&&input.actionRemaining!=null&&(next==='sit'||next==='sleep')
      span=timed?.137:eating?.427:next==='sleep'||next==='rest'?.693:next==='sit'?.376:
        next==='alert'?.197:next==='jump'&&model.key==='red-fox'&&input.actionStyle==='pounce'?.122:
        next==='jump'?.062:next==='gallop'||next==='run'?.095:.127
    }
    lastTime=now;gait=next;wet=afloat
  }
  function interpolate(m,j,k) {
    prev[j].decompose(t,q,s);m.decompose(u,r,v)
    m.compose(t.lerp(u,k),q.slerp(r,k),s.lerp(v,k))
  }
  function through(out,bind,j,k) {
    out.copy(bind).applyMatrix4(prev[j])
    return out.lerp(pref.copy(bind).applyMatrix4(mix[j]),k)
  }
  function leg(pose,i,k,age) {
    const paw=pose.paws[i],tip=paw.bindToe
    const [a,b,c,d]=legs[i],j=18+i*4
    const ankle=mix[j+3]
    through(A,a,j,k);through(B,b,j+1,k);through(C,c,j+2,k)
    // During a handover the next clip can already have a different
    // support pattern. Give the relocating foot a short, low recovery arc.
    const delta=toes[i].distanceTo(paw.toe)/(H*actor.rigScale)
    const duration=min(span,.133)
    const late=hold===i,first=landing===i
    const transfer=smooth(late?.48*duration:0,first?.34*duration:hold<0||late?duration:.48*duration,age)
    const lift=first?0:smooth(.038,.41,delta)*(pads?.041:.076)*H*4*transfer*(1-transfer)
    cut.lerpVectors(toes[i],paw.toe,transfer).addScaledVector(pose.up,lift*actor.rigScale)
    if(pads&&transfer<1){
      // The incoming beat can put a different foot on the ground. Keep
      // the outgoing support until release, including a blend interrupted
      // by another gait change while a recovering paw is still in the air.
      paw.planted=!!(stance&(1<<i))&&(transfer===0||paw.planted&&delta<.038)
      if(paw.toeDown!=null)paw.toeDown=paw.planted
    }else if(lift>.0001*H){
      paw.planted=false
      if(paw.toeDown!=null)paw.toeDown=false
    }
    paw.toe.copy(cut)
    cut.sub(pose.position)
    if(anatomy.coronet) {
      through(pastern,d,j+2,k)
      pastern.sub(through(t,d,j+3,k))
    }
    // through() uses pref as scratch space. Convert the contact only
    // after recovering the independent fetlock, or it will replace the toe.
    pref.set(cut.dot(pose.forward)/actor.rigLength,cut.dot(pose.up)/actor.rigScale,cut.dot(pose.across)/actor.rigScale)
    interpolate(ankle,j+3,transfer)
    ankle.setPosition(u.setScalar(0))
    cut.copy(tip).applyMatrix4(ankle)
    ankle.setPosition(cut.negate().add(pref))
    D.copy(d).applyMatrix4(ankle)
    if(anatomy.coronet)D.add(pastern)
    const sole=paw.bindSole
    t.copy(sole).applyMatrix4(ankle)
    offset(paw.position,pose,t.x*actor.rigLength,t.y*actor.rigScale,t.z*actor.rigScale)
    // Preserve the ankle-to-hock distance and the bend side of the
    // previous knee. Rebuild all three shaft transforms without seams.
    const shin=d.distanceTo(c),ab=a.distanceTo(b),bc=b.distanceTo(c)
    C.sub(D).setLength(shin).add(D)
    if(A.distanceTo(C)>ab+bc)poseSolver.extend(A,C,D,ab+bc,shin)
    const length=max(.00001,axis.subVectors(C,A).length())
    axis.divideScalar(length)
    pole.subVectors(B,A).projectOnPlane(axis)
    if(pole.lengthSq()<1e-10)pole.set(i<2?-1:1,0,i%2?.1:-.1).projectOnPlane(axis)
    const along=clamp((ab*ab-bc*bc+length*length)/(2*length),-ab,ab)
    B.copy(A).addScaledVector(axis,along).add(pole.setLength(sqrt(max(0,ab*ab-along*along))))
    poseSolver.segment(j,a,b,A,B)
    poseSolver.segment(j+1,b,c,B,C)
    poseSolver.segment(j+2,c,d,C,D)
  }
  function end(pose,base) {
    last=pose
    height=axis.subVectors(pose.position,base.position).dot(base.up)
    const age=lastTime-start
    if(age>=span)return
    const k=smooth(0,span,age),change=(fromHeight-height)*(1-k)
    height+=change
    pose.position.addScaledVector(base.up,change)
    for(let i=0;i<pose.skin.length;i++) {
      if(limbs&&i>=18&&i<34)mix[i]=pose.skin[i]
      else interpolate(pose.skin[i],i,k)
    }
    if(pads&&age===0){
      // Carry weight on the closest outgoing contact as the others
      // change station. Keep the existing flight phase of jumps.
      hold=landing=-1
      if(gait!=='jump'){
        let best=Infinity
        for(let i=0;i<4;i++)if(stance&(1<<i)){
          const d=toes[i].distanceToSquared(pose.paws[i].toe)
          if(d<best){best=d;hold=i}
        }
        // A stop can interrupt a suspended stride. Land the nearest
        // available pad directly, without sending it up for another step.
        if(!stance&&gait==='idle'){
          for(let i=0;i<4;i++)if(pose.paws[i].planted){
            const d=toes[i].distanceToSquared(pose.paws[i].toe)
            if(d<best){best=d;landing=i}
          }
        }
      }
    }
    if(limbs)for(let i=0;i<4;i++)leg(pose,i,k,age)
  }
  return {begin,end}
}

return {gaitTransition}
})();
// animaJS/src/skin.js
const m_skin=(()=>{
const {Bone,BufferAttribute,BufferGeometry,DetachedBindMode,Group,Matrix4,Skeleton,SkinnedMesh,Vector3}=three;
const {makeFrame,orient}=m_frame;

// A small block of distant skins or nearby wing panels shares one draw.
// Only the index offsets and the four local bone indices differ between
// copies. Allocate the next block only when it becomes visible.
function sharedSkin(geo,n,joints) {
  const out=new BufferGeometry(),vertices=geo.attributes.position.count
  for(const [name,attr] of Object.entries(geo.attributes)) {
    const data=new attr.array.constructor(attr.array.length*n)
    for(let i=0;i<n;i++) {
      const start=i*attr.array.length
      data.set(attr.array,start)
      if(name==='skinIndex'&&i)for(let k=start;k<start+attr.array.length;k++)data[k]+=i*joints
    }
    out.setAttribute(name,new BufferAttribute(data,attr.itemSize,attr.normalized))
  }
  const count=geo.index.count,indices=new Uint16Array(count*n)
  for(let i=0;i<n;i++)for(let j=0;j<count;j++)indices[i*count+j]=geo.index.getX(j)+vertices*i
  out.setIndex(new BufferAttribute(indices,1))
  out.setDrawRange(0,0)
  return out
}

function makeSkinGroup(parent,model,capacity,batchFar=false,packNear=1) {
  const size=model.anchors.skin,root=new Group(),parts=[]
  const inverse=new Matrix4(),identity=new Matrix4(),body=makeFrame(),scale=new Vector3()
  const stats={visible:0,near:0,close:0,far:0,culled:0,triangles:0,calls:0}
  const placement=new Matrix4(),owned=[]
  const levels=[model,model.distant,model.close].map(lod=>{
    if(!lod)return null
    const geo=lod.parts[0].geo
    const limit=lod.lod===1?(batchFar?16:1):packNear
    const batch=limit>1&&geo.index?
      Math.max(1,Math.min(capacity,limit,Math.floor(240/size),Math.floor(65534/geo.attributes.position.count))):1
    return {lod,slots:[],used:0,batch}
  })
  root.name=model.key
  root.visible=false
  parent.add(root)
  function allocate(level) {
    const {lod,slots,batch}=level
    const part=lod.parts[0]
    const copies=Math.min(batch,capacity-slots.length*batch)
    const skeleton=new Skeleton(Array.from({length:size*copies},()=>new Bone()))
    const geo=copies>1?sharedSkin(part.geo,copies,size):part.geo
    if(copies>1)owned.push(geo)
    const mesh=new SkinnedMesh(geo,part.mat)
    mesh.bindMode=DetachedBindMode
    mesh.bind(skeleton,identity)
    mesh.name=lod.key+'/coat/'+(lod.lod===1?'far':lod===model.close?'close':'near')+'/'+slots.length
    mesh.visible=mesh.frustumCulled=mesh.matrixAutoUpdate=false
    mesh.castShadow=slots[0]?.castShadow??false
    mesh.receiveShadow=true
    root.add(mesh)
    slots.push(mesh)
    parts.push({...part,geo,mesh,coarse:lod.lod===1})
    return mesh
  }
  for(const level of levels) if(level) allocate(level)
  let view,open=false,disposed=false
  function reset(next=null) {
    if(disposed) throw new Error('Disposed animal group')
    root.visible=false
    root.updateWorldMatrix(true,false)
    if(!(root.matrixWorld.determinant()>0)) throw new RangeError('Mirrored or singular parent')
    inverse.copy(root.matrixWorld).invert()
    view=next
    stats.visible=stats.near=stats.close=stats.far=stats.culled=stats.triangles=stats.calls=0
    for(const level of levels) if(level) {
      for(let i=0;i*level.batch<level.used;i++) level.slots[i].visible=false
      level.used=0
    }
    open=true
  }
  function place(pose) {
    if(!open) throw new Error('Call reset() before place()')
    if(!pose||pose.visible===false) return null
    if(view&&!view.visible(pose.position,model.radius)) {stats.culled++;return null}
    if(stats.visible>=capacity) throw new RangeError(model.key+' capacity exceeded')
    if(!Number.isFinite(pose.position.lengthSq()+pose.forward.lengthSq()+pose.up.lengthSq())||
        pose.skin&&pose.skin.length!==size) throw new TypeError('Invalid skinned pose')
    orient(body,pose.up,pose.forward,pose.bank,pose.pitch)
    const d2=view?view.eye.distanceToSquared(pose.position):0
    const level=levels[1]&&view&&d2>(view.nearSpans*model.span)**2?levels[1]:
      levels[2]&&(!view||d2<(view.closeSpans*model.span)**2)?levels[2]:levels[0]
    const slot=Math.floor(level.used/level.batch),at=level.used%level.batch
    const mesh=level.slots[slot]??allocate(level)
    const packed=mesh.skeleton.bones.length>size
    const frame=packed?placement:mesh.matrix
    frame.makeBasis(body.forward,body.up,body.across).setPosition(pose.position).premultiply(inverse)
    if(pose.scale!=null||pose.aspect!=null) {
      const height=pose.scale??1,length=height*(pose.aspect??1)
      if(!(height>0&&length>0&&Number.isFinite(height+length))) throw new RangeError('Invalid animal scale')
      frame.scale(scale.set(length,height,height))
    }
    mesh.matrixWorldNeedsUpdate=true
    for(let i=0;i<size;i++) {
      const m=pose.skin?pose.skin[i]:identity
      if(!m?.isMatrix4||!(m.determinant()>0)) throw new RangeError('Invalid joint '+i)
      const joint=mesh.skeleton.bones[at*size+i].matrixWorld
      if(packed)joint.multiplyMatrices(frame,m)
      else joint.copy(m)
    }
    if(packed)mesh.geometry.setDrawRange(0,(at+1)*level.lod.parts[0].triangles*3)
    mesh.visible=true
    level.used++
    stats.visible++
    if(!at)stats.calls++
    if(level===levels[2]) stats.close++
    stats.triangles+=level.lod.parts[0].triangles
    if(level.lod.lod===1) stats.far++
    else stats.near++
    return pose.position
  }
  function finish() {
    if(!open) throw new Error('Call reset() before finish()')
    open=false
    for(const level of levels)if(level)for(let i=0;i*level.batch<level.used;i++)level.slots[i].skeleton.update()
    root.visible=stats.visible>0
    return stats
  }
  function dispose() {
    if(disposed) return
    disposed=true
    open=false
    root.removeFromParent()
    for(const {mesh} of parts) mesh.skeleton.dispose()
    for(const geo of owned)geo.dispose()
    owned.length=0
    root.clear()
  }
  return {model,root,parts,stats,reset,place,finish,dispose}
}

return {makeSkinGroup}
})();
// animaJS/src/bird-wings.js
const m_bird_wings=(()=>{
const {BufferAttribute,BufferGeometry,Matrix4}=three;
const {smooth}=m_frame;
const {makeSkinGroup}=m_skin;

const names=['armL','handL','armR','handR']

// The two flight panels overlap in the GLB to hide the rigid hinge at
// distance. Close up they need the same deformation at the same point,
// including the secondary feathers crossing the cut. Build this only
// when a nearby bird opens its wings. No per-frame vertex updates.
function join(rows,span) {
  const count=rows.reduce((n,p)=>n+p.geo.attributes.position.count,0)
  const triangles=rows.reduce((n,p)=>n+p.triangles,0)
  const g=new BufferGeometry()
  const rgb=['position','normal','color']
  for(const name of rgb)g.setAttribute(name,new BufferAttribute(new Float32Array(count*3),3))
  const id=new BufferAttribute(new Uint16Array(count*4),4)
  const weight=new BufferAttribute(new Float32Array(count*4),4)
  const index=new BufferAttribute(new Uint16Array(triangles*3),1)
  g.setAttribute('skinIndex',id).setAttribute('skinWeight',weight).setIndex(index)
  const pos=g.attributes.position
  let k=0,base=0
  for(let n=0;n<4;n++){
    const {geo,pivot,triangles}=rows[n],arm=n&2,wrist=rows[arm+1].pivot
    for(const name of rgb){
      const src=geo.attributes[name],dst=g.attributes[name]
      for(let j=0;j<src.count;j++)dst.setXYZ(base+j,src.getX(j),src.getY(j),src.getZ(j))
    }
    const size=geo.attributes.position.count
    for(let i=base;i<base+size;i++){
      const x=pos.getX(i)+pivot.x,y=pos.getY(i)+pivot.y,z=pos.getZ(i)+pivot.z
      pos.setXYZ(i,x,y,z)
      const width=.074*span+.32*Math.max(0,wrist.x-x)
      const u=smooth(-width,width,Math.abs(z)-Math.abs(wrist.z))
      id.setXY(i,arm,arm+1)
      weight.setXY(i,1-u,u)
    }
    for(let j=0;j<triangles*3;j++)index.array[k++]=base+(geo.index?geo.index.getX(j):j)
    base+=size
  }
  return {geo:g,mat:rows[0].mesh.material,part:'wings',triangles}
}

function birdWings(parent,model,capacity,high,close) {
  const rows=names.map(name=>high.rows.find(r=>r.part===name))
  if(rows.some(r=>!r||r.mesh.material!==rows[0].mesh.material||!r.geo.attributes.normal||
    !r.geo.attributes.color||r.geo.attributes.uv||r.mesh.material.map)||
    rows.reduce((n,p)=>n+p.geo.attributes.position.count,0)>65534)return null
  const fine=close&&names.map(name=>close.rows.find(r=>r.part===name))
  if(fine&&fine.some((r,i)=>r?.geo!==rows[i].geo||r.mesh.material!==rows[i].mesh.material))return null
  for(const row of rows)row.wing=true
  if(fine)for(const row of fine)row.wing=true
  const bind=rows.map(({pivot:p})=>new Matrix4().makeTranslation(-p.x,-p.y,-p.z))
  const proxy={skin:names.map(()=>new Matrix4())}
  let group,part
  return {
    reset(){group?.reset()},
    place(pose){
      const t=pose.transforms
      if(!t?.armL||!t.handL||!t.armR||!t.handR)return false
      if(!group){
        part=join(rows,model.span)
        const skin={key:model.key+'/wing',span:model.span,anchors:{skin:4},parts:[part]}
        // Aim for two packets to leave room for the articulated legs.
        // The skin allocator also caps each packet at 65,534 vertices.
        group=makeSkinGroup(parent,skin,capacity,false,Math.max(4,Math.ceil(capacity/2)))
        group.reset()
      }
      proxy.position=pose.position
      proxy.up=pose.up
      proxy.forward=pose.forward
      proxy.bank=pose.bank
      proxy.pitch=pose.pitch
      proxy.scale=pose.scale
      proxy.aspect=pose.aspect
      for(let i=0;i<4;i++)proxy.skin[i].multiplyMatrices(t[names[i]],bind[i])
      group.place(proxy)
      return true
    },
    finish(stats){
      if(!group)return
      const used=group.finish()
      stats.triangles+=used.triangles
      stats.calls+=used.calls
      for(const row of group.parts)row.mesh.castShadow=rows[0].mesh.castShadow||!!fine?.[0].mesh.castShadow
    },
    dispose(){group?.dispose();part?.geo.dispose()}
  }
}

return {birdWings}
})();
// animaJS/src/bird-strike.js
const m_bird_strike=(()=>{
const {BufferAttribute,Matrix4,Vector3}=three;
const {clamp,smooth}=m_frame;
const {makeSkinGroup}=m_skin;

const {atan2,acos,hypot,sin,cos,min,max}=Math
const n=10
// Independent progress on the two image axes at offsets 0,4,6,8,10,12.
const advance=[0,.093,.209,.419,.767,1]
const fall=[0,.119,.239,.477,.773,1]
// Lucastphotography, Great Blue Heron, frames 282–294 at 30 Hz.
// Frame offset, tail-to-shoulder pitch, bill pitch, then the tangents
// of ten fitted arc intervals, in milliradians. The second bend is
// nearer the shoulder on this skeleton, leaving room below the bill.
const strike=[
  [0,-369,-910,-289,109,718,1291,1576,1471,992,327,-193,-474],
  [4,-719,-953,-205,197,802,1365,1580,1413,908,252,-253,-527],
  [6,-846,-948,-380,-17,599,1232,1594,1532,1073,416,-103,-384],
  [8,-952,-1042,-402,-126,453,1114,1510,1372,807,93,-421,-679],
  [10,-1021,-1098,-586,-353,146,807,1317,1284,713,-44,-556,-791],
  [12,-1074,-1275,-715,-534,-158,465,978,995,446,-237,-647,-818],
]

// Fixed bind stations in the neck part's own coordinates. Closest-point
// weights keep the underside of an oblique section with its vertebra.
function line(model){
  const root=model.parts.find(p=>p.part==='neck').pivot
  const head=new Vector3(...model.anchors.head).sub(root)
  const bend=model.anchors.tuckedHead?-.063*head.length():0
  const points=[]
  for(let i=0;i<=n;i++){
    const u=i/n
    points.push(new Vector3(u*head.x+2*bend*sin(2*Math.PI*u)*sin(Math.PI*u),head.y*u,0))
  }
  return points
}

// The common standing, walking and flight poses continue to use rigid
// instancing. Allocate the cervical palette only on the first strike.
function waderSkin(parent,model,capacity,level){
  const row=level.rows.find(p=>p.part==='neck')
  if(!row)return null
  let group,geo
  const proxy={}
  function setup(){
    const bind=line(model)
    geo=row.geo.clone()
    const attr=geo.attributes.position
    const index=new BufferAttribute(new Uint16Array(attr.count*4),4)
    const weight=new BufferAttribute(new Float32Array(attr.count*4),4)
    const v=new Vector3(),link=new Vector3(),r=new Vector3()
    for(let i=0;i<attr.count;i++){
      v.fromBufferAttribute(attr,i)
      let best=Infinity,at=0,f=0
      for(let j=0;j<n;j++){
        link.subVectors(bind[j+1],bind[j])
        r.subVectors(v,bind[j])
        const k=clamp(r.dot(link)/link.lengthSq())
        const d=r.addScaledVector(link,-k).lengthSq()
        if(d<best){best=d;at=j;f=k}
      }
      index.setXY(i,at,at+1)
      weight.setXY(i,1-f,f)
    }
    geo.setAttribute('skinIndex',index).setAttribute('skinWeight',weight)
    const part={geo,part:'neck',mat:row.mesh.material,triangles:row.triangles}
    const skin={key:model.key+'/neck',span:model.span,anchors:{skin:n+1},parts:[part]}
    group=makeSkinGroup(parent,skin,capacity,false,8)
    group.reset()
  }
  return {
    reset(){group?.reset()},
    place(pose){
      if(!pose.neckSkin)return false
      if(!group)setup()
      proxy.skin=pose.neckSkin
      proxy.position=pose.position
      proxy.forward=pose.forward
      proxy.up=pose.up
      proxy.bank=pose.bank
      proxy.pitch=pose.pitch
      proxy.aspect=pose.aspect
      proxy.scale=pose.scale
      group.place(proxy)
      return true
    },
    finish(stats){
      if(!group)return
      const used=group.finish()
      stats.triangles+=used.triangles
      stats.calls+=used.calls
      for(const part of group.parts)part.mesh.castShadow=row.mesh.castShadow
    },
    dispose(){group?.dispose();geo?.dispose()}
  }
}

function waderStrike(model,tip){
  const socket=model.parts.find(p=>p.part==='neck')?.pivot
  if(!socket)return null
  const bind=line(model),rest=bind[n],curved=!!model.anchors.tuckedHead
  const hips=new Vector3(...model.anchors.feet)
  const bill=hypot(tip.x,tip.y),tilt=atan2(tip.y,tip.x)
  const links=[],angle=[],turn=[],final=[],skin=bind.map(()=>new Matrix4())
  const root=new Vector3(),v=new Vector3(),q=new Vector3(),delta=new Matrix4()
  const scale=-model.foot
  let span=0
  for(let j=0;j<n;j++){
    v.subVectors(bind[j+1],bind[j])
    links.push(v.length())
    span+=links[j]
    angle.push(atan2(v.y,v.x))
  }
  const pitch=atan2(rest.y,rest.x)
  return function drive(pose,t,reach,height,swivel=0,watch=0){
    const hold=t-.4,lift=smooth(.038,.493,hold)
    const u=max(smooth(0,.202,t),smooth(0,.367,watch+t))*(1-smooth(.313,.672,hold))
    const lock=smooth(.008,.249,t)
    reach=.521+(reach-.521)*lock
    swivel*=lock
    const f=clamp(t*30,0,12)*(1-lift)
    let k=0
    while(k<4&&f>strike[k+1][0])k++
    const a=strike[k],b=strike[k+1],r=(f-a[0])/(b[0]-a[0])
    const lean=(a[1]+(b[1]-a[1])*r)*.001*(curved?.773:.661)
    const low=smooth(2,12,f)
    // Back away from a near target and spare the knees in shallow
    // water. A deeper target needs more vertical travel at the hip.
    const extra=.91*min(0,.075-height)+.632*max(0,-height-.171)
    const down=scale*(u*(curved?.067:.072)+low*(curved?.123:.194))+low*extra
    const s=pose.transforms
    const base=atan2(s.neck.elements[1],s.neck.elements[0])
    const face=s.head.elements
    const headAngle=atan2(face[1],hypot(face[0],face[2]))
    const headTurn=atan2(face[2],face[0])
    const body=s.body.makeRotationZ(lean*u)
    v.copy(hips).applyMatrix4(body)
    const pull=clamp(.438-reach,0,.178)*u
    body.setPosition(hips.x-v.x+.066*scale*low-pull,hips.y-v.y-down,0)
    s.tail.premultiply(body)
    s.mantle?.premultiply(body)
    root.copy(socket).applyMatrix4(body)

    // The bill follows a moving target during preparation. The feet
    // stay on their prints when the neck sweeps out of the sagittal plane.
    // Lift and advance are measured separately. The film is oblique,
    // so the world supplies the endpoint, not a guessed camera depth.
    const tipX=advance[k]+(advance[k+1]-advance[k])*r
    const tipY=fall[k]+(fall[k+1]-fall[k])*r
    const range=reach-min(.186*span,max(0,reach-.429))*(1-tipX)
    const dx=range*cos(swivel)-root.x,dz=range*sin(swivel)
    const dy=model.foot+height+(.941*scale-height)*(1-tipY)-root.y
    const horizontal=hypot(dx,dz),distance=hypot(horizontal,dy)
    const yaw=atan2(dz,dx)*u
    const radius=clamp(distance,.061,span+bill-.0001)
    const beta=.001*(a[2]+(b[2]-a[2])*r)
    const goal=hypot(horizontal-bill*cos(beta),dy-bill*sin(beta))
    const length=clamp(goal,max(.515*span,Math.abs(radius-bill)+.0001),min(.998*span,radius+bill-.0001))
    // Preserve the measured S, changing the spread of its tangents.
    // The projected chord decreases monotonically over this interval.
    for(let j=0;j<n;j++)final[j]=.001*(a[j+3]+(b[j+3]-a[j+3])*r)
    let lo=0,hi=1.628,x=0,y=0,freq=1,chordSize=span
    for(let step=0;step<10;step++){
      x=y=0
      freq=(lo+hi)*.5
      for(let j=0;j<n;j++){
        x+=links[j]*cos(final[j]*freq)
        y+=links[j]*sin(final[j]*freq)
      }
      chordSize=hypot(x,y)
      if(chordSize>length)lo=freq
      else hi=freq
    }
    const alpha=atan2(dy,horizontal)+acos(clamp((radius*radius+chordSize**2-bill**2)/(2*radius*chordSize),-1,1))
    const offset=alpha-atan2(y,x)
    const billAim=atan2(dy-chordSize*sin(alpha),horizontal-chordSize*cos(alpha))-tilt
    x=y=0
    for(let j=0;j<n;j++){
      const start=angle[j]+base
      const value=start+(final[j]*freq+offset-start)*u
      turn[j]=value-angle[j]
      x+=links[j]*cos(value)
      y+=links[j]*sin(value)
    }
    const gaze=headAngle+(billAim-headAngle)*u
    const chordSizeNow=hypot(x,y)
    let chord=atan2(y,x)
    if(u<1){
      // While folding down from the tall stance, hold the bill over
      // the approach line instead of projecting it beyond the fish.
      const orig=socket.x+rest.length()*cos(pitch+base)+bill*cos(headAngle+tilt)
      const want=(orig-root.x)*(1-u)+u*horizontal-bill*cos(gaze+tilt)
      const correction=(acos(clamp(want/chordSizeNow,-1,1))-chord)*smooth(.14,.618,y/chordSizeNow)
      chord+=correction
      for(let j=0;j<n;j++)turn[j]+=correction
    }
    // A lower-detail renderer can still use the chord transform.
    s.neck.makeRotationY(-yaw).multiply(delta.makeRotationZ(chord))
      .multiply(delta.makeScale(chordSizeNow/rest.length(),1,1))
      .multiply(delta.makeRotationZ(-pitch)).setPosition(root)
    const cy=cos(yaw),sy=sin(yaw)
    v.copy(root)
    for(let j=0;j<=n;j++){
      const theta=j===0?turn[0]:j===n?turn[n-1]:.5*(turn[j-1]+turn[j])
      const m=skin[j].makeRotationY(-yaw).multiply(delta.makeRotationZ(theta))
      m.setPosition(q.copy(bind[j]).applyMatrix4(m).negate().add(v))
      if(j<n){
        const h=links[j]*cos(angle[j]+turn[j])
        v.x+=cy*h;v.z+=sy*h
        v.y+=links[j]*sin(angle[j]+turn[j])
      }
    }
    pose.neckSkin=skin
    s.head.makeRotationY(-yaw-(1-u)*headTurn).multiply(delta.makeRotationZ(gaze)).setPosition(v)
    pose.action=hold>0?'Lifting bill':f<7.46?'Aiming':'Striking'
  }
}

return {waderSkin,waderStrike}
})();
// animaJS/src/insect-flight-tracks.js
const m_insect_flight_tracks=(()=>{
const {clamp,mod,smooth,TAU}=m_frame;
const {readTrack}=m_stride_tracks;

// Normalized phase, thousandths. See docs/MOTION.md for views and
// transfer limits. None of the frame counts sets the game's wing rate.
const white=[[902],[783],[561],[216],[-232],[-610],[-832],[-944],
  [-928],[-803],[-564],[-235],[174],[523],[770],[929]]
const bee=[[792],[904],[670],[342],[74],[-193],[-471],[-786],
  [-935],[-919],[-705],[-424],[-43],[248],[568]]
// Sympetrum. Separate fore and hind reversals, plus projected sweep.
const darter=[
  [ -920,  574, -938,  709], [-1000,  467, -753,  884],
  [ -944,  448, -452, 1000], [ -798,  317,  -97,  860],
  [ -518,   45,  247,  466], [ -131, -273,  567,    4],
  [  308, -592,  820, -428], [  705, -898,  968, -721],
  [  940,-1000, 1000, -889], [ 1000, -819,  904,-1000],
  [  920, -480,  686, -983], [  728,  -78,  374, -850],
  [  458,  316,  -16, -657], [  154,  691, -448, -360],
  [ -155,  988, -826,   77], [ -493, 1000,-1000,  478]
]
// Diptera viewed from above. Ray direction and visible wing area.
const fly=[
  [ 1000,  419], [  858, -123],
  [  642, -314], [  405, -172],
  [   53, -347], [ -296, -336],
  [ -589, -317], [ -858, -590],
  [-1000, -958], [ -988, -573],
  [ -914,   35], [ -630,  558],
  [ -332,  927], [   62,  951],
  [  421,  920], [  779,  761]
]
const gnat=[
  [ 1000,  935], [  763,  391],
  [  293, -402], [ -132, -883],
  [ -455, -857], [ -677, -311],
  [ -843, -304], [ -896, -438],
  [ -919, -547], [ -934, -487],
  [ -841, -378], [ -616,   18],
  [ -315,  388], [   79,  729],
  [  474,  938], [  769,  924]
]
// Macroglossum. Mean sweep after pooling the two wings. Elevation
// and the sign of the feathering rotation are fitted to the wing joint.
const sphinx=[[-539],[-475],[-370],[-351],[-399],[-370],[-158],[186],
  [499],[662],[674],[594],[439],[184],[-146],[-429]]

function flightTrace(model){
  switch(model.key){
    case 'dragonfly':case 'damselfly':return darter
    case 'hawk-moth':case 'silk-moth':return sphinx
    case 'bumblebee':case 'honeybee':case 'red-mason-bee':
    case 'hornet':case 'european-hornet':case 'ichneumon-wasp':return bee
    case 'common-midge':case 'common-mosquito':case 'mosquito':case 'crane-fly':return gnat
    case 'hoverfly':case 'house-fly':case 'robber-fly':return fly
    default:return model.motion==='flutter'?white:null
  }
}

// Return signed elevation, sweep (rad) and twist (rad). Caller reuses
// the two result vectors for both sides, even with multiple instances.
function wingMotion(out,trace,beat,hind,lag=0){
  const u=mod((beat-(hind&&trace!==darter?lag:0))/TAU,1),lane=trace===darter&&hind?2:0
  const p=.001*readTrack(trace,u,lane,true)
  const speed=.001*(readTrack(trace,mod(u+.0625,1),lane,true)-
    readTrack(trace,mod(u-.0625,1),lane,true))
  if(trace===darter)return out.set(p,.00017*readTrack(trace,u,lane+1,true),.473*speed)
  if(trace===sphinx)return out.set(-1.29*p,.788*p,-.47*speed)
  if(trace===fly||trace===gnat){
    const area=.001*readTrack(trace,u,1,true)
    return out.set(.94*p,.407*p-.105*speed,(.665-.28*area)*speed)
  }
  if(trace===white)return out.set(1.256*p,-.148*speed,.302*speed)
  return out.set(1.16*p,.365*speed,.528*speed)
}

// Common blue. Fraction of visible blue surface lost when the wings
// close during a turn. Use it as a timing cue, not as a metric angle.
const close=[[0],[36],[86],[286],[366],[413],[526],[655],[710],
  [878],[1000],[875],[754],[762],[537],[124],[0]]
function blueFold(u){
  return .204+1.188*clamp(.001*readTrack(close,clamp(u),0))
}

// Honeybee leaving an inflorescence. Projected body angle and rise
// at three-frame intervals. Preserve the path supplied by the host.
const departure=[
  [  -16,    0], [  -32,    8],
  [   47,   27], [  142,   61],
  [  307,  106], [  538,  147],
  [  761,  190], [  850,  240],
  [  891,  306], [  871,  382],
  [  737,  452], [  591,  531],
  [  503,  615], [  414,  703],
  [  291,  787], [  237,  862],
  [  237,  932], [  204, 1000]
]
function beeLift(u){
  return .001*readTrack(departure,clamp(u),1)
}
function beePitch(u){
  return .001*(readTrack(departure,clamp(u),0)+16-220*smooth(.65,1,u))*smooth(0,.191,u)
}

// Thorax offset from the line of the moving flower, expressed as
// an angular correction around the fixed proboscis tip.
const aim=[[198],[209],[193],[200],[205],[243],[166],[177],
  [187],[77],[8],[150],[93],[181],[143],[9]]
function mothAim(u){
  return (.001*readTrack(aim,mod(u,1),0,true)-.151)*.83
}

return {flightTrace,wingMotion,blueFold,beeLift,beePitch,mothAim}
})();
// animaJS/src/legs.js
const m_legs=(()=>{
const {BufferGeometry,Color,Float32BufferAttribute,Matrix4,Quaternion,Vector3}=three;
const {offset}=m_frame;

// Coxa centres and femur/tibia lengths in the local 39 mm Carabus frame.
// One closed tapered profile serves all 18 moving segments in a single draw.
const rows = [
  [0.00846, -0.00431, 0.00343, 0.0085, 0.00785, 0.00225],
  [0.00248, -0.00464, 0.00385, 0.0105, 0.0096, 0.00265],
  [-0.0052, -0.00468, 0.00364, 0.0099, 0.0090, 0.00235],
]
const yAxis = new Vector3(0, 1, 0)

// Keep each species' original spurs and toes. Rotate the hip-to-toe axis
// and extend it to its sampled contact, preserving the cross-section.
function makeLimbTransform() {
  const rest = new Vector3(), dest = new Vector3(), delta = new Vector3()
  const rotate = new Quaternion(), stretch = new Matrix4()
  return function limb(out, body, hip, toe, target) {
    rest.fromArray(toe).sub(hip)
    delta.subVectors(target, body.position)
    dest.set(delta.dot(body.forward), delta.dot(body.up), delta.dot(body.across)).sub(hip)
    const a = rest.length(), b = dest.length()
    if (Math.min(a, b) < 1e-10) return out.makeTranslation(hip.x, hip.y, hip.z)
    rest.multiplyScalar(1 / a)
    dest.multiplyScalar(1 / b)
    const { x, y, z } = rest
    const d = b / a - 1
    stretch.set(
      1 + x * x * d, x * y * d, x * z * d, 0,
      x * y * d, 1 + y * y * d, y * z * d, 0,
      x * z * d, y * z * d, 1 + z * z * d, 0,
      0, 0, 0, 1)
    rotate.setFromUnitVectors(rest, dest)
    return out.makeRotationFromQuaternion(rotate).multiply(stretch).setPosition(hip)
  }
}

function legGeometry(coarse, tint) {
  const rings = coarse ? [[0, 1], [0.76, 0.63]]
    : tint ? [[-0.045,0.72],[0.012,1],[0.26,0.96],[0.77,0.63],[0.93,0.68],[0.98,0.38]]
    : [[-0.045, 0.67], [0.01, 1], [0.14, 0.90], [0.29, 0.98], [0.7, 0.64], [0.88, 0.52], [0.94, 0.57], [0.98, 0.36]]
  const n = tint ? (coarse ? 4 : 7) : coarse ? 5 : 9
  const positions = [0, -0.084, 0], colors = tint ? tint.clone().multiplyScalar(0.61).toArray() : [0.02, 0.013, 0.008], indices = []
  for (const [j, [v, r]] of rings.entries()) {
    const color = new Color(v < 0.13 ? 0x44332a : v < 0.87 ? 0x2a2119 : 0x513428)
    if (tint) color.copy(tint).multiplyScalar(v < 0.13 ? 1.15 : v < 0.87 ? 0.92 : 1.07)
    for (let k = 0; k < n; k++) {
      const a = k * 2 * Math.PI / n
      positions.push(r * Math.cos(a), v, r * Math.sin(a))
      colors.push(color.r, color.g, color.b)
      const i = 1 + j * n + k, next = 1 + j * n + (k + 1) % n
      if (j === 0) indices.push(0, i, next)
      else indices.push(i - n, i, next, i - n, next, next - n)
    }
  }
  const end = positions.length / 3
  positions.push(0, 1, 0)
  if (tint) colors.push(tint.r*0.68,tint.g*0.68,tint.b*0.68)
  else colors.push(0.019, 0.011, 0.006)
  for (let k = 0; k < n; k++) indices.push(end - n + k, end, end - n + (k + 1) % n)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// A closed tapered tube with its terminal vertex exactly on the flower
// plane. It folds towards the thorax in flight and is omitted at range.
function probeGeometry(length) {
  const geometry=legGeometry(false,new Color(0x392119))
  const p=geometry.attributes.position
  for (let i=0;i<p.count;i++) {
    const t=p.getY(i)
    p.setXYZ(i,length*(0.175*Math.sin(Math.PI*t)+0.041*p.getX(i)),
      -length*t,-length*0.041*p.getZ(i))
  }
  geometry.computeVertexNormals()
  return geometry
}

function legWriter() {
  const hip = new Vector3(), knee = new Vector3(), ankle = new Vector3(), reach = new Vector3()
  const pole = new Vector3(), delta = new Vector3(), scale = new Vector3()
  const rot = new Quaternion(), m = new Matrix4()
  function segment(part, a, b, radius, inverse) {
    const length = delta.subVectors(b, a).length()
    if (length < 1e-10) throw new RangeError('Degenerate leg segment')
    rot.setFromUnitVectors(yAxis, delta.multiplyScalar(1 / length))
    scale.set(radius, length, radius)
    m.compose(a, rot, scale).premultiply(inverse)
    part.mesh.setMatrixAt(part.mesh.count++, m)
  }
  return function write(part, body, feet, inverse) {
    for (let i = 0; i < 6; i++) {
      const [x, y, z, thigh, shin, toe] = rows[i >> 1]
      const side = i % 2 ? 1 : -1
      const foot = feet[i]
      offset(hip, body, x, y, side * z)
      // The tarsal tip, not the centre of a proxy sphere, is the contact.
      delta.subVectors(hip, foot.position).projectOnPlane(foot.up).normalize()
      ankle.copy(foot.position).addScaledVector(delta, toe).addScaledVector(foot.up, 0.00094)
      const distance = reach.subVectors(ankle, hip).length()
      if (!(distance > 1e-8)) throw new RangeError('Foot at hip')
      reach.multiplyScalar(1 / distance)
      // Extend only past the reachable envelope, keeping the toe planted.
      const extension = Math.max(1, distance / (thigh + shin - 0.00022))
      const along = (distance ** 2 + extension ** 2 * (thigh ** 2 - shin ** 2)) / (2 * distance)
      const bend = Math.sqrt(Math.max(0, (thigh * extension) ** 2 - along ** 2))
      pole.copy(body.up).addScaledVector(body.across, side * 0.29)
        .addScaledVector(body.forward, (1 - (i >> 1)) * 0.21).projectOnPlane(reach).normalize()
      knee.copy(hip).addScaledVector(reach, along).addScaledVector(pole, bend)
      segment(part, hip, knee, 0.00106, inverse)
      segment(part, knee, ankle, 0.00072, inverse)
      segment(part, ankle, foot.position, 0.00049, inverse)
    }
  }
}

// Field rigs keep the source knee pole and measured segment lengths. Work
// in the body frame so metre-scale world coordinates never reach a joint.
function fieldLegWriter(model) {
  const axis = new Vector3(), pole = new Vector3(), toe = new Vector3()
  const ankle = new Vector3(), knee = new Vector3(), delta = new Vector3(), footAxis = new Vector3()
  const dir = new Vector3(), right = new Vector3(), normal = new Vector3(), matrix = new Matrix4()
  const legs = model.joints.map((j,i)=>{
    const hip = model.parts.find(p=>p.limb===i).pivot
    const end = new Vector3().fromArray(model.feet[i])
    const bend = new Vector3().fromArray(j.knee), joint = new Vector3().fromArray(j.ankle)
    const upper = bend.distanceTo(hip), lower = bend.distanceTo(joint)
    axis.subVectors(joint,hip).normalize()
    const preferred = bend.clone().sub(hip).projectOnPlane(axis)
    if (preferred.lengthSq()<1e-14) preferred.set(0,1,Math.sign(hip.z)*0.4)
    return {hip,bend,joint,end,upper,lower,preferred:preferred.normalize(),
      offset:joint.clone().sub(end),tarsus:joint.distanceTo(end),radius:j.radius,girth:j.girth}
  })
  function segment(mesh,basis,a,b,r) {
    dir.subVectors(b,a)
    // Build an orthogonal cross-section without a quaternion or per-leg
    // allocation. The longitudinal column already carries the segment length.
    if (Math.abs(dir.y)>Math.abs(dir.z)) right.set(dir.y,-dir.x,0)
    else right.set(dir.z,0,-dir.x)
    right.setLength(r)
    normal.crossVectors(right,dir).setLength(r)
    matrix.makeBasis(right,dir,normal).setPosition(a).premultiply(basis)
    mesh.setMatrixAt(mesh.count++,matrix)
  }
  return function write(part,body,feet,basis) {
    for (let i=0;i<legs.length;i++) {
      const {hip,bend,joint,end,upper,lower,preferred,offset,tarsus,radius,girth}=legs[i]
      if (feet) {
        const f=feet[i]
        delta.subVectors(f.position,body.position)
        toe.set(delta.dot(body.forward),delta.dot(body.up),delta.dot(body.across))
        normal.set(f.up.dot(body.forward),f.up.dot(body.up),f.up.dot(body.across))
        ankle.copy(toe).add(offset).addScaledVector(normal,offset.y).addScaledVector(yAxis,-offset.y)
        const reach=(upper+lower)*0.997
        if (ankle.distanceToSquared(hip)>reach*reach) {
          // Roll over the last foot joint first, without moving the toe.
          const gap=footAxis.subVectors(hip,toe).length()
          if (gap>1e-10) {
            footAxis.multiplyScalar(1/gap)
            const projection=Math.min(tarsus,(gap*gap+tarsus*tarsus-reach*reach)/(2*gap))
            pole.subVectors(ankle,toe).projectOnPlane(footAxis).normalize()
            ankle.copy(toe).addScaledVector(footAxis,projection)
              .addScaledVector(pole,Math.sqrt(Math.max(0,tarsus*tarsus-projection*projection)))
          }
        }
        const d=axis.subVectors(ankle,hip).length()
        if (!(d>1e-10)) throw new RangeError('Degenerate leg target')
        axis.multiplyScalar(1/d)
        // Preserve a small bend at the reach limit. Extension is confined
        // to the affected leg when terrain exceeds its natural envelope.
        const extension=Math.max(1,d/reach)
        const along=(d*d+(upper*upper-lower*lower)*extension*extension)/(2*d)
        const height=Math.sqrt(Math.max(0,upper*upper*extension*extension-along*along))
        pole.copy(preferred).projectOnPlane(axis).normalize()
        knee.copy(hip).addScaledVector(axis,along).addScaledVector(pole,height)
      } else {
        toe.copy(end)
        ankle.copy(joint)
        knee.copy(bend)
      }
      segment(part.mesh,basis,hip,knee,radius*girth)
      segment(part.mesh,basis,knee,ankle,radius*0.79)
      segment(part.mesh,basis,ankle,toe,radius*0.50)
    }
  }
}

return {makeLimbTransform,legGeometry,probeGeometry,legWriter,fieldLegWriter}
})();
// animaJS/src/group.js
const m_group=(()=>{
const {Color,DynamicDrawUsage,Group,InstancedMesh,Matrix4,Quaternion,Vector3}=three;
const {makeSkinGroup}=m_skin;
const {birdWings}=m_bird_wings;
const {waderSkin}=m_bird_strike;
const {clamp,makeFrame,orient,TAU}=m_frame;
const {flightTrace,wingMotion}=m_insect_flight_tracks;
const {fieldLegWriter,legGeometry,legWriter,makeLimbTransform,probeGeometry}=m_legs;

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1)

// Readable strokes at 30 Hz, with fore/hind phase lag in radians.
// These frequencies are visual time scales, not measurements of insects.
const strokes = {
  dragonfly: [7.85, 0.38, 1.68, 0.0],
  bumblebee: [9.7, 0.58, 0.21, 1.12],
  damselfly: [8.52, 0.49, 1.22, 0],
  caddisfly: [7.7, 0.54, 0.6, 0],
  hoverfly: [10.4, 0.42, 0, 0.12],
  'hawk-moth': [9.65, 0.59, 0.23, 0.28],
}
const defaultStroke = [8.4, 0.42, 0.34, 0.1]

function makeParts(root, lod, capacity, coarse) {
  const rows = [], owned = new Set(), membranes = new Map()
  function add(p, limit) {
    let material = p.mat
    // Keep host materials untouched. A transparent double-sided wing should
    // cost a single pass in WebGL just as in WebGPU.
    if (material.transparent && !material.forceSinglePass) {
      if (!membranes.has(material)) {
        const clone = material.clone()
        clone.forceSinglePass = true
        membranes.set(material, clone)
        owned.add(clone)
      }
      material = membranes.get(material)
    }
    const mesh = new InstancedMesh(p.geo, material, limit)
    mesh.name = lod.key + '/' + p.part + (coarse ? '/far' : '')
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.count = 0
    mesh.visible = false
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    root.add(mesh)
    const row = { ...p, mesh, coarse }
    rows.push(row)
    return row
  }
  for (const p of lod.parts) {
    if (lod.joints && p.limb != null) continue
    add(p, capacity*(p.copies??1))
  }
  if (!coarse && lod.anchors?.mouth && lod.anchors.proboscis && lod.anchors.landing) {
    const pivot=new Vector3().fromArray(lod.anchors.mouth)
    const geo=probeGeometry(pivot.y-lod.anchors.proboscis[1])
    owned.add(geo)
    add({geo,part:'probe',pivot,mat:rows.find(p=>p.part==='body').mat,
      triangles:geo.index.count/3},capacity)
  }
  if (lod.key === 'ground-beetle' || lod.joints) {
    const geo = legGeometry(coarse, lod.joints && new Color(lod.joints[0].color))
    owned.add(geo)
    add({ geo, part: 'articulated', mat: rows.find(p => p.part === 'body').mat,
      triangles: geo.index.count / 3, dynamicLegs: true }, 18 * capacity)
  }
  return { rows, owned }
}

function makeInsectGroup(parent, model, capacity, batchFar=false) {
  if (!parent?.isObject3D || !model?.parts || !Number.isSafeInteger(capacity) || capacity < 1) {
    throw new TypeError('Expected a parent, model and positive capacity')
  }
  if (model.anchors?.skin) return makeSkinGroup(parent,model,capacity,batchFar)
  const root = new Group()
  root.name = model.key
  root.visible = false
  const farOnly = model.lod === 1 && !model.distant
  const high = makeParts(root, model, capacity, farOnly)
  const low = model.distant ? makeParts(root, model.distant, capacity, true) : null
  const close = model.close ? makeParts(root,model.close,capacity,false) : null
  const parts = high.rows.concat(low?.rows ?? [], close?.rows ?? [])
  const wings = model.kind==='bird'&&!farOnly ? birdWings(root,model,capacity,high,close) : null
  let neck=null,neckFar=null
  const body = makeFrame(), inverse = new Matrix4(), basis = new Matrix4(), local = new Matrix4()
  const hinge = new Quaternion(), temp = new Quaternion(), size = new Vector3()
  const trace = flightTrace(model), foreWing = new Vector3(), hindWing = new Vector3()
  const writeLegs = model.joints ? fieldLegWriter(model) : model.key === 'ground-beetle' ? legWriter() : null
  const limb = !model.joints && model.feet?.length ? makeLimbTransform() : null
  const stats = { visible: 0, near: 0, close: 0, far: 0, culled: 0, triangles: 0, calls: 0 }
  const legacy = {}
  let view = null, disposed = false, open = false
  parent.add(root)

  function reset(nextView = null) {
    if (disposed) throw new Error('Disposed insect group')
    view = nextView
    stats.visible = stats.near = stats.close = stats.far = stats.culled = stats.triangles = stats.calls = 0
    root.visible = false
    root.updateWorldMatrix(true, false)
    if (!(root.matrixWorld.determinant() > 0)) throw new RangeError('Mirrored or singular parent')
    inverse.copy(root.matrixWorld).invert()
    for (const p of parts) p.mesh.count = 0
    wings?.reset()
    neck?.reset()
    neckFar?.reset()
    open = true
  }

  function place(pose, up, forward, seconds, phase = 0, flight = 1, stride = 0, bank = 0, pitch = 0, contact = null) {
    if (!open) throw new Error('Call reset() before place()')
    // Keep the positional form for existing hosts. The object form also
    // accepts six individual articulated contacts.
    if (pose?.isVector3) {
      legacy.position = pose
      legacy.up = up
      legacy.forward = forward
      legacy.seconds = seconds
      legacy.phase = phase
      legacy.flight = flight
      legacy.stride = stride
      legacy.bank = bank
      legacy.pitch = pitch
      legacy.contact = contact
      pose = legacy
    }
    if (!pose || pose.visible === false) return null
    if (view && !view.visible(pose.position, model.radius + (pose.contact?.length() ?? 0))) {
      stats.culled++
      return null
    }
    if (stats.visible >= capacity) throw new RangeError(model.key + ' capacity exceeded')
    const { position, feet } = pose
    const t = pose.seconds ?? 0, phi = pose.phase ?? 0, f = clamp(pose.flight ?? 1)
    if (!Number.isFinite(t + phi + f + position.lengthSq() + pose.forward.lengthSq() +
      pose.up.lengthSq() + (pose.pitch ?? 0) + (pose.bank ?? 0))) throw new RangeError('Invalid insect pose')
    if (feet && feet.length !== (model.key === 'ground-beetle' ? 6 : model.feet?.length)) throw new TypeError('Mismatched foot targets')
    orient(body, pose.up, pose.forward, pose.bank, pose.pitch)
    body.position.copy(position)
    if (pose.contact) {
      body.position.addScaledVector(body.forward, -pose.contact.x)
        .addScaledVector(body.up, -pose.contact.y).addScaledVector(body.across, -pose.contact.z)
    }
    basis.makeBasis(body.forward, body.up, body.across).setPosition(body.position).premultiply(inverse)
    if(pose.scale!=null||pose.aspect!=null) {
      const height=pose.scale??1,length=height*(pose.aspect??1)
      if(!(height>0&&length>0&&Number.isFinite(height+length))) throw new RangeError('Invalid animal scale')
      basis.scale(size.set(length,height,height))
    }
    const d2=view?view.eye.distanceToSquared(body.position):0
    const far = low && view && d2 > (view.nearSpans * model.span) ** 2
    const fine = close && !far && (!view||d2<(view.closeSpans*model.span)**2)
    const rows = far ? low.rows : fine ? close.rows : high.rows
    if(fine) stats.close++
    const blended = wings && !far && wings.place(pose)
    const bend = pose.neckSkin && (far
      ? (neckFar??=waderSkin(root,model.distant,capacity,low))
      : (neck??=waderSkin(root,model,capacity,high)))?.place(pose)
    const [hz, arc, delay, fold] = pose.stroke ?? strokes[model.key] ?? defaultStroke
    const clock = t * TAU * hz + phi
    if (trace && f) {
      wingMotion(foreWing, trace, clock, false)
      wingMotion(hindWing, trace, clock, true, delay)
    }
    for (const p of rows) {
      if (blended && p.wing) continue
      if (bend && p.part==='neck') continue
      const transform=pose.transforms?.[p.part]
      if (transform===null) continue
      if (transform!==undefined) {
        const many=Array.isArray(transform)
        const n=many?transform.length:1
        if (n>(p.copies??1)) throw new RangeError('Too many instances of '+p.part)
        for(let i=0;i<n;i++) {
          const matrix=many?transform[i]:transform
          if (!matrix?.isMatrix4 || !(matrix.determinant()>0)) throw new RangeError('Invalid transform for '+p.part)
          p.mesh.setMatrixAt(p.mesh.count++,local.multiplyMatrices(basis,matrix))
        }
        continue
      }
      if (p.dynamicLegs) {
        if (model.joints) writeLegs(p, body, feet, basis)
        else if (feet) writeLegs(p, body, feet, inverse)
        continue
      }
      if (feet && p.row !== undefined) continue
      if (p.limb != null && feet) {
        limb(local, body, p.pivot, model.feet[p.limb], feet[p.limb].position)
      } else if (p.part==='probe') {
        local.makeRotationZ(-1.18*(1-clamp(pose.probe??0))).setPosition(p.pivot)
      } else if (p.paddle) {
        local.makeRotationY(p.paddle * (0.25 * Math.sin(15 * t + phi) - 0.08)).setPosition(p.pivot)
      } else if (p.side) {
        const hind = p.role === 'hind', beat = clock - (hind ? delay : 0)
        const guide = trace && f ? (hind ? hindWing : foreWing) : null
        const rise = guide ? guide.x : Math.sin(beat)
        const stroke = pose.stroke
          ? (pose.wingAngle ?? 0) + f * arc * rise
          : f * (0.13 + arc * rise) + (1 - f) * (fold ? 0.18 : -0.055)
        const closed = model.key === 'damselfly' || model.key === 'caddisfly'
        const sweep = f * ((guide ? guide.y : 0.073 * Math.cos(beat)) - (hind ? 0.06 : 0))
          - (1 - f) * fold
        hinge.setFromAxisAngle(X, -p.side * stroke)
        if (pose.stroke) {
          hinge.multiply(temp.setFromAxisAngle(Y, p.side * ((pose.wingSweep ?? 0) + sweep)))
          if (pose.wingRoll) hinge.multiply(temp.setFromAxisAngle(X, -p.side * pose.wingRoll))
        } else if (closed) {
          const opening = (model.key === 'damselfly' ? 1.53 : 1.38) - (p.role === 'hind' ? 0.16 : 0)
          const roll = model.key === 'caddisfly' ? 0.44 + f * 1.04 : f * 1.5
          hinge.multiply(temp.setFromAxisAngle(Y, p.side * (sweep + opening * f)))
            .multiply(temp.setFromAxisAngle(X, -p.side * roll))
        } else {
          const spread = model.key === 'hawk-moth' ? (p.role === 'hind' ? 0.18 : 0.56) * f : 0
          hinge.multiply(temp.setFromAxisAngle(Y, p.side * (sweep + spread)))
        }
        const twist = guide ? guide.z : (pose.stroke ? 0.09 : 0.17) * Math.cos(beat)
        hinge.multiply(temp.setFromAxisAngle(Z, f * twist))
        local.makeRotationFromQuaternion(hinge).setPosition(p.pivot)
      } else {
        local.makeTranslation(p.pivot.x, p.pivot.y, p.pivot.z)
        if (p.part === 'lantern' && pose.glow != null) {
          const pulse = 0.12 + 0.88 * pose.glow
          local.makeScale(pulse, pulse, pulse).setPosition(p.pivot)
        }
        if (p.row !== undefined && pose.stride) {
          const swim = model.key === 'whirligig-beetle'
          // Whirligig pairs row together. Walkers alternate the tripods.
          const a = t * (swim ? 34 : 16) + phi + (swim ? 0 : Math.PI * p.row)
          local.elements[12] += pose.stride * Math.cos(a)
          if (!swim) local.elements[13] += pose.stride * Math.max(0, Math.sin(a)) * 0.63
        }
      }
      p.mesh.setMatrixAt(p.mesh.count++, local.premultiply(basis))
    }
    stats.visible++
    if (far || farOnly) stats.far++
    else stats.near++
    return body.position
  }

  function finish() {
    if (!open) throw new Error('Call reset() before finish()')
    open = false
    for (const { mesh, triangles } of parts) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16)
      mesh.instanceMatrix.needsUpdate = true
      stats.calls++
      stats.triangles += triangles * mesh.count
    }
    wings?.finish(stats)
    neck?.finish(stats)
    neckFar?.finish(stats)
    root.visible = stats.visible > 0
    return stats
  }

  function dispose() {
    if (disposed) return
    disposed = true
    open = false
    root.removeFromParent()
    wings?.dispose()
    neck?.dispose()
    neckFar?.dispose()
    for (const p of parts) p.mesh.dispose()
    for (const lod of [high, low, close]) for (const resource of lod?.owned ?? []) resource.dispose()
    root.clear()
  }
  return { model, root, parts, stats, reset, place, finish, dispose }
}

return {makeInsectGroup}
})();
// animaJS/src/batching.js
const m_batching=(()=>{
const {Bone,BufferGeometry,DetachedBindMode,DynamicDrawUsage,Float32BufferAttribute,Matrix4,Skeleton,SkinnedMesh,Uint16BufferAttribute}=three;
const {makeInsectGroup}=m_group;

// Optional for mixed, low-density scenes. A joint is one rigid bone and
// every vertex has exactly one weight. Reuse the matrices the instanced
// path already wrote. No additional animation, draw for an empty joint,
// custom shaders or per-frame vertex transforms on the CPU.
const maxJoints=240, maxVertices=65534
function farBatch(group,rows) {
  let vertices=0,indices=0,slots=0
  for(const row of rows) {
    const {mesh,geo,triangles}=row, n=mesh.instanceMatrix.count
    const a=geo.attributes
    if(!a.normal||a.color.itemSize!==3||a.uv||geo.morphAttributes.position) return null
    vertices+=a.position.count*n
    indices+=triangles*3*n
    slots+=n
  }
  // Large colonies already amortize each draw over many animals. Limit
  // duplicate vertex storage and the size of the uniform bone buffer.
  if(rows.length<3||vertices>maxVertices||slots>maxJoints) return null
  const g=new BufferGeometry()
  const attrs=['position','normal','color']
  for(const key of attrs) g.setAttribute(key,new Float32BufferAttribute(new Float32Array(3*vertices),3))
  const joints=new Uint16BufferAttribute(new Uint16Array(vertices*4),4)
  const weights=new Float32BufferAttribute(new Float32Array(vertices*4),4)
  g.setAttribute('skinIndex',joints)
  g.setAttribute('skinWeight',weights)
  const source=new Uint16Array(indices)
  const index=new Uint16BufferAttribute(new Uint16Array(indices),1).setUsage(DynamicDrawUsage)
  g.setIndex(index)
  const bones=[],layout=[]
  let v=0,i=0
  for(const {mesh,geo,triangles} of rows) {
    const count=geo.attributes.position.count, size=triangles*3
    layout.push({mesh,start:i,size,offset:bones.length,last:0})
    for(let copy=0;copy<mesh.instanceMatrix.count;copy++) {
      for(const key of attrs) {
        const input=geo.attributes[key],output=g.attributes[key]
        for(let j=0;j<count;j++) output.copyAt(v+j,input,j)
      }
      for(let j=0;j<count;j++) {
        joints.setX(v+j,bones.length)
        weights.setX(v+j,1)
      }
      for(let j=0;j<size;j++) source[i++]=v+(geo.index?geo.index.getX(j):j)
      bones.push(new Bone())
      v+=count
    }
  }
  const skeleton=new Skeleton(bones)
  const skin=new SkinnedMesh(g,rows[0].mesh.material)
  skin.name=group.model.key+'/far'
  skin.bindMode=DetachedBindMode
  skin.bind(skeleton,new Matrix4())
  skin.visible=skin.frustumCulled=false
  skin.receiveShadow=true
  group.root.add(skin)
  function submit(stats) {
    let calls=0,changed=false
    for(const entry of layout) {
      const {mesh,offset}=entry
      if(entry.last!==mesh.count) changed=true
      if(!mesh.count) continue
      calls++
      mesh.visible=false
      for(let j=0;j<mesh.count;j++) mesh.getMatrixAt(j,bones[offset+j].matrixWorld)
    }
    skin.visible=calls>0
    if(!calls) return
    // A second camera can submit a different set of slots in the same
    // display frame. The renderer's once-per-frame update is insufficient.
    skeleton.update()
    stats.calls-=calls-1
    // Only upload an index buffer when the set of occupied slots changes.
    if(!changed) return
    let used=0
    for(const entry of layout) {
      const {mesh,start,size}=entry
      entry.last=mesh.count
      if(!mesh.count) continue
      const length=mesh.count*size
      index.array.set(source.subarray(start,start+length),used)
      used+=length
    }
    g.setDrawRange(0,used)
    index.clearUpdateRanges()
    index.addUpdateRange(0,used)
    index.needsUpdate=true
  }
  return {submit,dispose(){skin.removeFromParent();g.dispose();skeleton.dispose()}}
}

function makeAnimalGroup(parent,model,capacity,{batchFar=false}={}) {
  const group=makeInsectGroup(parent,model,capacity,batchFar)
  if(model.anchors?.skin||!batchFar||(!model.distant&&model.lod!==1)) return group
  const materials=new Map()
  for(const row of group.parts) {
    const mat=row.mesh.material
    if(!row.coarse||mat.transparent||!mat.isMeshStandardMaterial||mat.map) continue
    // Skinning and instancing treat non-uniform normal transforms
    // differently. Keep the swan's display and webbed feet instanced.
    if((model.anchors.airHead&&(row.part==='neck'||row.part==='mantle'))||
      (model.anchors.webbed&&row.part==='feet')) continue
    if(!materials.has(mat)) materials.set(mat,[])
    materials.get(mat).push(row)
  }
  const batches=[]
  for(const rows of materials.values()) {
    // Two new segments per leg can push a modest flock past the 240-joint
    // palette. Keep the same vertex budget and use a second palette for the
    // legs only if the rest of the bird still fits in one.
    if(model.kind==='bird'&&rows.reduce((n,r)=>n+r.mesh.instanceMatrix.count,0)>maxJoints&&
      rows.reduce((n,r)=>n+r.geo.attributes.position.count*r.mesh.instanceMatrix.count,0)<=maxVertices) {
      const body=[],legs=[]
      for(const row of rows) {
        const leg=row.part==='feet'||row.part==='tibia'||row.part==='shank'
        if(leg)legs.push(row)
        else body.push(row)
      }
      const core=farBatch(group,body)
      if(!core)continue
      batches.push(core)
      const limbs=farBatch(group,legs)
      if(limbs)batches.push(limbs)
    }else{
      const batch=farBatch(group,rows)
      if(batch)batches.push(batch)
    }
  }
  if(!batches.length) return group
  const {finish,dispose}=group
  group.finish=()=>{
    const stats=finish()
    for(const b of batches) b.submit(stats)
    return stats
  }
  group.dispose=()=>{
    for(const b of batches) b.dispose()
    batches.length=0
    dispose()
  }
  return group
}

return {makeAnimalGroup}
})();
// animaJS/src/rodent-tracks.js
const m_rodent_tracks=(()=>{
const {readTrack}=m_stride_tracks;

// Bonnan et al., S1. Circular regression of 1,378 XROMM samples.
// Average trials for each animal before combining the three rats.
// In milliradians, shoulder roll and abduction relative to the cycle
// mean, shoulder retraction, elbow opening and loss of pronation.
const overground=[
  [   16,   21,-1325, 1577,    6], [   43,   27,-1184, 1529,    0],
  [   62,   24,-1015, 1465,    0], [   79,    0, -823, 1404,   -1],
  [   80,    2, -638, 1363,   -1], [   62,   34, -495, 1364,    0],
  [   64,   43, -373, 1378,    0], [   54,   31, -267, 1409,    0],
  [   26,   31, -175, 1467,    0], [  -37,   12,  -96, 1538,   23],
  [   -4,   24,  -69, 1675,   -1], [   -9,   15,  -32, 1778,   -4],
  [  -15,   15,   25, 1866,   -3], [  -11,  -11,  116, 1787,   40],
  [  -13,  -61,  175, 1370,  159], [  -37,  -64,    0, 1005,  214],
  [ -117,  -55, -390,  892,  220], [ -106,  -68, -761, 1006,  161],
  [  -76,  -25,-1108, 1216,   85], [  -59,    9,-1302, 1440,   28]
]
function ratArm(part,lane){
  return .001*readTrack(overground,part,lane,true)
}

// Mendes et al. Video S6. Five overground strides aligned to LF.
// Snout displacement in body lengths and yaw at the head, rump and tail.
// The rump yaw uses the two caudal marks in the body-locked view.
const walk=[
  [    0,   -1,    4,  -33,   48], [    3,   -3,   -2,  -49,    3],
  [   11,   -6,  -15,  -46,  -45], [   12,   -5,  -28,  -27,  -72],
  [   16,    0,  -32,  -10,  -79], [   13,    3,  -28,    7, -112],
  [    8,    2,  -20,   25,  -99], [    3,    1,   -9,   44,  -86],
  [   -1,   -2,    0,   50,  -70], [   -5,   -4,    7,   19,  -12],
  [   -8,   -2,   14,  -17,   15], [  -10,    2,   19,   15,   72],
  [  -11,    4,   23,   42,  101], [   -9,    5,   21,   43,  117],
  [   -9,    4,   22,   28,  111], [   -4,    1,   14,   -3,   84]
]
function mouseTread(q,lane){
  return .001*readTrack(walk,q,lane,true)
}

// Lemieux et al. Video 4. Eight bounds from the treadmill side view.
// Relative length, pitch, centre rise, dorsal arch and nose height.
// Distances use projected body length, angles are in milliradians.
const bound=[
  [   11,  -51,    5,   -4,    8], [   -7,  -85,   -1,   -2,   12],
  [  -42,  -77,   -3,    4,   20], [  -52,  -61,   -5,    8,   20],
  [  -54,  -41,   -6,   11,   14], [  -48,  -22,   -8,   10,    8],
  [  -41,   -6,   -7,    9,    6], [  -33,   10,   -7,    4,    0],
  [  -23,   29,   -7,    5,   -3], [  -19,   52,   -4,    4,   -6],
  [   -7,   69,   -3,    4,  -10], [    9,   72,   -3,    0,  -10],
  [   20,   68,    0,    0,  -10], [   32,   59,    1,   -1,  -11],
  [   42,   44,    4,   -3,  -12], [   44,   23,    4,   -7,  -13],
  [   58,    6,    8,   -9,  -11], [   64,   -9,    9,  -10,   -6],
  [   70,  -22,    8,  -10,    1], [   45,  -37,    5,   -6,    5]
]
function mouseBound(q,lane){
  return .001*readTrack(bound,q,lane,true)
}

return {ratArm,mouseTread,mouseBound}
})();
// animaJS/src/burrow-tracks.js
const m_burrow_tracks=(()=>{
// Compact fits from the source windows and confidence limits in
// docs/MOTION.md. Angles are retargeted in the plane of the rig.
const RAD=Math.PI/180
const mole={
  frequencyHz:1.91,period:1/1.91,powerSeconds:.36,recoverySeconds:.18,
  powerFraction:.36/(.36+.18),recoveryFraction:.18/(.36+.18),
  retractionMetres:.0322,protractionMetres:.0402,
}
const clips=Object.freeze({
  'common-shrew':{
    duration:8,bodyGain:.25,headGain:.35,
    body:[-40,-44.5,-44.5,-44.5,-21.7,-7.6,-19.8,-5.7,2.9,1.2,-3.2,.1,1.4,-7.8,-1.7,-1.7],
    head:[-21.1,-28.6,-5.7,23.9,-16.4,-32.1,-33.1,-25.7,25.4,28.5,32.4,32.4,29.1,-13,-33.1,-33.1],
  },
  'common-vole':{
    duration:20,bodyGain:.55,headGain:.35,pawForward:.224,pawNormal:-.009,pawGain:.55,
    body:[20.8,20,19.6,25.2,22.6,25.9,26.2,22.4,22.1,22.9,20.7,26,26,26.1,26.7,26.7],
    head:[54.1,52,55.9,36.1,61.1,37.5,35.9,62.8,62.8,55.5,54.2,46.7,52.8,45,35.9,35.9],
  },
  'wood-mouse':{
    duration:13,bodyGain:.45,headGain:.35,pawForward:.688,pawNormal:.419,pawGain:.35,
    body:[-9.1,-3.8,-13.9,-24.5,-2.7,-17.9,-2.8,.4,-2.4,-9.5,-21.4,-12.1,-7.7,-16.2,-9.3,-27.8],
    head:[-30.5,-30.5,-30.5,16.5,25.7,3.4,22.1,27.4,22.9,23.9,27.7,22.4,22.8,17.9,25.8,21],
  },
  'edible-dormouse':{
    duration:16,bodyGain:.18,headGain:.12,bodyRelative:true,climb:true,
    body:[71.1,68.6,68.1,51.8,52.1,35.8,35.3,71.1,43,67,71.1,68.9,-29,4.8,-10,-29],
    head:[-43.4,5,-11.4,-43.4,-40.4,-43.4,9.7,-5.7,2.7,69.3,36.6,-33.2,47.7,67.4,67.1,20.1],
  },
  'european-hamster':{
    duration:9,bodyGain:.35,headGain:.35,pawForward:.28,pawNormal:.52,pawGain:.28,
    body:[-14.5,-15.2,-18,-19.6,-15.1,-8.2,-9.4,-18.9,-21.2,-12.6,-8.2,-10.2,-10,-20.8,-25.8,-19.5],
    head:[51.3,51.9,41.4,50.3,53.7,73.2,67.2,56.8,69.7,71.3,68.3,69.6,67.9,50.9,55.6,66.2],
  },
  'european-ground-squirrel':{
    duration:6,bodyGain:0,headGain:0,pawForward:null,pawSpread:.34,pawGain:.55,upright:true,
    body:Array(16).fill(68.5),
    head:Array(16).fill(3.3),
  },
  'alpine-marmot':{
    duration:5.7,bodyGain:.55,headGain:.5,pawForward:.31,pawNormal:-.27,pawGain:.6,upright:true,
    body:[56.8,56.8,48.9,41.5,42.5,43.9,42.8,37.7,35.6,36.4,42.3,42.7,44.5,47.8,50,47.4],
    head:[-20,-20.4,-24.8,-24.3,-13,-12.6,-13.5,-10.4,-9.3,-10.1,-11,-10.6,-2,1.9,1.5,1.9],
  },
})
const mean=values=>values.reduce((sum,value)=>sum+value,0)/values.length
const interpolate=(values,u)=>{
  const at=Math.min(values.length-1,Math.max(0,u*(values.length-1)))
  const i=Math.floor(at),j=Math.min(values.length-1,i+1),f=at-i
  return values[i]+(values[j]-values[i])*f
}
for(const clip of Object.values(clips)){
  clip.bodyMean=mean(clip.body)
  clip.headMean=mean(clip.head)
}
const fitAngle=(values,centre,gain,u)=>centre+(interpolate(values,u)-centre)*gain
const positive=time=>((time%1)+1)%1
const ease=value=>value*value*(3-2*value)

// The compacting stroke is an Eastern-mole XROMM proxy for European moles:
// Table 1 gives 0.36 s retraction, 0.18 s protraction and 1.91 Hz overall.
function sampleBurrowTrack(key,action,seconds=0,phase=0,out={}){
  if(!Number.isFinite(seconds)||!Number.isFinite(phase))throw new TypeError('Expected finite burrow-track time and phase')
  if(key==='european-mole'&&action==='dig'){
    const cycle=positive(seconds/mole.period+phase/(Math.PI*2))
    const active=cycle<mole.powerFraction
    const power=active?cycle/mole.powerFraction:1
    const recovery=active?0:(cycle-mole.powerFraction)/mole.recoveryFraction
    const retraction=ease(power),protraction=ease(recovery)
    const unclosed=active?
      -mole.retractionMetres*retraction:
      -mole.retractionMetres+mole.protractionMetres*protraction
    // Close the cycle while retaining the measured unequal stroke distances.
    const residual=mole.protractionMetres-mole.retractionMetres
    const strokeMetres=unclosed-residual*cycle
    const peak=mole.retractionMetres+residual*mole.powerFraction
    const paw=-strokeMetres/peak
    out.period=mole.period
    out.frequencyHz=mole.frequencyHz
    out.powerSeconds=mole.powerSeconds
    out.recoverySeconds=mole.recoverySeconds
    out.powerFraction=mole.powerFraction
    out.recoveryFraction=mole.recoveryFraction
    out.retractionMetres=mole.retractionMetres
    out.protractionMetres=mole.protractionMetres
    out.phase=cycle
    out.power=power
    out.recovery=recovery
    out.strokeMetres=strokeMetres
    out.paw=paw
    out.work=2*paw-1
    out.active=active
    return out
  }
  if(key==='edible-dormouse'?action!=='climb':action!=='forage')return null
  const fit=clips[key]
  if(!fit)return null
  const u=Math.min(1,Math.max(0,seconds/fit.duration))
  const entryTime=Math.min(1,Math.max(0,seconds/.32))
  const entry=entryTime*entryTime*(3-2*entryTime)
  const body=fitAngle(fit.body,fit.bodyMean,fit.bodyGain,u)
  out.duration=fit.duration
  out.entry=entry
  out.bodyPitch=(fit.bodyRelative?body-fit.bodyMean:body)*RAD*entry
  // Image positive-normal motion points down. Invert it for Y-up.
  out.headPitch=-fitAngle(fit.head,fit.headMean,fit.headGain,u)*RAD*entry
  out.upright=fit.upright?out.bodyPitch:0
  out.pawForward=fit.pawForward==null?null:fit.pawForward*fit.pawGain*entry
  out.pawNormal=fit.pawNormal==null?null:fit.pawNormal*fit.pawGain*entry
  out.pawSpread=fit.pawSpread==null?null:fit.pawSpread*fit.pawGain*entry
  return out
}

const burrowTrackInfo=Object.freeze({
  mole:Object.freeze({...mole}),
  small:Object.freeze({shrewSeconds:8,voleSeconds:20,woodMouseSeconds:13,hamsterSeconds:9,dormouseClimbSeconds:16}),
  bank:Object.freeze({marmotSeconds:5.7,groundSquirrelSeconds:6}),
})

return {sampleBurrowTrack,burrowTrackInfo}
})();
// animaJS/src/mammals.js
const m_mammals=(()=>{
const {Matrix4,Vector3}=three;
const {clamp,makeFrame,makeSurface,mod,offset,smooth,TAU}=m_frame;
const {greater,solver}=m_joints;
const {footfall}=m_footfall;
const {readTrack}=m_stride_tracks;
const {smallMeasures}=m_wildlife_gaits;
const {mouseBound,mouseTread}=m_rodent_tracks;
const {sampleBurrowTrack}=m_burrow_tracks;

const {sin,cos,max,exp,round,sqrt,tanh}=Math
const vec=v=>new Vector3().fromArray(v)

// A compact, symmetric fit in millimetres. Phase zero is the forward
// extreme of the ankle, just before toe contact. Columns are ankle XYZ
// and knee XYZ relative to the pelvis (Z positive outwards). See
// docs/motion.md for the OIST baseline, exclusions and retargeting.
const mouse=[
  [8.36,.41,-1.07, 1.42,2.1,1.05],
  [5.48,-1.63,2.25, .48,.31,1.21],
  [-.57,-2.36,2.87, -.98,-1.96,.81],
  [-4.47,-1.07,1.64, -1.61,-2.01,.26],
  [-4.98,.12,-.36, -1.49,-.99,-.29],
  [-4.67,.76,-1.57, -1.07,-.57,-.81],
  [-4.09,1.11,-2.01, -.68,-.21,-1.12],
  [-2.46,1.17,-1.51, .53,-.01,-.87],
  [.94,.83,-1.29, 1.67,.97,-.53],
  [6.11,.54,-.74, 2.01,2.22,.47]
]

// Ball and hock angles fitted together with the plantar contact fixed.
// Adjacent pairs are the walking and scurrying solutions in radians.
const rockerFit=[
  [.147,.628,.083,.623],
  [.043,.715,0,.781],
  [0,.769,0,.915],
  [0,.829,0,1.09],
  [0,.938,.051,1.275],
  [.015,1.091,.161,1.465],
  [.062,1.272,.305,1.674],
  [.134,1.477,.467,1.917],
  [.222,1.705,.658,2.195],
  [.329,1.952,.905,2.477],
  [.469,2.211,1.217,2.704],
  [.658,2.465,1.491,2.827],
  [.901,2.683,1.571,2.9],
  [1.186,2.825,1.508,2.93],
  [1.437,2.873,1.288,2.93],
  [1.399,2.913,.944,2.871],
  [1.115,2.913,.533,2.617],
  [.681,2.735,.177,2.191],
  [.241,2.326,0,1.724],
  [0,1.822,0,1.301],
  [0,1.361,.096,.944],
  [.085,.995,.195,.681],
  [.186,.733,.23,.54],
  [.217,.608,.184,.522]
]

const pivot=new Vector3(),swingMatrix=new Matrix4()
const transformed=new Vector3()
// The carrier may move and turn after the prey was sampled. Refresh
// the published toe positions from the final suspended skeleton.
function suspendedPaws(pose,model) {
  const scale=pose.scale??1,forward=scale*(pose.aspect??1)
  const {legs,toe}=model.anchors
  for(let i=0;i<4;i++){
    const p=pose.paws[i],joint=pose.skin[21+4*i]
    p.planted=p.toeDown=false
    p.up.copy(pose.up)
    const d=legs[i][3]
    transformed.set(d[0],model.foot,d[2]).applyMatrix4(joint)
    offset(p.position,pose,transformed.x*forward,transformed.y*scale,transformed.z*scale)
    transformed.fromArray(legs[i][4])
    if(toe!=null){transformed.x+=toe;transformed.y=model.foot}
    transformed.applyMatrix4(joint)
    offset(p.toe,pose,transformed.x*forward,transformed.y*scale,transformed.z*scale)
  }
  return pose
}
// Apply the same passive rotation to adjacent links, preserving their
// common joint when the grip on the scruff takes the animal's weight.
function suspendSmall(pose,model,amount,swing=0){
  const {skin}=pose,{legs,head,tail}=model.anchors
  for(let i=0;i<6;i++) {
    const j=i<4?18+4*i:i===4?4:10
    pivot.fromArray(i<4?legs[i][0]:i===4?head:tail).applyMatrix4(skin[j])
    const a=amount*(i<2?.236:i<4?-.318:i===4?-.189:.621)+.42*swing
    swingMatrix.makeRotationZ(a)
    const c=1-cos(a),s=sin(a)
    swingMatrix.setPosition(c*pivot.x+s*pivot.y,c*pivot.y-s*pivot.x,0)
    for(let k=j;k<(i<4?j+4:i===4?10:18);k++)skin[k].premultiply(swingMatrix)
  }
  return suspendedPaws(pose,model)
}

function makeMammal({model,ground=makeSurface(),path,activity='walk',phase=0}={}) {
  const key=model?.key,measures=smallMeasures[key],a=model?.anchors
  if(!measures||!Number.isFinite(phase)||typeof ground?.sample!=='function')
    throw new TypeError('Expected a supported mammal, finite phase and sampled ground')
  if(path!=null&&typeof path!=='function')throw new TypeError('Expected path(seconds, outVector2)')
  if(a?.skin!==34||a.legs?.length!==4)throw new TypeError('Expected an articulated small mammal pack')
  const mole=key==='european-mole',shrew=key==='common-shrew',dormouse=key==='edible-dormouse'
  const vole=key==='common-vole',specific=mole?.38:dormouse?.81:vole?.78:shrew?.89:1
  const mouseKey=key==='wood-mouse',grounded=vole||shrew||mole
  const hips=vec(a.hips),chest=vec(a.chest),neck=vec(a.neck),head=vec(a.head)
  const spine=hips.clone().lerp(chest,.5)
  const brush=a.brush.map(vec),ears=a.ears.map(vec),eyes=a.eyes.map(vec)
  const legs=a.legs.map(l=>l.map(vec)),nose=vec(a.nose)
  const skin=Array.from({length:34},()=>new Matrix4())
  const paws=legs.map(()=>({position:new Vector3(),toe:new Vector3(),up:new Vector3(),planted:true}))
  const pose=Object.assign(makeFrame(),{phase,skin,transforms:{body:new Matrix4()},paws,rise:0})
  const pathFeet=footfall(ground,path,phase)
  const {delta,shaft,hock,elbow,extend}=solver(skin)
  const inward=new Matrix4(),posture={},pawStroke={},bodyLength=chest.x-hips.x
  const muzzleLength=nose.distanceTo(head),muzzleTilt=Math.atan2(nose.y-head.y,nose.x-head.x)
  const A=new Vector3(),B=new Vector3(),C=new Vector3(),D=new Vector3()
  const q=new Vector3(),hip=new Vector3(),rib=new Vector3(),skull=new Vector3(),mark=new Vector3()
  const u=new Vector3(),size=new Vector3(),tip=new Vector3(),trail=makeFrame()
  const H=-model.foot,mm=.001*a.scale
  const [length,step,foreDuty,hindDuty,lag,dash]=measures

  return frame=>{
    const t=frame?.seconds
    if(!Number.isFinite(t))throw new TypeError('Expected finite elapsed seconds')
    const action=frame.state==='resting'||frame.action==='Resting'?'idle':frame.gait||activity||'walk'
    const run=action==='run',dig=mole&&action==='dig',alert=action==='alert',feed=action==='forage'
    const climbStrength=dormouse?clamp(frame.climbing??(frame.onTrunk?1:0)):0
    const sourceTrack=feed||dig?sampleBurrowTrack(key,action,frame.actionTime??t,phase,posture):
      climbStrength?sampleBurrowTrack(key,'climb',frame.actionTime??t,phase,posture):null
    const travel=run||action==='walk',dist=run?dash:length
    const base=mouseKey&&run?.101:step*(run?.648:1),duration=frame.strideSeconds??(path?base:16/round(16/base))
    const speed=travel?dist/duration:0,laps=max(1,round(speed*16/(TAU*(dormouse?.244:.159))))
    const pace=pathFeet.start(pose,frame,t,duration,travel?dist:0,travel?speed*16/(TAU*laps):1)
    const active=travel?clamp(frame.strideWeight??(path?smooth(.0002,.024,pace):1)):0
    const unit=mod(frame.stridePhase??t/duration+phase/TAU,1),beat=TAU*unit
    const stir=sin(t*(shrew?13.49:6.14)+phase),breath=sin((mole?5.53:9.51)*t+phase)
    const half=mouseKey&&run?active:0,wander=mouseKey&&!run?active:0
    const hop=run?(grounded?.008:half?.015:.039)*specific*H*active*(1-cos(beat*2)):0
    const sway=wander?-13.72*mouseTread(unit,3)*wander:active*specific*(half?.22:1)*sin(beat-.46)
    const wave=half?0:active*sin(beat*2-1.42)
    const work=dig&&sourceTrack?sourceTrack.work:0
    const sniff=(1-active)*(.56+.44*sin(3.21*t+phase))
    const lift=H*((mole?.007:shrew?-.076:vole?-.047:-.019)*active+.026*wave+.012*breath)+
      (half?bodyLength*mouseBound(unit,2)*half:0)
    pose.position.addScaledVector(pose.up,H+lift+hop)
    pose.rise=hop
    pose.seconds=t
    pose.state=dig?'digging':alert?'listening':feed?'foraging':!active?'resting':run?'scurrying':'walking'
    pose.action=dig?'Digging':alert?'Listening':feed?'Foraging':!active?'Resting':run?'Scurrying':'Walking'
    const foragePitch=feed?(sourceTrack?.bodyPitch??(mole||shrew?-.024:-.046)):0
    const climbPitch=climbStrength*(sourceTrack?.bodyPitch??0)
    // The projected back angle can include the slope of a leaf bank.
    // Preserve the dip without forcing the shoulder below its planted hand.
    const lean=foragePitch<0?.152*tanh(foragePitch/.152):foragePitch
    const pitch=(alert?.132:lean)+climbPitch+.017*wave+.012*work+
      (half?.79*mouseBound(unit,1)*half:0)
    hip.copy(hips);rib.copy(chest)
    hip.y+=H*(.047*wave-.037*sniff)
    rib.y+=H*(-.042*wave+.019*breath+.049*sniff-.063*work+(mole&&feed?.048:0))+sin(pitch)*bodyLength
    rib.x-=(1-cos(pitch))*bodyLength
    const flexion=half?.768*mouseBound(unit,0)*half:0
    rib.x+=bodyLength*flexion*.5
    hip.x-=bodyLength*flexion*.5
    hip.z=-H*.101*sway
    rib.z=H*.063*sway
    delta(0,hips,hip,.047*sway,-.068*sway,pitch*.453)
    q.copy(hip).lerp(rib,.5)
    if(half)q.y+=half*bodyLength*mouseBound(unit,3)
    delta(1,spine,q,0,-.044*sway,pitch,
      size.set(1+flexion,1+.019*breath,1+.022*breath))
    delta(2,chest,rib,-.038*sway,.069*sway,pitch)
    const listen=alert?.117:0,search=sin(t*3.48+phase)+.354*sin(t*5.36+.946)
    const turn=(.047+.116*sniff+listen)*search+.027*sway+
      (wander?mouseTread(unit,2)*wander:0)
    const sourceHeadWeight=feed?1:climbStrength
    let nod=pitch+listen-(sourceTrack?0:(shrew||mole?.041:.096))*feed+
      (sourceTrack?.headPitch??0)*sourceHeadWeight+.061*sniff+(shrew?.055:.032)*stir-.041*work
    skull.copy(head).applyMatrix4(skin[2])
    if(half)skull.y+=bodyLength*mouseBound(unit,4)*half
    if(wander){
      skull.x-=bodyLength*mouseTread(unit,1)*wander
      skull.z-=bodyLength*mouseTread(unit,0)*wander
    }
    skull.y+=H*(.021*sniff+.013*wave-(shrew||mole?.073:.109)*feed)
    if(feed){
      const c=cos(pose.heading),s=sin(pose.heading)
      const reach=muzzleLength*cos(nod+muzzleTilt)
      const x=skull.x+reach*cos(turn),z=skull.z-reach*sin(turn)
      ground.sample(pose.uv.x+c*x-s*z,pose.uv.y+s*x+c*z,t,trail)
      const floor=q.subVectors(trail.position,pose.position).dot(pose.up)+H*(shrew?.089:mole?.168:.142)
      const limit=Math.asin(clamp((floor-skull.y)/muzzleLength,-.98,.98))-muzzleTilt
      nod=greater(nod,limit,.09)
    }
    delta(3,neck,q.copy(neck).applyMatrix4(skin[2]),0,turn*.56,nod*.571)
    delta(4,head,skull,.034*stir,turn,nod)
    for(let i=0;i<2;i++){
      const twitch=exp(-((mod(t+phase+i*.113,2.84)-1.12)**2)*208)*sin(38.45*t)
      const blink=1-.961*exp(-((mod(t+phase+i*.003,3.719)-.647)**2)*1546)
      const side=i?1:-1
      delta(5+i,ears[i],ears[i],side*(.131*sniff+.184*twitch),side*(.284*twitch+.511*listen),.078*stir)
        .premultiply(skin[4])
      delta(7+i,eyes[i],eyes[i],0,0,0,size.set(1,blink,1)).premultiply(skin[4])
    }
    delta(9,nose,q.copy(nose).addScaledVector(size.set(.18,.244,.065),mm*sin(46.234*t)),0,0,.048*stir)
      .premultiply(skin[4])

    for(let i=0;i<4;i++){
      const front=i<2,side=i%2?1:-1,hand=front&&mole
      const [a,b,c,d,e]=legs[i],joint=18+4*i,paw=paws[i]
      // The half-bound staggers the hands and gathers the feet. The
      // measured shrew and vole trials always retain ground support.
      const duty=!run?(front?foreDuty:hindDuty):mouseKey?.38:grounded?
        (front?.478:.528):front?.389:.423
      const phaseOffset=run&&mouseKey?(front?(i?.223:0):.546):
        (side>0?.5:0)+(front?0:run?(grounded?.424:.477):lag)
      const b0=mod(unit-phaseOffset,1)
      const markerPhase=mod(b0+.026,1)
      const air=clamp((b0-duty)/(1-duty)),arc=sin(air*Math.PI)**2
      const digging=hand&&dig
      const stroke=digging?sampleBurrowTrack(key,'dig',frame.actionTime??t,
        phase+(side>0?Math.PI:0),pawStroke):null
      const pull=stroke?.paw??0
      const height=active*arc*(run?(mouseKey?8.23:grounded?4.07:5.76):hand?2.75:front?3.57:4.28)*mm+pull*mm*7
      const toeOut=side*mm*((front?.922:1.886)*arc*active+8.78*pull)
      let reach=e.x+mm*(digging?6.43-12.86*pull:front?.806:-.46)
      const gather=feed&&front&&vole?clamp(sourceTrack.entry*(1.1-.04*i)):0
      if(feed&&front&&!vole&&sourceTrack?.pawForward!=null){
        A.copy(a).applyMatrix4(skin[2])
        reach+=(A.x+sourceTrack.pawForward*bodyLength-reach)*sourceTrack.entry
      }
      const station=front?reach-active*H*(hand?.018:.063):reach+active*(a.x+(run?2.437:1.55)*mm-reach)
      const shift=!front&&run?-.052*arc:0
      pathFeet.place(paw,station,e.z,b0,duty,height,active,toeOut,smooth(duty,1,b0)+shift)
      const rocker=smooth(duty*.486,duty+.037,b0)*(1-smooth(.05,.81,air))
      const turn=run?.423:.559
      const clock=b0<duty?turn*b0/duty:turn+(1-turn)*air
      const roll=-active*(front?(hand?.293:.586)*(rocker+.289*arc):max(0,readTrack(rockerFit,clock,run?2:0,true)))-.277*pull+.586*gather
      pathFeet.roll(skin[joint+3],e,roll)
      D.copy(d).applyMatrix4(skin[joint+3])
      if(gather){
        // The feeding vole sits low. Keep the forefeet together under
        // the snout instead of stretching both forearms to the ground.
        const arc=4*gather*(1-gather)
        A.copy(a).applyMatrix4(skin[2])
        mark.copy(nose).applyMatrix4(skin[4])
        mark.x-=bodyLength*.043
        mark.y-=bodyLength*.083
        mark.z+=side*bodyLength*.113
        mark.x+=.125*(A.x+bodyLength*sourceTrack.pawForward-mark.x)
        mark.y+=.07*(A.y-bodyLength*sourceTrack.pawNormal-mark.y)
        skin[joint+3].multiply(inward.makeRotationY(side*gather*.847))
        q.copy(d).applyMatrix4(skin[joint+3]).sub(D)
        skin[joint+3].setPosition(u.setFromMatrixPosition(skin[joint+3]).sub(q))
        q.copy(e).applyMatrix4(skin[joint+3])
        mark.sub(q).multiplyScalar(gather)
        mark.x+=bodyLength*.059*arc
        mark.y+=bodyLength*.061*arc
        D.add(mark)
        q.setFromMatrixPosition(skin[joint+3]).add(mark)
        skin[joint+3].setPosition(q)
        q.copy(e).applyMatrix4(skin[joint+3])
        offset(paw.toe,pose,q.x,q.y,q.z)
        paw.toeDown=false
        paw.up.lerp(pose.up,gather).normalize()
      }
      q.set(d.x,model.foot,d.z).applyMatrix4(skin[joint+3])
      offset(paw.position,pose,q.x,q.y,q.z)
      paw.planted=paw.toeDown&&Math.abs(roll)<1e-7&&!digging
      const shoulder=front?skin[2]:skin[0]
      A.copy(a).applyMatrix4(shoulder)
      A.x+=active*mm*(front?3.6:1.24)*cos(TAU*(b0+.019))
      if(!front&&!mole)A.x+=active*H*.062*cos(TAU*b0)
      A.z+=side*pull*mm*2.7
      // Target the measured ankle in the moving pelvis, then constrain
      // its reach against the planted metatarsal. This keeps the toes
      // stationary without forcing the hock to translate with them.
      const power=active*mm*specific*(run?1.26:1)
      C.copy(c).applyMatrix4(shoulder)
      if(front){
        C.x+=power*6.79*cos(TAU*(b0+.033))
        C.y+=power*(3.46*arc-.86*sin(TAU*b0))
        C.z+=side*power*(.77+1.079*arc)
      } else {
        C.x+=power*readTrack(mouse,markerPhase,0,true)
        C.y+=power*readTrack(mouse,markerPhase,1,true)
        C.z+=side*power*readTrack(mouse,markerPhase,2,true)
      }
      const span=c.distanceTo(d)
      u.subVectors(C,D)
      // A soft reach limit preserves a continuous ankle velocity through
      // vertical, even on a short stride or a raised toe at push-off.
      const bend=u.y/span-(hand?.093:.378)
      u.y=span*((hand?.093:.378)+.5*(bend+sqrt(bend*bend+.137)))
      if(!front&&active){
        const angle=readTrack(rockerFit,clock,run?3:1,true)
        const z=clamp(u.z,-.46*span,.46*span)
        const flat=sqrt(span*span-z*z)
        u.set(-cos(angle)*flat,sin(angle)*flat,z)
        u.add(D).lerp(C,.352)
        C.lerp(u,active)
        C.y+=.422*power*readTrack(mouse,markerPhase,1,true)
      } else C.copy(D).addScaledVector(u.normalize(),span)
      mark.copy(b).applyMatrix4(shoulder)
      if(!front){
        mark.x+=power*readTrack(mouse,markerPhase,3,true)
        mark.y+=power*readTrack(mouse,markerPhase,4,true)
        mark.z+=side*power*readTrack(mouse,markerPhase,5,true)
      } else {
        mark.x+=power*3.1*cos(TAU*(b0+.16))
        mark.y+=power*2.54*arc
      }
      if(front){
        u.subVectors(C,D).setLength(span)
        if(gather)u.lerp(q.set(-.756,.315,side*.557).multiplyScalar(span),gather).setLength(span)
        C.copy(D).add(u)
        extend(A,C,D,a.distanceTo(b)+b.distanceTo(c),span)
        elbow(a,b,c,A,C,B,true,side,.69,false,true,gather,mark,.49*active)
      }else{
        const aim=Math.atan2(C.x-D.x,Math.max(span*.068,C.y-D.y))
        if(wander){
          // The tracked ankle moves across the pelvis. A planar hock
          // discards that axis and puts too much lift in the swing.
          // Keep the 3D rocker target, with the toe as the fixed pivot.
          u.copy(C)
          u.z=c.z+hip.z-hips.z+side*power*readTrack(mouse,markerPhase,2,true)
          u.sub(D).setLength(span)
        }
        if(wander<1)hock(a,b,c,d,A,C,D,aim,active*.34)
        if(wander){
          C.lerp(u.add(D),wander).sub(D).setLength(span).add(D)
          extend(A,C,D,a.distanceTo(b)+b.distanceTo(c),span)
        }
        elbow(a,b,c,A,C,B,false,side,.41,false,true,0,mark,.73)
      }
      shaft(joint,a,b,A,B)
      shaft(joint+1,b,c,B,C)
      shaft(joint+2,c,d,C,D)
    }
    // A slight phase delay down the vertebrae lets the tip trail a
    // change of pace. Only a low, unplumed tail needs surface samples.
    tip.copy(brush[0]).applyMatrix4(skin[0])
    for(let i=0;i<8;i++){
      const f=(i+1)/8,p=brush[i],end=brush[i+1]
      q.subVectors(end,p)
      const bend=(wander?mouseTread(mod(unit-.16*f,1),4)*wander:.117*active*sin(beat-.52*i))+(.079+sniff*.127)*sin(t*3.11+phase-.42*i)
      u.set(cos(bend)*q.x-sin(bend)*q.z,q.y,cos(bend)*q.z+sin(bend)*q.x)
      u.y+=mm*f*(dormouse?1.831:.482)*sin(3.42*t-.614*i)
      u.add(tip)
      if(!dormouse&&!mole&&u.y<-.46*H){
        const c=cos(pose.heading),s=sin(pose.heading)
        ground.sample(pose.uv.x+c*u.x-s*u.z,pose.uv.y+s*u.x+c*u.z,t,trail)
        const floor=q.subVectors(trail.position,pose.position).dot(pose.up)+mm*(2.52-1.32*f)
        u.y=max(floor,u.y)
      }
      shaft(10+i,p,end,tip,u)
      tip.copy(u)
    }
    return pose
  }
}

return {suspendedPaws,suspendSmall,makeMammal}
})();
// animaJS/src/bird-hops.js
const m_bird_hops=(()=>{
// Two-footed travel, leg launches and trunk hitches of small birds.
// The world stores a few event times. Everything between them is evaluated
// analytically, so a draw at any rate sees the same take-off and landing.
const {animalSpecies}=m_animals;
const {clamp,smooth}=m_frame;

const hoppers=new Set(['robin','blackbird','blue-tit','great-tit','house-sparrow','tree-sparrow','wren',
  'goldfinch','yellowhammer','linnet','bullfinch','song-thrush','jay','black-redstart','nuthatch',
  'great-spotted-woodpecker','green-woodpecker','cuckoo'])
const climbers=new Set(['nuthatch','great-spotted-woodpecker','green-woodpecker'])
const G=9.81,cache=new Map()

// Magpies walk at foraging speed. Their out-of-phase hop starts above it.
// Swing time stays constant in the published trials, so speed changes the
// length of a hop and the pause between hops.
function birdGait(key,profile) {
  if(profile.attack!=='peck'||profile.aloft||profile.wades||profile.water||!profile.air||profile.clearance)return null
  if(cache.has(key))return cache.get(key)
  const {length,profile:shape,kind,habitat}=animalSpecies[key]
  let gait=null
  if(kind==='bird'&&habitat!=='swim'&&!['pigeon','dove','gamebird','poultry','pheasant'].includes(shape)) {
    const magpie=key==='magpie',leg=length*(magpie?.162:.19),scale=(leg/.0265)**.35
    gait=Object.freeze({hop:hoppers.has(key),run:magpie,climb:climbers.has(key),leg,
      swing:.067*scale,load:.09*scale,min:1.9*leg,max:5.5*leg,lead:magpie?.16:.03,
      // Zebra finch: leg extension takes 28.3 ms and ends at 1.74 m/s.
      extend:.0283*scale,brace:Math.ceil((.0283+.055)*scale*30)/30,
      hitch:.32*length,hitchTime:.1375*Math.sqrt(.32*length/.066),tail:key!=='nuthatch'})
  }
  cache.set(key,gait)
  return gait
}

/** Longest sustainable ground speed without leaving the reach of the leg. */
const hopSpeed=gait=>gait.max/(gait.swing+gait.load)

// Position along one hop. The body leans ahead of the planted toes before
// take-off and is still travelling when they touch down again.
function lead(hop,gait) {
  const k=gait.load/(3*(hop.land-hop.at)),d=Math.hypot(hop.tx-hop.x,hop.tz-hop.z)
  return d*k/(1+2*k)
}
function settle(x,lift,speed) {
  const y=(1-x)**3
  return y*(lift+(3*lift-speed)*x)
}
const flex=x=>16*x*x*(1-x)*(1-x)

/** Trunk station, height and attitude. `last` is the preceding landing. */
function sampleHop(out,hop,last,gait,now) {
  const {leg,load}=gait
  out.rise=out.pitch=0
  out.x=out.z=0
  const stretch=.06*leg
  function side(h,x,s) {
    const T=h.land-h.at,d=Math.hypot(h.tx-h.x,h.tz-h.z)||1,k=s*lead(h,gait)*(1-x)**3/d
    out.x+=k*(h.tx-h.x);out.z+=k*(h.tz-h.z)
    out.rise+=settle(x,stretch,G*T*.5*load)-.13*leg*flex(x)
    out.pitch+=s*.1*(1-x)**2*(1+2*x)
  }
  if(hop&&now>=hop.at&&now<hop.land) {
    const T=hop.land-hop.at,s=(now-hop.at)/T,d=Math.hypot(hop.tx-hop.x,hop.tz-hop.z)||1
    const u=(lead(hop,gait)*(1-2*s)+d*s)/d,turn=smooth(0,1,s)
    out.x=hop.x+u*(hop.tx-hop.x);out.z=hop.z+u*(hop.tz-hop.z)
    out.heading=hop.h+turn*hop.turn
    out.rise=stretch+G*.5*T*T*s*(1-s)
    out.pitch=.1*(1-2*s)
    return out
  }
  const before=hop&&now>=hop.land?hop:last
  const next=hop&&now<hop.at?hop:null
  if(before&&now<before.land+load)side(before,clamp((now-before.land)/load),-1)
  if(next&&now>next.at-load)side(next,clamp((next.at-now)/load),1)
  const at=next??before
  out.x+=next?next.x:before?.tx??0
  out.z+=next?next.z:before?.tz??0
  out.heading=next?next.h:before?before.h+before.turn:0
  return out
}

/** Foot cycle: `u` below zero loads the old print, above one the new one. */
function hopFoot(out,hop,gait,now,side) {
  const T=hop.land-hop.at,shift=(side?1:-1)*gait.lead*T
  const u=(now-hop.at-shift)/T
  out.swing=clamp(u)
  // The hallux leaves before the third digit and is the first to land.
  const push=smooth(-.55*gait.load/T,0,u)
  const land=1-smooth(1,1+.2*gait.load/T,u)
  out.roll=u<0?-.72*push:u<1?-.72+1.02*smooth(0,1,u):.3*land
  out.lift=.27*gait.leg*Math.sin(Math.PI*out.swing)
  return out
}

// Mean trunk hitch: rise, approach to the bark and pitch, relative to
// the hitch length. The small net drift is removed to close the cycle.
const climbRise=[0,.015,.059,.168,.376,.624,.812,.931,.975,.995,1]
const climbLean=[0,.0144,.0218,.0312,.0376,.032,.0304,.0218,.0142,.0056,0]
const climbPitch=[0,1.18,4.26,10.14,14.12,14.9,12.88,8.46,4.34,1.32,0]
function curve(row,u) {
  const x=clamp(u)*10,i=Math.min(9,Math.floor(x)),t=x-i
  const a=row[Math.max(0,i-1)],b=row[i],c=row[i+1],d=row[Math.min(10,i+2)]
  return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
}
const hitchRise=u=>curve(climbRise,u)
function sampleHitch(out,u) {
  out.rise=curve(climbRise,u)
  out.lean=curve(climbLean,u)
  out.pitch=curve(climbPitch,u)*Math.PI/180
  // Mean trials: feet free from .52 to .81. The tail lets go earlier.
  out.air=clamp((u-.52)/.29)
  out.tail=u<.5?1-smooth(.2,.36,u):smooth(.68,.81,u)
  return out
}

/** Height of the hips above a standing pose while the legs launch the body. */
function launchLift(leg,gait,left,speed) {
  const dip=-.36*leg,start=dip*smooth(gait.brace,gait.extend,left)
  if(left>gait.extend)return start
  const t=1-left/gait.extend
  return dip+.5*speed*gait.extend*t*t
}

return {birdGait,hopSpeed,settle,flex,sampleHop,hopFoot,hitchRise,sampleHitch,launchLift}
})();
// animaJS/src/bird-contacts.js
const m_bird_contacts=(()=>{
// Prints of small birds on ground, twig and trunk. The feet are solved in
// the world, then expressed in the moving body. The body never carries a
// loaded foot along.
const {Matrix4,Quaternion,Vector3}=three;
const {clamp,makeFrame,orient,smooth}=m_frame;
const {hopFoot,launchLift,sampleHitch,sampleHop,settle,flex}=m_bird_hops;

const {cos,sin,hypot,max,min}=Math

function makeBirdContacts({model,gait,sample,bark}) {
  const {feet:[x0,y0],width:[az],digit:[toe],ball:[,ball]}=model.anchors
  const leg=-ball,sole=y0-model.foot,heel=.61*toe
  const part=id=>model.parts.find(p=>p.part===id)
  const tail=part('tail'),tip=new Vector3(),edge=tail.geo.attributes.position
  for(let i=0;i<edge.count;i++)if(edge.getX(i)<tip.x)tip.fromBufferAttribute(edge,i)
  const tailLength=-tip.x,socket=tail.pivot
  // Standing distance from the bark, tilt and tail prop at the grip.
  const tilt=gait.tail?.07:-.03,prop=gait.tail?.5:0
  const stand=gait.tail?tailLength*sin(prop)-socket.y*cos(tilt)-socket.x*sin(tilt):-.88*model.foot
  const brace=socket.x*cos(tilt)-socket.y*sin(tilt)-tailLength*cos(prop)
  const reach=.31*gait.hitch
  const body={x:0,z:0,rise:0,pitch:0,heading:0},step={},climb={}
  const F=makeFrame(),frame=makeFrame(),place={x:0,z:0,y:0}
  const A=new Matrix4(),B=new Matrix4(),W=new Matrix4(),inverse=new Matrix4(),turn=new Matrix4()
  const p=new Vector3(),q=new Vector3(),v=new Vector3(),one=new Vector3(1,1,1)
  const a=new Quaternion(),b=new Quaternion(),c=new Quaternion(),scale=new Vector3()
  const held=[new Matrix4(),new Matrix4()],shift=[new Vector3(),new Vector3()],before=[new Vector3(),new Vector3()]
  let heldAt=-Infinity,walked=null,last=-Infinity,shiftAt=-Infinity

  // Roll around the long toe while pushing off and around the hallux at
  // touchdown. Neither contact point moves over the ground.
  function rolled(out,origin,roll,along=0) {
    const c=cos(roll),s=sin(roll),edge=roll<0?toe:-heel
    const x=edge-edge*c-sole*s+along,y=sole*c-edge*s
    out.makeBasis(origin.forward,origin.up,origin.across)
    if(roll)out.multiply(turn.makeRotationZ(roll))
    return out.setPosition(p.copy(origin.position).addScaledVector(origin.forward,x).addScaledVector(origin.up,y))
  }
  function print(out,x,z,y,heading,side,roll,t,along=0) {
    const c=cos(heading),s=sin(heading),w=(side?1:-1)*az*.334
    place.x=x+x0*c-w*s+along*c;place.z=z+x0*s+w*c+along*s;place.y=y
    sample(place,t,F)
    q.copy(F.forward).multiplyScalar(c).addScaledVector(F.across,s)
    F.position.addScaledVector(F.up,y)
    orient(F,F.up,q)
    return rolled(out,F,roll)
  }
  function travel(out,from,to,k,lift,up) {
    p.setFromMatrixPosition(from).lerp(q.setFromMatrixPosition(to),k).addScaledVector(up,lift)
    a.setFromRotationMatrix(from).slerp(b.setFromRotationMatrix(to),k)
    return out.compose(p,a,one)
  }
  function mix(out,from,to,k) {
    from.decompose(p,a,scale)
    to.decompose(q,b,v)
    // Folded toes point backwards, close to half a turn from the print.
    // Always swing them down and forward. The short way would flip sides.
    c.copy(b).invert().multiply(a)
    if(c.w<0)c.set(-c.x,-c.y,-c.z,-c.w)
    if(2*Math.atan2(c.z,c.w)>1.05)c.set(-c.x,-c.y,-c.z,-c.w)
    const half=Math.acos(clamp(c.w,-1,1)),s=sin(half),r=(1-k)*half,g=s>1e-5?sin(r)/s:1-k
    a.copy(b).multiply(c.set(c.x*g,c.y*g,c.z*g,cos(r)))
    return out.compose(p.lerp(q,k),a,scale.lerp(v,k))
  }
  function rig(pose) {
    orient(frame,pose.up,pose.forward,pose.bank,pose.pitch)
    return inverse.makeBasis(frame.forward,frame.up,frame.across).setPosition(pose.position).invert()
  }
  const flying=(o,now)=>{
    const {launch,touch}=o
    if(launch&&now>=launch.at-.079&&!(touch&&touch.at>=launch.at&&now>=touch.at))return true
    return !launch&&o.aloft
  }
  /** Evaluate the root between two simulation ticks. */
  function locate(o,actor,now) {
    o.x=actor.x;o.z=actor.z;o.y=actor.y;o.heading=actor.heading
    body.rise=body.pitch=0
    let hop=actor.hop,previous=actor.recentHop
    if(!hop||previous&&now<previous.land){hop=previous;previous=null}
    body.hop=hop;body.last=previous
    if(!hop)return
    const strike=actor.attack??actor.recentStrike
    sampleHop(body,hop,previous,gait,now)
    const moved=strike&&strike.start>=hop.land
    o.x=body.x+(moved?actor.x-hop.tx:0)
    o.z=body.z+(moved?actor.z-hop.tz:0)
    o.heading=moved?actor.heading:body.heading
  }
  const lifting=(actor,now)=>actor.launch&&now>=actor.launch.at-gait.brace&&
    !(actor.touch?.at>=actor.launch.at&&now>=actor.touch.at)
  /** Two-footed contact, twig, take-off and landing. */
  function ground(pose,base,o,actor,now,open,unfold,walking) {
    const {launch,touch}=actor,feet=pose.transforms.feet
    const push=lifting(actor,now)?launch:null
    const left=push?push.at-now:0
    const hop=!push&&!open?body.hop:null
    if(push&&left<=0) {
      const k=actor.release?0:1-smooth(0,.35,-left)
      body.rise+=k*launchLift(leg,gait,0,push.speed)
      pose.position.addScaledVector(pose.forward,k*.5*gait.extend*push.drift)
    }else if(push) {
      body.rise+=launchLift(leg,gait,left,push.speed)
      pose.position.addScaledVector(pose.forward,.5*gait.extend*push.drift*clamp(1-left/gait.extend)**2-
        .08*leg*smooth(gait.brace,gait.extend,left)*smooth(0,gait.extend,left))
    }
    if(touch&&now>=touch.at&&now<touch.at+gait.load) {
      const x=(now-touch.at)/gait.load
      body.rise+=settle(x,0,touch.speed*gait.load)-.18*leg*min(1,touch.speed/.35)*flex(x)
    }
    pose.position.addScaledVector(pose.up,body.rise)
    if(!open)pose.pitch=body.pitch
    // The body reaches 20 degrees at toe-off, then follows the path.
    const gone=launch?now-launch.at:9
    const goal=hypot(o.x-actor.gx,o.z-actor.gz,o.y-actor.gy)
    const settling=actor.patch!=null||actor.gy<=.05
    if(push)pose.pitch=left>0?-.06*smooth(gait.brace,gait.extend,left)*smooth(0,gait.extend,left)+.349*smooth(gait.extend,0,left):
      .349+(pose.pitch-.349)*smooth(0,.3,gone)
    const arrive=open&&settling&&(!push||gone>0)?(1-smooth(.7*leg,5.2*leg,goal))*smooth(.13,.34,gone):0
    if(open&&!(push&&left>0)) {
      pose.pitch+=arrive*(.21*unfold*smooth(0,1.4*leg,goal)-pose.pitch)
      pose.bank*=1-arrive
    }
    const loaded=!push||left>0
    rig(pose)
    for(let j=0;j<2;j++) {
      if(walking) {
        W.makeBasis(frame.forward,frame.up,frame.across).setPosition(pose.position).multiply(feet[j])
      }else if(push&&left>0||!open&&!hop||open&&!push&&!actor.aloft||touch&&now>=touch.at&&open&&!push) {
        const at=gait.hop&&actor.print&&!(touch&&now<touch.at)?actor.print:o
        print(W,at.x,at.z,o.y,at.heading??o.heading,j,push?-.72*smooth(.8*gait.extend,0,left):0,now)
      }else if(hop) {
        hopFoot(step,hop,gait,now,j)
        const y=o.y,h=hop.h+hop.turn,along=(j?1:-1)*gait.lead*1.05*leg
        const from=hop.from
        if(step.swing<=0)print(W,from.x,from.z,y,from.heading,j,step.roll,now,from.lead?along:0)
        else if(step.swing>=1)print(W,hop.tx,hop.tz,y,h,j,step.roll,now,along)
        else {
          print(A,from.x,from.z,y,from.heading,j,-.72,now,from.lead?along:0)
          print(B,hop.tx,hop.tz,y,h,j,.3,now,along)
          travel(W,A,B,smooth(0,1,step.swing),step.lift,pose.up)
        }
      }else {
        // Reach down for the landing, otherwise release the last grip.
        const fade=now-heldAt<.4?1-smooth(0,.15,gone):0
        if(fade>0)mix(feet[j],feet[j],held[j],fade)
        if(arrive>0) {
          print(W,o.x,o.z,o.y,o.heading,j,.3*smooth(0,.9*leg,goal),now)
          mix(feet[j],feet[j],W.premultiply(inverse),arrive)
        }
        continue
      }
      regrip(pose,j,now,walking)
      feet[j].multiplyMatrices(inverse,W)
      if(loaded) {held[j].copy(feet[j]);if(j)heldAt=now}
    }
    if(!open||loaded) {if(walking!==walked)walked=walking;last=now}
  }
  // A change between walking and standing takes a short corrective step.
  // The new print is final. Only the displacement from the old one decays.
  function regrip(pose,j,now,walking) {
    p.setFromMatrixPosition(W)
    if(now-last>.112||now<last)shiftAt=-Infinity
    else if(walked!==null&&walking!==walked) {
      shift[j].subVectors(before[j],p)
      if(j)shiftAt=now
      p.add(shift[j])
    }
    const u=(now-shiftAt)/.15
    if(u>=0&&u<1&&!(walked!==null&&walking!==walked)) {
      const d=shift[j].length()
      if(d>.0004) {
        p.addScaledVector(shift[j],1-smooth(0,1,u))
          .addScaledVector(pose.up,min(.24*leg,.7*d)*sin(Math.PI*u))
      }
    }
    before[j].copy(p)
    W.setPosition(p)
  }
  function closing(o,actor,now) {
    const {climb:route,launch}=actor
    if(!route?.trunk)return 0
    if(now>=route.attached)return 1
    const near=1-smooth(.02*reach,5.2*stand+1.4*tailLength,hypot(o.x-actor.gx,o.z-actor.gz,o.y-actor.gy))
    return near*smooth(.09,.31,launch?now-launch.at:9)
  }
  /** Trunk grip. Returns false while the bird is on its approach. */
  function trunk(pose,o,actor,now) {
    let route=actor.climb?.trunk?actor.climb:null,k=1,left=Infinity
    if(route) {
      // Swing the body upright before the bill reaches the bark.
      k=closing(o,actor,now)
      if(k<=0)return false
    }else if(actor.release&&actor.launch) {
      route=actor.release.route
      left=actor.launch.at-now
      k=1-smooth(0,.21,-left)
      if(k<=0)return false
    }else return false
    let hitch=route.hitch
    if(!hitch||route.last&&now<route.last.at+route.last.duration)hitch=route.last
    let from=actor.release&&!actor.climb?actor.release.travel:actor.climbTravel,to=from,u=0
    if(hitch) {
      from=hitch.from;to=from+hitch.distance
      u=clamp((now-hitch.at)/hitch.duration)
    }
    sampleHitch(climb,u)
    const length=to-from,at=from+length*climb.rise
    const out=left<gait.extend?1-max(0,left)/gait.extend:0
    const ease=left<gait.brace?smooth(gait.brace,gait.extend,left)*(1-out):0
    const pitch=tilt-climb.pitch*(gait.tail?1:.4)+.34*out*out
    bark(route,at,0,now,F)
    // Body, then feet and tail against the bark in the same frame.
    q.copy(F.position).addScaledVector(F.up,stand-length*climb.lean-.2*leg*ease+.5*leg*out*out)
    a.setFromRotationMatrix(A.makeBasis(F.forward,F.up,F.across).multiply(turn.makeRotationZ(pitch)))
    orient(frame,pose.up,pose.forward,pose.bank,pose.pitch)
    b.setFromRotationMatrix(B.makeBasis(frame.forward,frame.up,frame.across))
    b.slerp(a,k)
    pose.position.lerp(q,k)
    A.makeRotationFromQuaternion(b)
    A.extractBasis(pose.forward,pose.up,pose.across)
    pose.bank=pose.pitch=0
    rig(pose)
    const M=pose.transforms,grip=left>0?smooth(.63,1,k):0
    for(let j=0;j<2;j++) {
      const w=(j?1:-1)*az*.52,stagger=gait.tail?0:(j?1:-1)*.42*leg
      const phase=clamp(climb.air+(j?.04:-.04)*sin(Math.PI*climb.air))
      const grab=(s,m,roll)=>rolled(m,bark(route,s+reach+stagger,w,now,F),roll)
      if(left>0) {
        const curl=-.55*max(smooth(.4,.52,u)*(1-smooth(0,1,phase)),out)
        if(phase<=0||phase>=1)grab(phase>=1?to:from,W,phase>=1?0:curl)
        else {
          grab(from,A,curl);grab(to,B,0)
          travel(W,A,B,smooth(0,1,phase),.3*leg*sin(Math.PI*phase),F.up)
        }
        W.premultiply(inverse)
        mix(M.feet[j],M.feet[j],W,grip)
        held[j].copy(M.feet[j]);heldAt=now
      }else mix(M.feet[j],M.feet[j],held[j],1-smooth(0,.15,-left))
    }
    walked=null
    if(M.head)M.head.multiply(turn.makeRotationZ(-.2*k))
    if(M.tail) {
      const base=Math.atan2(M.tail.elements[1],M.tail.elements[0])
      let angle=-tilt*.5
      if(gait.tail) {
        // Point the stiff tail at a fixed spot on the bark.
        bark(route,(u<.5?from:to)+brace,0,now,F)
        p.copy(F.position).addScaledVector(F.up,tail.geo.boundingBox?-.5*tail.geo.boundingBox.min.y:0).applyMatrix4(inverse).sub(socket)
        angle=(left<gait.extend?.1:0)+Math.atan2(-p.y,-p.x)*climb.tail*(1-out)+(1-climb.tail)*(.02+.08*sin(Math.PI*u))
      }
      M.tail.makeRotationZ(base+(angle-base)*k).setPosition(socket)
    }
    return true
  }
  return {locate,ground,trunk,flying,closing}
}

return {makeBirdContacts}
})();
// animaJS/src/wildlife-motion.js
const m_wildlife_motion=(()=>{
const {CylinderGeometry,Group,InstancedMesh,Matrix4,MeshStandardMaterial,Quaternion,Vector3}=three;
const {animalSpecies}=m_animals;
const {makeAnimalMotion}=m_animal_motion;
const {gaitTransition}=m_stride_blend;
const {makeAnimalGroup}=m_batching;
const {makeBird}=m_birds;
const {suspendSmall,suspendedPaws}=m_mammals;
const {gamebirdKeys,gamebirdLaunchStroke,youngBirdKeys,yardSwimmers}=m_gamebirds;
const {pivotRadius,strideLength,travelGait}=m_wildlife_gaits;
const {makeBirdSupport}=m_bird_support;
const {birdLegs,birdSteps,foldDigits}=m_bird_legs;
const {liftWebbedFeet}=m_bird_paddles;
const {birdFlightTrack}=m_bird_flight_tracks;
const {birdGait}=m_bird_hops;
const {makeBirdContacts}=m_bird_contacts;
const {grainDip,ducklingDip,bankReach}=m_yard_bird_tracks;
const {pigeonDip}=m_bird_behavior_tracks;
const {waderStrike}=m_bird_strike;
const {beePitch,blueFold,mothAim}=m_insect_flight_tracks;
const {clamp,makeFrame,makeSurface,offset,orient,smooth,TAU}=m_frame;

const {sin,cos,hypot,min,max,abs}=Math
const Up=new Vector3(0,1,0)
const flat=makeSurface()
const getPart=(m,name)=>m.parts.find(p=>p.part===name)

// Terrain normals locate feet. Aloft, use the actual vertical of the
// mapping instead. A steep bank must not throw a bird sideways by its
// altitude or rotate the flock when it crosses a ripple.
function sampleSurface(chart,p,a,t,base) {
  const level=p.air&&!p.water&&chart.frame?smooth(.045,.174,a.y):0
  if(level===1&&chart.point) {
    chart.point(a.x,a.z,t,base.position)
    if(chart.center)base.up.subVectors(base.position,chart.center).normalize()
    else base.up.copy(chart.frame.up)
    return orient(base,base.up,chart.frame.forward)
  }
  chart.sample(a.x,a.z,t,base)
  if(level) {
    const vertical=chart.center?base.across.subVectors(base.position,chart.center).normalize():chart.frame.up
    base.up.lerp(vertical,level)
    orient(base,base.up,chart.frame.forward)
  }
  return base
}

const smallPrey=key=>animalSpecies[key].pack==='mammals'||animalSpecies[key].pack==='farmSmall'
const activeClimb=a=>a.climb&&(a.climb.trunk||a.climb.stage!=='approach')&&a.captor==null?a.climb:null

// The rig traverses metres along the trunk. Its solver sees the trunk as
// another support surface, so it places the actual skinned paws there.
// The body takes a rounded path through the corner while individual paws
// reach the ground or bark on either side of the joint.
function climbingSurface(ground,world,actor) {
  const raw={position:{},normal:{},tangent:{}}
  const basis=makeFrame(),frame=makeFrame()
  const n=new Vector3(),tangent=new Vector3()
  const before=new Vector3(),corner=new Vector3(),after=new Vector3()
  function sample(u,v,t,out=basis) {
    const route=activeClimb(actor)
    if(!route)return ground.sample(u,v,t,out)
    const {length,nx,nz}=route
    const progress=clamp(u/length)
    const {position,normal,tangent:along}=world.sampleClimb(route,progress,t,raw)
    if(u<0) {
      ground.sample(position.x-u*nx+v*nz,position.z-u*nz-v*nx,t,out)
      tangent.copy(out.forward).multiplyScalar(-nx).addScaledVector(out.across,-nz)
      return orient(out,out.up,tangent)
    }
    ground.sample(position.x,position.z,t,out)
    const {forward,up,across}=out
    out.position.addScaledVector(up,position.y)
    n.copy(forward).multiplyScalar(normal.x).addScaledVector(up,normal.y).addScaledVector(across,normal.z)
    tangent.copy(forward).multiplyScalar(along.x).addScaledVector(up,along.y).addScaledVector(across,along.z)
    orient(out,n,tangent)
    out.position.addScaledVector(out.across,v).addScaledVector(out.forward,max(0,u-length))
    return out
  }
  function point(u,v,t,out) {
    const route=activeClimb(actor)
    if(!route)return ground.point(u,v,t,out)
    const floor=route.lead*.54,wall=route.lead*1.34
    if(u<=-floor||u>=wall)return out.copy(sample(u,v,t,frame).position)
    before.copy(sample(-floor,v,t,frame).position)
    corner.copy(sample(0,v,t,frame).position)
    after.copy(sample(wall,v,t,frame).position)
    const k=(u+floor)/(wall+floor)
    return out.copy(before).multiplyScalar((1-k)**2)
      .addScaledVector(corner,2*k*(1-k)).addScaledVector(after,k*k)
  }
  return {frame:ground.frame,point,sample}
}

function extremity(model,part='head') {
  const geo=getPart(model,part)?.geo.attributes.position
  const p=new Vector3()
  if(!geo) return p
  let k=0
  for(let i=1;i<geo.count;i++) if(geo.getX(i)>geo.getX(k)) k=i
  return p.fromBufferAttribute(geo,k)
}

// Feed an independently steering animal into the same rigs used in the
// specimen lab. The simulation owns the root. The sampler owns the joints.
// Solve on a copy of the ground expressed in the current rig's metres.
// Scaling only the root after solving makes foals float on a slope and
// changes the reach of every leg whenever the body crouches.
function fittedSurface(surface,a,frame) {
  function local(out) {
    out.sub(frame.position)
    const forward=out.dot(frame.forward)
    return out.multiplyScalar(1/a.rigScale)
      .addScaledVector(frame.forward,forward*(1/a.rigLength-1/a.rigScale)).add(frame.position)
  }
  function lookup(x,z,t,out,sample) {
    if(a.rigScale===1&&a.rigLength===1)
      return sample?surface.sample(x,z,t,out):surface.point(x,z,t,out)
    const dx=x-a.x,dz=z-a.z,c=cos(a.heading),s=sin(a.heading)
    const d=(dx*c+dz*s)*(a.rigLength-a.rigScale)
    const u=a.x+dx*a.rigScale+c*d,v=a.z+dz*a.rigScale+s*d
    if(!sample)return local(surface.point(u,v,t,out))
    surface.sample(u,v,t,out)
    local(out.position)
    return out
  }
  return {frame:surface.frame,center:surface.center,
    point:(x,z,t,out)=>lookup(x,z,t,out,false),
    sample:(x,z,t,out=makeFrame())=>lookup(x,z,t,out,true)}
}
function sizePoint(point,a,frame) {
  point.sub(frame.position)
  const along=point.dot(frame.forward)
  return point.multiplyScalar(a.rigScale)
    .addScaledVector(frame.forward,along*(a.rigLength-a.rigScale)).add(frame.position)
}

// The same bird can be supported by its feet and the water simultaneously.
// Blend the articulated parts in a narrow band around its own draft. Only
// a crossing bird pays for both solvers. No history is needed for a seek.
function shoreline(model){
  const downy=model.key==='duckling'||model.key==='gosling'
  const head=new Vector3(...model.anchors.head)
  const neck=new Vector3(...model.anchors.neck)
  const d=head.clone().sub(neck),nod=new Matrix4()
  const response=model.key==='duckling'?1:.617
  const ball=model.anchors.paddleTip?new Vector3(...model.anchors.ball):null
  const pad=new Vector3(),tip=new Vector3(),shift=new Vector3()
  const half=new Quaternion().setFromAxisAngle(new Vector3(0,0,1),-1.17)
  const toward=new Quaternion()
  const p=new Vector3(),s=new Vector3(),q=new Quaternion()
  const v=new Vector3(),u=new Vector3(),r=new Quaternion()
  function joint(ground,water,k){
    if(!ground||!water)return
    ground.decompose(p,q,s)
    water.decompose(v,r,u)
    ground.compose(p.lerp(v,k),q.slerp(r,k),s.lerp(u,k))
  }
  return (pose,swim,k,base,frame,height)=>{
    const a=pose.transforms,b=swim.transforms
    joint(a.body,b.body,k)
    joint(a.mantle,b.mantle,k)
    joint(a.neck,b.neck,k)
    joint(a.head,b.head,k)
    joint(a.tail,b.tail,k)
    pose.pitch+=k*(swim.pitch-pose.pitch)
    if(downy){
      // A simple blend of the two head pivots detaches the bill from
      // the neck. Use the measured reach, keep the head rigid and fit
      // the actual neck between the torso and the resulting socket.
      const dip=bankReach(k,1)*response,reach=bankReach(k,0)*response
      a.neck.multiply(nod.makeRotationZ(dip))
      p.copy(neck).applyMatrix4(a.body)
      a.neck.setPosition(p)
      v.copy(d).applyMatrix4(a.neck).sub(p)
      const n=a.neck.elements,gain=reach/d.lengthSq()
      n[0]+=gain*v.x*d.x;n[4]+=gain*v.x*d.y
      n[1]+=gain*v.y*d.x;n[5]+=gain*v.y*d.y
      n[2]+=gain*v.z*d.x;n[6]+=gain*v.z*d.y
      a.head.multiply(nod.makeRotationZ(.431*dip)).setPosition(v.copy(d).applyMatrix4(a.neck))
    }
    for(let i=0;i<2;i++){
      const leg=a.feet[i],blade=b.feet[i]
      if(!ball){joint(leg,blade,k);continue}
      // A folded web can pass 180 degrees relative to a walking toe.
      // Steer via the downward attitude so interpolation cannot flip to
      // the other side of the hip. Blend the joint, not the mesh origin.
      pad.copy(ball).applyMatrix4(leg).lerp(tip.copy(ball).applyMatrix4(blade),k)
      leg.decompose(p,q,s)
      blade.decompose(v,r,u)
      toward.slerpQuaternions(half,r,k)
      q.slerp(half,k).slerp(toward,k)
      leg.compose(shift.set(0,0,0),q,s.lerp(u,k))
      leg.setPosition(pad.sub(tip.copy(ball).applyMatrix4(leg)))
    }
    pose.position.lerp(p.copy(base.position).addScaledVector(base.up,height),k)
    orient(pose,v.lerpVectors(pose.up,frame.up,k).normalize(),
      u.lerpVectors(pose.forward,frame.forward,k).normalize())
    if(k>.5){pose.action=swim.action;pose.state=swim.state}
  }
}
function birdRig(model,actor,site,frame,path,world,contacts,source) {
  const a=actor,entry=animalSpecies[a.key],p=world.profiles[a.key]
  const wingControl={glide:0,lift:0,nod:0,power:1,stroke:0,externalFeet:true}
  const cfg={model,ground:flat,water:flat,perch:()=>flat.frame,path,phase:a.phase,wingControl}
  const young=youngBirdKeys.has(a.key),yard=yardSwimmers.has(a.key)
  const flight=young?null:makeBird({...cfg,activity:'flight'})
  const groundBird=gamebirdKeys.has(a.key)
  const rest=makeBird({...cfg,activity:entry.habitat,ground:groundBird?site:flat})
  const walk=yard?makeBird({...cfg,activity:'walk',ground:site}):null
  const wade=yard?shoreline(model):null
  const clear=yard?liftWebbedFeet(model):null
  const solveLegs=birdLegs(model)
  const steps=!groundBird&&model.anchors.digit?birdSteps(model,entry,site,path,a.phase):null
  const track=birdFlightTrack(a.key),rate=track?.wingbeatHz??entry.beat
  const canCoast=track?.soarCycles||['owl','gull','tern','swift','martin','swallow'].includes(entry.profile)
  const fold=contacts&&model.parts.find(q=>q.part==='mantle'),folded=new Matrix4()
  const gaze=new Quaternion(),aim=new Quaternion(),eye=new Vector3()
  const hip=new Vector3().fromArray(model.anchors.feet)
  const foot=model.foot,armL=getPart(model,'armL'),armR=getPart(model,'armR')
  const wrists=[getPart(model,'handL').pivot.clone().sub(armL.pivot),
    getPart(model,'handR').pivot.clone().sub(armR.pivot)]
  const talons=new Vector3(),tip=extremity(model)
  const thrust=entry.habitat==='wade'&&waderStrike(model,tip)
  const temp=new Matrix4(),spin=new Matrix4(),sc=new Vector3(),v=new Vector3()
  const transform=new Matrix4(),basis=makeFrame()
  const legs=entry.habitat==='ground'||entry.habitat==='perch'||entry.habitat==='wade'?makeBirdSupport(model,site):null
  const beak=new Vector3()
  const flyHunter=p.attack==='dive'
  const billHunter=flyHunter&&['kingfisher','common-tern','black-headed-gull','cormorant'].includes(a.key)
  const shoulder=new Vector3(...model.anchors.head).sub(hip)
  const billLength=hypot(tip.x,tip.y),neckLength=hypot(shoulder.x,shoulder.y)
  const billTilt=Math.atan2(tip.y,tip.x),neckTilt=Math.atan2(shoulder.y,shoulder.x)
  const perch=new Vector3()
  let unfold=0,last=-Infinity
  return function sample(input,base) {
    const t=input.seconds,age=t-a.since
    const terrestrial=groundBird||yard&&input.immersion<1
    const dt=max(0,min(0.25,t-last))
    const circling=p.aloft&&a.y>0.076&&!['sleep','watch','shelter'].includes(a.state)&&
      !(a.patch!=null&&a.state==='rest')
    const target=contacts?Number(contacts.flying(source,t)):young?0:circling||a.state==='dive'?1:a.state==='peck'||a.state==='eat'?0:a.wing
    unfold=last===-Infinity||dt>=0.18?target:clamp(target,unfold-6.72*dt,unfold+(contacts?11.8:7.61)*dt)
    last=t
    const open=unfold>0.035
    const grip=flyHunter&&(a.state==='carry'||a.state==='dive'||a.state==='recover')
    const strike=a.attack??a.recentStrike
    const load=grip&&!billHunter?smooth(0.125,0.419,t-(strike?.start??t))*(1-smooth(0.27,0.97,a.state==='dive'?0:age)):0
    const nearFloor=1-smooth(0.045,model.span*0.49,a.y)
    const exit=a.state==='carry'||a.state==='recover'||a.state==='flush'
    const flare=grip||exit?nearFloor:0
    const scrape=0.66*nearFloor
    // Keep beat phase continuous across the contact tick. The first
    // strong downstroke starts only after the talons have closed.
    const beat=rate*TAU,regular=t*beat+a.phase
    const contact=strike?strike.start+strike.duration:t
    const align=Math.PI/2-(contact+.109)*beat-a.phase
    // Keep a decaying phase offset even when the actor changes state
    // immediately after a miss. Resetting at the state boundary snaps
    // the primaries by up to half a turn.
    const sync=flyHunter&&strike?smooth(0,.248,t-strike.start)*(1-smooth(.294,1.016,t-contact)):0
    const armPhase=regular+Math.atan2(sin(align),cos(align))*sync
    const spearing=thrust&&strike?.style==='peck'&&t-strike.start<strike.duration+.675&&
      (a.state==='peck'||a.state==='eat'||a.state==='recover')
    const peck=a.state==='peck'?smooth(0.008,0.139,age):
      a.state==='eat'&&p.attack==='peck'?1-smooth(0.019,0.225,age):0
    wingControl.stroke=armPhase
    if(contacts) {
      // The raised wing starts its first downstroke at toe-off. Merge the
      // phase into the free-running beat during the flight.
      const {launch}=source
      if(launch&&t<launch.at+1.8) {
        const d=1.15-launch.at*beat-a.phase
        wingControl.stroke=max(t,launch.at)*beat+a.phase+Math.atan2(sin(d),cos(d))*(1-smooth(.5,1.8,t-launch.at))
      }
      wingControl.settle=unfold
    }
    wingControl.unfold=unfold
    wingControl.feeding=a.state==='peck'||a.state==='eat'||a.state==='feed'
    wingControl.walking=a.moving>.009||input.turning
    if(entry.profile==='pigeon')wingControl.walkAmount=smooth(.008,.22*entry.length,hypot(a.vx,a.vz))
    wingControl.clearance=1-nearFloor
    if(track?.launchHz&&model.anchors.webbed&&a.state==='flush'){
      // Brief climbing effort, then merge onto the free-running clock
      // before the end of the escape. Never reset phase on a state change.
      wingControl.stroke+=TAU*(track.launchHz-rate)*age*(1-smooth(.38,1.52,age))
    }
    wingControl.glide=a.state==='dive'?0.77*(1-nearFloor):a.state==='carry'?0.38*smooth(0.78,1.52,age):
      a.state==='pursue'&&flyHunter?0.76:
      canCoast&&!grip&&!exit?null:0
    wingControl.power=1+0.236*Number(exit)-0.57*nearFloor
    // The folded wing leaves the flank before it rises.
    const bark=contacts?contacts.closing(a,source,t):0
    if(contacts)wingControl.power*=smooth(0,.72,unfold)*(1-.81*bark)
    wingControl.lift=(scrape+0.059*flare)*(contacts?smooth(.1,.9,unfold):1)+.47*bark*unfold
    wingControl.nod=a.state==='sleep'?-0.51:a.state==='dive'?-0.25:a.state==='pursue'?-0.16:0
    if(terrestrial){
      const fleeing=a.state==='flush'&&!young
      wingControl.flush=fleeing&&open?1-smooth(.071,.469,age):0
      if(fleeing)wingControl.stroke=gamebirdLaunchStroke(t,rate,a.phase,a.since,.19,track?.launchHz)
      const moving=wingControl.walking
      input.gait=a.state==='dust-bathe'||a.state==='display'?a.state:
        peck||a.state==='feed'?'forage':moving?'walk':'alert'
      input.peck=peck||(a.state==='feed'?a.key==='domestic-pigeon'?pigeonDip(age):a.key==='duckling'?ducklingDip(age/1.82):groundBird?
        grainDip((age%2.24)/2.24):Math.pow(max(0,sin(age*8.15)),2):0)
      input.strideWeight=moving?1:0
    }
    const evaluate=open?flight:yard&&terrestrial?walk:rest
    const pose=evaluate(input)
    if(contacts&&open&&unfold<1) {
      // Hand the resting gaze over to the flight attitude and back.
      const from=rest(input).transforms.head,to=pose.transforms.head,k=smooth(0,1,unfold)
      gaze.setFromRotationMatrix(from).slerp(aim.setFromRotationMatrix(to),k)
      v.setFromMatrixPosition(from).lerp(eye.setFromMatrixPosition(to),k)
      to.makeRotationFromQuaternion(gaze).setPosition(v)
    }
    if(yard)pose.afloat=input.afloat
    if(terrestrial&&!open) {
      // The ground sampler already placed its toes and bill on the local
      // chart. Preserve its hip bob and neck solve in a living scene.
      sizePoint(pose.position,a,frame).addScaledVector(base.up,a.y)
      if(yard&&input.immersion>0)wade(pose,rest(input),input.immersion,base,frame,
        a.y+model.anchors.width[1]*.26*a.rigScale)
      if(yard&&input.immersion>0&&input.bed)clear?.(pose,input.bed,a.rigScale)
      if(yard&&input.immersion>0)solveLegs?.(pose.transforms,0,model.anchors.paddleTip?input.immersion:0)
      pose.scale=a.rigScale
      pose.grip??=new Vector3()
      beak.copy(tip).applyMatrix4(pose.transforms.head)
      offset(pose.grip,pose,beak.x*a.rigLength,beak.y*a.rigScale,beak.z*a.rigScale)
      return pose
    }
    pose.flight=unfold
    pose.uv.set(a.x,a.z)
    pose.scale=a.rigScale
    pose.bank=a.bank*unfold*(1-nearFloor)
    const pitch=(a.pitch+(open?pose.strokePitch??0:0))*(1-flare)
    pose.pitch=open?pitch+(billHunter&&grip?-0.626:0.128)*flare:yard?pose.pitch:0
    pose.position.copy(base.position).addScaledVector(base.up,a.y+
      (entry.habitat==='swim'&&!open?model.anchors.width[1]*.26:-foot)*a.rigScale)
    orient(pose,frame.up,frame.forward)
    const M=pose.transforms
    const walking=contacts&&!open&&!a.climb&&!source.hop&&!source.recentHop&&hypot(a.vx,a.vz)>.012
    if(open&&unfold<0.999) {
      // The wrist follows the moved upper arm. Sweep the primaries back
      // along the flanks during the final fraction of a landing.
      for(let j=0;j<2;j++) {
        const tag=j?'R':'L',s=j?1:-1
        const arm=M['arm'+tag],hand=M['hand'+tag]
        const close=1-smooth(0,1,unfold),w=1-close
        const hinge=getPart(model,'arm'+tag).pivot
        arm.multiply(temp.makeRotationY(-s*close*1.308)).scale(sc.set(1,1,0.18+0.82*w))
        arm.setPosition(hinge)
        v.copy(wrists[j]).applyMatrix4(arm)
        hand.multiply(temp.makeRotationY(-s*close*1.484)).scale(sc.set(1,1,0.21+0.79*w)).setPosition(v)
      }
    }
    if(steps&&M.feet&&!open&&(!contacts||walking)) {
      const plant=legs&&a.y<.01&&a.rigScale>.99
      steps(pose,t,plant,input.pathDistance,hypot(a.vx,a.vz)/a.rigLength)
      if(plant)legs(pose,t,base)
    }else if(M.feet&&!model.anchors.webbed) {
      const dist=a.distance/max(0.027,entry.length*0.372)
      const walk=clamp(a.moving/max(0.079,p.speed))*Number(!open)
      const spread=grip&&!billHunter?(a.state==='dive'?smooth(0.023,0.286,age):1-0.58*smooth(0.14,0.72,age)):0
      for(let j=0;j<2;j++) {
        const footstep=TAU*dist+j*Math.PI
        const gesture=walk*0.426*cos(footstep)
        const lift=walk*max(0,sin(footstep))*0.24
        const pull=grip&&a.state==='carry'?0.64*smooth(0.269,0.79,age):1.31
        const ang=open?(-pull*(1-spread)+0.287*spread)*unfold:gesture
        const shape=open?1:(1-lift)/max(0.4,cos(ang))
        M.feet[j].makeRotationZ(ang).scale(sc.set(1,shape,1))
          .setPosition(hip.x,hip.y,(j?1:-1)*model.anchors.width[0]*(0.35-0.174*spread))
        if(open&&a.state!=='carry')foldDigits(M.feet[j],model.anchors,ang,unfold*(1-spread))
      }
      if(!open&&legs&&a.y<0.01&&a.rigScale>0.99) legs(pose,t,base)
    }
    if(contacts&&M.feet&&!contacts.trunk(pose,a,source,t))contacts.ground(pose,base,a,source,t,open,unfold,!!walking)
    if(!open&&M.mantle&&entry.habitat!=='swim') M.mantle.makeTranslation(getPart(model,'mantle').pivot)
    // The folded wing shrinks into the shoulder while the arm grows out of it.
    if(open&&contacts&&unfold<.48&&fold) {
      const k=1-smooth(.12,.48,unfold)
      M.mantle=folded.makeScale(k,k,k).setPosition(fold.pivot)
    }
    if(thrust)pose.neckSkin=null
    if(thrust&&!open&&a.state==='pursue'){
      thrust(pose,0,.521,0,0,min(age,.29))
    }else if(spearing&&!open){
      const inWater=strike.billY<0
      const depth=inWater?(input.waterLevel+strike.billY)/a.rigScale:.003
      thrust(pose,t-strike.start,strike.reach/a.rigLength,depth,strike.angle-a.heading,strike.watch)
    }else if(peck>0&&!thrust) {
      // Solve a two-link triangle from the hip through the head to the
      // target. The bill reaches the worm while both toes stay planted.
      const dx=(strike?.reach??p.reach)/a.rigScale-hip.x,dy=foot-hip.y+0.002
      const radius=clamp(hypot(dx,dy),abs(neckLength-billLength)+.0001,neckLength+billLength-.0001)
      const cosine=(radius*radius+neckLength**2-billLength**2)/(2*radius*neckLength)
      const tilt=Math.atan2(dy,dx)+Math.acos(clamp(cosine,-1,1))
      const dip=(tilt-neckTilt)*peck
      transform.makeTranslation(hip.x,hip.y,0).multiply(spin.makeRotationZ(dip))
        .multiply(temp.makeTranslation(-hip.x,-hip.y,0))
      if(!M.body) M.body=new Matrix4()
      M.body.copy(transform)
      for(const key of ['tail','mantle','neck']) M[key]?.premultiply(transform)
      const pivot=v.copy(shoulder).add(hip).applyMatrix4(transform)
      const angle=Math.atan2(dy-neckLength*sin(tilt),dx-neckLength*cos(tilt))-billTilt
      M.head.makeRotationZ(angle*peck).setPosition(pivot)
    } else if(!open&&!yard&&M.body) M.body.identity()
    if(flyHunter&&!billHunter&&M.feet) {
      talons.set(0,foot-hip.y,0).applyMatrix4(M.feet[0])
      talons.z=0
      beak.copy(talons)
    } else beak.copy(tip).applyMatrix4(M.head)
    orient(basis,pose.up,pose.forward,pose.bank,pose.pitch)
    basis.position.copy(pose.position)
    pose.grip??=new Vector3()
    offset(pose.grip,basis,beak.x*a.rigLength,beak.y*a.rigScale,beak.z*a.rigScale)
    if(load>0) {
      const other=world.get(a.target??a.carry)
      const height=other?clamp(world.profiles[other.key].reach*.88,.012,.046):.004
      // The ground reference is the sole. Load the top of the prey,
      // then ease the foot constraint out during the first wingbeats.
      const gap=perch.subVectors(pose.grip,base.position).dot(base.up)-a.y
      const shift=(height-gap)*load
      pose.position.addScaledVector(base.up,shift)
      pose.grip.addScaledVector(base.up,shift)
    }
    if(M.feet&&!model.anchors.webbed)solveLegs?.(M)
    return pose
  }
}


function makeWildlifePose({world,actor,model,ground=flat,water=ground}={}) {
  if(!world?.profiles?.[model?.key]||actor?.key!==model.key) throw new TypeError('Expected a matching regional animal and actor')
  const key=actor.key,entry=animalSpecies[key],p=world.profiles[key]
  // A sculpt may have a longer spine than the standard mesh. Match its
  // proportions only around the change of model, including the stride and
  // planted contact frame. Keep the simulation and its colliders unchanged.
  const length=model.anchors?.maturityLength
  const gait=entry.kind==='bird'&&model.anchors?.digit&&model.anchors.hock?birdGait(key,p):null
  const a=gait||length>0&&(p.juvenile||actor.grewFrom)?Object.create(actor):actor
  const chart=p.water?water:ground
  const {motion}=entry
  const small=entry.pack==='mammals'
  const tracked=small||['hoof','stride','prowl','amble','bound','paddle'].includes(motion)
  const shoreBird=yardSwimmers.has(key)
  const wader=entry.habitat==='wade'
  const prints=entry.kind==='bird'&&!!model.anchors?.digit&&!gamebirdKeys.has(key)&&entry.habitat!=='swim'
  const groundStride=tracked||shoreBird||gamebirdKeys.has(key)||prints
  const native=tracked||['reptiles','gastropods'].includes(entry.pack)
  const aquatic=motion==='paddle'||key==='otter'
  const base=makeFrame(),frame=makeFrame(),axis=new Vector3()
  const mouth=new Vector3(),tip=entry.motion==='hop'?extremity(model):null
  const climbing=p.climb?climbingSurface(ground,world,a):null
  let attack=null,now=0,climb=null,heading=0
  // Local linear continuation is used for swing placement. During a
  // committed leap keep both launch and landing stations fixed.
  function path(t,out) {
    if(attack?.style==='snap'||attack?.style==='bite'||a.captor!=null)return out.set(a.x,a.z)
    if(attack?.style==='pounce') {
      const transfer=clamp((t-attack.start-attack.windup)/attack.effort)
      return out.set(attack.x+(attack.tx-attack.x)*transfer,attack.z+(attack.tz-attack.z)*transfer)
    }
    const dt=(t-now)/a.rigLength
    if(climb)return out.set(a.climbTravel+dt*a.climbSpeed,0)
    if(groundStride) {
      // A collision can push the root sideways or briefly backwards. Its
      // velocity alone must never flip the skeleton by half a turn.
      const turn=clamp(a.turnRate*(t-now),-.817,.817),h=a.heading+.5*turn
      const length=dt*hypot(a.vx,a.vz)*(1-turn*turn/24)
      return out.set(a.x+length*cos(h),a.z+length*sin(h))
    }
    return out.set(a.x+dt*a.vx,a.z+dt*a.vz)
  }
  // Keep the original mid-stance station while the actor brakes or
  // changes direction. Each rig remembers only four contacts. Work in map
  // coordinates so contacts follow a deforming ground and survive growth.
  const stations=tracked||prints?Array.from({length:prints?2:4},()=>({stamp:-Infinity})):null
  if(stations)path.stance=(i,u,duty,t)=>{
    const foot=stations[i],span=now-foot.stamp,dt=t-now
    // The carrier owns the trajectory now. A carried actor's stride
    // phase stops advancing, so a held print would never be released.
    if(a.captor!=null){foot.stamp=-Infinity;foot.hold=false;return}
    const fresh=span<0||span>.112||u<foot.u-.25||foot.gait!==input.gait
    if(fresh) {
      // A late sample in swing has no old footprint to reconstruct. Use
      // the normal unpinned route until we see an actual touchdown.
      foot.hold=u<=duty
      if(foot.hold) {
        const turn=clamp(a.turnRate*dt,-.73,.73),h=a.heading+.5*turn
        const reach=dt*hypot(a.vx,a.vz)*(1-turn*turn/24)
        foot.px=a.x+reach*cos(h)
        foot.pz=a.z+reach*sin(h)
        foot.yaw=a.heading+turn
      }
    }
    foot.u=u;foot.stamp=now;foot.gait=input.gait
    if(!foot.hold)return
    foot.heading=foot.yaw
    if(u>duty){
      // A late acceleration can leave the old station beyond the reach of
      // the leg. Fade that history out as soon as the toe has rolled off.
      const k=smooth(duty,duty+.58*(1-duty),u)
      if(k===1)return
      const turn=clamp(a.turnRate*dt,-.817,.817),h=a.heading+.5*turn
      const reach=dt*hypot(a.vx,a.vz)*(1-turn*turn/24)
      const angle=a.heading+(abs(a.turnRate*dt)>.817?.5:1)*turn-foot.yaw
      foot.heading+=k*Math.atan2(sin(angle),cos(angle))
      foot.x=foot.px+k*(a.x+reach*cos(h)-foot.px)
      foot.z=foot.pz+k*(a.z+reach*sin(h)-foot.pz)
    }else{foot.x=foot.px;foot.z=foot.pz}
    const dx=foot.x-a.x,dz=foot.z-a.z,c=cos(a.heading),s=sin(a.heading)
    const adjust=(dx*c+dz*s)*(1/a.rigLength-1/a.rigScale)
    foot.x=a.x+dx/a.rigScale+c*adjust
    foot.z=a.z+dz/a.rigScale+s*adjust
    return foot
  }
  const resize=p.juvenile||a.grewFrom||a.rigScale!==1
  const rigGround=climbing??ground
  const supportGround=resize?fittedSurface(rigGround,a,frame):rigGround
  const opts={model,ground:native?supportGround:flat,water:aquatic?water:flat,perchSurface:flat,
    flower:()=>flat.frame,perch:()=>flat.frame,home:flat.frame,phase:a.phase}
  if(native||entry.kind==='fish'||entry.pack==='twilight') opts.path=path
  const trunk=gait?.climb?{climb:null,captor:null}:null,bark=trunk&&climbingSurface(ground,world,trunk)
  const contacts=gait?makeBirdContacts({model,gait,sample:(at,t,out)=>sampleSurface(chart,p,at,t,out),
    bark:(route,u,v,t,out)=>{trunk.climb=route;return bark.sample(u,v,t,out)}}):null
  const bird=entry.kind==='bird'?birdRig(model,a,chart===ground||shoreBird?supportGround:chart,frame,path,world,contacts,actor):null
  const evaluate=bird?null:makeAnimalMotion(opts)
  const input={seconds:0,wind:new Vector3(),season:'summer',weather:'sun',hour:14}
  const lookBase=makeFrame(),matrix=new Matrix4()
  const support=makeFrame()
  const latch=new Vector3()
  // The field samplers return world-space feet. A chart controlled by a
  // wildlife actor needs its own tripod contacts, including when inverted.
  function insectFeet(pose,pace) {
    const stride=model.span*.346,weight=smooth(.00024,p.speed*.58,pace)
    const damp=p.submerged||p.water
    const c=cos(a.heading),s=sin(a.heading)
    for(let i=0;i<pose.feet.length;i++) {
      const f=pose.feet[i],phase=a.distance/stride+a.phase/TAU+.5*f.tripod
      const u=phase-Math.floor(phase),swing=smooth(.62,1,u)
      const shift=stride*(.31-u+swing)*weight
      const x=f.x+shift,z=f.z
      chart.sample(a.x+c*x-s*z,a.z+s*x+c*z,now,support)
      f.planted=!damp&&(weight<.01||u<=.62)
      f.lift=model.span*.046*weight*sin(Math.PI*swing)
      f.position.copy(support.position).addScaledVector(support.up,a.y+f.lift+(damp?(f.y??0):0))
      f.up.copy(support.up)
    }
  }
  // A hover feeder stays airborne with its proboscis on the blossom.
  // A bee or butterfly puts its feet down, then opens the wings before
  // departure. Rebuild the contact after culling or a previous visit.
  const visitor=entry.kind==='insect'&&p.air&&p.food?.includes('flower')
  const moth=key==='hawk-moth',hover=key==='hoverfly'
  const bee=key==='bumblebee'||key==='honeybee'||key==='red-mason-bee'
  const winged=motion==='flutter'
  const contact=visitor&&(moth?model.anchors.proboscis:model.anchors.landing)
  const flowerContact=contact?new Vector3():null
  function visitFlower(pose,age,seconds){
    const patch=a.patch==null?null:world.getPatch(a.patch)
    const dock=patch?.kind==='flower'&&(a.state==='feed'||a.state==='forage')
    const feeding=dock&&a.state==='feed',takeoff=seconds-(a.flowerOffAt??-Infinity)
    const lift=smooth(0,.274,takeoff)
    const approach=dock?(feeding?1:1-smooth(.008,.113,hypot(a.x-patch.x,a.z-patch.z,a.y-patch.y))):0
    const weight=max(approach,1-lift)
    if(contact&&weight){
      pose.contact=flowerContact.fromArray(contact).multiplyScalar(weight*a.rigScale)
      pose.position.addScaledVector(base.up,model.foot*weight*a.rigScale)
    }else pose.contact=null
    if(hover||moth){
      pose.flight=max(pose.flight,weight)
      if(hover){
        pose.position.addScaledVector(base.up,weight*(.023+model.foot+.00079*sin(seconds*7)))
          .addScaledVector(frame.forward,-.009*weight)
      }else if(weight){
        axis.copy(frame.forward).addScaledVector(frame.across,-weight*mothAim(seconds/1.28+a.phase/TAU))
        orient(pose,base.up,axis)
        pose.pitch+=weight*(-.276+.039*sin(4.5*seconds)-pose.pitch)
      }
      return
    }
    const settled=feeding?smooth(0,.163,age):0
    if(feeding)pose.flight=1-settled
    else if(takeoff<.23)pose.flight=smooth(0,.108,takeoff)
    else if(dock)pose.flight=1
    if(bee||winged){
      const quiet=feeding?settled:1-lift
      pose.pitch*=1-quiet
      pose.bank*=1-quiet
      if(bee&&takeoff>=0&&takeoff<.375&&!feeding)pose.pitch+=.53*beePitch(takeoff/.375)
      if(pose.stroke){
        const relax=feeding?age:0
        const rest=key==='common-blue'?blueFold((relax%1.43)/1.43):winged?.74:.135
        pose.wingAngle=rest+(winged?.39-rest:.09-rest)*pose.flight
        pose.wingSweep=pose.flight*(winged?.093:.246)
        pose.probe=settled
      }
    }
  }
  const predator=motion==='stride'
  const transition=model.anchors.skin&&tracked?gaitTransition(model,motion,a):null
  return function sample(seconds=world.time) {
    now=seconds
    if(gait)contacts.locate(a,actor,seconds)
    else if(a!==actor){
      const blend=p.juvenile?smooth(.32,1,a.age):1-smooth(1,1.47,a.age)
      a.rigLength=actor.rigLength*(1+blend*(length-1))
    }
    const age=seconds-a.since
    climb=bird?null:activeClimb(a)
    heading=climb?a.climbYaw:a.heading
    const speed=(climb?abs(a.climbSpeed):hypot(a.vx,a.vz))/a.rigLength
    const pace=hypot(speed,a.turnRate*(climb?p.reach*.64:pivotRadius(p)))
    if(climb)climbing.sample(a.climbTravel,0,seconds,base)
    else sampleSurface(chart,p,a,seconds,base)
    // A shore species can use both charts. Comparing along the local
    // normal also works on the far side of a planet. In shallow water
    // the ground still supports the feet, even when the actor is eating.
    if(wader){
      input.waterLevel=0
      if(ground!==water&&(a.state==='peck'||a.recentStrike?.billY<0&&age<.7)){
        water.sample(a.x,a.z,seconds,support)
        input.waterLevel=clamp(axis.subVectors(support.position,base.position).dot(base.up),0,-model.foot*.71)
      }
    }
    let afloat=shoreBird&&ground===water
    let diveDepth=0
    if(aquatic||shoreBird) {
      if(shoreBird)input.immersion=1
      if(ground!==water){
        ground.sample(a.x,a.z,seconds,support)
        const depth=axis.subVectors(base.position,support.position).dot(base.up)
        const draft=shoreBird?(-model.foot-model.anchors.width[1]*.26):-model.foot*(key==='otter'?1.21:1.116)
        afloat=depth>draft*a.rigScale
        if(key==='otter'&&afloat)diveDepth=clamp(-a.y,0,max(0,depth+1.54*model.foot*a.rigScale))
        if(shoreBird){
          const level=depth/max(.0001,draft*a.rigScale)
          // A separate ankle needs room for a half-turn, not just
          // enough depth to float the trunk.
          input.immersion=model.anchors.paddleTip?smooth(.64,1.76,level):smooth(.68,1.42,level)
          input.bed=support
        }
        if(shoreBird?!input.immersion:!afloat)sampleSurface(ground,p,a,seconds,base)
      }
      input.afloat=afloat
    }
    axis.copy(base.forward).multiplyScalar(cos(heading)).addScaledVector(base.across,sin(heading))
    orient(frame,base.up,axis)
    frame.position.copy(base.position)
    input.seconds=seconds
    input.actionTime=max(0,age)
    input.actionRemaining=undefined
    if(a.state==='roll'||a.state==='wallow'||a.state==='dust-bathe'){
      const dust=a.state==='dust-bathe',duration=a.until-a.since
      if(duration<(dust?11.999:15.999)){
        const left=max(0,a.until-seconds)
        if(duration<=(dust?4.25:5.43))input.actionTime=min(input.actionTime,left)
        else input.actionRemaining=left
      }
    }
    input.heading=heading
    input.pathDistance=a.distance/a.rigLength
    if(groundStride) {
      input.turning=abs(a.turnRate)*pivotRadius(p)>.011
      const length=strideLength(key,p,a.state,climb?p.speed:speed,afloat)
      input.stridePhase=aquatic&&!afloat?a.phase/TAU+input.pathDistance/length:a.stridePhase
      input.strideSeconds=pace>.005?clamp(length/pace,small||key==='house-mouse'?.064:.132,2.4):undefined
    }
    if(entry.motion==='signal'||entry.motion==='glimmer'){
      const site=world.site
      input.hour=site.hour
      input.sunrise=site.sunrise
      input.sunset=site.sunset
      input.weather=site.weather
      input.artificialLight=site.artificialLight||!a.active
    }
    if(key==='earthworm')input.suspension=a.captor!=null&&
      world.profiles[world.get(a.captor)?.key]?.attack==='peck'?smooth(.06,.206,age):0
    if(entry.motion==='signal')input.wingOpen=clamp(max(a.y>0.035?1:0,a.wing))
    if(entry.motion==='hawking'||entry.motion==='signal') {
      input.bank=a.bank
      input.pitch=a.pitch
    }
    if(entry.kind==='reptile') input.bite=a.state==='snap'?smooth(-.004,.114,age):
      a.state==='eat'?1-smooth(.047,.39,age):0
    input.alarm=a.state==='withdraw'||a.state==='freeze'?1:a.alert*0.56
    if(entry.pack==='gastropods'){
      // An animal can be startled again halfway through emerging.
      // Evaluate both phases from event times, including after culling.
      const open=key==='roman-snail'?7.6:4.29
      if(a.state==='withdraw'){
        const from=a.previousCalmAt>0?1-clamp((a.since-a.previousCalmAt)/open):0
        input.alarm=from+(1-from)*clamp(age/(key==='roman-snail'?.776:2.28))
      }else input.alarm=a.calmAt>0?1-clamp((seconds-a.calmAt)/open):0
    }
    const strike=a.attack??a.recentStrike
    attack=strike&&seconds-strike.start<strike.duration+(key==='red-fox'?.573:.239)?strike:null
    const feeding=a.state==='eat'||a.state==='feed'||a.state==='bite'
    const sleeping=a.state==='sleep'||a.state==='rest'
    const watching=a.state==='freeze'||a.alert>.41
    const moving=pace>max(.004,p.speed*.047)
    if(tracked){
      input.gait=moving?travelGait(key,p,a.state,speed,afloat):'idle'
      input.strideWeight=smooth(.001,p.speed*.337,pace)
      if(p.climb) {
        input.onTrunk=climb
        input.climbing=climb?smooth(-climb.lead*.82,climb.lead*.62,a.climbTravel):0
        input.climbCorner=climb?smooth(-climb.lead,-climb.lead*.35,a.climbTravel)*
          (1-smooth(climb.lead*.56,climb.lead*1.41,a.climbTravel)):0
      }
      if(climb) {
        input.gait=motion==='bound'?'bound':'walk'
        input.strideWeight*=.72
      }else if(aquatic) {
        if(feeding) input.gait='forage'
        else if(!moving&&watching)input.gait='alert'
        else if(!moving&&sleeping&&!afloat&&key==='otter')input.gait='rest'
        if(!moving)input.strideWeight=0
        input.lookDown=feeding?smooth(-.04,.146,age)*(afloat?.46:.934):undefined
        if(key==='otter'){
          const strike=afloat&&a.state==='bite',hold=afloat&&a.state==='eat'&&a.carry!=null
          const u=strike?clamp(age/(a.attack?.duration??.19)):0
          input.submerged=clamp(diveDepth/(-model.foot*.967*a.rigScale))
          input.feedingFish=hold&&world.get(a.carry)?.key==='roach'
          input.bite=strike?smooth(.012,.471,u)*(1-.61*smooth(.691,1,u)):
            hold?.39*(1-smooth(.242,.729,age)):0
          input.jawAim=strike?smooth(.002,.501,u):hold?1-smooth(.323,.784,age):0
          if(strike||hold){
            input.gait='swim'
            input.lookDown=0
            input.lookYaw=0
          }else input.lookYaw=undefined
        }
      } else if(motion==='hoof') {
        input.suckle=0
        if(a.state==='suckle'&&a.milkPoint){
          const point=a.milkPoint
          ground.point(point.x,point.z,seconds,latch)
          latch.sub(base.position).addScaledVector(base.up,point.y)
          const x=latch.dot(frame.forward)/a.rigLength
          const y=latch.dot(frame.up)/a.rigScale
          const z=latch.dot(frame.across)/a.rigScale
          input.milkPoint=latch.set(x,y,z)
          input.suckle=smooth(.03,.61,age)*smooth(0,.61,a.until-seconds)
        }
        if(['roll','wallow','ruminate'].includes(a.state))input.gait=a.state
        else if(feeding) input.gait=p.family==='pig'?'root':'graze'
        else if(!moving&&watching)input.gait='alert'
        else if(sleeping){
          input.gait='rest'
          if(a.state==='sleep')input.actionRemaining=a.active?max(0,a.until-seconds):Infinity
        }
      } else if(key==='hedgehog') {
        if(watching||a.state==='withdraw')input.gait='curl'
        else if(feeding)input.gait='forage'
        input.lookDown=a.state==='eat'?1.06+.069*sin(17.2*seconds):a.state==='bite'?smooth(0,.098,age):undefined
        input.lookYaw=attack||a.state==='eat'?0:undefined
      } else if(key==='european-mole'&&a.state==='burrow')input.gait='dig'
      else if(!predator) {
        if(feeding) input.gait='forage'
        else if(!moving&&watching)input.gait='alert'
        else if(sleeping&&motion==='prowl')input.gait='rest'
      }
    }
    if(predator) {
      if(attack?.style==='pounce') input.gait='jump'
      else if(a.state==='herd'||a.state==='stalk')input.gait=a.state
      else if(a.state==='bark')input.gait='bark'
      else if(a.state==='sleep') input.gait='sleep'
      else if(a.state==='rest'&&a.hunger<.63)input.gait='sit'
      if(!a.active&&input.gait==='sleep')input.actionRemaining=Infinity
      else if(a.active&&(input.gait==='sit'||input.gait==='sleep')&&a.until>a.since)
        input.actionRemaining=max(0,a.until-seconds)
      input.actionStyle=attack?.style
      input.sniff=a.state==='forage'?smooth(0,.29,age):0
      input.bite=a.state==='eat'?0.49+0.49*sin(14*seconds):0
      input.lookDown=a.state==='eat'||a.state==='feed'?smooth(-.038,0.168,age)*(.946+.048*sin(seconds*11)):a.state==='stalk'||a.state==='herd'?.215:0
      input.lookYaw=a.state==='eat'||a.state==='stalk'||attack?0.026*sin(3.21*seconds):undefined
      input.jumpSeconds=attack?.effort
      if(attack) input.jumpPhase=(now-attack.start-attack.windup)/attack.effort
      else input.jumpPhase=undefined
    }
    if(entry.motion==='hop') {
      const hop=a.hop??a.recentHop
      input.hopPhase=hop?(now-hop.at)/hop.duration:-.74
      input.hopDistance=hop?hypot(hop.tx-hop.x,hop.tz-hop.z)/a.rigLength:0
      input.hopRise=hop?max(0,a.y-hop.y-(hop.ty-hop.y)*clamp(input.hopPhase))/a.rigScale:0
    }
    if(a.captor!=null&&tracked){
      input.gait='idle'
      input.strideWeight=0
      input.afloat=false
    }
    transition?.begin(input)
    const pose=bird?bird(input,base):evaluate(input)
    if(!pose) return null
    if(!bird) {
      if(entry.motion==='hop')pose.rise=a.y
      const burrow=a.state==='burrow'?smooth(0,0.47,age)*model.span*0.089:0
      if(!native) {
        orient(pose,frame.up,frame.forward)
        pose.position.copy(base.position).addScaledVector(base.up,a.y-burrow-
          (p.submerged?0:model.foot*a.rigScale))
        if(pose.feet?.length&&entry.kind==='insect') {
          pose.contact=null
          insectFeet(pose,pace)
        }
        if(entry.kind==='insect'&&p.air) {
          pose.flight=clamp(max(a.y>0.035&&a.state!=='feed'?1:0,a.wing))
          if(visitor)visitFlower(pose,age,seconds)
          else pose.contact=null
        }
      } else {
        // The swim rig has already lowered its torso during the kick.
        // Only add depth beyond that drop, up to the local bed.
        const height=climb||predator&&attack?.style==='pounce'?0:key==='otter'&&a.y<0?
          -diveDepth-model.foot*.967*a.rigScale*input.submerged:a.y
        if(resize) {
          sizePoint(pose.position,a,frame)
          if(pose.paws)for(const paw of pose.paws) {
            sizePoint(paw.position,a,frame)
            if(paw.toe)sizePoint(paw.toe,a,frame)
          }
        }
        pose.position.addScaledVector(base.up,height-burrow)
        if(!climb&&pace<0.003&&entry.pack!=='reptiles') orient(pose,frame.up,frame.forward)
      }
      if(aquatic)pose.afloat=afloat
      transition?.end(pose,base)
      if(tracked&&model.anchors.nose) {
        mouth.fromArray(model.anchors.nose)
        if(predator) {
          const s=model.anchors.scale
          mouth.x-=.009*s
          mouth.y-=.014*s
        }else if(motion==='bound'||key==='hedgehog')mouth.y-=.012*model.anchors.scale
        if(key==='otter'&&model.anchors.lip){
          mouth.fromArray(model.anchors.lip)
          axis.copy(mouth).applyMatrix4(pose.skin[9])
          mouth.applyMatrix4(pose.skin[4]).lerp(axis,.5)
          if(pose.meal)mouth.lerp(pose.meal.grip,pose.meal.transfer)
        }else mouth.applyMatrix4(pose.skin[9]??pose.skin[4])
      } else if(entry.kind==='reptile') {
        mouth.fromArray(model.anchors.snout).applyMatrix4(pose.skin[model.anchors.headBone])

      } else if(tip&&pose.transforms?.head) {
        if(a.state==='tongue') pose.transforms.head.multiply(matrix.makeRotationZ(0.12))
        mouth.copy(tip).applyMatrix4(pose.transforms.head)
      } else mouth.set(min(p.reach,0.4*model.span),0,0)
      orient(lookBase,pose.up,pose.forward,pose.bank,pose.pitch)
      lookBase.position.copy(pose.position)
      pose.grip??=new Vector3()
      offset(pose.grip,lookBase,mouth.x*a.rigLength,mouth.y*a.rigScale,mouth.z*a.rigScale)
    }
    pose.scale=a.rigScale
    pose.aspect=a.rigLength/a.rigScale
    if(a.state==='nurse')pose.action='Nursing'
    if(a.state==='suckle')pose.action='Suckling'
    if(a.state==='seek-milk')pose.action='Approaching mother'
    pose.visible=!a.hidden&&!a.removed
    pose.state=a.state
    pose.seconds=seconds
    if(a.captor!=null) {
      const carrier=world.get(a.captor)
      if(carrier&&smallPrey(a.key)) {
        const hang=smooth(0,0.26,seconds-a.since)
        suspendSmall(pose,model,hang,.214*sin(9*age)*hang)
      }
    }
    return pose
  }
}


// An optional batched Three.js layer. Loading, world time and budgets stay
// with the host. A missing pack is reported, not synchronously fetched.
function makeWildlifeLayer({parent,world,models,ground=flat,water=ground,batchFar=true,castShadow=false}={}) {
  if(!parent?.isObject3D||!world?.actors||!(models instanceof Map)) throw new TypeError('Expected a scene, wildlife world and loaded models')
  const root=new Group()
  root.name='Wildlife'
  parent.add(root)
  const rigs=new Map(),groups=new Map(),poses=new Map(),requested=new Map(),missing=new Set(),counts=new Map()
  const visual={},chartPoint=makeFrame(),grasp=new Vector3()
  const origin=new Vector3(),point=new Vector3(),norm=new Vector3(),direction=new Vector3(),base=makeFrame()
  const stats={visible:0,near:0,close:0,far:0,calls:0,triangles:0,culled:0,sampled:0,missing:0}
  const keys=['visible','near','close','far','calls','triangles','culled']
  const q=new Quaternion(),size=new Vector3(),matrix=new Matrix4(),inverse=new Matrix4()
  let disposed=false,tongues
  function line(a,b,f,n) {
    if(!tongues) {
      tongues=new InstancedMesh(new CylinderGeometry(0.00094,0.0014,1,6),
        new MeshStandardMaterial({color:0xbe6462,roughness:0.47}),64)
      tongues.name='Frog tongues'
      tongues.frustumCulled=false
      root.add(tongues)
    }
    direction.subVectors(b,a)
    const length=direction.length()*f
    if(length<0.0001||n>=64) return n
    direction.normalize()
    point.copy(a).addScaledVector(direction,length*0.5)
    matrix.compose(point,q.setFromUnitVectors(Up,direction),size.set(1,length,1))
    tongues.setMatrixAt(n,matrix.premultiply(inverse))
    return n+1
  }
  function update(view=null,seconds=world.elapsed) {
    if(disposed) throw new Error('Disposed wildlife layer')
    for(const k of keys) stats[k]=0
    stats.sampled=stats.missing=0
    poses.clear();requested.clear();missing.clear()
    counts.clear()
    const time=max(0,seconds-1/30)
    for(const [id,rig] of rigs) {
      if(world.get(id)!==rig.actor||models.get(rig.actor.key)!==rig.model) rigs.delete(id)
    }
    for(const a of world.actors) {
      if(a.hidden||a.removed) continue
      const model=models.get(a.key)
      if(!model){missing.add(a.key);stats.missing++;continue}
      const rule=world.profiles[a.key],chart=rule.water?water:ground
      world.interpolate(a.id,visual,seconds)
      // Reject ground animals with one height lookup. Allow for any slope
      // by expanding the sphere from the contact point to the model centre.
      let radius=model.radius*1.52*max(1,a.rigLength,a.rigScale)
      if(view&&chart.point&&visual.y===0) {
        chart.point(visual.x,visual.z,time,origin)
        radius+=abs(model.foot)
      } else {
        sampleSurface(chart,rule,visual,time,base)
        origin.copy(base.position).addScaledVector(base.up,visual.y-model.foot)
      }
      if(view&&!view.visible(origin,radius)) {stats.culled++;continue}
      let rig=rigs.get(a.id)
      if(!rig||rig.model!==model) {
        const display=Object.create(a)
        rig={actor:a,model,display,sample:makeWildlifePose({world,actor:display,ground,water,model}),next:-Infinity,
          state:null,pose:null,center:origin.clone()}
        rigs.set(a.id,rig)
      }
      const distance=view?view.eye.distanceTo(origin)/(model.span*a.rigLength):0
      const moving=a.carry!=null||a.captor!=null||a.attack||a.hop||a.alarm!=null||activeClimb(a)
      const interval=moving||distance<14?0:distance<37?1/15:distance<82?1/8:1/4
      if(!rig.pose||a.state!==rig.state||seconds+1e-8>=rig.next||seconds<rig.at||!interval) {
        Object.assign(rig.display,visual)
        rig.pose=rig.sample(time)
        rig.next=seconds+interval
        rig.at=seconds
        rig.state=a.state
        rig.center.copy(origin)
        stats.sampled++
      } else {
        norm.subVectors(origin,rig.center)
        rig.pose.position.add(norm)
        rig.pose.grip?.add(norm)
        if(rig.pose.feet)for(const foot of rig.pose.feet)foot.position.add(norm)
        if(rig.pose.paws)for(const paw of rig.pose.paws){paw.position.add(norm);paw.toe?.add(norm)}
        rig.center.copy(origin)
      }
      if(!rig.pose?.visible) continue
      poses.set(a.id,rig.pose)
      counts.set(a.key,(counts.get(a.key)??0)+1)
    }
    root.updateWorldMatrix(true,false)
    inverse.copy(root.matrixWorld).invert()
    let n=0
    for(const [id,pose] of poses) {
      const a=world.get(id)
      if(a.captor!=null) {
        const owner=poses.get(a.captor)
        if(owner?.grip) {
          const age=time-a.since,settle=smooth(0,0.246,age)
          const host=world.get(a.captor),profile=world.profiles[host.key]
          const leap=profile.attack==='pounce',tongue=profile.attack==='tongue'
          const hanging=profile.attack==='peck'&&a.key==='earthworm'
          const grab=tongue?smooth(-.037,.078,age):leap?smooth(.036,.32,age):smooth(-.026,.091,age)
          const pickup=a.pickup
          const fish=world.profiles[a.key].submerged
          const catchAtBill=fish&&profile.attack==='peck'
          const meal=fish&&owner.meal
          const floor=fish?0:models.get(a.key).foot*a.rigScale
          if(pickup) {
            const chart=world.profiles[a.key].water?water:ground
            chart.sample(pickup.x,pickup.z,time,chartPoint)
            grasp.copy(chartPoint.position).addScaledVector(chartPoint.up,pickup.y-floor)
            direction.copy(chartPoint.forward).multiplyScalar(cos(pickup.heading)).addScaledVector(chartPoint.across,sin(pickup.heading))
            const angle=Math.atan2(owner.forward.dot(chartPoint.across),owner.forward.dot(chartPoint.forward))+
              (hanging?1.109:0)
            const turn=Math.atan2(sin(angle-pickup.heading),cos(angle-pickup.heading))
            direction.applyAxisAngle(chartPoint.up,-turn*(hanging?smooth(.045,.194,age):settle))
            if(meal)direction.applyAxisAngle(chartPoint.up,1.379*smooth(.107,.472,age))
            if(catchAtBill)direction.applyAxisAngle(chartPoint.up,.551*smooth(.033,.276,age))
          } else direction.copy(owner.forward)
          if(hanging)orient(pose,owner.up,direction)
          else orient(pose,owner.up,direction,0.13*settle,settle*(-0.19+0.078*sin(9*time)))
          pose.position.copy(owner.grip).addScaledVector(pose.up,fish?0:models.get(a.key).foot*0.57)
          if(pickup)pose.position.lerp(grasp,1-grab)
          if(tongue) {
            n=line(owner.grip,pose.position,1,n)
            pose.scale*=1-0.98*smooth(.054,.17,age)
          }
          if(profile.attack==='peck') {
            if(catchAtBill){
              const pass=smooth(.449,.761,age)
              pose.scale*=1-.984*pass
              pose.position.lerp(point.setFromMatrixPosition(owner.transforms.head)
                .applyMatrix4(matrix.makeBasis(owner.forward,owner.up,owner.across).setPosition(owner.position)),.968*pass)
            }else pose.scale*=1-0.86*smooth(0.21,0.744,age)
            if(!fish&&pickup)pose.position.addScaledVector(chartPoint.up,max(0,-floor*pose.scale-
              point.subVectors(pose.position,chartPoint.position).dot(chartPoint.up)))
          }
          if(profile.attack==='snap'||profile.attack==='bite') {
            const swallow=meal?meal.swallow:smooth(.104,.749,age)
            pose.scale*=1-.897*swallow
            const span=models.get(a.key).span*pose.scale
            pose.position.addScaledVector(owner.forward,(meal?.26*(1-smooth(.088,.46,age)):fish?.26:.31)*span*grab)
            pose.position.addScaledVector(owner.up,(fish?-.009:-.058)*span*grab)
            if(meal)pose.position.addScaledVector(owner.forward,-.067*swallow*host.rigScale)
          }
          if(pose.paws&&smallPrey(a.key))suspendedPaws(pose,models.get(a.key))
          if(pose.feet)for(const f of pose.feet) {
            offset(f.position,pose,f.x,f.y??models.get(a.key).foot,f.z)
            f.up.copy(pose.up)
            f.planted=false
          }
        }
      }
      if(a.state==='tongue'&&pose.grip) {
        const b=poses.get(a.target)
        if(b) n=line(pose.grip,b.position,smooth(0.009,0.067,time-a.since),n)
      }
    }
    if(tongues) {
      tongues.count=n
      tongues.visible=n>0
      if(n) {tongues.instanceMatrix.needsUpdate=true;stats.calls++;stats.triangles+=tongues.geometry.index.count*n/3}
    }
    for(const [key,count] of counts) {
      let slot=groups.get(key)
      if(!slot||slot.capacity<count||slot.group.model!==models.get(key)) {
        const capacity=2**Math.ceil(Math.log2(count))
        slot?.group.dispose()
        const group=makeAnimalGroup(root,models.get(key),capacity,{batchFar})
        if(castShadow) for(const row of group.parts) row.mesh.castShadow=!row.side&&!row.coarse
        slot={group,capacity}
        groups.set(key,slot)
      }
      requested.set(key,slot.group)
      slot.group.reset(view)
    }
    for(const [id,pose] of poses) requested.get(world.get(id).key).place(pose)
    for(const [key,{group}] of groups) {
      if(!requested.has(key)) {
        if(group.model!==models.get(key)) {
          group.dispose()
          groups.delete(key)
          continue
        }
        if(!group.root.visible) continue
        group.reset(view)
      }
      const report=group.finish()
      for(const k of keys) stats[k]+=report[k]
    }
    return stats
  }
  function dispose() {
    if(disposed)return
    disposed=true
    for(const {group} of groups.values()) group.dispose()
    tongues?.geometry.dispose();tongues?.material.dispose();tongues?.dispose()
    groups.clear();rigs.clear();poses.clear();requested.clear();missing.clear();counts.clear()
    root.removeFromParent()
  }
  return {root,stats,poses,missing,update,dispose}
}

return {makeWildlifePose,makeWildlifeLayer}
})();
// animaJS/src/catalog.js
const m_catalog=(()=>{
const {Float32BufferAttribute,Uint16BufferAttribute,Vector3}=three;

function readScenes(gltf) {
  if (!gltf?.scenes?.length) throw new TypeError('Expected gltf.scenes')
  const entries = new Map()
  for (const scene of gltf.scenes) {
    const { key, span, foot, head, kind, anchors = {} } = scene.userData
    if (!key || entries.has(key) || !Number.isFinite(span) || span <= 0 || !Number.isFinite(foot)) {
      throw new TypeError('Invalid or duplicate insect scene: ' + key)
    }
    const found = new Set()
    let radius = 0
    const parts = scene.children.map(mesh => {
      const { part, side, role, row, limb, paddle, copies=1 } = mesh.userData
      let geo = mesh.geometry
      const mat = mesh.material
      if (!mesh.isMesh || !part || found.has(part) || !Number.isSafeInteger(copies) || copies<1 || !geo?.hasAttribute('color') ||
        !geo.hasAttribute('position') || !mat?.isMaterial || mesh.scale.distanceToSquared(unit) > 1e-12 ||
        Math.abs(mesh.quaternion.w) < 0.999999 || (side != null && Math.abs(side) !== 1)) {
        throw new TypeError('Invalid local insect part: ' + key + '/' + part)
      }
      found.add(part)
      // WebGPU has no unorm16x3 vertex format. Preserve the source GLTF for
      // other consumers and leave RGBA membranes intact.
      const colors = geo.getAttribute('color')
      if (colors.itemSize === 3 && colors.array.BYTES_PER_ELEMENT < 4) {
        const rgb = new Float32BufferAttribute(new Float32Array(colors.count * 3), 3)
        for (let i = 0; i < colors.count; i++) rgb.setXYZ(i, colors.getX(i), colors.getY(i), colors.getZ(i))
        geo = geo.clone()
        geo.setAttribute('color', rgb)
      }
      if (anchors.skin) {
        const ids=geo.getAttribute('_bones'),weights=geo.getAttribute('_blend')
        const size=anchors.skin
        if (!ids || !weights || !Number.isInteger(size) || size<1 || size>256 ||
            ids.itemSize!==4 || weights.itemSize!==4 || ids.count!==colors.count || weights.count!==colors.count)
          throw new TypeError('Invalid skin: '+key)
        if(geo===mesh.geometry) geo=geo.clone()
        const joints=new Uint16BufferAttribute(new Uint16Array(ids.count*4),4)
        const blend=new Float32BufferAttribute(new Float32Array(ids.count*4),4)
        for(let i=0;i<ids.count;i++) {
          let sum=0
          for(let j=0;j<4;j++) {
            const id=ids.getComponent(i,j),w=weights.getComponent(i,j)
            if(!Number.isInteger(id)||id<0||id>=size||!(w>=0&&w<=1)) throw new TypeError('Invalid skin weight: '+key)
            joints.array[4*i+j]=id
            blend.array[4*i+j]=w
            sum+=w
          }
          if(Math.abs(sum-1)>0.001) throw new TypeError('Unnormalized skin: '+key)
        }
        geo.deleteAttribute('_bones').deleteAttribute('_blend')
        geo.setAttribute('skinIndex',joints).setAttribute('skinWeight',blend)
      }
      if (!geo.boundingSphere) geo.computeBoundingSphere()
      const bound = geo.boundingSphere
      radius = Math.max(radius, mesh.position.length() + bound.center.length() + bound.radius)
      const triangles = (geo.index?.count ?? geo.getAttribute('position').count) / 3
      return { part, side, role, row, limb, paddle, copies, pivot: mesh.position.clone(), geo, mat, triangles }
    })
    if (!found.has('body')) throw new TypeError('Missing body: ' + key)
    const { fit, focus, feet, motion, joints } = scene.userData
    if (joints) {
      const point = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)
      const limbs = new Set(parts.filter(p => p.limb != null).map(p=>p.limb))
      if (joints.length !== 6 || feet?.length !== 6 || limbs.size !== 6 ||
        joints.some((joint,i) => !limbs.has(i) || !point(feet[i]) || !point(joint.knee) || !point(joint.ankle) ||
          !(joint.radius>0 && joint.girth>0) || ![0,1,2].includes(joint.row))) {
        throw new TypeError('Invalid joint anchors: ' + key)
      }
    }
    if (kind) radius=Math.max(radius,span*0.82)
    // Keep the baked level when the host only streams a distant GLB.
    const lod = scene.userData.lod === 1 ? 1 : 0
    entries.set(key, { key, span, foot, head, anchors, radius, parts, fit, focus, feet, motion, joints, kind, lod })
  }
  return entries
}
const unit = new Vector3(1, 1, 1)

/** Allows a host to pass its own preloaded and verified GLTFs. No I/O. */
function insectLibrary(gltf, distant = null) {
  const models = readScenes(gltf)
  if (distant) {
    const coarse = readScenes(distant)
    if (models.size !== coarse.size) throw new TypeError('LOD catalogue size mismatch')
    for (const [key, model] of models) {
      const low = coarse.get(key)
      if (!low || low.span !== model.span || low.foot !== model.foot || model.parts.length !== low.parts.length ||
        model.anchors.skin !== low.anchors.skin || JSON.stringify(model.joints) !== JSON.stringify(low.joints) || JSON.stringify(model.feet) !== JSON.stringify(low.feet) ||
        model.parts.some(p => !low.parts.some(q => q.part === p.part && p.side === q.side &&
          p.role === q.role && p.row === q.row && p.limb === q.limb && p.paddle === q.paddle && p.copies === q.copies &&
          p.pivot.distanceToSquared(q.pivot) < 1e-14))) {
        throw new TypeError('Incompatible LOD: ' + key)
      }
      model.distant = low
      model.radius = Math.max(model.radius, low.radius)
    }
  }
  return models
}

/** Only the owner may release the shared GLB resources, once all groups are gone. */
function disposeInsectLibrary(models) {
  const resources = new Set()
  for (const model of models.values()) {
    for (const lod of [model, model.distant, model.close]) {
      for (const part of lod?.parts ?? []) {
        resources.add(part.geo)
        resources.add(part.mat)
        // The GLB owns its pigment. Releasing a generated close material
        // separately decrements the reference count of shared coat tiles.
        if (lod!==model.close && part.mat.map) resources.add(part.mat.map)
      }
    }
  }
  for (const resource of resources) resource.dispose()
  models.clear()
}

return {insectLibrary,disposeInsectLibrary}
})();
// animaJS/src/ecology.js
const m_ecology=(()=>{
const {animalSpecies,regionalAnimalKeys}=m_animals;

// Deliberately small, editable art-direction presets for Central Europe.
// Evaluate when a tile or its weather changes, never once per animal draw.
const biomes=Object.freeze({
  meadow:'Meadow',garden:'Garden',hedgerow:'Hedgerow',farmland:'Farmland',
  woodland:'Woodland',pond:'Pond margin',river:'Riverbank',town:'Town',alpine:'Alpine slopes',
})
const locations={}
const garden='garden hedgerow woodland town'
const bloom='meadow garden hedgerow farmland'
const edge='hedgerow woodland garden'
const banks='pond river'
const fields='farmland meadow hedgerow'
const patch=(keys,places,layer,cycle='day',start=1,end=12)=>{
  const biomes=Object.freeze(places.split(' '))
  for(const key of keys.split(' ')) locations[key]=Object.freeze({biomes,layer,cycle,start,end})
}
patch('dragonfly damselfly',banks,'shore','sun',5,9)
patch('pond-skater',banks,'water','day',3,10)
patch('hoverfly bumblebee honeybee',bloom,'flowers','sun',3,10)
patch('hawk-moth',bloom+' town','flowers','sun',4,10)
patch('red-mason-bee',bloom,'flowers','sun',3,6)
patch('ladybird',bloom,'grass','sun',3,10)
patch('earwig common-earwig',edge+' farmland','litter','night',4,10)
patch('house-fly','town garden farmland','ground','day',4,10)
patch('cockroach','town','buildings','night')
patch('peacock small-tortoiseshell brimstone comma',bloom+' woodland','flowers','sun',3,10)
patch('small-white red-admiral',bloom,'flowers','sun',4,10)
patch('orange-tip','meadow hedgerow garden woodland','flowers','sun',3,6)
patch('common-blue old-world-swallowtail marbled-white meadow-brown',bloom,'flowers','sun',5,9)
patch('speckled-wood','woodland hedgerow garden','flowers','sun',4,9)
patch('rose-chafer','garden meadow hedgerow woodland','flowers','sun',5,9)
patch('european-stag','woodland hedgerow garden','wood','dusk',5,8)
patch('firebug garden-ant','garden hedgerow meadow woodland town','ground','day',3,10)
patch('european-hornet','woodland garden hedgerow','canopy','day',4,10)
patch('great-green',fields+' garden','grass','day',6,10)
patch('glow-worm','meadow hedgerow woodland garden','grass','glow',6,7)
patch('lesser-glow-worm','woodland hedgerow meadow garden','air','glow',6,7)
patch('earthworm','garden meadow woodland hedgerow farmland pond river','soil','damp',3,11)
patch('european-mole','meadow garden farmland woodland hedgerow','soil','any')
patch('common-vole',fields,'grass','any')
patch('common-shrew','hedgerow woodland garden meadow pond','litter','any')
patch('edible-dormouse','woodland garden hedgerow','canopy','night',5,10)
patch('common-frog','pond river woodland garden meadow hedgerow','shore','frog',3,10)
patch('tree-frog','pond river hedgerow meadow','shrubs','frog',4,9)
patch('marsh-frog',banks,'shore','frog',4,10)
patch('fire-salamander','woodland river','litter','damp',3,10)
patch('alpine-salamander','alpine','ground','damp',5,9)
patch('wood-mouse','woodland garden hedgerow town farmland meadow','litter','night')
patch('roman-snail','garden hedgerow woodland meadow','litter','damp',4,10)
patch('red-slug','garden hedgerow woodland river pond meadow','litter','damp',3,11)
patch('common-mosquito','pond river garden woodland hedgerow town meadow','air','crepuscular',4,10)
patch('common-midge',banks+' garden meadow farmland','air','swarm',3,10)
patch('common-pipistrelle','town garden woodland hedgerow pond river meadow farmland','air','night',4,10)
patch('roach stickleback',banks,'water','any')
patch('domestic-cat','town garden hedgerow meadow farmland','ground','any')
patch('red-fox','woodland hedgerow farmland meadow garden town','ground','any')
patch('red-squirrel','woodland garden town hedgerow','canopy','day')
patch('hedgehog','garden hedgerow meadow woodland town','litter','night',4,10)
patch('brown-hare','farmland meadow hedgerow','grass','any')
patch('wild-rabbit','garden meadow farmland hedgerow town','grass','any')
patch('leveret',fields,'grass','any',2,10)
patch('rabbit-kit',bloom+' town','grass','any',3,10)
patch('mountain-hare','alpine woodland','grass','any')
patch('alpine-marmot','alpine','ground','day',4,10)
patch('european-hamster european-ground-squirrel','farmland meadow hedgerow','grass','day',4,10)
patch('badger polecat','woodland hedgerow garden farmland meadow river','litter','night')
patch('pine-marten','woodland hedgerow','canopy','night')
patch('stone-marten','garden hedgerow woodland town farmland','ground','night')
patch('stoat least-weasel','woodland hedgerow meadow farmland garden river alpine','grass','any')
patch('otter','river pond','shore','any')
patch('eurasian-beaver coypu muskrat','river pond','shore','any')
patch('water-vole','river pond meadow','shore','any')
const clearings='woodland meadow hedgerow farmland'
patch('red-deer red-hind roe-deer roe-doe fallow-deer fallow-doe sika-deer',clearings,'ground','any')
patch('red-deer-calf roe-fawn',clearings,'grass','any',5,10)
patch('wild-boar wild-sow',clearings+' river','ground','any')
patch('boar-piglet',clearings+' river','ground','any',2,11)
patch('chamois alpine-ibex','alpine','ground','day')
patch('mouflon','alpine woodland meadow','ground','day')
patch('european-bison','woodland meadow','ground','any')
patch('eurasian-elk','woodland meadow river pond','ground','any')
patch('reindeer','woodland alpine','ground','any')
patch('wolf',clearings+' alpine','ground','any')
patch('lynx brown-bear','woodland meadow alpine','ground','any')
patch('wildcat','woodland meadow hedgerow','ground','night')
patch('raccoon','river pond garden woodland town','ground','night')
patch('raccoon-dog golden-jackal',clearings+' river pond','ground','night')
patch('pheasant-hen grey-partridge',fields+' woodland','grass')
patch('common-quail',fields,'grass','day',4,10)
patch('capercaillie hazel-grouse','woodland alpine','ground')
patch('black-grouse','woodland meadow alpine','ground')
patch('rock-ptarmigan','alpine','ground')
patch('sand-lizard','meadow hedgerow garden farmland','ground','sun',4,9)
patch('wall-lizard','town hedgerow garden farmland','ground','sun',3,10)
patch('slow-worm','meadow garden hedgerow woodland','litter','any',4,9)
patch('grass-snake','pond river meadow hedgerow woodland','shore','day',4,9)
patch('smooth-snake','meadow hedgerow woodland farmland','ground','sun',4,9)
patch('adder','meadow hedgerow woodland alpine','ground','sun',4,9)
patch('blackbird',garden+' meadow','shrubs')
patch('robin blue-tit great-tit wren chaffinch',garden,'shrubs')
patch('house-sparrow','town farmland garden hedgerow','buildings')
patch('goldfinch',bloom+' town','shrubs')
patch('yellowhammer linnet tree-sparrow pheasant',fields,'grass')
patch('skylark','meadow farmland','grass')
patch('white-wagtail','river pond meadow farmland town','ground')
patch('starling',bloom+' town','canopy')
patch('barn-swallow','farmland meadow pond river town','air','day',4,9)
patch('great-spotted-woodpecker green-woodpecker nuthatch',edge,'wood')
patch('jay song-thrush bullfinch',edge,'canopy')
patch('wood-pigeon','woodland farmland town garden hedgerow','canopy')
patch('cuckoo','woodland hedgerow pond meadow','canopy','day',4,8)
patch('feral-pigeon','town','buildings')
patch('collared-dove magpie carrion-crow','town garden farmland meadow hedgerow','canopy')
patch('house-martin swift','town farmland river pond','air','day',4,9)
patch('jackdaw black-redstart','town farmland alpine','buildings')
patch('buzzard red-kite kestrel',fields+' town','air')
patch('peregrine','town alpine river farmland','air')
patch('sparrowhawk',garden,'air')
patch('tawny-owl',garden,'canopy','night')
patch('barn-owl',fields+' town','air','night')
patch('eagle-owl','woodland alpine river','canopy','night')
patch('white-stork','meadow farmland pond river','shore','day',3,9)
patch('crane','pond river farmland meadow','shore')
patch('grey-heron great-egret kingfisher',banks,'shore')
patch('black-headed-gull cormorant',banks,'air')
patch('common-tern',banks,'air','day',4,9)
patch('mallard mute-swan greylag-goose canada-goose coot moorhen great-crested-grebe tufted-duck',banks,'water','any')
// Keep domestic stock on the farm unless the host explicitly places it.
patch('horse grey-horse draft-horse pony foal donkey cow simmental-cow highland-cow bull calf water-buffalo','farmland','ground','any')
patch('sheep ram lamb goat billy-goat goat-kid alpaca llama pig saddleback-pig piglet','farmland','ground','any')
patch('domestic-rabbit lop-rabbit','farmland garden','grass','any')
patch('border-collie shepherd-dog dachshund kitten persian-cat persian-kitten norwegian-forest-cat norwegian-forest-kitten siamese-cat siamese-kitten','farmland garden town','ground','any')
patch('rooster hen chick guinea-fowl turkey','farmland','ground')
patch('domestic-duck domestic-goose','pond farmland','water')
patch('haflinger friesian mule donkey-foal pony-foal','farmland','ground','any')
patch('brown-swiss angus galloway limousin jersey simmental-calf highland-calf buffalo-calf','farmland','ground','any')
patch('heath-sheep merino blackhead-sheep shorn-sheep pygmy-goat boer-goat alpine-goat','farmland','ground','any')
patch('mangalica vietnamese-pig miniature-pig alpaca-cria llama-cria','farmland','ground','any')
patch('runner-duck muscovy-duck domestic-drake duckling gosling','pond farmland','water')
patch('turkey-hen turkey-poult guinea-keet domestic-quail indian-peacock peahen','farmland garden','ground')
patch('domestic-pigeon','farmland garden town','buildings')
patch('german-giant dwarf-rabbit domestic-rabbit-kit guinea-pig','farmland garden','grass','any')
patch('house-mouse brown-rat black-rat','town farmland garden','ground','night')
patch('bernese-mountain-dog farm-dog farm-terrier labrador puppy black-cat white-cat calico-cat','farmland garden town','ground','any')
const habitatRules=Object.freeze(locations)

const seasonMonths={spring:5,summer:7,autumn:9,winter:1}
function readSite(site) {
  const {biome,range='europe',hour=14,season='summer',weather='sun',sunrise=6,sunset=19}=site
  const month=site.month??seasonMonths[season]
  if(range!=='europe'&&range!=='central')throw new RangeError('Expected europe or central as the animal range')
  if(!Object.hasOwn(biomes,biome)||!['sun','cloud','rain'].includes(weather)||
    !Number.isInteger(month)||month<1||month>12||!Number.isFinite(hour)||hour<0||hour>=24||
    !(sunrise>=0&&sunrise<sunset&&sunset<=24)||!Number.isFinite(sunrise+sunset))
    throw new RangeError('Expected a biome, local hour, weather and season or month')
  const nearWater=site.nearWater??(biome==='pond'||biome==='river')
  const wet=site.moisture??(weather==='rain'?0.94:nearWater?0.79:weather==='cloud'?0.51:0.28)
  const cover=site.cover??(biome==='woodland'||biome==='hedgerow'?0.85:0.33)
  if(!(wet>=0&&wet<=1&&cover>=0&&cover<=1&&Number.isFinite(wet+cover)))
    throw new RangeError('Moisture and cover must be between zero and one')
  return {biome,range,month,nearWater,wet,cover,rain:weather==='rain',bright:weather==='sun',
    afterRain:!!site.afterRain,twilight:hour>=sunset-1.6||hour<sunrise+1.6,
    night:hour>=sunset||hour<sunrise,dusk:hour>=sunset-1&&hour<sunset+3,
    flowers:site.flowers!==false,lit:!!site.artificialLight}
}

function inactive(key,rule,s) {
  if(!rule) return 'Outside the regional collection'
  if(s.range==='central'&&key==='reindeer') return 'Outside Central Europe'
  if(!rule.biomes.includes(s.biome)) return 'Different biome'
  if(s.month<rule.start||s.month>rule.end) return 'Out of season'
  if((rule.layer==='water'||rule.layer==='shore'&&['river','pond'].includes(s.biome)||
    ['dragonfly','damselfly','tree-frog','marsh-frog','water-vole'].includes(key))&&!s.nearWater) return 'Needs nearby water'
  if(rule.layer==='flowers'&&!s.flowers) return 'No flowers available'
  switch(rule.cycle) {
    case 'day':
    case 'sun':
      if(s.night) return 'Active by day'
      if(s.rain&&(rule.cycle==='sun'||key==='kestrel')) return 'Sheltering from rain'
      break
    case 'night':
      if(!s.night) return 'Active after sunset'
      break
    case 'crepuscular':
      if(!s.twilight) return 'Waiting for dusk or dawn'
      if(s.rain) return 'Sheltering from rain'
      break
    case 'swarm':
      if(!s.nearWater) return 'Needs nearby water'
      if(s.rain) return 'Sheltering from rain'
      break
    case 'dusk':
      if(!s.dusk) return 'Active around dusk'
      if(s.rain) return 'Sheltering from rain'
      break
    case 'glow':
      if(!s.night) return 'Waiting for sunset'
      if(s.lit) return 'Too much artificial light'
      if(s.rain) return 'Sheltering from rain'
      break
    case 'frog':
      if(!s.nearWater&&s.wet<0.63&&!s.rain) return 'Needs damp ground'
      if(!s.nearWater&&s.bright&&!s.night&&s.cover<0.56) return 'Needs shade or water'
      break
    case 'damp':
      if(s.afterRain&&s.wet>=0.62) break
      if(!s.rain&&s.wet<0.62) return 'Waiting for damp soil'
      if(!s.rain&&!s.night&&s.bright&&s.cover<0.72) return 'Waiting for shade'
      break
  }
  return null
}

/** Use before loading a pack. No model or renderer is needed. */
function animalActivity(key,site) {
  if(!Object.hasOwn(animalSpecies,key)) throw new RangeError('Unknown animal')
  const rule=habitatRules[key]
  const reason=inactive(key,rule,readSite(site))
  return {active:reason===null,reason,layer:rule?.layer??null}
}

function selectAnimals(site) {
  const sample=readSite(site)
  return regionalAnimalKeys.filter(key=>!inactive(key,habitatRules[key],sample))
}

return {biomes,habitatRules,animalActivity,selectAnimals}
})();
// animaJS/src/life-profiles.js
const m_life_profiles=(()=>{
const {animalSpecies,regionalAnimalKeys}=m_animals;
const {habitatRules}=m_ecology;

// Game-scale defaults, in metres and seconds. The groups below set locomotion,
// perception range, closest approach to an observer, rest and food choices.
// A host can override an individual profile when making its local population.
const profiles={}
const split=words=>Object.freeze([...new Set(words.split(' ').filter(Boolean))])
const flies='house-fly common-midge common-mosquito'
const small=flies+' garden-ant common-earwig earwig'
const insects=small+' ladybird firebug great-green rose-chafer'
const wings=flies+' hoverfly small-white meadow-brown common-blue'
const burrowers='common-vole wood-mouse common-shrew house-mouse'
const frogs='common-frog tree-frog marsh-frog'
const lizards='sand-lizard wall-lizard'
const snails='roman-snail red-slug'
const fish='roach stickleback'
const songbirds='house-sparrow tree-sparrow chaffinch robin goldfinch blackbird linnet starling blue-tit great-tit'
const worms='earthworm '+insects
const fliers='barn-swallow house-martin swift'
function assign(keys,defaults,changes={}) {
  for(const key of split(keys)) {
    const p={...defaults,...changes},entry=animalSpecies[key],habitat=habitatRules[key]
    if(!entry||!habitat||profiles[key]) throw new RangeError('Bad regional profile '+key)
    for(const field of ['food','prey','refuge','nursery']) p[field]=split(p[field]??'')
    p.key=key
    p.layer=habitat.layer
    p.kind=entry.kind
    p.reach??=Math.min(0.25,(entry.length??0.1)*0.43)
    p.hit??=Math.max(0.019,p.reach*0.49)
    p.breedFrom??=Math.max(3,habitat.start)
    p.breedTo??=Math.min(8,habitat.end)
    profiles[key]=Object.freeze(p)
  }
}
const bug={speed:0.067,dash:0.172,vision:0.35,alarm:0.15,refuge:'leaf grass litter',nursery:'leaf litter',
  food:'leaf',reach:0.007,hit:0.008,escape:'hide',attack:'bite'}
const flutter={...bug,speed:0.39,dash:0.86,vision:1.72,alarm:0.53,air:0.23,escape:'flush',
  food:'flower',refuge:'flower leaf grass',nursery:'leaf'}
assign('bumblebee hoverfly honeybee red-mason-bee hawk-moth',flutter,{nursery:'cavity nest leaf',speed:0.518})
assign('small-white brimstone orange-tip peacock small-tortoiseshell red-admiral common-blue meadow-brown old-world-swallowtail marbled-white comma speckled-wood',flutter)
assign('rose-chafer',flutter,{food:'flower fruit',nursery:'wood litter',speed:0.28})
assign('dragonfly damselfly',flutter,{attack:'snatch',prey:flies,speed:0.818,dash:1.46,food:'gnats',air:0.35,
  vision:2.4,reach:0.023,hit:0.028,nursery:'water',refuge:'reed leaf'})
assign('european-hornet',flutter,{prey:wings+' honeybee',attack:'snatch',food:'fruit flower',
  nursery:'cavity nest',reach:0.018,hit:0.032,speed:0.64,dash:1.45,air:0.49})
assign('house-fly',flutter,{food:'fruit litter flower',speed:0.239,dash:0.72,alarm:0.186,air:0.079,nursery:'litter'})
assign('common-mosquito common-midge',flutter,{speed:0.173,dash:0.374,air:0.306,social:0.38,alarm:0.14,
  nursery:'water',refuge:'reed leaf grass',food:'flower sap',vision:0.718})
assign('ladybird',bug,{prey:'',food:'aphids',speed:0.031,air:0.081,escape:'flush'})
assign('great-green',bug,{food:'grass leaf',prey:small,dash:0.48,air:0.087,escape:'jump'})
assign('earwig common-earwig cockroach',bug,{prey:'garden-ant',food:'litter fruit leaf',refuge:'wood litter stone'})
assign('garden-ant',bug,{food:'seed fruit sap',refuge:'nest soil',nursery:'nest',social:0.18,speed:0.028})
assign('firebug',bug,{food:'seed leaf',social:0.17,speed:0.029})
assign('european-stag',bug,{food:'sap fruit',refuge:'wood cavity',nursery:'wood',speed:0.06,air:0.215,escape:'flush'})
assign('pond-skater',bug,{food:'gnats',prey:flies,water:true,speed:0.137,dash:0.59,refuge:'reed water',nursery:'water'})
assign('lesser-glow-worm',flutter,{speed:.393,dash:.579,alarm:.116,vision:1.168,air:.186,aloft:true,
  food:'dew',refuge:'leaf grass',nursery:'soil',sex:'m'})
assign('glow-worm',bug,{speed:0.004,dash:0.013,alarm:0.044,refuge:'grass litter',food:'dew',nursery:'soil'})
assign('earthworm',bug,{speed:0.011,dash:0.033,alarm:0.136,escape:'burrow',refuge:'soil burrow',nursery:'soil',food:'litter soil'})
assign(snails,bug,{speed:0.0044,dash:0.007,vision:0.271,alarm:0.13,food:'leaf litter fruit',nursery:'soil',
  escape:'withdraw',refuge:'litter leaf stone',reach:0.026})
const mouse={speed:0.152,dash:0.744,vision:1.29,alarm:0.82,refuge:'burrow hedge grass wood',
  nursery:'burrow',food:'seed grass fruit',attack:'bite',reach:0.044,hit:0.026,escape:'hide'}
assign('common-vole',mouse)
assign('wood-mouse',mouse,{food:'seed nut fruit',speed:0.206,dash:0.897,prey:small})
assign('common-shrew',mouse,{speed:0.189,prey:worms+' red-slug',food:'larvae',refuge:'litter wood hedge burrow',nursery:'burrow litter'})
assign('european-mole',mouse,{speed:0.073,dash:0.218,vision:0.51,alarm:0.32,prey:'earthworm red-slug common-earwig',
  food:'larvae',refuge:'burrow soil',escape:'burrow',reach:0.075})
assign('edible-dormouse',mouse,{speed:0.134,dash:0.69,food:'nut fruit seed',refuge:'cavity tree wood',nursery:'cavity nest',climb:true})
assign('red-squirrel',mouse,{speed:0.44,dash:1.982,alarm:1.67,vision:3.8,food:'nut seed fruit',
  refuge:'tree cavity branch',nursery:'nest cavity tree',climb:true,reach:0.115})
assign('hedgehog',mouse,{speed:0.162,dash:0.429,alarm:0.91,vision:1.57,food:'larvae litter',
  prey:worms+' '+snails,escape:'freeze',refuge:'hedge litter wood',nursery:'litter hedge',reach:0.116})
assign('brown-hare',mouse,{speed:.54,dash:4.34,alarm:3.81,vision:6.51,
  refuge:'grass hedge',nursery:'grass hedge',food:'grass leaf',reach:.227,young:'leveret'})
assign('wild-rabbit',mouse,{speed:.397,dash:2.38,alarm:2.72,vision:5.25,
  refuge:'burrow grass hedge',nursery:'burrow',food:'grass leaf',reach:.162,social:.74,young:'rabbit-kit'})
assign('domestic-cat',mouse,{family:'domestic-cat',young:'kitten',speed:0.53,dash:2.1,vision:5.47,alarm:0.638,food:'bowl',clearance:.236,
  prey:burrowers+' '+lizards+' '+songbirds,refuge:'porch hedge wood',nursery:'porch shelter',
  attack:'pounce',reach:0.172,hit:0.118,stealth:0.32})
assign('red-fox',mouse,{speed:0.767,dash:3,vision:7.39,alarm:2.62,food:'fruit',
  prey:burrowers+' '+frogs+' wild-rabbit pheasant earthworm',refuge:'burrow hedge woodland',nursery:'burrow',
  attack:'pounce',reach:0.273,hit:0.173,stealth:0.448,breedTo:5})
assign('common-pipistrelle',flutter,{speed:2.14,dash:3.51,vision:3.87,air:1.32,alarm:0.76,aloft:true,
  attack:'snatch',prey:wings,food:'gnats',reach:0.032,hit:0.06,refuge:'cavity roof',nursery:'cavity roof'})
const herp={speed:0.092,dash:0.534,vision:0.97,alarm:0.47,refuge:'stone grass wood',nursery:'soil stone',
  food:'larvae',prey:small,reach:0.044,hit:0.035,attack:'snap',escape:'hide'}
assign(frogs,herp,{speed:0.113,dash:0.481,attack:'tongue',reach:0.082,hit:0.047,
  prey:insects,refuge:'water reed grass',nursery:'water',escape:'jump'})
assign('fire-salamander alpine-salamander',herp,{speed:0.054,dash:0.168,prey:worms+' red-slug',
  refuge:'wood stone litter',nursery:'water stone',reach:0.063})
assign(lizards,herp,{speed:0.167,dash:0.81,vision:1.63,alarm:0.91,bask:true,reach:.094})
assign('slow-worm',herp,{speed:0.055,dash:0.177,prey:'red-slug earthworm',reach:0.119,refuge:'grass wood litter'})
assign('grass-snake',herp,{speed:0.205,dash:0.76,vision:2.79,alarm:1.32,prey:frogs+' '+fish,
  reach:0.321,hit:0.096,refuge:'water reed wood',bask:true,food:''})
assign('adder smooth-snake',herp,{speed:0.144,dash:0.537,vision:1.84,alarm:0.942,prey:lizards+' '+burrowers+' slow-worm',
  reach:0.239,hit:0.091,stealth:0.29,bask:true,food:''})
assign(fish,herp,{speed:0.251,dash:0.712,vision:1.51,alarm:0.537,water:true,submerged:true,social:0.68,
  food:'plankton larvae',prey:flies,refuge:'reed water',nursery:'water reed',reach:0.056,hit:0.031})

// Distances, acceleration and reaction radii are game conventions. For
// adult coat variants use a shared family and explicit sexes. Young can
// follow a parent even when their coat and their adult's use different GLBs.
const browsers={speed:.908,dash:5.82,vision:13,alarm:7.53,escape:'hide',food:'grass leaf shoot fruit',
  refuge:'woodland thicket hedge',nursery:'thicket grass',reach:.72,hit:.23,social:4.63,clearance:.47}
function family(base,male,female,young,kid,breeding) {
  const pair={...base,family:male,breedFrom:breeding[0],breedTo:breeding[1]}
  assign(male,pair,{sex:'m'})
  assign(female,pair,{sex:'f',young})
  if(young) assign(young,pair,{...kid,juvenile:true,mother:female,adultMale:male,adultFemale:female})
}
family({...browsers,speed:1.04,dash:6.79,reach:1.09,clearance:.57},'red-deer','red-hind','red-deer-calf',
  {reach:.5,dash:4.92,clearance:.324},[9,10])
family({...browsers,speed:.752,dash:5.74,alarm:6.18,reach:.621,clearance:.337,social:3.1},'roe-deer','roe-doe','roe-fawn',
  {reach:.32,dash:3.72,clearance:.208},[7,8])
family({...browsers,reach:.871},'fallow-deer','fallow-doe',undefined,null,[10,11])
assign('sika-deer',browsers,{speed:.815,reach:.741,clearance:.408,breedFrom:9,breedTo:11})
family({speed:.714,dash:4.34,vision:9.11,alarm:4.63,escape:'hide',food:'acorn root nut fruit grain soil',
  refuge:'thicket woodland reed hedge',nursery:'thicket reed',reach:.873,hit:.155,attack:'bite',
  prey:'earthworm garden-ant',social:3.65,clearance:.443},'wild-boar','wild-sow','boar-piglet',
  {speed:.423,dash:2.99,reach:.316,clearance:.18,prey:''},[11,1])
assign('chamois alpine-ibex mouflon',browsers,{refuge:'ridge stone woodland',nursery:'ridge grass',
  speed:.688,dash:4.92,vision:11.2,reach:.679,clearance:.39,breedFrom:10,breedTo:12})
assign('european-bison',browsers,{speed:.934,dash:5.1,alarm:6.52,social:6.89,reach:1.47,clearance:.854,breedFrom:8,breedTo:10})
assign('eurasian-elk',browsers,{food:'shoot leaf reed grass',speed:1.12,dash:6.79,reach:1.31,clearance:.783,social:0,breedFrom:9,breedTo:10})
assign('reindeer',browsers,{food:'lichen grass leaf',speed:1.03,dash:6.3,reach:.96,social:5.61,breedFrom:9,breedTo:11})
const rabbits='brown-hare wild-rabbit mountain-hare leveret rabbit-kit'
const rabbitsPrey=burrowers+' water-vole european-hamster european-ground-squirrel '+rabbits
assign('leveret',mouse,{food:'grass leaf',refuge:'grass hedge',nursery:'grass',speed:.27,dash:1.53,vision:2.72,
  juvenile:true,mother:'brown-hare',adultMale:'brown-hare',adultFemale:'brown-hare',escape:'freeze',social:.73,reach:.087})
assign('rabbit-kit',mouse,{food:'grass leaf',speed:.216,dash:1.23,vision:2.45,alarm:1.27,refuge:'burrow grass hedge',
  juvenile:true,mother:'wild-rabbit',adultMale:'wild-rabbit',adultFemale:'wild-rabbit',social:.66,reach:.073})
assign('mountain-hare',mouse,{speed:.464,dash:3.68,alarm:3.72,vision:6.13,reach:.215,
  food:'leaf shoot grass',refuge:'grass ridge stone',nursery:'grass stone'})
assign('alpine-marmot',mouse,{speed:.323,dash:1.74,alarm:2.95,vision:5.41,social:1.13,reach:.283,food:'grass shoot root'})
assign('european-hamster european-ground-squirrel',mouse,{speed:.247,dash:1.24,alarm:1.61,vision:3.01,
  food:'seed grain grass',prey:'garden-ant',reach:.141})
const waterRodent={...mouse,water:true,speed:.41,dash:1.61,alarm:2.22,vision:4.39,refuge:'reed lodge water burrow',
  nursery:'lodge burrow',food:'reed root grass shoot',reach:.24,social:1.26}
assign('eurasian-beaver',waterRodent,{reach:.479,speed:.617,dash:1.95,vision:6.35,food:'wood bark leaf shoot',social:2.63})
assign('coypu',waterRodent,{reach:.316,speed:.523})
assign('muskrat',waterRodent)
assign('water-vole',waterRodent,{speed:.242,dash:.852,alarm:1.25,vision:2.38,reach:.095,social:.44})
const hunters={...mouse,speed:.637,dash:3.14,vision:6.27,alarm:2.25,reach:.267,hit:.132,
  prey:burrowers,stealth:.43,attack:'pounce',food:'fruit',refuge:'woodland hedge burrow',nursery:'burrow cavity'}
assign('badger',hunters,{speed:.466,dash:2.61,reach:.393,hit:.13,food:'root nut fruit',prey:worms+' '+snails+' common-vole',attack:'bite'})
assign('pine-marten stone-marten',hunters,{prey:burrowers+' red-squirrel edible-dormouse '+songbirds,
  reach:.231,attack:'pounce',climb:true,refuge:'tree cavity roof hedge',nursery:'cavity roof'})
assign('polecat',hunters,{prey:burrowers+' '+frogs+' rabbit-kit',speed:.479,reach:.209,hit:.106})
assign('stoat least-weasel',hunters,{prey:burrowers+' water-vole rabbit-kit',speed:.324,dash:2.26,reach:.147,hit:.083})
assign('otter',hunters,{water:true,speed:.827,dash:2.793,reach:.401,hit:.183,attack:'bite',prey:fish+' '+frogs,
  food:'crayfish',refuge:'reed water burrow',nursery:'burrow'})
assign('wolf',hunters,{speed:1.17,dash:6.74,vision:16.31,alarm:6.34,reach:.792,hit:.331,social:4.76,
  prey:rabbitsPrey+' roe-fawn red-deer-calf boar-piglet',food:'carrion',refuge:'woodland thicket'})
assign('lynx',hunters,{speed:.82,dash:5.76,vision:11.52,alarm:4.96,reach:.538,hit:.271,stealth:.29,
  prey:rabbitsPrey+' roe-fawn pheasant pheasant-hen',food:'carrion',climb:true})
assign('wildcat',hunters,{speed:.471,dash:2.96,vision:6.23,alarm:2.45,reach:.247,hit:.117,stealth:.28,
  prey:burrowers+' water-vole rabbit-kit '+songbirds})
assign('brown-bear',hunters,{speed:.87,dash:4.32,vision:10.15,alarm:5.33,reach:1.019,hit:.263,attack:'bite',
  food:'fruit nut root honey carrion',refuge:'woodland thicket',nursery:'cave',prey:'garden-ant roe-fawn'})
assign('raccoon raccoon-dog',hunters,{speed:.48,dash:2.42,reach:.32,attack:'bite',food:'fruit grain nut',
  prey:insects+' '+frogs+' '+snails+' common-vole'})
assign('golden-jackal',hunters,{speed:.815,dash:4.13,reach:.489,vision:8.51,hit:.219,food:'fruit carrion',
  prey:rabbitsPrey+' pheasant grey-partridge'})

const bird={speed:0.285,dash:2.41,air:1.04,vision:3.26,alarm:1.81,escape:'flush',
  prey:worms,food:'fruit seed',refuge:'branch tree hedge',nursery:'nest hedge',attack:'peck'}
assign('blackbird song-thrush starling',bird,{prey:worms+' '+snails,vision:3.74})
assign('robin blue-tit great-tit wren nuthatch black-redstart white-wagtail cuckoo',bird,{nursery:'nest cavity hedge',food:'larvae seed fruit'})
assign('great-spotted-woodpecker green-woodpecker',bird,{prey:insects,refuge:'tree branch',nursery:'cavity',food:'larvae nut'})
assign('house-sparrow tree-sparrow chaffinch goldfinch yellowhammer linnet bullfinch skylark',bird,
  {food:'seed grass',prey:small,social:0.92,nursery:'nest hedge cavity grass'})
assign('wood-pigeon feral-pigeon collared-dove',bird,{food:'grain seed fruit leaf',prey:'',social:1.42,nursery:'nest roof tree'})
assign('jay magpie carrion-crow jackdaw',bird,{vision:4.811,alarm:2.51,dash:3.55,
  prey:worms+' '+snails+' common-vole wood-mouse',food:'nut fruit seed',refuge:'tree branch roof'})
const galliform={...bird,speed:.483,dash:3.64,clearance:.178,refuge:'grass hedge',nursery:'grass',food:'seed grain fruit',social:1.649}
assign('pheasant',galliform,{family:'pheasant',sex:'m'})
assign('pheasant-hen',galliform,{family:'pheasant',sex:'f'})
assign('common-quail grey-partridge',galliform,{speed:.31,dash:2.83,air:.76,reach:.105})
assign('capercaillie black-grouse hazel-grouse rock-ptarmigan',galliform,
  {vision:5.52,alarm:3.18,refuge:'tree thicket ridge grass',food:'shoot fruit seed',nursery:'grass thicket'})
assign(fliers,bird,{speed:2.07,dash:3.86,air:1.18,aloft:true,attack:'snatch',prey:wings,food:'gnats',
  refuge:'roof branch',nursery:'nest roof',hit:0.086,social:1.18,vision:5.72})
const raptor={...bird,speed:1.72,dash:3.8,vision:8.39,alarm:3.02,air:1.84,reach:0.031,hit:0.091,
  prey:burrowers+' '+lizards,food:'',refuge:'tree branch roof',nursery:'nest tree',attack:'dive',stealth:0.35}
assign('kestrel buzzard red-kite',raptor,{aloft:true,prey:burrowers+' '+lizards+' '+frogs+' '+insects})
assign('tawny-owl barn-owl eagle-owl',raptor,{prey:burrowers+' '+frogs+' '+songbirds,
  nursery:'cavity nest roof',stealth:0.218})
assign('peregrine sparrowhawk',raptor,{prey:songbirds+' feral-pigeon wood-pigeon collared-dove',attack:'snatch',dash:5.15,aloft:true})
assign('grey-heron great-egret white-stork crane',bird,{wades:true,prey:fish+' '+frogs+' '+burrowers+' earthworm grass-snake',
  vision:4.318,dash:2.742,reach:0.261,hit:0.104,food:'larvae',refuge:'reed water tree',nursery:'nest reed tree'})
assign('kingfisher common-tern cormorant black-headed-gull',raptor,{prey:fish+' '+flies,food:'larvae',reach:0.062,
  aloft:true,refuge:'branch water stone',nursery:'nest burrow reed',vision:5.808,air:1.24})
const duck={...bird,water:true,speed:0.521,dash:1.75,food:'algae reed grass',prey:'',attack:'dabble',
  refuge:'water reed',nursery:'nest reed',social:1.183,reach:0.22,vision:3.723}
assign('mute-swan greylag-goose canada-goose',duck,{alarm:1.525})
assign('mallard coot moorhen tufted-duck',duck,{prey:small+' '+snails,food:'algae reed larvae',reach:0.164})
assign('great-crested-grebe',duck,{prey:fish+' '+insects,food:'larvae',reach:0.189})

// The same movement and social rules work on a managed patch. Each
// species keeps its own reach, body clearance and food preferences.
const paddock={...browsers,alarm:1.59,refuge:'barn shade tree',nursery:'barn grass',food:'grass hay grain',social:4.29}
assign('horse grey-horse draft-horse',paddock,{family:'horse',young:'foal',speed:1.37,dash:8.48,clearance:.734,reach:1.32})
assign('foal',paddock,{family:'horse',juvenile:true,mother:'horse',adultFemale:'horse',adultMale:'horse',reach:.68,clearance:.381})
family({...paddock,speed:.841,dash:4.13,reach:1.176,clearance:.818},'bull','cow','calf',
  {reach:.548,clearance:.369,speed:.698},[1,12])
family({...paddock,alarm:2.08,speed:.663,dash:3.37,reach:.53,social:2.09,clearance:.39},'ram','sheep','lamb',
  {reach:.276,clearance:.217},[8,1])
family({...paddock,speed:.735,dash:3.96,food:'leaf shoot grass hay',reach:.548,social:2.21,clearance:.336},
  'billy-goat','goat','goat-kid',{reach:.255,clearance:.18},[8,2])
assign('pig saddleback-pig',paddock,{family:'pig',young:'piglet',speed:.643,dash:3.15,reach:.82,clearance:.467,
  food:'root grain fruit soil acorn',prey:'earthworm'})
assign('piglet',paddock,{family:'pig',juvenile:true,mother:'pig',adultMale:'pig',adultFemale:'pig',speed:.457,dash:2.318,
  reach:.27,social:1.2,clearance:.141,food:'grain root fruit'})
assign('border-collie shepherd-dog dachshund',mouse,{family:'farm-dog',young:'puppy',speed:.812,dash:4.416,vision:7.8,alarm:1.72,food:'bowl',
  refuge:'barn shade tree',nursery:'barn',reach:.36,clearance:.298})
assign('kitten',mouse,{speed:.449,dash:1.609,food:'bowl',prey:flies,social:.685,juvenile:true,
  mother:'domestic-cat',family:'domestic-cat',adultMale:'domestic-cat',adultFemale:'domestic-cat',reach:.147,clearance:.1})
for(const [adult,baby,speed,dash,kidSpeed,kidDash,reach,room] of [
  ['persian-cat','persian-kitten',.441,2.025,.354,1.271,.173,.221],
  ['norwegian-forest-cat','norwegian-forest-kitten',.586,2.451,.479,1.654,.224,.28],
  ['siamese-cat','siamese-kitten',.59,2.642,.453,1.706,.191,.246],
]){
  const cat={...mouse,family:adult,refuge:'porch barn hedge wood',nursery:'porch barn shelter',food:'bowl'}
  assign(adult,cat,{speed,dash,vision:5.47,alarm:.638,young:baby,reach,clearance:room,
    prey:burrowers+' '+lizards+' '+songbirds,attack:'pounce',hit:reach*.634,stealth:.32})
  assign(baby,cat,{speed:kidSpeed,dash:kidDash,prey:flies,social:room*3,juvenile:true,
    mother:adult,adultMale:adult,adultFemale:adult,reach:reach*.61,clearance:room*.476})
}
family({...galliform,food:'grain seed fruit',refuge:'barn hedge',nursery:'nest barn',alarm:1.39},
  'rooster','hen','chick',{speed:.27,dash:.773,air:0,escape:'hide',clearance:.063,reach:.064},[2,10])

// Domestic young use the corresponding rig at birth. A shared juvenile
// (for example a lamb) remembers the breed of the parent it follows.
assign('haflinger friesian',paddock,{family:'horse',young:'foal',speed:1.27,dash:8.1,clearance:.709,reach:1.28})
assign('pony',paddock,{family:'pony',young:'pony-foal',speed:.874,dash:5.7,clearance:.52,reach:.85})
assign('mule',paddock,{family:'mule',speed:1.14,dash:6.25,clearance:.67,reach:1.11})
assign('donkey',paddock,{family:'donkey',young:'donkey-foal',speed:1.025,dash:4.4,reach:.93,clearance:.61})
assign('water-buffalo',paddock,{family:'water-buffalo',young:'buffalo-calf',speed:.78,dash:4.52,reach:1.267,clearance:.871,food:'reed grass hay'})
assign('highland-cow',paddock,{family:'bull',sex:'f',young:'highland-calf',speed:.827,dash:4.09,reach:1.087,clearance:.78})
assign('simmental-cow',paddock,{family:'bull',sex:'f',young:'simmental-calf',speed:.874,dash:4.21,reach:1.185,clearance:.787})
assign('brown-swiss angus galloway limousin jersey',paddock,
  {family:'bull',sex:'f',young:'calf',speed:.853,dash:4.18,reach:1.12,clearance:.795,breedFrom:1,breedTo:12})
assign('heath-sheep merino blackhead-sheep shorn-sheep',paddock,
  {family:'ram',sex:'f',young:'lamb',alarm:2.08,speed:.676,dash:3.37,reach:.53,social:2.67,clearance:.384,breedFrom:8,breedTo:1})
assign('pygmy-goat boer-goat alpine-goat',paddock,
  {family:'billy-goat',sex:'f',young:'goat-kid',speed:.724,dash:3.57,food:'leaf shoot grass hay',reach:.491,social:2.16,clearance:.315,breedFrom:8,breedTo:2})
assign('alpaca',paddock,{family:'alpaca',young:'alpaca-cria',speed:.822,dash:4.7,reach:.774,social:2.97,clearance:.451})
assign('llama',paddock,{family:'llama',young:'llama-cria',speed:.893,dash:4.97,reach:.871,social:2.97,clearance:.479})
for(const [young,adult,speed,dash,reach,clearance] of [
  ['donkey-foal','donkey',.765,3.8,.51,.29],['pony-foal','pony',.745,3.6,.431,.237],
  ['highland-calf','highland-cow',.681,3.38,.491,.338],['simmental-calf','simmental-cow',.719,3.84,.566,.383],
  ['buffalo-calf','water-buffalo',.682,3.32,.568,.381],
  ['alpaca-cria','alpaca',.561,3.41,.34,.199],['llama-cria','llama',.63,3.58,.42,.24]
]){
  const family=profiles[adult].family
  assign(young,paddock,{family,speed,dash,reach,clearance,juvenile:true,mother:adult,
    adultMale:family==='bull'?'bull':adult,adultFemale:adult})
}
assign('mangalica vietnamese-pig miniature-pig',paddock,{family:'pig',young:'piglet',speed:.523,dash:2.65,reach:.599,clearance:.357,
  food:'root grain fruit soil acorn',prey:'earthworm'})
assign('domestic-rabbit lop-rabbit german-giant dwarf-rabbit',mouse,{family:'domestic-rabbit',young:'domestic-rabbit-kit',
  speed:.326,dash:1.85,alarm:1.17,food:'grass hay leaf root',reach:.146,social:.716,clearance:.142,refuge:'barn burrow grass',nursery:'barn burrow'})
assign('domestic-rabbit-kit',mouse,{family:'domestic-rabbit',juvenile:true,mother:'domestic-rabbit',
  adultFemale:'domestic-rabbit',adultMale:'domestic-rabbit',speed:.196,dash:.912,reach:.081,social:.69,
  clearance:.063,food:'grass hay leaf',refuge:'barn burrow grass'})
assign('guinea-pig',mouse,{speed:.219,dash:.727,vision:1.24,food:'grass hay leaf fruit',refuge:'barn grass shelter',
  nursery:'barn shelter',reach:.083,clearance:.098,social:.71,escape:'freeze'})
assign('house-mouse',mouse,{speed:.179,dash:.941,food:'grain seed fruit',refuge:'barn shelter hedge wood',nursery:'barn nest',reach:.038})
assign('brown-rat',mouse,{speed:.294,dash:1.44,vision:1.96,food:'grain bowl fruit root',prey:'earthworm',refuge:'burrow barn wood reed',
  reach:.093,alarm:1.12,social:.633,clearance:.113})
assign('black-rat',mouse,{speed:.337,dash:1.56,vision:2.15,food:'grain fruit nut',refuge:'barn wood hedge',nursery:'barn cavity',reach:.08,
  alarm:1.18,social:.541,clearance:.104})
assign('farm-terrier',mouse,{family:'farm-dog',young:'puppy',speed:.657,dash:3.74,vision:5.48,alarm:1.87,
  food:'bowl',refuge:'barn shade tree',nursery:'barn',reach:.251,clearance:.205,social:2.1,attack:'pounce',
  prey:'brown-rat black-rat house-mouse common-vole',hit:.12,stealth:.51})
assign('bernese-mountain-dog farm-dog labrador',mouse,{family:'farm-dog',young:'puppy',speed:.811,dash:4.3,vision:7.8,
  alarm:2.43,food:'bowl',refuge:'barn shade tree',nursery:'barn',reach:.34,clearance:.311,social:2.4})
assign('puppy',mouse,{family:'farm-dog',juvenile:true,mother:'farm-dog',adultFemale:'farm-dog',adultMale:'farm-dog',
  speed:.471,dash:1.87,vision:3.6,alarm:.63,food:'bowl',refuge:'barn shade',reach:.147,clearance:.156,social:1.52})
assign('black-cat white-cat calico-cat',mouse,{family:'domestic-cat',young:'kitten',speed:.504,dash:2.07,vision:5.47,alarm:.638,food:'bowl',
  clearance:.218,prey:burrowers+' black-rat '+lizards+' '+songbirds,refuge:'barn porch hedge wood',nursery:'barn shelter',attack:'pounce',reach:.168,hit:.112,stealth:.33})
const barnBird={...galliform,speed:.397,alarm:1.48,food:'grain fruit seed',refuge:'barn hedge',nursery:'nest barn'}
family(barnBird,'turkey','turkey-hen','turkey-poult',{speed:.295,dash:.855,air:0,escape:'hide',clearance:.086,reach:.083},[3,8])
assign('guinea-fowl',barnBird,{family:'guinea-fowl',young:'guinea-keet'})
assign('guinea-keet',barnBird,{family:'guinea-fowl',juvenile:true,mother:'guinea-fowl',adultMale:'guinea-fowl',adultFemale:'guinea-fowl',
  air:0,escape:'hide',speed:.254,dash:.71,clearance:.057,reach:.061})
assign('domestic-pigeon',bird,{food:'grain seed fruit',prey:'',social:1.36,nursery:'nest roof barn',refuge:'roof barn tree'})
assign('domestic-quail',barnBird,{speed:.275,dash:1.97,air:.54,reach:.079,clearance:.09})
assign('indian-peacock',barnBird,{family:'indian-peacock',sex:'m',speed:.583,reach:.27,clearance:.442})
assign('peahen',barnBird,{family:'indian-peacock',sex:'f',speed:.506,reach:.237,clearance:.294})
const pondFowl={...duck,food:'grain grass algae',alarm:.95,social:1.69,clearance:.21}
family(pondFowl,'domestic-drake','domestic-duck','duckling',
  {speed:.37,dash:.861,air:0,escape:'hide',clearance:.071,reach:.057,social:1.32},[3,9])
assign('runner-duck',pondFowl,{family:'domestic-drake',young:'duckling',speed:.556})
assign('muscovy-duck',pondFowl,{family:'muscovy-duck',speed:.489,reach:.271,clearance:.284})
assign('domestic-goose',pondFowl,{family:'domestic-goose',young:'gosling',reach:.301,clearance:.33})
assign('gosling',pondFowl,{family:'domestic-goose',juvenile:true,mother:'domestic-goose',adultMale:'domestic-goose',adultFemale:'domestic-goose',
  speed:.408,dash:1.08,air:0,escape:'hide',clearance:.09,reach:.072,social:1.71})

for(const key of regionalAnimalKeys) {
  if(!profiles[key]) throw new RangeError('Missing regional behaviour '+key)
  for(const prey of profiles[key].prey) if(!profiles[prey]||key===prey) throw new RangeError('Invalid prey '+prey)
}
const wildlifeProfiles=Object.freeze(profiles)

return {wildlifeProfiles}
})();

return {
makeWildlifePose:m_wildlife_motion.makeWildlifePose,
makeAnimalGroup:m_batching.makeAnimalGroup,
insectLibrary:m_catalog.insectLibrary,
makeSurface:m_frame.makeSurface,
wildlifeProfiles:m_life_profiles.wildlifeProfiles,
pivotRadius:m_wildlife_gaits.pivotRadius, strideLength:m_wildlife_gaits.strideLength
}
})();
