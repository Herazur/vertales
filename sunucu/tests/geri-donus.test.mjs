import {test} from 'node:test';
import assert from 'node:assert/strict';
import {backup,DatabaseSync} from 'node:sqlite';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ortamiKur} from './ortam.mjs';

test('Yerel geri yükleme provası, defter, oturum ve okuma süresi',async t=>{
 const x=await ortamiKur(t),db=x.sqlite;
 await x.cerez(1);
 db.exec("INSERT INTO okur_dakika VALUES(1,'yerel-cihaz','2026-01-02',90); INSERT INTO cuzdan(kullanici_id,miktar,neden,olusturma) VALUES(1,12,'bonus',1)");
 const dir=await mkdtemp(join(tmpdir(),'vertales-qa-'));
 const path=join(dir,'ornek.sqlite');
 try{
  await backup(db,path);
  const copy=new DatabaseSync(path,{readOnly:true});
  try{
   assert.equal(copy.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
   assert.equal(copy.prepare('PRAGMA foreign_key_check').all().length,0);
   assert.equal(copy.prepare('SELECT SUM(miktar) n FROM cuzdan WHERE kullanici_id=1').get().n,12);
   assert.equal(copy.prepare('SELECT saniye FROM okur_toplam WHERE okur=1').get().saniye,90);
   assert.equal(copy.prepare('SELECT COUNT(*) n FROM oturum_bilgi JOIN oturumlar USING(kimlik)').get().n,1);
  }finally{copy.close()}
 }finally{await rm(dir,{recursive:true,force:true})}
});
