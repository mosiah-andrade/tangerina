import type { TangerinaDatabase } from "../database.ts";
import type { Auditoria, ConfiguracaoRepeticao, ContaPagar, DataISO, JsonValue } from "../entities.ts";
import { executarTransacaoPersistencia } from "../transactions.ts";
import { obterTabelasDaValidacao, validarRegistroPersistido } from "../validation/persistence.ts";

const DIA_MS = 86_400_000;
export function dataLocalHoje(): DataISO {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth()+1).padStart(2,"0")}-${String(hoje.getDate()).padStart(2,"0")}`;
}
function utc(data: DataISO) { const [a,m,d] = data.split("-").map(Number); return new Date(Date.UTC(a,m-1,d)); }
function iso(data: Date): DataISO { return [data.getUTCFullYear(),String(data.getUTCMonth()+1).padStart(2,"0"),String(data.getUTCDate()).padStart(2,"0")].join("-"); }
function diasMes(a:number,m:number) { return new Date(Date.UTC(a,m+1,0)).getUTCDate(); }
function dataMes(a:number,m:number,d:number) { return new Date(Date.UTC(a,m,Math.min(d,diasMes(a,m)))); }
function dataIndice(conta: ContaPagar, indice: number): DataISO {
  const cfg = conta.repeticao!;
  const inicio = utc(conta.dataVencimento);
  if (cfg.frequencia === "semanal") return iso(new Date(inicio.getTime()+indice*7*DIA_MS));
  if (cfg.frequencia === "mensal") return iso(dataMes(inicio.getUTCFullYear(),inicio.getUTCMonth()+indice,inicio.getUTCDate()));
  if (cfg.frequencia === "anual") return iso(dataMes(inicio.getUTCFullYear()+indice,inicio.getUTCMonth(),inicio.getUTCDate()));
  const passo = indice*(cfg.intervaloPersonalizado ?? 1);
  if (cfg.unidadePersonalizada === "dias") return iso(new Date(inicio.getTime()+passo*DIA_MS));
  if (cfg.unidadePersonalizada === "semanas") return iso(new Date(inicio.getTime()+passo*7*DIA_MS));
  if (cfg.unidadePersonalizada === "meses") return iso(dataMes(inicio.getUTCFullYear(),inicio.getUTCMonth()+passo,inicio.getUTCDate()));
  return iso(dataMes(inicio.getUTCFullYear()+passo,inicio.getUTCMonth(),inicio.getUTCDate()));
}
export function calcularFimHorizonte(data: DataISO): DataISO {
  const d=utc(data); return iso(dataMes(d.getUTCFullYear(),d.getUTCMonth()+12,d.getUTCDate()));
}
function clone(value: unknown): JsonValue { return JSON.parse(JSON.stringify(value)) as JsonValue; }

/** Gera contas futuras vinculadas à conta original; não cria movimentos nem altera saldos. */
export async function sincronizarContasComRepeticao(db: TangerinaDatabase, referencia: DataISO): Promise<number> {
  const limite = calcularFimHorizonte(referencia);
  const tabelas = [...obterTabelasDaValidacao("contasPagar",db),...obterTabelasDaValidacao("auditorias",db)];
  return executarTransacaoPersistencia(db,tabelas,async()=>{
    const origens = await db.contasPagar.toArray();
    const ativas = origens.filter(c=>c.repeticao?.ativa);
    let criadas=0;
    for (const origem of ativas) {
      let indice = 1;
      while (indice < 10000 && dataIndice(origem, indice) <= referencia) indice++;
      for(let i=indice;i<10000;i++){
        const data=dataIndice(origem,i);
        if(origem.repeticao?.dataFim && data>origem.repeticao.dataFim) break;
        if(data>limite) break;
        const existente=await db.contasPagar.where("contaOrigemRepeticaoId").equals(origem.id).and(c=>c.dataVencimento===data).first();
        if(existente) continue;
        const agora=new Date().toISOString();
        const conta:ContaPagar={id:crypto.randomUUID(),contaOrigemRepeticaoId:origem.id,chaveOcorrencia:`repeticao:${origem.id}:${data}`,descricao:origem.descricao,categoria:origem.categoria,valorCentavos:origem.valorCentavos,dataVencimento:data,status:"pendente",createdAt:agora,updatedAt:agora};
        const auditoria:Auditoria={id:crypto.randomUUID(),createdAt:agora,entidadeTipo:"contasPagar",entidadeId:conta.id,acao:"criado",depois:clone(conta),motivo:"Conta futura gerada pela configuração de repetição da conta original."};
        await validarRegistroPersistido("contasPagar",conta,db); await db.contasPagar.add(conta);
        await validarRegistroPersistido("auditorias",auditoria,db); await db.auditorias.add(auditoria);
        criadas++;
      }
    }
    return criadas;
  });
}

export async function atualizarRepeticaoContaPagar(db:TangerinaDatabase,origem:ContaPagar,config:ConfiguracaoRepeticao|undefined,referencia:DataISO):Promise<void>{
  const tabelas=[...obterTabelasDaValidacao("contasPagar",db),...obterTabelasDaValidacao("auditorias",db)];
  await executarTransacaoPersistencia(db,tabelas,async()=>{
    const atualizada={...origem,...(config?{repeticao:config}:{repeticao:undefined}),updatedAt:new Date().toISOString()};
    await validarRegistroPersistido("contasPagar",atualizada,db); await db.contasPagar.put(atualizada);
    const futuras=await db.contasPagar.where("contaOrigemRepeticaoId").equals(origem.id).toArray();
    const limite=calcularFimHorizonte(referencia);
    for(const item of futuras){
      if(item.status!=="pendente"||item.dataVencimento<=referencia) continue;
      let pertenceAgenda = false;
      if (config?.ativa && item.dataVencimento <= limite && (!config.dataFim || item.dataVencimento <= config.dataFim)) {
        for (let indice = 1; indice < 10000; indice++) {
          const data = dataIndice(origem, indice);
          if (data === item.dataVencimento) { pertenceAgenda = true; break; }
          if (data > item.dataVencimento || data > limite) break;
        }
      }
      if(pertenceAgenda){
        const alterada={...item,descricao:origem.descricao,categoria:origem.categoria,valorCentavos:origem.valorCentavos,updatedAt:new Date().toISOString()};
        await db.contasPagar.put(alterada);
      } else {
        const cancelada={...item,status:"cancelada" as const,updatedAt:new Date().toISOString()};
        const auditoria:Auditoria={id:crypto.randomUUID(),createdAt:new Date().toISOString(),entidadeTipo:"contasPagar",entidadeId:item.id,acao:"cancelado",antes:clone(item),depois:clone(cancelada),motivo:"Ocorrência futura removida ao alterar/desativar a repetição."};
        await db.contasPagar.put(cancelada); await validarRegistroPersistido("auditorias",auditoria,db); await db.auditorias.add(auditoria);
      }
    }
  });
  if(config?.ativa) await sincronizarContasComRepeticao(db,referencia);
}
