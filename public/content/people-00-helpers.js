/* Builders used by all the people files. Loads first. */
// Each person: n/r = name/relation {he,ru,en}; b = bullets [{he,ru,en}]
const P = (n,ru_,en_,r,rru,ren,o)=>Object.assign({n:{he:n,ru:ru_,en:en_},r:{he:r,ru:rru,en:ren}},o);
const T=(he,ru,en)=>({he,ru,en});
window.PEOPLE = {};
