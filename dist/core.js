(function (root) {
  'use strict';
  const PURPOSES = {
    compare: { name: '大きさを くらべたい', label: 'くらべる', graph: 'bar', example: 'すきな あそびは、どれが多い？', why: 'ぼうの長さで、数の大きさや ちがいが 見つけやすいよ。' },
    change: { name: 'かわり方を 見たい', label: 'かわり方', graph: 'line', example: '気温は、時間とともに どうかわる？', why: '点をつなぐと、時間とともに ふえたか、へったかが わかりやすいよ。' },
    share: { name: '全体の中の わりあいを 見たい', label: 'わりあい', graph: 'pie', example: 'すきな あそびは、全体のどのくらい？', why: '円ぜんぶを全体とすると、それぞれが どのくらいを しめるか 見やすいよ。' },
    exact: { name: '一つずつの 数を しりたい', label: '数をたしかめる', graph: 'table', example: 'それぞれ、いくつだったかな？', why: '表なら、一つずつの正しい数を そのまま たしかめられるよ。' }
  };
  const GRAPHS = {bar:'ぼうグラフ',line:'おれ線グラフ',pie:'円グラフ',band:'おびグラフ',table:'表'};
  function empty() { return {version:1,step:0,purpose:'',question:'',itemLabel:'',unit:'',method:'count',target:'',condition:'',prediction:'',interval:'',whole:false,exclusive:false,rows:[{label:'',value:''},{label:'',value:''},{label:'',value:''}],graph:'bar',reason:'',finding:'',nextQuestion:''}; }
  function numeric(v) {
    const s=String(v).normalize('NFKC').trim().replace(/−/g,'-');
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) return NaN;
    return Number(s);
  }
  function validateRows(rows) {
    const errors=[]; const seen=new Set();
    if(rows.length<2 || rows.length>12) errors.push('2〜12この こうもくを 入れてね。');
    rows.forEach((r,i)=>{
      if(!r.label.trim()) errors.push(`${i+1}行目：なまえを 入れてね。`);
      else if(seen.has(r.label.trim())) errors.push(`${i+1}行目：同じなまえが あるよ。分け方を たしかめよう。`);
      seen.add(r.label.trim());
      const n=numeric(r.value);
      if(!Number.isFinite(n)) errors.push(`${i+1}行目：数を 入れてね。まだ わからない数を 0に しないでね。`);
      else if(Math.abs(n)>1e9 || (n!==0 && Math.abs(n)<0.001)) errors.push(`${i+1}行目：数は -10億〜10億、0以外は 0.001以上の大きさで 入れてね。`);
    }); return errors;
  }
  function allowed(state,type) {
    if(type==='line' && (state.purpose!=='change'||state.interval!=='equal')) return 'おれ線は、時間にそった かわり方に使おう。このアプリでは、同じ時間の間かくで はかったデータを使ってね。';
    if(type==='pie'||type==='band') {
      if(state.purpose!=='share') return '円・おびは、全体の中の わりあいを見たいときに使おう。';
      if(!state.whole||!state.exclusive) return 'もれなく、重なりなく 全体を分けられているか、計画で たしかめよう。';
      if(state.rows.some(r=>numeric(r.value)<0)) return 'わりあいには、マイナスの数は 使えないよ。';
      const total=state.rows.reduce((s,r)=>s+numeric(r.value),0);
      if(!Number.isFinite(total)||total<=0) return 'わりあいを見るには、合わせた数が 0より大きくなる データが必要だよ。';
      if(['%','パーセント'].includes(state.unit.normalize('NFKC').trim()) && Math.abs(total-100)>0.01) return '％を入れるときは、合わせて100％になるか たしかめよう。';
    }
    return '';
  }
  function recommend(state) {const g=PURPOSES[state.purpose]?.graph||'bar'; return allowed(state,g)?'table':g;}
  function scale(values) {
    let lo=Math.min(0,...values), hi=Math.max(0,...values);
    if(hi===lo) hi=1;
    const rough=(hi-lo)/5, p=Math.pow(10,Math.floor(Math.log10(rough))), f=rough/p;
    const step=(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p;
    lo=Math.floor(lo/step)*step; hi=Math.ceil(hi/step)*step;
    const ticks=Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>Number((lo+i*step).toPrecision(12)));
    return {lo,hi,step,ticks};
  }
  function percentages(values) {const sum=values.reduce((a,b)=>a+b,0);return values.map(v=>v/sum*100);}
  function decode(raw) {
    if(!raw || raw.version!==1 || !PURPOSES[raw.purpose] || !Array.isArray(raw.rows) || raw.rows.length<2 || raw.rows.length>12) throw Error('形式がちがうファイルです。');
    const s=empty();
    for(const k of ['question','itemLabel','unit','target','condition','prediction','reason','finding','nextQuestion']) {
      const limit=k==='unit'?12:k==='itemLabel'?24:['question','target','condition'].includes(k)?120:1000;
      if(typeof raw[k]!=='string'||raw[k].length>limit) throw Error('文のデータを読みこめません。');
      s[k]=raw[k];
    }
    s.purpose=raw.purpose;s.method=['count','measure','survey','reference'].includes(raw.method)?raw.method:'count';
    s.interval=['equal','unequal',''].includes(raw.interval)?raw.interval:'';
    s.whole=raw.whole===true;s.exclusive=raw.exclusive===true;
    s.rows=raw.rows.map(r=>{if(!r||typeof r.label!=='string'||typeof r.value!=='string'||r.label.length>24||r.value.length>32)throw Error('表のデータを読みこめません。');return {label:r.label,value:r.value};});
    s.graph=GRAPHS[raw.graph]?raw.graph:recommend(s);
    s.step=Number.isInteger(raw.step)?Math.max(0,Math.min(4,raw.step)):0;
    if(s.step>1&&(!s.question.trim()||!s.unit.trim()||!s.itemLabel.trim())) s.step=1;
    if(s.step>2&&validateRows(s.rows).length) s.step=2;
    if(allowed(s,s.graph)) s.graph=recommend(s);
    return s;
  }
  const api={PURPOSES,GRAPHS,empty,numeric,validateRows,allowed,recommend,scale,percentages,decode};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.GraphCore=api;
})(typeof window!=='undefined'?window:globalThis);
