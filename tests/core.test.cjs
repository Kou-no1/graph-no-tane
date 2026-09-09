const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../dist/core.js');
function sample(purpose='compare') {return {...C.empty(),purpose,question:'すきなあそび',itemLabel:'あそび',unit:'人',rows:[{label:'おにごっこ',value:'12'},{label:'なわとび',value:'8'}]};}
test('空欄・空白は0にしない。不正な数値記法も受け入れない',()=>{
  for(const s of ['',' ','abc','1e3','Infinity','0x10','1,000','12人'])assert.ok(Number.isNaN(C.numeric(s)),s);
});
test('全角数字・小数・負数・0を読める',()=>{for(const [s,n] of [['１２．５',12.5],['−3',-3],['０',0],['.5',.5]])assert.equal(C.numeric(s),n);});
test('項目名の空欄・重複と数の空欄を検出する',()=>{
  assert.equal(C.validateRows(sample().rows).length,0);
  assert.ok(C.validateRows([{label:'',value:''},{label:'A',value:'3'},{label:'A',value:'4'}]).length===3);
});
test('極端な数、項目数、欠測を拒否する',()=>{
  for(const v of ['1000000001','-1000000001','0.0001']){const s=sample();s.rows[0].value=v;assert.ok(C.validateRows(s.rows).length);}
  assert.ok(C.validateRows([]).length);
  const s=sample();s.rows[0].value='';assert.ok(C.validateRows(s.rows).length);
});
test('比較と正確な値には棒と表を案内する',()=>{assert.equal(C.recommend(sample()),'bar');assert.equal(C.recommend(sample('exact')),'table');});
test('時間の変化でも等間隔の確認前は表にする',()=>{
  const s=sample('change');assert.equal(C.recommend(s),'table');s.interval='unequal';assert.equal(C.recommend(s),'table');s.interval='equal';assert.equal(C.recommend(s),'line');
  s.purpose='compare';assert.ok(C.allowed(s,'line'));
});
test('全体の網羅・排他の双方を確認してから円を案内する',()=>{
  const s=sample('share');assert.equal(C.recommend(s),'table');s.whole=true;assert.equal(C.recommend(s),'table');s.exclusive=true;assert.equal(C.recommend(s),'pie');assert.equal(C.allowed(s,'band'),'');
});
test('割合は合計0・負数を拒否する',()=>{
  const s=sample('share');s.whole=s.exclusive=true;s.rows.forEach(r=>r.value='0');assert.ok(C.allowed(s,'pie'));
  s.rows[0].value='-1';s.rows[1].value='12';assert.ok(C.allowed(s,'pie'));
});
test('百分率の合計を100と確認し、全角％にも対応する',()=>{
  const s=sample('share');s.whole=s.exclusive=true;
  for(const unit of ['%','％','パーセント']){s.unit=unit;assert.ok(C.allowed(s,'pie'));}
  s.rows[0].value='60';s.rows[1].value='40';assert.equal(C.allowed(s,'pie'),'');
});
test('円の割合は数量に比例し、0と全体100％も扱える',()=>{assert.deepEqual(C.percentages([12,9,6,3]),[40,30,20,10]);assert.deepEqual(C.percentages([0,30]),[0,100]);});
test('目盛りは0を含み、正負・小数・全0・大きな数を収める',()=>{
  for(const values of [[0,0],[3,8],[-5,-1],[-3,7],[.001,.003],[1e9,-1e9],[.3,.7]]){
    const s=C.scale(values);assert.ok(s.hi>s.lo);assert.ok(s.lo<=Math.min(0,...values));assert.ok(s.hi>=Math.max(0,...values));assert.ok(s.ticks.includes(0));assert.ok(s.ticks.length<=12);assert.ok(s.step>0);
  }
});
test('学習計画・表・考察を保存形式から復元する',()=>{
  const s=sample();s.reason='長さでくらべる';s.finding='4人ちがう';s.step=4;assert.deepEqual(C.decode(JSON.parse(JSON.stringify(s))),s);
});
test('欠測データで完成画面に復元しない',()=>{const s=sample();s.step=4;s.rows[0].value='';assert.equal(C.decode(s).step,2);s.question='';assert.equal(C.decode(s).step,1);});
test('不適切なグラフの復元時は適切な表現に戻す',()=>{const s=sample('share');s.step=4;s.graph='pie';assert.equal(C.decode(s).graph,'table');});
test('壊れた・巨大な保存データを拒否し、未知のキーを取り込まない',()=>{
  for(const v of [null,{}, {...sample(),version:2},{...sample(),rows:[]},{...sample(),question:'x'.repeat(121)},{...sample(),rows:[{label:'A',value:1},{label:'B',value:'2'}]}])assert.throws(()=>C.decode(v));
  assert.equal(C.decode({...sample(),unexpected:'bad'}).unexpected,undefined);
});
