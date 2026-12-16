import { Trend, Counter, Rate, Gauge } from 'k6/metrics';

export const createProductDuration = new Trend('create_product_duration', true);
export const createProductRequests = new Counter('create_product_requests');
export const createProductFailed = new Rate('create_product_failed');
export const productsListSize = new Gauge('products_list_last_body_length');
