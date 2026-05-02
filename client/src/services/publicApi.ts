import axios from 'axios';

// Instância separada sem interceptor de autenticação (nem Authorization, nem redirect em 401).
const base = import.meta.env.VITE_API_URL ?? 'http://localhost:3001/api';
const publicApi = axios.create({
  baseURL: `${base}/publico`,
});

export default publicApi;
