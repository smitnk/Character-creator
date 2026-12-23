export const shirts=['Oxford','Camp collar','Western yoke','Mandarin','Utility pockets','Sailor','Bow tie','School tie','Baseball','Safari','Double breasted','Tuxedo','Henley placket','Resort','Contrasting cuffs','Short tunic','Long tunic','Varsity','Chef jacket','Bib front']
export const tees=['Crew neck','V neck','Ringer','Raglan','Pocket tee','Breton','Football','Two-tone','Long sleeve','Baseball ¾','Double stripe','Sleeveless','Mock neck','Cropped','Oversized','Yoke tee','Diagonal sash','Heart','Star','Colour block']
export const pants=['Straight','Slim','Bootcut','Flared','Joggers','Cargo','Chinos','Track pants','Cuffed denim','Capri','Bermuda','Sport shorts','Harem','Wide leg','Knee pads','Utility shorts','Turn-up shorts','Sailor pants','Racing','Patchwork']
export const men=['Buzz','Crew','Side part','Quiff','Mohawk','Fluffy crop','Curtains','Top knot','Spikes','Surfer']
export const women=['Bob','Pixie','High pony','Twin tails','Space buns','Long fringe','Low braid','Double braid','Pageboy','Wavy lob']
export const toys=['Chibi · Pip','Chibi · Luma','SD mini · Miso','SD mini · Bean']
export const humans={
 Cartoon:[{gender:.8,age:.4,weight:.55},{'style/style-cartoon':1},'short01','male_casualsuit02','shoes01'],
 Pixar:[{gender:.3,age:.3},{'style/style-pixar':1},'ponytail01','female_sportsuit01','shoes04'],
 Kid:[{age:.15,gender:.6},{},'bob01','male_casualsuit03','shoes04'],Teen:[{age:.35,weight:.45}],
 Man:[{gender:1}],Woman:[{gender:0},{},'long01','female_casualsuit01','shoes04'],
 Athlete:[{gender:1,muscle:.85,weight:.45,height:.65}],
 Hero:[{gender:1,muscle:1,weight:.7,height:.8,proportions:1},{'torso/torso-vshape-decr|incr':.7,'chin/chin-width-decr|incr':.4}],
 Heavy:[{gender:1,weight:1,muscle:.3,age:.6}],Elder:[{age:.95,muscle:.3},{},'short04','male_worksuit01','shoes03'],
 Runner:[{gender:.08,height:.7,weight:.37,muscle:.79,african:.95,asian:.02,caucasian:.03},{},'afro01','female_sportsuit01','shoes04','#794835'],
 Dancer:[{gender:.2,height:.6,weight:.4,asian:.86,caucasian:.12,african:.02},{'style/style-lanky':.34},'braid01','female_casualsuit02','shoes04','#e6ab83'],
 Sentinel:[{gender:.86,height:.72,muscle:.92,weight:.72},{'style/style-heroic':.6},'short03','male_elegantsuit01','shoes03','#a96544'],
 Scholar:[{gender:.08,age:.81,height:.42,weight:.72},{'style/style-chubby':.25},'bob02','female_elegantsuit01','shoes04','#e1b49a'],
 Pilot:[{gender:.4,age:.4,weight:.49},{'style/style-cartoon':.63,'toonhead/toonhead-square':.52},'short02','male_worksuit01','shoes01','#c28762'],
 Scout:[{gender:.1,age:.42,height:.35},{'style/style-pixar':.54,'toonhead/toonhead-round':.76},'ponytail01','female_sportsuit01','shoes04','#995638']
}
// Additional CC0 character recipes using community proxy meshes.
const community={
 Astrid:[{gender:.08,weight:.46,age:.45},{},'toigo_inverted_bob_with_bangs','','shoes04','#e2aa8b','toigo_fisherman_sweater','toigo_wool_pants','#db9b72'],
 Rafi:[{gender:.92,muscle:.58,age:.43,weight:.51},{},'culturalibre_hair_06','','shoes01','#a46749','namuhekam_male_polo_shirt','toigo_wool_pants','#62b4a9'],
 Mira:[{gender:.07,age:.5,height:.54},{},'toigo_blunt_bob','','shoes04','#b87356','toigo_basic_tucked_t-shirt','toigo_harem_pants','#f6ba61'],
 Jun:[{gender:.76,age:.38,weight:.4,asian:.9,caucasian:.05,african:.05},{},'faydaen_hair_1','','shoes01','#e7ad84','elvs_crude_t-shirt_male','toigo_harem_pants','#e66164']
}
Object.assign(humans,community)
export function preset(name=toys[0]){
 const toy=toys.indexOf(name),[macros={},sliders={},hair='short02',suit='male_casualsuit01',shoe='shoes01',skin='#d29b78']=humans[name]||[]
 const mini=toy>=0
 return {name,base:name,toy,macros:{age:.5,gender:.5,muscle:.5,weight:.5,height:.5,proportions:.5,cup:.5,firmness:.5,african:1/3,asian:1/3,caucasian:1/3,...macros},sliders:{...sliders},symmetric:true,
 female:toy%2===0,head:1,width:1,legs:1,arms:1,eyeSize:1,eyeGap:1,expression:0,waist:1,
 skin:mini?'#ffcb9f':skin,eye:'#6c4260',iris:name=='Pixar'?'toon_green':name=='Cartoon'?'toon_brown':'brown',
 hairColor:mini?['#643552','#244056','#924526','#4c365c'][toy]:['Elder','Scholar'].includes(name)?'#989495':'#412625',
 hair:mini?[14,3,13,6][toy]:hair,topKind:toy===1||toy===2?'Shirts':'T-shirts',top:mini?[18,7,5,3][toy]:0,pants:mini?[5,4,10,7][toy]:0,
 shirt:mini?['#e55649','#399b99','#6972d8','#f2aa39'][toy]:(community[name]?.[8]||'#4a7dba'),trim:'#fff0ce',trouser:'#304160',shoeColor:'#703b49',
 extraTop:community[name]?.[6],extraPants:community[name]?.[7],suit:mini?'':suit,shoe:mini?'':shoe,brows:macros.gender<.4?'eyebrow010':'eyebrow001',lashes:name=='Woman'?'eyelashes02':'eyelashes01',skinMap:'',hat:'',shoes:true}
}
