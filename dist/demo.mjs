import {day,iso} from './engine.mjs';
export function demoFiles(){
 let seed=3811;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const end=day('2026-07-31'),start=end-199,brands=['Aurora','Verde Vivo','Nuvem'],categories=['Cuidados','Higiene','Acessórios','Bem-estar'];
 let skus=['sku,marca,descricao,categoria,status,custo_unitario,preco_venda,fornecedor,unidade_compra,moq'],sales=['sku,data,unidades_vendidas,receita'],stock=['sku,data,estoque_disponivel'],orders=['po_id,fornecedor,sku,data_pedido,data_recebimento,quantidade,unidade'],suppliers=['fornecedor,nome_fornecedor','S01,Fornecedor demonstração A','S02,Fornecedor demonstração B','S03,Fornecedor demonstração C'];
 for(let i=0;i<32;i++){let id='DEMO'+String(i+1).padStart(3,'0'),brand=brands[i%3],cat=categories[i%4],active=i<28,cost=4+i%8*3,price=cost*3,unit=i%5===0?'cx 12 un':'un',moq=unit==='un'?50:5,lot=moq*(unit==='un'?1:12),rate=active?(i%9+2):.1,supplier='S0'+(1+i%3),inventory=i%7===0?700:i%5===0?0:Math.round(rate*30),lead=12+i%4*9;
 skus.push([id,brand,cat+' '+(i+1),cat,active?'ativo':'descontinuado',cost,price,supplier,unit,moq].join(','));
 for(let d=start;d<=end;d++){if(d===start+45||d===start+95||d===start+145){let q=lot*(i%6+1),packs=q/(unit==='un'?1:12);inventory+=q;orders.push(['D'+i+'_'+d,supplier,id,iso(d-lead),iso(d),packs,unit].join(','));}
  let demand=active?(i%8===0?0:Math.max(0,Math.round(rate*(.4+rand()*1.2)*(d%7===0?1.4:1)))):d<end-100?1:0;
  let sold=Math.min(inventory,demand);inventory-=sold;if(sold)sales.push([id,iso(d),sold,sold*price*.92].join(','));stock.push([id,iso(d),inventory].join(','));
 }
 if(i%7===2){let packs=moq*2;orders.push(['P'+i,supplier,id,iso(end-5),'',packs,unit].join(','));}
 }
 return {'skus.csv':skus.join('\n'),'vendas_diarias.csv':sales.join('\n'),'estoque_diario.csv':stock.join('\n'),'compras.csv':orders.join('\n'),'fornecedores.csv':suppliers.join('\n'),'parametros.md':'Orçamento de compras para os próximos 90 dias (01/08 a 29/10/2026) | R$ 145.000\nNível de serviço desejado: 97%\nCusto de capital | 15%\nCusto de armazenagem | 1%\nDesconto máximo permitido | 30%'};
}
