const DAY=86400000;
export const day=s=>Math.floor(Date.parse(s+'T00:00:00Z')/DAY);
export const iso=d=>new Date(d*DAY).toISOString().slice(0,10);
const wd=d=>new Date(d*DAY).getUTCDay();
const sum=a=>a.reduce((x,y)=>x+y,0);
const mean=a=>a.length?sum(a)/a.length:0;
const quant=(a,p)=>{if(!a.length)return 0;let b=[...a].sort((x,y)=>x-y),i=(b.length-1)*p;return b[Math.floor(i)]+(b[Math.ceil(i)]-b[Math.floor(i)])*(i%1)};
const round=(n,p=2)=>Math.round(n*10**p)/10**p;
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
const mult=u=>String(u).trim().toLowerCase()==='un'?1:/^cx\s*12\s*un$/i.test(String(u).trim())?12:NaN;
const num=v=>Number(v);
const parseBR=s=>Number(s.replace(/\./g,'').replace(',','.'));
const fromBR=(s,year)=>{let [d,m,y]=s.split('/'); return day((y||year)+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0'))};
export function parseCSV(raw){
 let table=[],row=[],s='',quoted=false;raw=raw.replace(/^\uFEFF/,'');
 for(let i=0;i<raw.length;i++){let c=raw[i];if(quoted){if(c==='"'&&raw[i+1]==='"'){s+='"';i++;}else if(c==='"')quoted=false;else s+=c;}else if(c==='"'&&!s.length)quoted=true;else if(c===','){row.push(s);s='';}else if(c==='\n'){row.push(s.replace(/\r$/,''));if(row.some(Boolean))table.push(row);row=[];s='';}else s+=c;}
 if(quoted)throw Error('CSV com aspas não fechadas.');row.push(s.replace(/\r$/,''));if(row.some(Boolean))table.push(row);if(!table.length)return [];
 let keys=table.shift().map(x=>x.trim());return table.map(r=>{if(r.length!==keys.length)throw Error('CSV com número de colunas inválido.');return Object.fromEntries(keys.map((k,i)=>[k,r[i]]))});
}
export function readParameters(raw,ref){
 const money=raw.match(/Orçamento[^\n]*?R\$\s*([\d.,]+)/i), moneyAny=raw.match(/R\$\s*([\d.,]+)/);
 const range=raw.match(/Orçamento[^\n]*?(\d{2}\/\d{2})\s+a\s+(\d{2}\/\d{2}\/\d{4})/i);
 const service=raw.match(/Nível de serviço desejado[^\n]*?(\d+(?:[,.]\d+)?)%/i);
 const capital=raw.match(/Custo de capital[^\n]*?([\d.,]+)%/i), storage=raw.match(/Custo de armazenagem[^\n]*?([\d.,]+)%/i), discount=raw.match(/Desconto máximo[^\n]*?([\d.,]+)%/i);
 const year=range?range[2].slice(-4):iso(ref).slice(0,4), start=range?fromBR(range[1],year):ref+1,end=range?fromBR(range[2],year):start+89;
 const camp=[];for(const line of raw.split('\n')){let r=line.match(/(Black Friday|Natal).*?campanha de\s+(\d{2}\/\d{2})\s+a\s+(\d{2}\/\d{2})/i);if(r)camp.push({name:r[1],start:fromBR(r[2],year),end:fromBR(r[3],year),factor:/black/i.test(r[1])?1.6:1.25});}
 return {budget:money?parseBR(money[1]):moneyAny?parseBR(moneyAny[1]):100000,start,end,service:service?parseBR(service[1])/100:.95,capital:capital?parseBR(capital[1])/100:.15,storage:storage?parseBR(storage[1])/100:.01,discount:discount?parseBR(discount[1])/100:.3,camp,includePending:true};
}
function validate(t,name,fields){if(!t.length)throw Error(name+' vazio.');for(const f of fields)if(!(f in t[0]))throw Error(name+': coluna ausente: '+f);}
export function dataset(files){
 let get=n=>{if(!(n in files))throw Error('Arquivo não encontrado: '+n);return parseCSV(files[n]);};
 let skus=get('skus.csv'), sales=get('vendas_diarias.csv'), stock=get('estoque_diario.csv'), orders=get('compras.csv'), suppliers=get('fornecedores.csv');
 validate(skus,'skus.csv',['sku','marca','descricao','categoria','status','custo_unitario','preco_venda','fornecedor','unidade_compra','moq']);
 validate(sales,'vendas_diarias.csv',['sku','data','unidades_vendidas','receita']);validate(stock,'estoque_diario.csv',['sku','data','estoque_disponivel']);validate(orders,'compras.csv',['po_id','fornecedor','sku','data_pedido','data_recebimento','quantidade','unidade']);validate(suppliers,'fornecedores.csv',['fornecedor','nome_fornecedor']);
 const map=new Map(), names=new Map(suppliers.map(r=>[r.fornecedor,r.nome_fornecedor]));
 let quality={duplicateSales:0,negativeStock:0,missingLast:0,missingDays:0,unknown:0,invalid:0,noHistory:0,conflictingSales:0}, ref=-Infinity, first=Infinity;
 for(const k of skus){
  if(map.has(k.sku))throw Error('SKU repetido no cadastro: '+k.sku);
  const lot=num(k.moq)*mult(k.unidade_compra),cost=num(k.custo_unitario),price=num(k.preco_venda);
  if(!Number.isFinite(lot)||lot<=0||!Number.isInteger(lot)||!Number.isFinite(cost)||cost<=0||!Number.isFinite(price)||price<=0)throw Error('Cadastro ou unidade de compra inválida: '+k.sku);
  map.set(k.sku,{id:k.sku,name:k.descricao,brand:k.marca,category:k.categoria,supplier:k.fornecedor,supplierName:names.get(k.fornecedor)||k.fornecedor,active:k.status.trim().toLowerCase()==='ativo',cost,price,lot,moq:num(k.moq),unit:k.unidade_compra,mult:mult(k.unidade_compra),sales:new Map(),stock:new Map(),orders:[]});
 }
 for(const r of stock){const k=map.get(r.sku),d=day(r.data),v=num(r.estoque_disponivel);if(!k){quality.unknown++;continue;}if(!Number.isFinite(d)||!Number.isFinite(v)){quality.invalid++;continue;}if(v<0)quality.negativeStock++;k.stock.set(d,Math.max(0,v));ref=Math.max(ref,d);first=Math.min(first,d);}
 if(!Number.isFinite(ref))throw Error('Não há posições de estoque válidas.');
 for(const r of sales){let k=map.get(r.sku),d=day(r.data),v=num(r.unidades_vendidas),rev=num(r.receita);if(!k){quality.unknown++;continue;}if(!Number.isFinite(d)||d>ref||!Number.isFinite(v)||!Number.isFinite(rev)||v<0||rev<0){quality.invalid++;continue;}let prev=k.sales.get(d);if(prev){if(prev.v===v&&prev.rev===rev)quality.duplicateSales++;else{quality.conflictingSales++;k.sales.set(d,{v:prev.v+v,rev:prev.rev+rev});}}else k.sales.set(d,{v,rev});}
 for(const r of orders){let k=map.get(r.sku),d=day(r.data_pedido),arr=r.data_recebimento?day(r.data_recebimento):null,v=num(r.quantidade)*mult(r.unidade);if(!k){quality.unknown++;continue;}if(!Number.isFinite(d)||d>ref||!Number.isFinite(v)||v<=0||(arr!==null&&(!Number.isFinite(arr)||arr<d))){quality.invalid++;continue;}k.orders.push({id:r.po_id,date:d,arrival:arr,units:v});}
 const allLead=[],supplierLead=new Map();for(const k of map.values())for(const o of k.orders)if(o.arrival!==null&&o.arrival<=ref){let l=Math.max(1,o.arrival-o.date);allLead.push(l);if(!supplierLead.has(k.supplier))supplierLead.set(k.supplier,[]);supplierLead.get(k.supplier).push(l);}
 let params=readParameters(files['parametros.md']||'',ref);if(params.start<=ref)params.start=ref+1;if(params.end<params.start||params.end-params.start>120)params.end=params.start+89;
 const items=[];
 for(const k of map.values()){
  let dates=[...k.stock.keys()].sort((a,b)=>a-b),last=dates.at(-1),begin=dates[0];if(last===undefined){quality.noHistory++;continue;}if(last!==ref)quality.missingLast++;quality.missingDays+=Math.max(0,ref-begin+1-dates.length);
  k.current=k.stock.get(last);k.last=last;k.first=begin;k.history=dates.map(d=>({d,s:k.stock.get(d),v:k.sales.get(d)?.v||0,rev:k.sales.get(d)?.rev||0}));k.observed=dates.length;k.sales90=sum([...k.sales].filter(([d])=>d>ref-90).map(([,r])=>r.v));
  k.rev90=sum([...k.sales].filter(([d])=>d>ref-90).map(([,r])=>r.rev));k.unitRevenue=k.sales90?k.rev90/k.sales90:k.price;
  let own=k.orders.filter(o=>o.arrival!==null&&o.arrival<=ref).map(o=>Math.max(1,o.arrival-o.date));let source=own.length>=3?own:(supplierLead.get(k.supplier)||[]).length>=3?supplierLead.get(k.supplier):allLead;
  k.lead=Math.max(1,Math.ceil(quant(source,.75)||30));k.leadSource=own.length>=3?'SKU P75':source===allLead?(allLead.length?'Geral P75':'Hipótese de 30 dias'):'Fornecedor P75';
  k.pending=k.orders.filter(o=>o.arrival===null||o.arrival>ref).map(o=>({...o,eta:o.arrival??(o.date+k.lead<=ref?ref+k.lead:o.date+k.lead),overdue:o.arrival===null&&o.date+k.lead<=ref}));
  items.push(k);
 }
 if(!items.length)throw Error('Nenhum SKU com histórico de estoque.');
 return {items,params,ref,first,quality,total:map.size};
}

const modelNames={m28:'Média recente',m90:'Média 90 dias',weekday:'Padrão semanal',trend:'Tendência regularizada',ewma:'Média exponencial',ridge:'Regressão ridge (ML)',fallback:'Histórico insuficiente'};
function features(d,cut){return [1,clamp((d-cut)/90,-2,1),...Array.from({length:6},(_,j)=>wd(d)===j?1:0)];}
function ridgeTrain(points,cut,avg){
 const n=8,A=Array.from({length:n},()=>Array(n+1).fill(0)),lambda=8;
 for(const row of points){let x=features(row.d,cut),w=Math.exp(-(cut-row.d)/120);for(let i=0;i<n;i++){for(let j=0;j<n;j++)A[i][j]+=w*x[i]*x[j];A[i][n]+=w*x[i]*row.v;}}
 for(let i=0;i<n;i++)A[i][i]+=i===0?.000001:lambda;
 for(let i=0;i<n;i++){let pivot=i;for(let j=i+1;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[pivot][i]))pivot=j;[A[i],A[pivot]]=[A[pivot],A[i]];let k=A[i][i];if(Math.abs(k)<1e-10)return [avg,0,0,0,0,0,0,0];for(let j=i;j<=n;j++)A[i][j]/=k;for(let j=0;j<n;j++)if(i!==j){let f=A[j][i];for(let l=i;l<=n;l++)A[j][l]-=f*A[i][l];}}
 return A.map(x=>x[n]);
}
function fit(history,cut){
 let points=history.filter(x=>x.d<=cut&&x.s>0&&x.d>cut-180), recent=points.filter(x=>x.d>cut-28), long=points.filter(x=>x.d>cut-90), previous=points.filter(x=>x.d<=cut-28&&x.d>cut-56);
 let pool=long.length?long:points,avg=mean(pool.map(x=>x.v)),m28=recent.length>=5?mean(recent.map(x=>x.v)):avg,m90=avg,b=mean(previous.map(x=>x.v)),slope=previous.length>=7&&recent.length>=7?clamp((m28-b)/Math.max(b,.01),-.35,.35):0;
 let weekday=Array.from({length:7},(_,j)=>{let a=pool.filter(x=>wd(x.d)===j);return (sum(a.map(x=>x.v))+4*avg)/(a.length+4)});
 let w=points.map(x=>Math.exp(-(cut-x.d)/28));let ewma=sum(points.map((x,i)=>x.v*w[i]))/(sum(w)||1);
 return {m28,m90,weekday,trend:m28*(1+slope*.65),ewma,coef:ridgeTrain(points,cut,avg),cut,count:pool.length,std:Math.sqrt(mean(pool.map(x=>(x.v-avg)**2))),avg};
}
const predict=(fit,key,d)=>Math.max(0,key==='weekday'?fit.weekday[wd(d)]:key==='ridge'?clamp(sum(features(d,fit.cut).map((x,i)=>x*fit.coef[i])),0,Math.max(fit.avg*2,fit.m28*2,1)):key==='fallback'?fit.avg:fit[key]||0);
export function learn(k,ref){
 let trainCut=ref-28,test=k.history.filter(x=>x.d>trainCut&&x.d<=ref&&x.s>0), baseFit=fit(k.history,trainCut), finalFit=fit(k.history,ref);
 let scores=['m28','m90','weekday','trend','ewma','ridge'].map(key=>({key,mae:mean(test.map(x=>Math.abs(x.v-predict(baseFit,key,x.d))))}));
 let enough=test.length>=8&&baseFit.count>=14;
 scores.sort((a,b)=>a.mae-b.mae||a.key.localeCompare(b.key));
 let key=enough?scores[0].key:finalFit.count>=7?'m90':'fallback',mae=enough?scores[0].mae:null,wape=enough&&sum(test.map(x=>x.v))>0?sum(test.map(x=>Math.abs(x.v-predict(baseFit,key,x.d))))/sum(test.map(x=>x.v)):null;
 let lost=0,lost90=0,zeroDays=0,unknownLoss=0, prior=[],cursor=0;
 for(const h of k.history){
  while(cursor<prior.length&&prior[cursor].d<h.d-56)cursor++;
  if(h.s<=0){zeroDays++;let prev=prior.slice(cursor);if(prev.length>=7){let estimated=Math.max(0,mean(prev.map(x=>x.v))-h.v);lost+=estimated;if(h.d>ref-90)lost90+=estimated;}else unknownLoss++;}
  else prior.push(h);
 }
 return {key,name:modelNames[key],f:finalFit,mae,wape,testDays:test.length,uncertain:!enough,zeroDays,unknownLoss,lost,lost90};
}
function zScore(p){let q=clamp(p,.5,.999);const a=[[.5,0],[.8,.8416],[.9,1.2816],[.95,1.6449],[.97,1.8808],[.98,2.0537],[.99,2.3263],[.995,2.5758],[.999,3.0902]];for(let i=1;i<a.length;i++)if(q<=a[i][0])return a[i-1][1]+(a[i][1]-a[i-1][1])*(q-a[i-1][0])/(a[i][0]-a[i-1][0]);return 3.09;}
export function plan(data,options={}){
 const p={...data.params,...options},start=p.start,end=p.end,ref=data.ref;
 if(!Number.isFinite(p.budget)||p.budget<0||!Number.isFinite(p.service)||p.service<.5||p.service>.999||start<=ref||end<start||end-start>120)throw Error('Parâmetros inválidos.');
 const simStart=ref+1,T=end-simStart+1;if(T>160)throw Error('Início do plano muito distante da referência.');
 let states=data.items.map(k=>{
  let ml=k.ml||(k.ml=learn(k,ref)),forecast=Array.from({length:T},(_,i)=>{let d=simStart+i,factor=p.camp.filter(c=>d>=c.start&&d<=c.end).reduce((n,c)=>n*c.factor,1);return k.active?predict(ml.f,ml.key,d)*factor:0;});
  let supply=new Map();if(p.includePending)for(let o of k.pending)if(o.eta<=end)supply.set(o.eta,(supply.get(o.eta)||0)+o.units);
  const totalDemand=sum(forecast.slice(start-simStart)),daily=totalDemand/(end-start+1),value=k.current*k.cost;
  const stalled=k.current>0&&(k.sales90===0||!k.active),excessUnits=stalled?k.current:Math.max(0,k.current-Math.ceil(totalDemand));
  let s={k,ml,forecast,supply,baseSupply:new Map(supply),inv:k.current,baseInv:k.current,missing:0,baseMissing:0,ordered:0,spend:0,firstOrder:null,firstShortage:null,baseFirstShortage:null,minInv:k.current,totalDemand,daily,value,stalled,excessUnits,orders:[],ending:0};
  return s;
 });
 let spend=0,orders=[],series=[],rejectedLots=0,review=p.review||14;
 for(let d=simStart;d<=end;d++){
  const i=d-simStart;let candidates=[];
  for(const s of states){
   s.inv+=s.supply.get(d)||0;s.supply.delete(d);s.baseInv+=s.baseSupply.get(d)||0;s.baseSupply.delete(d);
   if(d<start||!s.k.active||s.stalled||s.daily<=0||d+s.k.lead>end)continue;
   const k=s.k,L=k.lead,arrival=d+L;
   const demandTo=(until)=>sum(s.forecast.slice(i,Math.min(T,until-simStart+1)));
   const futureUntil=(until)=>sum([...s.supply].filter(([a])=>a<=until).map(([,u])=>u));
   const buffer=zScore(p.service)*Math.max(s.ml.f.std,s.ml.mae||0)*Math.sqrt(Math.min(L,Math.max(1,end-d)));
   const reorderUntil=Math.min(end,arrival+review-1),targetUntil=Math.min(end,arrival+review*2-1);
   const position=s.inv+futureUntil(reorderUntil);
   if(position>=demandTo(reorderUntil)+buffer)continue;
   const shortBefore=Math.max(0,demandTo(arrival-1)-s.inv-futureUntil(arrival-1));
   const effective=Math.max(0,s.inv+futureUntil(targetUntil)-demandTo(arrival-1));
   const need=Math.max(0,demandTo(targetUntil)-demandTo(arrival-1)+buffer-effective);
   const residual=Math.max(0,demandTo(end)+buffer-s.inv-futureUntil(end));
   if(need<=0||residual<=0)continue;
   const qty=Math.ceil(Math.min(need,residual)/k.lot)*k.lot;
   // Priority score: expected unmet units after replenishment weighted by contribution per real invested.
   const deficit=Math.max(0,demandTo(reorderUntil)-demandTo(arrival-1)-effective);
   const benefit=Math.min(qty,deficit+buffer*.25);let score=(benefit*Math.max(.01,k.unitRevenue-k.cost))/(qty*k.cost);
   if(p.strategy==="servico")score=benefit/(qty*k.cost)*(1+Math.min(2,deficit/(s.daily*review||1)));
   if(p.strategy==="urgencia")score=benefit/(qty*k.cost)*(1+Math.min(3,shortBefore/(s.daily*review||1)));
   if(p.strategy==="equilibrio")score=0.55*score+0.45*benefit/(qty*k.cost)*10;
   candidates.push({s,qty,arrival,score,shortBefore,deficit,buffer});
  }
  // Select and execute bounded actions. Re-evaluate all SKUs on every day.
  candidates.sort((a,b)=>b.score-a.score||b.deficit-a.deficit||a.s.k.id.localeCompare(b.s.k.id));
  for(const c of candidates){
   let {s,qty,arrival}=c,k=s.k,lotCost=k.lot*k.cost;
   let affordable=Math.max(0,Math.floor((p.budget-spend+1e-6)/lotCost));
   let units=Math.min(qty,affordable*k.lot);if(units<=0){rejectedLots++;continue;}
   if(units<qty)rejectedLots++;
   let cost=round(units*k.cost),order={sku:k.id,name:k.name,supplier:k.supplierName,issue:iso(d),eta:iso(arrival),units,packQty:units/k.mult,unit:k.unit,moq:k.moq,cost,score:round(c.score,3),reason:c.deficit>0?'Risco de demanda não atendida':'Reposição preventiva'};
   spend=round(spend+cost);s.supply.set(arrival,(s.supply.get(arrival)||0)+units);s.ordered+=units;s.spend=round(s.spend+cost);s.orders.push(order);s.firstOrder??=iso(d);orders.push(order);
  }
  let demand=0,missing=0,baseMissing=0,dailySpend=0;
  for(const s of states){
   let f=s.forecast[i],lost=Math.max(0,f-s.inv),baseLost=Math.max(0,f-s.baseInv);
   s.inv=Math.max(0,s.inv-f);s.baseInv=Math.max(0,s.baseInv-f);s.minInv=Math.min(s.minInv,s.inv);
   if(d>=start){s.missing+=lost;s.baseMissing+=baseLost;demand+=f;missing+=lost;baseMissing+=baseLost;if(lost>.001)s.firstShortage??=iso(d);if(baseLost>.001)s.baseFirstShortage??=iso(d);}
  }
  if(d>=start){dailySpend=sum(orders.filter(o=>o.issue===iso(d)).map(o=>o.cost));series.push({date:iso(d),demand,missing,baseMissing,spend:dailySpend});}
 }
 const rows=states.map(s=>{
  let {k,ml}=s,cover=s.daily>0?k.current/s.daily:null, risk=s.baseMissing>.01;
  let action=!k.active?(k.current?'Liquidar / bloquear recompra':'Não recomprar'):s.stalled?'Revisar liquidação':s.ordered?'Comprar':risk?'Monitorar risco sem compra':s.excessUnits>0?'Suspender compras / revisar excesso':'Monitorar';
  const maxDiscount=Math.max(0,Math.min(p.discount,1-k.cost/k.price));
  return {id:k.id,name:k.name,brand:k.brand,category:k.category,supplier:k.supplierName,active:k.active,cost:k.cost,price:k.price,current:k.current,last:iso(k.last),sales90:k.sales90,lead:k.lead,leadSource:k.leadSource,lot:k.lot,unit:k.unit,moq:k.moq,daily:s.daily,demand:s.totalDemand,cover,stockValue:s.value,stalled:s.stalled,excessUnits:s.excessUnits,stalledValue:s.stalled?s.value:0,excessValue:s.excessUnits*k.cost,pending:sum(k.pending.map(o=>o.units)),pendingOverdue:sum(k.pending.filter(o=>o.overdue).map(o=>o.units)),pendingCost:sum(k.pending.map(o=>o.units*k.cost)),historicalZero:ml.zeroDays,unknownLoss:ml.unknownLoss,historicalLost:ml.lost,historicalLost90:ml.lost90,historicalRevenue:ml.lost90*k.unitRevenue,model:ml.name,wape:ml.wape,validationDays:ml.testDays,uncertain:ml.uncertain,risk,baseMissing:s.baseMissing,missing:s.missing,service:s.totalDemand?1-s.missing/s.totalDemand:null,baseService:s.totalDemand?1-s.baseMissing/s.totalDemand:null,baseFirstShortage:s.baseFirstShortage,firstShortage:s.firstShortage,ordered:s.ordered,spend:s.spend,firstOrder:s.firstOrder,ending:s.inv,action,maxDiscount,avoidedRevenue:Math.max(0,s.baseMissing-s.missing)*k.unitRevenue,avoidedMargin:Math.max(0,s.baseMissing-s.missing)*Math.max(0,k.unitRevenue-k.cost)};
 });
 let total=key=>sum(rows.map(r=>r[key]||0)),demand=total('demand'),before=total('baseMissing'),after=total('missing');
 const metrics={count:rows.length,active:rows.filter(r=>r.active).length,stockValue:total('stockValue'),stalledValue:total('stalledValue'),stalledCount:rows.filter(r=>r.stalled).length,excessValue:total('excessValue'),historicalLost90:total('historicalLost90'),historicalRevenue:total('historicalRevenue'),unknownLoss:total('unknownLoss'),riskCount:rows.filter(r=>r.risk).length,residualRisk:rows.filter(r=>r.missing>.01).length,spend,budget:p.budget,orderCount:orders.length,boughtCount:rows.filter(r=>r.ordered>0).length,demand,before,after,serviceBefore:demand?1-before/demand:null,serviceAfter:demand?1-after/demand:null,avoidedRevenue:total('avoidedRevenue'),avoidedMargin:total('avoidedMargin'),pendingCost:total('pendingCost'),monthlyCarry:total('stalledValue')*(p.capital/12+p.storage),uncertain:rows.filter(r=>r.active&&r.uncertain).length,skuTargetCount:rows.filter(r=>r.active&&r.service!==null&&r.service>=p.service-1e-8).length,skuDemandCount:rows.filter(r=>r.active&&r.service!==null).length,rejectedLots};
 if(spend>p.budget+.01||orders.some(o=>o.packQty%o.moq!==0))throw Error('Plano reprovado nas restrições.');
 return {params:p,metrics,rows,orders,series,quality:data.quality,ref:iso(data.ref),first:iso(data.first)};
}

export function runAgent(data,options={}){
 const policies=[
  {name:'Equilíbrio de margem',strategy:'margem',review:14},
  {name:'Serviço por SKU',strategy:'servico',review:14},
  {name:'Ruptura urgente',strategy:'urgencia',review:7},
  {name:'Caixa e serviço',strategy:'equilibrio',review:21}
 ];
 let scenarios=policies.map(policy=>{let result=plan(data,{...options,...policy});let m=result.metrics;let target=result.params.service;
  const score=(m.serviceAfter??1)*.55+(m.skuTargetCount/Math.max(1,m.skuDemandCount))*.35+(1-Math.min(1,m.spend/Math.max(1,m.budget)))*.10;
  return {policy,result,score,target};});
 scenarios.sort((a,b)=>b.score-a.score||b.result.metrics.avoidedMargin-a.result.metrics.avoidedMargin);
 const winner=scenarios[0],r=winner.result;
 return {...r,agent:{selected:winner.policy.name,score:winner.score,scenarios:scenarios.map(({policy,result,score})=>({name:policy.name,review:policy.review,spend:result.metrics.spend,service:result.metrics.serviceAfter,skuTarget:result.metrics.skuTargetCount,skuDemand:result.metrics.skuDemandCount,avoidedMargin:result.metrics.avoidedMargin,score:selectedScore(score)}))}};
}
function selectedScore(x){return round(x,4);}
export function csv(rows,keys){return [keys.map(([label])=>label),...rows.map(r=>keys.map(([,k])=>r[k]??''))].map(row=>row.map(v=>{let text=typeof v==='number'?String(Math.round(v*10000)/10000).replace('.',','):String(v);if(typeof v==='string'&&/^[=+@\-\t\r]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';}).join(';')).join('\r\n');}
