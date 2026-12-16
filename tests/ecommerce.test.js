import { sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { realizarLogin } from '../helpers/requests/auth.js';
import { cadastrarProduto, listarProdutos } from '../helpers/requests/products.js';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const USER_EMAIL = __ENV.EMAIL || 'admin@ecommerce.local';
const USER_PASS = __ENV.PASSWORD || '123456';

const massaProdutos = new SharedArray('produtos', () =>
  JSON.parse(open('../fixtures/massa_dados.json'))
);

export const options = {
  scenarios: {
    // Modelo fechado: baseado em VUs com ramp-up e ramp-down (stages)
    modelo_fechado_cadastro: {
      executor: 'ramping-vus',
      exec: 'fluxoCadastro',
      startVUs: 0,
      stages: [
        { duration: '10s', target: 5 },  // Ramp-up
        { duration: '15s', target: 5 },  // Sustentação
        { duration: '5s', target: 0 },   // Ramp-down
      ],
      gracefulRampDown: '5s',
    },
    // Modelo aberto: baseado em throughput (requisições por segundo)
    modelo_aberto_leitura: {
      executor: 'constant-arrival-rate',
      exec: 'fluxoLeitura',
      rate: 10,
      timeUnit: '1s',
      duration: '20s',
      preAllocatedVUs: 10,
      maxVUs: 25,
      startTime: '5s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<400'],
    checks: ['rate>0.99'],
  },
};

export function setup() {
  const token = realizarLogin(BASE_URL, USER_EMAIL, USER_PASS);
  return { token };
}

export function fluxoCadastro(data) {
  const item = massaProdutos[Math.floor(Math.random() * massaProdutos.length)];
  cadastrarProduto(BASE_URL, data.token, item);
  sleep(1); // Think time no modelo fechado
}

export function fluxoLeitura() {
  // Sem sleep no modelo aberto para não prejudicar a taxa de chegada
  listarProdutos(BASE_URL);
}
