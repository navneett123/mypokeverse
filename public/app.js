
/* ====== Config ====== */
const API = { list: (limit=60, offset=0) => `/api/pokemon?limit=${limit}&offset=${offset}` };
const state = { roster:[], selected:new Map(), weights:{ atk:1.2, def:1.0, spe:1.0, hp:0.8, type:1.5, rng:0.4 }, loading:false, limit:60, offset:0, total:0 };

/* ====== Type Chart ====== */
const TYPE_CHART = {
  fire:{grass:2, ice:2, bug:2, steel:2, water:0.5, rock:0.5, dragon:0.5, fire:0.5},
  water:{fire:2, rock:2, ground:2, grass:0.5, dragon:0.5, water:0.5},
  grass:{water:2, rock:2, ground:2, fire:0.5, flying:0.5, bug:0.5, dragon:0.5, grass:0.5, steel:0.5},
  electric:{water:2, flying:2, grass:0.5, electric:0.5, dragon:0.5, ground:0},
  rock:{fire:2, flying:2, ice:2, bug:2, fighting:0.5, ground:0.5, steel:0.5},
  ground:{fire:2, electric:2, rock:2, steel:2, grass:0.5, flying:0},
  flying:{grass:2, bug:2, fighting:2, electric:0.5, rock:0.5, steel:0.5},
  ice:{grass:2, ground:2, flying:2, dragon:2, fire:0.5, water:0.5, steel:0.5, ice:0.5},
  dragon:{dragon:2, steel:0.5, fairy:0},
  psychic:{fighting:2, poison:2, steel:0.5, psychic:0.5, dark:0},
  ghost:{psychic:2, ghost:2, dark:0.5, normal:0},
  dark:{psychic:2, ghost:2, fighting:0.5, dark:0.5, fairy:0.5},
  fairy:{fighting:2, dragon:2, dark:2, fire:0.5, poison:0.5, steel:0.5},
  normal:{rock:0.5, steel:0.5, ghost:0},
  fighting:{rock:2, ice:2, normal:2, dark:2, steel:2, flying:0.5, poison:0.5, bug:0.5, psychic:0.5, fairy:0.5, ghost:0},
  poison:{grass:2, fairy:2, poison:0.5, ground:0.5, rock:0.5, ghost:0.5, steel:0},
  bug:{grass:2, psychic:2, dark:2, fire:0.5, fighting:0.5, poison:0.5, flying:0.5, ghost:0.5, steel:0.5, fairy:0.5}
};

/* ====== DOM ====== */
const grid=document.getElementById('card-grid');
const selectedWrap=document.getElementById('selected');
const logEl=document.getElementById('log');
const typeFilter=document.getElementById('type-filter');
const searchInput=document.getElementById('search');
const modal=document.getElementById('modal');
const resultsEl=document.getElementById('results');
const closeBtn=document.getElementById('modal-close');

const btnPrev=document.getElementById('btn-prev');
const btnNext=document.getElementById('btn-next');
const pageSizeSel=document.getElementById('page-size');
const pageIndicator=document.getElementById('page-indicator');

/* ====== Helpers ====== */
const fmt=v=>(Math.round(v*100)/100).toFixed(2);
const toNorm=(v,min,max)=>(max===min?0.5:(v-min)/(max-min));
function log(msg){ logEl.innerHTML+=`<div>> ${msg}</div>`; logEl.scrollTop=logEl.scrollHeight; }
function shuffle(arr){ for(let i=arr.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [arr[i],arr[j]]=[arr[j],arr[i]]; } }

/* ====== API ====== */
async function loadRoster(){
  if(state.loading) return; state.loading=true; grid.innerHTML="";
  log(`Loading ${state.limit} Pokémon...`);
  try{
    const r=await fetch(API.list(state.limit,state.offset)); const j=await r.json();
    state.roster=j.results??[]; state.total=j.total??state.roster.length;
    renderRoster(); updatePager();
    log(`Loaded ${state.roster.length} Pokémon. (Total ${state.total})`);
  }catch(e){ console.error(e); log('Failed to load. Try again.'); }
  finally{ state.loading=false; }
}

/* ====== Render ====== */
function renderRoster(){
  const q=(searchInput.value||"").toLowerCase();
  const tf=(typeFilter.value||"").toLowerCase();
  grid.innerHTML="";
  state.roster.filter(p=>(!tf||p.types.includes(tf))&&(!q||p.name.toLowerCase().includes(q))).forEach(p=>{
    const card=document.createElement('div'); card.className='card';
    card.innerHTML=`
      <span class="pick">${state.selected.has(p.id)?'Picked':'Pick'}</span>
      <div class="img-wrap"><img alt="${p.name}" src="${p.img}"></div>
      <div class="meta">
        <h3>${p.name}</h3>
        <div class="types">${p.types.map(t=>`<span class="type">${t}</span>`).join('')}</div>
        <div class="stats">
          <div>HP: ${p.hp}</div><div>ATK: ${p.attack}</div>
          <div>DEF: ${p.defense}</div><div>SPE: ${p.speed}</div>
        </div>
      </div>`;
    card.addEventListener('click',()=>togglePick(p));
    grid.appendChild(card);
  });
  renderSelected();
}
function renderSelected(){
  selectedWrap.innerHTML="";
  [...state.selected.values()].forEach(p=>{
    const pill=document.createElement('div'); pill.className='pill';
    pill.innerHTML=`<img src="${p.img}" alt="${p.name}"/><strong>${p.name}</strong><span class="type">${p.types.join(' / ')}</span><button title="Remove">×</button>`;
    pill.querySelector('button').addEventListener('click',()=>{ state.selected.delete(p.id); renderRoster(); });
    selectedWrap.appendChild(pill);
  });
}

/* ====== Interactions ====== */
function togglePick(p){ if(state.selected.has(p.id)) state.selected.delete(p.id); else state.selected.set(p.id,p); renderRoster(); }
['atk','def','spe','hp','type','rng'].forEach(k=>{
  const input=document.getElementById(`w-${k}`), label=document.getElementById(`w-${k}-v`);
  input.addEventListener('input',e=>{ state.weights[k]=parseFloat(e.target.value); label.textContent=e.target.value; });
});

/* ====== Battle Engine ====== */
function effectiveness(attTypes,defTypes){ let mult=1; for(const atk of attTypes){ for(const def of defTypes){ const m=TYPE_CHART[atk]?.[def]; if(m===0) mult*=0; else if(m) mult*=m; } } return mult; }
function computeScores(picks){
  const hpV=picks.map(p=>p.hp), atkV=picks.map(p=>p.attack), defV=picks.map(p=>p.defense), speV=picks.map(p=>p.speed);
  const minMax=a=>[Math.min(...a),Math.max(...a)]; const [minHP,maxHP]=minMax(hpV), [minAT,maxAT]=minMax(atkV), [minDF,maxDF]=minMax(defV), [minSP,maxSP]=minMax(speV);
  const W=state.weights;
  return picks.map(p=>{
    const base=W.atk*toNorm(p.attack,minAT,maxAT)+W.def*toNorm(p.defense,minDF,maxDF)+W.spe*toNorm(p.speed,minSP,maxSP)+W.hp*toNorm(p.hp,minHP,maxHP);
    const typeAvg=(picks.filter(x=>x.id!==p.id).map(o=>effectiveness(p.types,o.types)).reduce((a,b)=>a+b,0)/(picks.length-1))||1;
    const crit=Math.random()*(0.6+toNorm(p.speed,minSP,maxSP)*0.4);
    return { p, base, typeAvg, crit, final: base + W.type*(typeAvg-1) + W.rng*crit };
  });
}

/* ====== Modal ====== */
document.getElementById('btn-battle').addEventListener('click',()=>{
  const picks=[...state.selected.values()]; if(picks.length<2){ log('Pick at least 2 Pokémon.'); return; }
  const scores=computeScores(picks).sort((a,b)=>b.final-a.final);
  resultsEl.innerHTML=scores.map((s,i)=>`
    <div class="row">
      <div class="left">
        <span class="badge">#${i+1}</span>
        <img src="${s.p.img}" alt="${s.p.name}" style="height:36px;width:36px"/>
        <strong>${s.p.name}</strong>
        <span class="type">${s.p.types.join(' / ')}</span>
      </div>
      <div>Score: <b>${fmt(s.final)}</b>
        <span style="color:#97a3b6">[base ${fmt(s.base)} • type ${fmt(s.typeAvg)} • rng ${fmt(s.crit)}]</span>
      </div>
    </div>`).join('');
  modal.classList.remove('hidden'); log(`Winner: ${scores[0].p.name}`);
});
closeBtn.addEventListener('click',()=>modal.classList.add('hidden'));

/* ====== Pagination (client-driven) ====== */
function updatePager(){
  const page=Math.floor(state.offset/state.limit)+1; const pages=Math.max(1,Math.ceil(state.total/state.limit));
  pageIndicator.textContent=`Page ${page} of ${pages}`;
  btnPrev.disabled=state.offset<=0;
  btnNext.disabled=(state.offset+state.limit)>=state.total;
}
btnPrev.addEventListener('click',()=>{ if(state.offset>0){ state.offset = Math.max(0, state.offset - state.limit); loadRoster(); }});
btnNext.addEventListener('click',()=>{ if(state.offset+state.limit<state.total){ state.offset = state.offset + state.limit; loadRoster(); }});
pageSizeSel.addEventListener('change',e=>{ state.limit=parseInt(e.target.value,10)||60; state.offset=0; loadRoster(); });

/* ====== Misc ====== */
document.getElementById('btn-randomize').addEventListener('click',()=>{ shuffle(state.roster); renderRoster(); });
document.getElementById('btn-clear').addEventListener('click',()=>{ state.selected.clear(); renderRoster(); });
typeFilter.addEventListener('input', renderRoster); searchInput.addEventListener('input', renderRoster);

/* ====== Boot ====== */
loadRoster();
