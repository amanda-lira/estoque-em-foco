const required=new Set(['skus.csv','vendas_diarias.csv','estoque_diario.csv','compras.csv','fornecedores.csv','parametros.md']);
export async function extractZip(bytes){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(b.length>50*1024*1024)throw Error('ZIP muito grande (limite de 50 MB).');
 let e=-1;for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(v.getUint32(i,true)===0x06054b50){e=i;break;}if(e<0)throw Error('ZIP inválido.');
 const count=v.getUint16(e+10,true),start=v.getUint32(e+16,true);let pos=start,files={},total=0;const decoder=new TextDecoder();
 for(let j=0;j<count;j++){
  if(pos+46>b.length||v.getUint32(pos,true)!==0x02014b50)throw Error('Diretório ZIP corrompido.');
  let flags=v.getUint16(pos+8,true),method=v.getUint16(pos+10,true),compressed=v.getUint32(pos+20,true),size=v.getUint32(pos+24,true),n=v.getUint16(pos+28,true),x=v.getUint16(pos+30,true),c=v.getUint16(pos+32,true),off=v.getUint32(pos+42,true);
  const name=decoder.decode(b.slice(pos+46,pos+46+n)).split(/[\\/]/).pop().toLowerCase();pos+=46+n+x+c;
  if(!required.has(name))continue;if(name in files)throw Error('Arquivo duplicado no ZIP: '+name);if(flags&1)throw Error('ZIP protegido por senha não suportado.');
  total+=size;if(total>100*1024*1024)throw Error('Arquivos descompactados acima de 100 MB.');
  if(off+30>b.length||v.getUint32(off,true)!==0x04034b50)throw Error('Entrada ZIP inválida.');
  const begin=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true);if(begin+compressed>b.length)throw Error('ZIP truncado.');
  let raw=b.slice(begin,begin+compressed);
  if(method===8){let reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),chunks=[],length=0;for(;;){let {done,value}=await reader.read();if(done)break;length+=value.length;if(length>size||length>100*1024*1024){await reader.cancel();throw Error('Tamanho ZIP inconsistente.');}chunks.push(value);}raw=new Uint8Array(length);let offset=0;for(const chunk of chunks){raw.set(chunk,offset);offset+=chunk.length;}}
  else if(method!==0)throw Error('Método de compactação não suportado.');if(raw.length!==size)throw Error('Tamanho ZIP incorreto.');
  files[name]=decoder.decode(raw);
 }
 for(const n of required)if(n!=='parametros.md'&&!(n in files))throw Error('ZIP incompleto: '+n);
 return files;
}
