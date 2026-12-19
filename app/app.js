let D=null;
const state={sb:2,legs:[{side:'sell',type:'CE',off:0},{side:'sell',type:'PE',off:0}],lots:1};

const $=s=>document.querySelector(s);
const el=(h)=>{const t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstElementChild;};
const pts=v=>{const a=Math.abs(v).toLocaleString('en-IN',{minimumFractionDigits:1,maximumFractionDigits:1});return (v>0?'+':(v<0?'-':''))+a;}
const cls=v=>v>0?'pos':(v<0?'neg2':'');
const money=v=>'₹'+Math.round(v).toLocaleString('en-IN');

function go(v){
  if(v==='record'&&D) record();
  ['trade','record','limits'].forEach(n=>$('#view-'+n).classList.toggle('hidden',n!==v));
  document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.go===v));
  window.scrollTo(0,0);
}

function keyFor(){
  const L=state.legs;
  if(L.length===1) return `${state.sb}|${L[0].off}|${L[0].type.toLowerCase()}|${L[0].side==='sell'?'short':'long'}`;
  const types=new Set(L.map(l=>l.type)), sides=new Set(L.map(l=>l.side)), offs=new Set(L.map(l=>l.off));
  if(L.length===2&&types.size===2&&sides.size===1&&offs.size===1)
    return `${state.sb}|${L[0].off}|both|${L[0].side==='sell'?'short':'long'}`;
  return null;
}

function stats(arr,lots){
  const rows=[],vals=[];
  arr.forEach((v,i)=>{ if(v===null||v===undefined) return; const p=v/10*lots; rows.push({i,p}); vals.push(p); });
  let wins=0,losses=0,cum=0,peak=0,dd=0,st=0,streak=0,rupees=0;
  const curve=[];
  rows.forEach(r=>{
    if(r.p>0) wins++; else losses++;
    cum+=r.p; peak=Math.max(peak,cum); dd=Math.min(dd,cum-peak);
    if(r.p<0){st++;streak=Math.max(streak,st);} else st=0;
    rupees+=r.p*(D.lots[r.i]||0);
    curve.push(cum);
  });
  const sorted=[...vals].sort((a,b)=>a-b);
  const med=sorted.length%2?sorted[(sorted.length-1)/2]:(sorted[sorted.length/2-1]+sorted[sorted.length/2])/2;
  return {n:vals.length,wins,losses,winRate:wins/vals.length*100,mean:vals.reduce((a,b)=>a+b,0)/vals.length,
          med,best:Math.max(...vals),worst:Math.min(...vals),total:cum,dd,streak,rupees,curve,rows,vals};
}

function histogram(vals){
  const n=18,min=Math.min(...vals),max=Math.max(...vals),w=(max-min)/n||1;
  const bins=new Array(n).fill(0),centers=[];
  vals.forEach(v=>{let k=Math.floor((v-min)/w); if(k>=n)k=n-1; if(k<0)k=0; bins[k]++;});
  for(let i=0;i<n;i++) centers.push(min+w*(i+0.5));
  return {bins,centers,min,max,w};
}

function svgHist(vals){
  const W=340,H=140,P=18,h0=histogram(vals),bins=h0.bins,centers=h0.centers;
  const maxC=Math.max(...bins),bw=(W-2*P)/bins.length;
  const zeroX=P+((0-h0.min)/((h0.max-h0.min)||1))*(W-2*P);
  let s=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="outcome distribution">`;
  bins.forEach((c,i)=>{
    const h=(c/maxC)*(H-34);
    const x=P+i*bw+1.5,y=H-22-h;
    const pos=centers[i]>=0;
    s+=`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw-3).toFixed(1)}" height="${Math.max(h,1).toFixed(1)}" rx="2.5" fill="${pos?'#3DDC97':'#FF5F6D'}" opacity="${pos?0.85:0.8}"/>`;
  });
  s+=`<line x1="${P}" y1="${H-22}" x2="${W-P}" y2="${H-22}" stroke="#2A2E37"/>`;
  if(zeroX>P&&zeroX<W-P) s+=`<line x1="${zeroX.toFixed(1)}" y1="8" x2="${zeroX.toFixed(1)}" y2="${H-22}" stroke="#3A3F4A" stroke-dasharray="3 3"/>`;
  s+=`<text x="${P}" y="${H-6}" fill="#5E646E" font-size="9">${Math.round(h0.min).toLocaleString('en-IN')} pts</text>`;
  s+=`<text x="${W-P}" y="${H-6}" fill="#5E646E" font-size="9" text-anchor="end">${Math.round(h0.max).toLocaleString('en-IN')} pts</text>`;
  s+=`</svg>`;
  return s;
}

function svgCurve(curve){
  const W=340,H=150,P=16;
  const min=Math.min(0,...curve),max=Math.max(0,...curve),span=(max-min)||1;
  const x=i=>P+(i/(curve.length-1||1))*(W-2*P);
  const y=v=>H-P-((v-min)/span)*(H-2*P);
  let d=curve.map((v,i)=>`${i?'L':'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const zy=y(0);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="cumulative points">
    <line x1="${P}" y1="${zy.toFixed(1)}" x2="${W-P}" y2="${zy.toFixed(1)}" stroke="#2A2E37" stroke-dasharray="3 3"/>
    <path d="${d}" fill="none" stroke="#C8F04C" stroke-width="1.8" stroke-linejoin="round"/>
    <text x="${W-P}" y="12" fill="#5E646E" font-size="9" text-anchor="end">${Math.round(max).toLocaleString('en-IN')} pts</text>
    <text x="${P}" y="${H-4}" fill="#5E646E" font-size="9">${Math.round(min).toLocaleString('en-IN')} pts</text>
  </svg>`;
}

function structureLine(){
  const lbl=o=>o===0?'ATM':`ATM${o>0?'+':''}${o}`;
  const L=state.legs;
  if(L.length===2&&L[0].off===L[1].off&&L[0].side===L[1].side){
    return (L[0].side==='sell'?'Short':'Long')+' '+(L[0].off===0?'strangle':'strangle at '+lbl(L[0].off));
  }
  return L.map(l=>`${l.side==='sell'?'Short':'Long'} ${lbl(l.off)} ${l.type}`).join(' + ');
}

function notComputed(){
  const keys=Object.keys(D.records).length;
  const opts=[];
  if(state.legs.length===2){
    const same=state.legs[0].off===state.legs[0].off;
  }
  $('#record-body').innerHTML=`
    <span class="chip none">● Not computed</span>
    <p class="structure">${structureLine()}</p>
    <p class="sub">weekly · entered ${state.sb} session${state.sb>1?'s':''} before expiry · ${state.lots} lot${state.lots>1?'s':''}</p>
    <div class="notice">
      <h3>There is no number for this one.</h3>
      <p>This build has ${keys} precomputed structures. Yours is not one of them, so the app shows nothing rather than an estimate. Change the legs so both use the same strike offset, or pick one of the computed offsets.</p>
    </div>
    <div class="tablewrap">
      <h4 style="margin:0 0 8px;font-size:13px">What is computed</h4>
      <p class="cap">NIFTY weekly · entry 1, 2 or 3 sessions before expiry · strike offset ${D.offsets.map(o=>o===0?'ATM':(o>0?'+':'')+o).join(', ')} · short or long · CE only, PE only, or CE+PE at the same offset.</p>
    </div>`;
}

function record(){
  const key=keyFor();
  const arr=key&&D.records[key];
  if(!arr){ notComputed(); return; }
  const s=stats(arr,state.lots);
  const last=D.default[D.default.length-1];
  const strike=Math.round(last[1]).toLocaleString('en-IN');
  const chart1=svgHist(s.vals), chart2=svgCurve(s.curve);
  const rows=s.rows.map(r=>{
    const dt=D.dates[r.i];
    return `<tr><td>${dt}</td><td class="${cls(r.p)}">${pts(r.p)}</td></tr>`;
  }).join('');
  $('#record-body').innerHTML=`
    <span class="chip real">● Real replay · ${s.n} expiries</span>
    <p class="structure">${structureLine()}</p>
    <p class="sub">NIFTY weekly · entered ${state.sb} session${state.sb>1?'s':''} before expiry · ${state.lots} lot${state.lots>1?'s':''} · held to cash settlement</p>

    <div class="hero">
      <div class="big">${s.winRate.toFixed(1)}<span style="font-size:20px">%</span></div>
      <div class="cap">${s.wins} won · ${s.losses} lost, across ${s.n} expiries from ${D.dates[0]} to ${D.dates[D.dates.length-1]}</div>
    </div>

    <div class="split">
      <div class="stat"><div class="k">Mean per expiry</div><div class="v ${cls(s.mean)}">${pts(s.mean)}<span class="u"> pts</span></div></div>
      <div class="stat"><div class="k">Median</div><div class="v ${cls(s.med)}">${pts(s.med)}<span class="u"> pts</span></div></div>
      <div class="stat"><div class="k">Best</div><div class="v pos">${pts(s.best)}<span class="u"> pts</span></div></div>
      <div class="stat"><div class="k">Worst</div><div class="v neg2">${pts(s.worst)}<span class="u"> pts</span></div></div>
      <div class="stat"><div class="k">Longest losing streak</div><div class="v">${s.streak}<span class="u"> weeks</span></div></div>
      <div class="stat"><div class="k">Peak drawdown</div><div class="v neg2">${pts(s.dd)}<span class="u"> pts</span></div></div>
      <div class="stat"><div class="k">Total</div><div class="v ${cls(s.total)}">${pts(s.total)}<span class="u"> pts</span></div></div>
      <div class="stat"><div class="k">Net at ${state.lots} lot</div><div class="v ${cls(s.rupees)}">${money(s.rupees)}</div></div>
    </div>

    <div class="chartcard">
      <h4>Outcome per expiry</h4>
      <p class="cap">How many of the ${s.n} expiries landed in each range of points.</p>
      ${chart1}
    </div>

    <div class="chartcard">
      <h4>Cumulative points</h4>
      <p class="cap">Running total, expiry by expiry, starting at zero.</p>
      ${chart2}
    </div>

    <div class="notice">
      <h3>This is a record, not a signal.</h3>
      <p>No recommendation, no forecast, no execution. A historical outcome is not a prediction. <b style="color:var(--ink)">Read Limits</b> for what the model ignores.</p>
    </div>

    <div class="tablewrap">
      <h4 style="margin:0 0 8px;font-size:13px">Every expiry, in order</h4>
      <p class="cap">Points per expiry after the 1.3-point charge, at ${state.lots} lot${state.lots>1?'s':''}. Strike is the ATM strike at each entry (${strike} on the latest expiry).</p>
      <table><thead><tr><th>Expiry</th><th>Points</th></tr></thead><tbody>${rows}</tbody></table>
    </div>`;
}

function wire(){
  document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>go(b.dataset.go));
  document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
  document.querySelectorAll('#seg-sb button').forEach(b=>b.onclick=()=>{
    state.sb=+b.dataset.sb;
    document.querySelectorAll('#seg-sb button').forEach(x=>x.classList.toggle('on',x===b));
  });
  document.querySelectorAll('.leg').forEach((legEl,i)=>{
    legEl.querySelectorAll('.side button').forEach(b=>b.onclick=()=>{
      state.legs[i].side=b.dataset.side;
      legEl.querySelectorAll('.side button').forEach(x=>x.classList.toggle('on',x===b));
    });
    legEl.querySelectorAll('.typ button').forEach(b=>b.onclick=()=>{
      state.legs[i].type=b.dataset.type;
      legEl.querySelectorAll('.typ button').forEach(x=>x.classList.toggle('on',x===b));
    });
    legEl.querySelector('select.off').onchange=e=>{state.legs[i].off=+e.target.value;};
  });
  $('#lots-up').onclick=()=>{state.lots=Math.min(10,state.lots+1);$('#lots-val').textContent=state.lots;};
  $('#lots-down').onclick=()=>{state.lots=Math.max(1,state.lots-1);$('#lots-val').textContent=state.lots;};
  $('#toggle-leg').onclick=()=>{
    if(state.legs.length===2){
      state.legs=[state.legs[0]];
      document.querySelector('.leg[data-leg="1"]').classList.add('hidden');
      $('#toggle-leg').textContent='Add the second leg';
    } else {
      state.legs=[state.legs[0],{side:'sell',type:'PE',off:0}];
      document.querySelector('.leg[data-leg="1"]').classList.remove('hidden');
      $('#toggle-leg').textContent='Drop the second leg';
    }
  };
  $('#run').onclick=()=>{ record(); go('record'); };
}

fetch('data.json').then(r=>r.json()).then(d=>{
  D=d;
  $('#m-sessions').textContent=d.meta.sessions;
  $('#m-first').textContent=d.meta.first;
  $('#m-last').textContent=d.meta.last;
  $('#m-exp').textContent=d.meta.expiries;
  $('#m-exp2').textContent=d.dates.length;
  $('#m-method').textContent=`premium = settlement price of the entry session · settlement = Nifty 50 close on expiry day · charge = ${d.meta.charges} pts per expiry`;
  wire();
});
