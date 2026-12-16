# Projeto de Testes de Performance com k6 — E-commerce Performance Lab API

Projeto de testes de performance utilizando **k6** sobre a API **E-commerce Performance Lab API** (`http://localhost:3000`), contemplando os 13 conceitos obrigatórios do desafio e a varredura de violações de SLO para o bônus.

---

## Pré-requisitos e Execução

1. **Instalar dependências e subir a API localmente** (Node.js 18+):
   ```bash
   npm install
   npm start
   ```
   A API ficará disponível em `http://localhost:3000` (Swagger em `http://localhost:3000/api-docs`).

2. **Executar a suíte principal de testes (`tests/ecommerce.test.js`) e gerar o Web Dashboard HTML (`dashboard.html`)**:

   * **PowerShell (Windows):**
     ```powershell
     $env:K6_WEB_DASHBOARD="true"; $env:K6_WEB_DASHBOARD_EXPORT="dashboard.html"; k6 run -e BASE_URL=http://localhost:3000 tests/ecommerce.test.js
     ```

3. **Executar a varredura de SLO do Bônus (`tests/varredura-slo.test-v2.js`) e gerar o Web Dashboard HTML (`dashboard-slo.html`)**:

   * **PowerShell (Windows):**
     ```powershell
     $env:K6_WEB_DASHBOARD="true"; $env:K6_WEB_DASHBOARD_EXPORT="dashboard-slo.html"; k6 run -e BASE_URL=http://localhost:3000 tests/varredura-slo.test-v2.js
     ```

---

## Estrutura do Projeto

```text
ecommerce_performance_lab_api/
├── fixtures/
│   └── massa_dados.json              # Massa de dados externa para SharedArray
├── helpers/
│   ├── metrics.js                    # Métricas customizadas (Trend, Counter, Rate, Gauge)
│   └── requests/
│       ├── auth.js                   # Módulo de autenticação (POST /auth/login)
│       └── products.js               # Módulo de cadastro e listagem de produtos
├── src/                              # Código-fonte da API E-commerce Performance Lab
├── tests/
│   ├── api.test.js                   # Teste original da API
│   ├── ecommerce.test.js             # Script principal com cenários fechado e aberto
│   ├── varredura-slo.test.js         # Varredura inicial de endpoints para análise de SLO
│   └── varredura-slo.test-v2.js      # Varredura ajustada com criação de estoque no setup()
├── dashboard.html                    # Relatório Web Dashboard da suíte principal
├── dashboard-slo.html                # Relatório Web Dashboard da varredura de SLO
├── package.json
└── README.md                         # Documentação dos conceitos aplicados e evidências
```

---

## Mapeamento dos Conceitos Obrigatórios no Código

1. **Ramp-up e Ramp-down (`stages`)**
   * **Onde:** `tests/ecommerce.test.js`, dentro de `options.scenarios.modelo_fechado_cadastro.stages` (linhas 20–24).
   * **Como:** Sobe de `0` para `5` VUs em `10s` (ramp-up), sustenta `5` VUs por `15s` e reduz para `0` VUs em `5s` (ramp-down).

2. **Think Time (`sleep`)**
   * **Onde:** `tests/ecommerce.test.js`, na função `fluxoCadastro` (linha 54).
   * **Como:** Aplica `sleep(1)` após o cadastro de produto para simular o tempo de pausa do usuário no modelo fechado.

3. **Checks**
   * **Onde:**
     * `helpers/requests/auth.js`, função `realizarLogin` (linhas 11–14): valida status `200` e presença de `token`.
     * `helpers/requests/products.js`, função `cadastrarProduto` (linhas 32–34): valida status `201`.
     * `helpers/requests/products.js`, função `listarProdutos` (linhas 46–48): valida status `200`.

4. **Thresholds**
   * **Onde:** `tests/ecommerce.test.js`, em `options.thresholds` (linhas 39–43).
   * **Como:** Define critérios de aprovação: taxa de falha `http_req_failed` menor que `1%` (`rate<0.01`), `p(95)` de `http_req_duration` menor que `400ms` e taxa de sucesso de `checks` maior que `99%` (`rate>0.99`).

5. **Geração dinâmica de dados únicos para cadastros**
   * **Onde:** `helpers/requests/products.js`, na função `cadastrarProduto` (linhas 11–13).
   * **Como:** Combina `exec.vu.idInTest`, `exec.vu.iterationInInstance` e `Date.now()` para gerar nomes únicos (`Produto_Perf_${sufixoUnico}`) em cada requisição de cadastro.

6. **Reaproveitamento de dados de outra request**
   * **Onde:**
     * `helpers/requests/auth.js`, função `realizarLogin` (linha 16): extrai e retorna `res.json('token')`.
     * `tests/ecommerce.test.js`, funções `setup` (linhas 46–49) e `fluxoCadastro` (linhas 51–55): repassa `data.token` para `cadastrarProduto`.
     * `helpers/requests/products.js`, função `cadastrarProduto` (linha 22): envia `Authorization: Bearer ${token}` no cabeçalho.

7. **Variáveis de ambiente (`__ENV`)**
   * **Onde:** `tests/ecommerce.test.js` (linhas 6–8).
   * **Como:** Lê `__ENV.BASE_URL`, `__ENV.EMAIL` e `__ENV.PASSWORD` com valores padrão de fallback (`http://localhost:3000`, `admin@ecommerce.local`, `123456`).

8. **Leitura de massa de dados externa via `SharedArray` (Data Driven Test)**
   * **Onde:** `fixtures/massa_dados.json` e `tests/ecommerce.test.js` (linhas 10–12 e 52).
   * **Como:** Carrega `fixtures/massa_dados.json` usando `new SharedArray('produtos', ...)` com `open(...)` e seleciona um item aleatório por iteração em `fluxoCadastro`.

9. **Uso da função `setup`**
   * **Onde:** `tests/ecommerce.test.js`, função `setup()` (linhas 46–49).
   * **Como:** Executa `realizarLogin` uma única vez antes dos VUs iniciarem e disponibiliza `{ token }` para o parâmetro `data` da função `fluxoCadastro`.

10. **Criação de métricas customizadas**
    * **Onde:** `helpers/metrics.js` (linhas 1–6) e `helpers/requests/products.js` (linhas 28–30 e 43).
    * **Como:** Define `Trend` (`create_product_duration`), `Counter` (`create_product_requests`), `Rate` (`create_product_failed`) e `Gauge` (`products_list_last_body_length`) e registra os valores a partir das respostas das requisições.

11. **Aplicação de carga com modelo fechado**
    * **Onde:** `tests/ecommerce.test.js`, cenário `modelo_fechado_cadastro` (linhas 16–26).
    * **Como:** Utiliza o executor `ramping-vus`, controlando a carga pela quantidade de usuários virtuais (VUs).

12. **Aplicação de carga com modelo aberto**
    * **Onde:** `tests/ecommerce.test.js`, cenário `modelo_aberto_leitura` (linhas 28–37).
    * **Como:** Utiliza o executor `constant-arrival-rate` com taxa fixa de `10` requisições por segundo (`rate: 10`, `timeUnit: '1s'`), sem `sleep` na função `fluxoLeitura`.

13. **Modularização de testes**
    * **Onde:** Separação em `helpers/metrics.js`, `helpers/requests/auth.js`, `helpers/requests/products.js`, `fixtures/massa_dados.json` e `tests/ecommerce.test.js`.
    * **Como:** Isola requisições HTTP, métricas customizadas e massa de dados em módulos reutilizáveis importados pelo script principal.

---

## Bônus — Identificação de Endpoints Fora do SLO

O script `tests/varredura-slo.test-v2.js` monitora individualmente 13 endpoints da API utilizando métricas `Trend` (`slo_dur_<endpoint>`, threshold `avg<=400`) e `Rate` (`slo_err_<endpoint>`, threshold `rate<=0.01`), com `ramping-vus` de até 5 VUs por 30 segundos.

Para garantir que as falhas fossem exclusivamente da aplicação e não causadas por massa insuficiente, o `setup()` realiza o login e cadastra previamente um produto dedicado com **10.000 unidades em estoque** via `POST /products`, eliminando falsos erros `409 Estoque insuficiente` em `POST /cart/items` (que passou em 100% dos checks) e `400 Carrinho vazio` em `POST /orders`.

Na execução consolidada (`96` iterações completas e `1.249` checks), **3 endpoints** violaram o SLO esperado:

| Endpoint | Métrica | SLO Esperado | Resultado Obtido | Diagnóstico |
| :--- | :--- | :--- | :--- | :--- |
| `GET /products` | `slo_dur_get_products` | `avg <= 400ms` | **`409.64ms`** | Latência média acima do limite (100% status `200`). |
| `GET /orders` | `slo_err_get_orders` | `rate <= 1%` | **`22.91%`** (`✓ 74 / ✗ 22`) | Taxa de erros elevada sob carga de 5 VUs. |
| `POST /orders` | `slo_err_post_orders` | `rate <= 1%` | **`91.66%`** (`✓ 8 / ✗ 88`) | Falhas internas da API (incluindo HTTP `503`), mesmo com `POST /cart/items` aprovado em 100%. |

As evidências detalhadas, trechos de requisições e métricas completas encontram-se no relatório de evidências do bônus e no arquivo `dashboard-slo.html`.
