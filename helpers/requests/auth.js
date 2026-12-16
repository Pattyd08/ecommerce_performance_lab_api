import http from 'k6/http'; 
import { check } from 'k6'; 

export function realizarLogin(baseUrl, email, password) {
    const payload = JSON.stringify({ email, password }); 
    const params = { 
            headers: { 'Content-Type': 'application/json' },
    }; 

    const res = http.post(`${baseUrl}/auth/login`, payload, params);

        check(res, {
          'login status 200': (r) => r.status === 200,
          'token retornado': (r) => Boolean(r.json('token')),
        });
           
        return res.json('token'); 
}
