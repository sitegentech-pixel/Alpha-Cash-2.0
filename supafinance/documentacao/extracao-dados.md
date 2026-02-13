# Documentação: Extração de Dados (CSV e PDF)

Este documento explica como o sistema processa arquivos bancários para extrair transações financeiras.

## 📄 Processamento de CSV (Ex: Nubank)

A extração de arquivos CSV é realizada através do arquivo `src/parse-nubank.ts`.

### Fluxo de Trabalho:
1.  **Parsing**: Utiliza a biblioteca `csv-parse/sync` para transformar o conteúdo textual em objetos JavaScript.
2.  **Conversão de Data**: Transforma o formato brasileiro `DD/MM/YYYY` para o padrão ISO `YYYY-MM-DD` utilizado pelo banco de dados.
3.  **Detecção de Tipo**: 
    - Valores negativos no CSV são classificados como **`DEBIT`** (Gasto).
    - Valores positivos são classificados como **`CREDIT`** (Entrada/Recebimento).
4.  **Enriquecimento de Dados**: Utiliza expressões regulares (Regex) para extrair informações da coluna "Descrição", como:
    - **Nome do Favorecido**: Quem recebeu ou enviou o dinheiro.
    - **Documento**: CPF ou CNPJ oculto/parcial.
    - **Banco**: Identifica o banco de destino/origem.

## 📑 Processamento de PDF (Ex: PicPay)

A extração de extratos em PDF é realizada através do arquivo `src/parse-picpay.ts`.

### Fluxo de Trabalho:
1.  **Extração de Texto**: Utiliza `pdf-parse` para ler todo o conteúdo bruto do PDF.
2.  **Regex de Transação**: Captura blocos de transação seguindo o padrão observado nos comprovantes:
    - Regex: `(\d{2}/\d{2}/\d{4})\n(\d{2}:\d{2}:\d{2})\n(.+?)(- R\$|R\$) ([\d.,]+)`
3.  **Tratamento de Valores**:
    - Converte o formato de moeda brasileiro (vírgula para decimal, ponto para milhar) para o formato numérico padrão JS.
4.  **Detecção de Tipo Inteligente**:
    - Além do sinal (`- R$` vs `R$`), o sistema verifica palavras-chave como "Pagamento", "Enviado" (Débito) e "Recebido", "Depósito" (Crédito).
5.  **Identificador Único**: Gera um `external_id` baseado na data e hora para evitar duplicidade de importação.

## 🔍 Bibliotecas Utilizadas
- `csv-parse`: Manipulação robusta de arquivos CSV.
- `pdf-parse`: Extração de texto de arquivos PDF no Node.js.

## 📁 Arquivos Relacionados
- `src/parse-nubank.ts`
- `src/parse-picpay.ts`
- `src/server.ts` (Endpoint de upload `/import`)
