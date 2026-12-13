import {test} from 'node:test';
import assert from 'node:assert/strict';
import lab from '../qa/local.js';
test('Deneme ekranı yalnızca yerel test ortamında açılır',async()=>{
 const env={WEB_LAB:'1',STRIPE_SECRET_KEY:'sk_test_mock'};
 const local=new Request('http://127.0.0.1:8787/deneme');
 assert.equal((await lab.fetch(new Request('https://vertales.com/deneme'),env,{})).status,404);
 assert.equal((await lab.fetch(local,{...env,STRIPE_SECRET_KEY:'sk_live_mock'},{})).status,404);
 const body=await (await lab.fetch(local,env,{})).text();
 assert.match(body,/999,90 TL/);
 assert.match(body,/Jeton hediye et/);
});
