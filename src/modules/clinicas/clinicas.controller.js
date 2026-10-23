const criarCrud = require('../../utils/crudFactory');
const { CLINICAS } = require('../../config/collections');
const { cnpjValido, emailValido } = require('../../utils/validacoes');

function validarDados({ cnpj, email }) {
  if (cnpj && !cnpjValido(cnpj)) return 'CNPJ invalido. Informe os 14 digitos.';
  if (email && !emailValido(email)) return 'E-mail invalido.';
  return null;
}

module.exports = criarCrud(CLINICAS, {
  camposObrigatorios: ['nome', 'cnpj', 'endereco', 'telefone', 'email'],
  validarDados,
});
