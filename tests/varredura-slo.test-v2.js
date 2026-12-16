import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const USER_EMAIL = __ENV.EMAIL || 'admin@ecommerce.local';
const USER_PASS = __ENV.PASSWORD || '123456';

// Métricas individuais por endpoint (Duração média e Taxa de erro)
const endpoints = [
  'get_status',
  'get_auth_me',
  'get_users_me',
  'get_categories',
  'get_category_by_id',
  'get_products',
  'get_product_by_id',
  'get_product_stock',
  'get_search_products',
  'get_cart',
  'post_cart_items',
  'get_orders',
  'post_orders',
];

const metrics = {};
for (const ep of endpoints) {
  metrics[ep] = {
    duration: new Trend(`slo_dur_${ep}`, true),
    failed: new Rate(`slo_err_${ep}`),
  };
}

// Thresholds configurados exatamente com o SLO do bônus:
// - Latência média <= 400ms
// - Taxa de erro <= 1% (0.01)
// Qualquer endpoint marcado com ✗ no relatório final violou o SLO.
const dynamicThresholds = {};
for (const ep of endpoints) {
  dynamicThresholds[`slo_dur_${ep}`] = ['avg<=400'];
  dynamicThresholds[`slo_err_${ep}`] = ['rate<=0.01'];
}

export const options = {
  scenarios: {
    varredura_endpoints: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '5s', target: 5 },
        { duration: '20s', target: 5 },
        { duration: '5s', target: 0 },
      ],
      gracefulRampDown: '5s',
    },
  },
  thresholds: dynamicThresholds,
};

function registrarMetrica(nome, res, expectedStatuses = [200]) {
  metrics[nome].duration.add(res.timings.duration);
  const ok = expectedStatuses.includes(res.status);
  metrics[nome].failed.add(!ok);

  check(res, {
    [`${nome} status esperado`]: () => ok,
  });
}

export function setup() {
  const loginRes = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email: USER_EMAIL, password: USER_PASS }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  check(loginRes, {
    'setup login 200': (r) => r.status === 200,
  });

  const token = loginRes.json('token');

  // Busca categoryId válido e cria um produto com estoque alto (10000)
  // para evitar erros 409 (Estoque insuficiente) e 400 (Carrinho vazio) durante a carga
  const catRes = http.get(`${BASE_URL}/categories`);
  const categoryId = catRes.json('0.id') || catRes.json('items.0.id') || 1;

  const createProdRes = http.post(
    `${BASE_URL}/products`,
    JSON.stringify({
      name: `Produto_SLO_${Date.now()}`,
      categoryId,
      price: 199.9,
      stock: 10000,
    }),
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    }
  );

  let productId =
    createProdRes.json('id') || createProdRes.json('product.id');

  if (!productId) {
    const prodRes = http.get(`${BASE_URL}/products?page=1&limit=1`);
    productId = prodRes.json('items.0.id') || 1;
  }

  return { token, productId, categoryId };
}

export default function (data) {
  const authHeaders = {
    headers: {
      Authorization: `Bearer ${data.token}`,
      'Content-Type': 'application/json',
    },
  };

  // 1. GET /status
  registrarMetrica('get_status', http.get(`${BASE_URL}/status`), [200]);

  // 2. GET /auth/me
  registrarMetrica('get_auth_me', http.get(`${BASE_URL}/auth/me`, authHeaders), [200]);

  // 3. GET /users/me
  registrarMetrica('get_users_me', http.get(`${BASE_URL}/users/me`, authHeaders), [200]);

  // 4. GET /categories
  registrarMetrica('get_categories', http.get(`${BASE_URL}/categories`), [200]);

  // 5. GET /categories/:id
  registrarMetrica(
    'get_category_by_id',
    http.get(`${BASE_URL}/categories/${data.categoryId}`),
    [200]
  );

  // 6. GET /products
  registrarMetrica(
    'get_products',
    http.get(`${BASE_URL}/products?page=1&limit=10`),
    [200]
  );

  // 7. GET /products/:id
  registrarMetrica(
    'get_product_by_id',
    http.get(`${BASE_URL}/products/${data.productId}`),
    [200]
  );

  // 8. GET /products/:id/stock
  registrarMetrica(
    'get_product_stock',
    http.get(`${BASE_URL}/products/${data.productId}/stock`),
    [200]
  );

  // 9. GET /search/products
  registrarMetrica(
    'get_search_products',
    http.get(`${BASE_URL}/search/products?q=notebook&page=1&limit=10`),
    [200]
  );

  // 10. GET /cart
  registrarMetrica('get_cart', http.get(`${BASE_URL}/cart`, authHeaders), [200]);

  // 11. POST /cart/items (adiciona item válido antes de fechar pedido)
  registrarMetrica(
    'post_cart_items',
    http.post(
      `${BASE_URL}/cart/items`,
      JSON.stringify({ productId: data.productId, quantity: 1 }),
      authHeaders
    ),
    [200, 201]
  );

  // 12. GET /orders
  registrarMetrica('get_orders', http.get(`${BASE_URL}/orders`, authHeaders), [200]);

  // 13. POST /orders
  registrarMetrica(
    'post_orders',
    http.post(`${BASE_URL}/orders`, null, authHeaders),
    [200, 201]
  );

  sleep(0.5);
}
