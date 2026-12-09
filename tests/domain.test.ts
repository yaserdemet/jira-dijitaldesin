import test from 'node:test';
import assert from 'node:assert/strict';
import { assignableProfiles,canManage,canEdit,validateFile,csvCell,taskSchema,platformSchema,groupByBrand } from '../src/lib/domain';
import { canRequestRevision,stateLabel } from '../src/lib/workflow';
import {seed} from '../src/lib/seed';
test('çalışan başkasının işini değiştiremez veya onaylayamaz',()=>{const d=seed();const t=d.tasks[0];assert.equal(canEdit(t,d.profiles[2]),false);assert.equal(canManage(t,d.profiles[1]),false);assert.equal(canEdit(t,d.profiles[1]),true);assert.equal(canManage(t,d.profiles[3]),true);assert.equal(canManage(t,d.profiles[0]),true)});
test('dosya türü ve boyutu sınırlandırılır',()=>{assert.throws(()=>validateFile({name:'test.html',type:'text/html',size:200}));assert.throws(()=>validateFile({name:'test.png',type:'image/png',size:21*1024*1024}));assert.throws(()=>validateFile({name:'test.exe',type:'image/png',size:200}));assert.doesNotThrow(()=>validateFile({name:'test.pdf',type:'application/pdf',size:200}))});
test('rapor dışa aktarımı elektronik tablo formüllerini etkisizleştirir',()=>{assert.equal(csvCell('=HYPERLINK("x")'),'"\'=HYPERLINK(""x"")"');assert.equal(csvCell('normal'),'"normal"')});
test('boş brief ve bilinmeyen bölüm reddedilir',()=>{const t=seed().tasks[0];assert.equal(taskSchema.safeParse({...t,description:''}).success,false);assert.equal(taskSchema.safeParse({...t,category:'Yanlış'}).success,false)});
test('bölüm sorumlusu yoksa tüm aktif çalışanlar atanabilir',()=>{const d=seed();const people=d.profiles.map(p=>({...p,technical_assignee:false,design_assignee:false}));assert.equal(assignableProfiles(people,'Teknik İşlemler').length,people.filter(p=>p.active).length);people[2].technical_assignee=true;assert.deepEqual(assignableProfiles(people,'Teknik İşlemler').map(p=>p.id),[people[2].id])});
test('revize yalnızca çalışılan veya tamamlanan işe istenir; iptal ayrı gösterilir',()=>{assert.equal(canRequestRevision({status:'Atandı'}),false);assert.equal(canRequestRevision({status:'İşlemde'}),true);assert.equal(canRequestRevision({status:'Tamamlandı'}),true);assert.equal(stateLabel({status:'İptal'}),'İptal');assert.equal(stateLabel({status:'Revize İstendi'}),'Sorun Var')});
test('açıklama isteğe bağlıdır; birden fazla sorumlu tekrarsız kaydedilir ve hepsi düzenleyebilir',()=>{
 const d=seed();
 const base={title:'Ortak iş',description:'Talep türü: Diğer',category:'Diğer Talepler',brand:'İç Ekip',priority:'Normal'};
 const parsed=taskSchema.parse({...base,notes:'   ',assignee_ids:['demo-1','demo-2','demo-1']});
 assert.equal(parsed.notes,null);
 assert.deepEqual(parsed.assignee_ids,['demo-1','demo-2']);
 assert.equal(taskSchema.parse({...base,notes:' Ek bilgi ',assignee_ids:['demo-1']}).notes,'Ek bilgi');
 assert.equal(taskSchema.safeParse({...base,assignee_ids:[]}).success,false,'sorumlu zorunlu');
 assert.equal(taskSchema.safeParse({...base,assignee_ids:Array.from({length:11},(_,i)=>'p'+i)}).success,false);
 const shared=d.tasks.find(t=>t.assignee_ids.length>1)!;
 for(const id of shared.assignee_ids)assert.equal(canEdit(shared,d.profiles.find(p=>p.id===id)!),true);
 assert.equal(canEdit({...shared,assignee_ids:undefined as unknown as string[],assignee_id:'demo-4'},d.profiles.find(p=>p.id==='demo-4')!),true,'eski deneme verisi');
});

test('platform adresi tamamlanır; web dışı protokoller reddedilir',()=>{
 const parse=(url:string)=>platformSchema.safeParse({brand:'A Marka',url,username:'ajans',password:' bosluklu '});
 assert.equal(parse('panel.example.test').data?.url,'https://panel.example.test');
 assert.equal(parse('http://example.test/giris').data?.url,'http://example.test/giris');
 assert.equal(parse('panel.example.test').data?.password,' bosluklu ');
 for(const url of ['','javascript:alert(1)','ftp://example.test','https://bos luk.test'])assert.equal(parse(url).success,false,url);
});

test('platform kayıtları markaya göre gruplanır; harf farkı ayrı marka açmaz',()=>{
 const entry=(brand:string,site:string)=>({id:brand+site,brand,url:`https://${site}.test`,username:'a',password:'b',created_at:'',updated_at:''});
 const groups=groupByBrand([entry('İkinci','tiktok'),entry('Birinci','tiktok'),entry('ikinci ','github'),entry('Birinci','instagram')]);
 assert.deepEqual(groups.map(g=>g.entries.map(e=>e.url)),[['https://instagram.test','https://tiktok.test'],['https://github.test','https://tiktok.test']]);
});
