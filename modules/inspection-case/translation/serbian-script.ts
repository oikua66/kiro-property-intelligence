/**
 * Serbian Cyrillic <-> Latin transliteration (Vuk's alphabet) as plain ES5 source.
 * The same source is embedded in the mobile page and evaluated in tests, so both always behave identically.
 * Only for Serbian text. Known limit: a few rare words where "nj"/"dž" are two separate letters (e.g. "injekcija")
 * convert to the digraph letter. Digits, punctuation and other characters pass through unchanged.
 */
export const SERBIAN_SCRIPT_JS = String.raw`
var SR_L2C={a:'а',b:'б',c:'ц',č:'ч',ć:'ћ',d:'д',đ:'ђ',e:'е',f:'ф',g:'г',h:'х',i:'и',j:'ј',k:'к',l:'л',m:'м',n:'н',o:'о',p:'п',r:'р',s:'с',š:'ш',t:'т',u:'у',v:'в',z:'з',ž:'ж'};
var SR_C2L={'а':'a','б':'b','в':'v','г':'g','д':'d','ђ':'đ','е':'e','ж':'ž','з':'z','и':'i','ј':'j','к':'k','л':'l','љ':'lj','м':'m','н':'n','њ':'nj','о':'o','п':'p','р':'r','с':'s','т':'t','ћ':'ć','у':'u','ф':'f','х':'h','ц':'c','ч':'č','џ':'dž','ш':'š'};
function srIsUpper(ch){return ch!==ch.toLowerCase()&&ch===ch.toUpperCase();}
function toCyr(s){
 var out='',i=0;
 while(i<s.length){
  var ch=s.charAt(i),lo=ch.toLowerCase(),nx=s.charAt(i+1),nlo=nx.toLowerCase(),up=srIsUpper(ch);
  if((lo==='l'&&nlo==='j')||(lo==='n'&&nlo==='j')||(lo==='d'&&nlo==='ž')){
   var base=lo==='l'?'љ':(lo==='n'?'њ':'џ');
   out+=up?base.toUpperCase():base;i+=2;continue;
  }
  var m=SR_L2C[lo];
  out+=m?(up?m.toUpperCase():m):ch;i++;
 }
 return out;
}
function toLat(s){
 var out='';
 for(var i=0;i<s.length;i++){
  var ch=s.charAt(i),lo=ch.toLowerCase(),m=SR_C2L[lo];
  if(!m){out+=ch;continue;}
  if(srIsUpper(ch)){
   var nx=s.charAt(i+1),multi=m.length>1;
   // a lone capital digraph (Љ Њ Џ) becomes Lj Nj Dž; inside an all-caps word it becomes LJ NJ DŽ
   var caps=multi&&nx!==''&&srIsUpper(nx)&&nx.toLowerCase()!==nx;
   out+=caps?m.toUpperCase():m.charAt(0).toUpperCase()+m.slice(1);
  }else out+=m;
 }
 return out;
}
`;

/** For tests and server-side use: evaluates the shared source. */
export function loadSerbianScript(): { toCyr: (s: string) => string; toLat: (s: string) => string } {
  return new Function(`${SERBIAN_SCRIPT_JS}; return { toCyr: toCyr, toLat: toLat };`)();
}
