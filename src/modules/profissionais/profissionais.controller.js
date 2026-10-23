const criarCrud = require('../../utils/crudFactory');
const { PROFISSIONAIS } = require('../../config/collections');
const { cpfValido, emailValido } = require('../../utils/validacoes');

function validarDados({ cpf, email }) {
  if (cpf && !cpfValido(cpf)) return 'CPF invalido. Informe os 11 digitos.';
  if (email && !emailValido(email)) return 'E-mail invalido.';
  return null;
}

module.exports = criarCrud(PROFISSIONAIS, {
  camposObrigatorios: ['nome', 'cpf', 'registroProfissional', 'conselho'],
  validarDados,
});
