import http from 'k6/http';
import { check } from 'k6';
import exec from 'k6/execution';
import {
  createProductDuration,
  createProductRequests,
  createProductFailed,
  productsListSize,
} from '../metrics.js';

export function cadastrarProduto(baseUrl, token, itemMassa) {
  const sufixoUnico = `${exec.vu.idInTest}_${exec.vu.iterationInInstance}_${Date.now()}`;
  const payload = JSON.stringify({
    name: `Produto_Perf_${sufixoUnico}`,
    categoryId: itemMassa.categoryId,
    price: itemMassa.price,
    stock: itemMassa.stock,
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
  };

  const res = http.post(`${baseUrl}/products`, payload, params);

  createProductDuration.add(res.timings.duration);
  createProductRequests.add(1);
  createProductFailed.add(res.status !== 201);

  check(res, {
    'POST /products status 201': (r) => r.status === 201,
  });

  return res;
}

export function listarProdutos(baseUrl) {
  const res = http.get(`${baseUrl}/products?page=1&limit=10`);

  if (res.body) {
    productsListSize.add(res.body.length);
  }

  check(res, {
    'GET /products status 200': (r) => r.status === 200,
  });

  return res;
}
