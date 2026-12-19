import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scanClock} from '../src/runtime/scheduler.ts';
for(const dt of [10,20,50,100])for(const speed of [1,4,10]){
 test('PLC clock '+dt+' ms at '+speed+'x',()=>{
 const clock=scanClock(dt,speed,0);
 let count=0;
 for(let t=16;t<=2000;t+=16)count+=clock(t);
 assert.equal(count,2000*speed/dt);
 });
}
test('bounded catch-up after background suspension',()=>assert.equal(scanClock(10,1,0)(40000),25));
