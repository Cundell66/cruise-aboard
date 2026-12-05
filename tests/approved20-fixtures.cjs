'use strict';
// Synthetic complete approved scope. Preserve the target row verbatim, not provider data.
const NUMBERS=Object.freeze(['5001','5002','5003','5014','8049','8050','8057','9001','9273','10062','10131','11002','12007','13001','13245','14034','15001','15008','16006','18001']);
const mappingRow=()=>({'Record Key':'msc-meraviglia:13245','Publication Status':'Draft','Cabin Label':'Original supplied label',Ship:'MSC Meraviglia','Cabin Number':'13245',Deck:'13','Cabin Type':'Balcony','MSC Category Code':'BR2','MSC Category Name':'Deluxe Balcony','Overall Occupancy':'4','Configuration Notes':'<script>CONFIG</script>\nThird berth only','Balcony Type':'Glass','Obstructed View?':'No — checked from plan','Connecting Cabin':'Yes with Cabin 13247','Accessible Cabin':'No (standard doorway)','Bathroom Type':'Shower','Whirlpool?':'Unknown','Bed Setup':'Edited bed setup','Private Notes':'PRIVATE_SENTINEL',NewColumn:'PRIVATE_SENTINEL'});
function completeRows(target=mappingRow()) {
 const keyedNumber=String(target['Record Key']).split(':')[1];
 const targetNumber=NUMBERS.includes(keyedNumber)?keyedNumber:target['Cabin Number'];
 if(!NUMBERS.includes(targetNumber)) throw Error('Fixture target outside approved scope');
 return NUMBERS.map(number=>number===targetNumber?{...target}:{...mappingRow(),'Record Key':'msc-meraviglia:'+number,'Cabin Number':number,Deck:String(Number(number.slice(0,-3)))});
}
function cabin(snapshot,number){const result=snapshot.cabins.find(c=>c.number===number);if(!result)throw Error('Missing target fixture');return result;}
module.exports={NUMBERS,completeRows,cabin,mappingRow};
