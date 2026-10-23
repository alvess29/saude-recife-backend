const rateLimit = require('express-rate-limit');

function criarLimite(limit) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { erro: 'Muitas requisicoes. Tente novamente em alguns minutos.' },
  });
}

module.exports = {
  limiteGeral: criarLimite(1000),
  limiteAutenticacao: criarLimite(100),
  limiteTriagem: criarLimite(60),
};
