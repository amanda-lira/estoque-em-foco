import test from 'node:test';
import assert from 'node:assert/strict';
import {dataset,runAgent,csv,day} from '../dist/engine.mjs';
import {demoFiles} from '../dist/demo.mjs';

const d=dataset(demoFiles()),r=runAgent(d),m=r.metrics;
test('case fictício: cobertura, quatro políticas e 32 produtos',()=>{
 assert.equal(d.total,32);assert.equal(r.rows.length,32);assert.equal(r.agent.scenarios.length,4);
 assert.ok(m.serviceAfter>=m.serviceBefore-1e-8);assert.ok(m.spend>0);
});
test('restrições: orçamento, MOQ e SKU ativo',()=>{
 const active=new Set(d.items.filter(k=>k.active).map(k=>k.id));
 assert.ok(m.spend<=m.budget+.01);
 for(const o of r.orders){assert.equal(o.packQty%o.moq,0);assert.ok(active.has(o.sku));assert.ok(day(o.issue)>=r.params.start);assert.ok(day(o.eta)<=r.params.end);assert.ok(day(o.eta)>day(o.issue));}
 assert.ok(Math.abs(r.orders.reduce((s,o)=>s+o.cost,0)-m.spend)<.02);
});
test('orçamento zero: nenhuma nova ordem',()=>{
 let x=runAgent(d,{budget:0});assert.equal(x.orders.length,0);assert.equal(x.metrics.spend,0);assert.equal(x.metrics.serviceBefore,x.metrics.serviceAfter);
});
test('sem compras pendentes: plano válido',()=>{
 let x=runAgent(d,{includePending:false});assert.ok(x.metrics.spend<=x.metrics.budget+.01);
});
test('exportação CSV: número localizado e proteção de fórmulas',()=>{
 let x=csv([{a:'=2+2',b:4.25}],[['A','a'],['B','b']]);assert.ok(x.includes("'=2+2"));assert.ok(x.includes('4,25'));
});
test('sem base válida, erro claro',()=>{assert.throws(()=>dataset({}),/Arquivo não encontrado/);});
