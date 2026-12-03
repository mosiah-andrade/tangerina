# T32 — Cadastro de contas a pagar

**Status:** Implementação em revisão  
**Escopo:** cadastro manual, consulta, edição e cancelamento de compromissos individuais.

## Campos do cadastro

- Descrição obrigatória.
- Categoria textual obrigatória.
- Valor positivo em centavos inteiros.
- Data de vencimento válida no formato ISO.

O cadastro manual cria uma ocorrência independente, inicialmente com status `pendente` e chave de ocorrência baseada no ID. A modelagem já suporta ocorrências associadas a recorrências, mas criar/gerenciar regras de recorrência permanece fora da T32 (T33).

## Regras de negócio

1. Criar um compromisso não cria receita, despesa, movimento, efeito de saldo ou alteração em conta/caixinha.
2. Vencimento passado não altera automaticamente o status: a ocorrência continua pendente e é exibida como vencida na interface.
3. Apenas ocorrências pendentes podem ser editadas ou canceladas nesta etapa.
4. Edições e cancelamentos preservam snapshots de antes/depois na auditoria, na mesma transação da alteração.
5. Cancelar não apaga a ocorrência nem seu histórico.
6. A confirmação de pagamento e a associação a uma despesa pertencem à T35.
7. Ocorrências antigas sem categoria recebem a categoria `Outros` na migração do banco versão 1 para 2.

## Interface

- Rota `/contas-a-pagar`, acessível em Mais opções.
- Resumo de total pendente e valor vencido.
- Filtros de pendentes, todas, pagas e canceladas.
- Lista ordenada por vencimento, com destaque visual para vencidas.
- Modal responsivo de cadastro/edição.
- Ações de edição e cancelamento somente em registros pendentes.
- Estados de carregamento, vazio e falha de leitura/gravação.

## Cenários automatizados

- Criar compromisso e auditoria sem efeitos financeiros.
- Rejeitar categoria ausente e dados monetários inválidos.
- Editar compromisso pendente e registrar snapshots.
- Impedir edição de registro inexistente ou não pendente.
- Cancelar preservando histórico e sem gerar movimento.
- Listar por ordem de vencimento.
- Migrar registros legados sem categoria para `Outros`.

## Fora do escopo

- Cadastro/edição de recorrências e geração de ocorrências (T33).
- Alertas configuráveis e visão detalhada de vencimentos (T34).
- Confirmação de pagamento e criação/associação de despesa (T35).
