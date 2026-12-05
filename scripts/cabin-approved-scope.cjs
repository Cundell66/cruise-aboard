'use strict';
// Literal reviewed listing allowlist, never derived from provider rows.
const APPROVED_KEYS=Object.freeze(['5001','5002','5003','5014','8049','8050','8057','9001','9273','10062','10131','11002','12007','13001','13245','14034','15001','15008','16006','18001'].map(n=>'msc-meraviglia:'+n).sort());
function assertApprovedKeys(keys){
 if(!Array.isArray(keys)||keys.length!==APPROVED_KEYS.length||new Set(keys).size!==APPROVED_KEYS.length||[...keys].sort().some((k,i)=>k!==APPROVED_KEYS[i]))throw Error('Invalid cabin data: exact approved 20-key scope required');
}
module.exports={APPROVED_KEYS,assertApprovedKeys};
