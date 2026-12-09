'use strict';
// Literal reviewed listing allowlist, never derived from provider rows.
const APPROVED_KEYS=Object.freeze(['5001','5002','5003','5014','8049','8050','8057','9001','9273','10062','10131','11002','12007','13001','13245','14034','15001','15008','16006','18001'].map(n=>'msc-meraviglia:'+n).sort());
const FULL_KEYS=Object.freeze(require('./cabin-full-scope.json').keys);
function scopeKeys(scope='approved20'){
 if(scope==='approved20')return APPROVED_KEYS;
 if(scope==='full2214')return FULL_KEYS;
 throw Error('Invalid cabin data: unknown scope');
}
function assertApprovedKeys(keys,scope='approved20'){
 const expected=scopeKeys(scope);
 if(!Array.isArray(keys)||keys.length!==expected.length||new Set(keys).size!==expected.length||[...keys].sort().some((k,i)=>k!==expected[i]))throw Error('Invalid cabin data: exact '+scope+'-key scope required');
}
module.exports={APPROVED_KEYS,FULL_KEYS,scopeKeys,assertApprovedKeys};
