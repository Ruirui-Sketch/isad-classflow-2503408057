import assert from 'node:assert/strict'
function lum(s){const rgb=s.match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]}
for(let [a,b] of [['183c39','ffffff'],['ffffff','006c5b'],['556d69','f4f6f5'],['005545','e0f3ea'],['824300','fff1d9'],['884a00','fff1d3'],['c0dbd7','113e3a'],['ffe4a3','113e3a'],['006454','f4f6f5']]){
const v=[lum(a),lum(b)].sort((a,b)=>a-b),ratio=(v[1]+.05)/(v[0]+.05)
assert.ok(ratio>=4.5);console.log('PASS #'+a+' / #'+b+' '+ratio.toFixed(2)+':1')
}
