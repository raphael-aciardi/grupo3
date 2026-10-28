// Função serverless da Vercel para /api/*: reaproveita a app NestJS compilada
// em backend/dist (gerada por "npm --prefix backend run vercel-build").
// A app é criada na primeira chamada e mantida enquanto a instância estiver quente.
module.exports = require('../backend/dist/serverless').default;
