function apenasDigitos(valor) {
  return String(valor || '').replace(/\D/g, '');
}

function cpfValido(cpf) {
  const digitos = apenasDigitos(cpf);
  return digitos.length === 11 && !/^(\d)\1{10}$/.test(digitos);
}

function cnpjValido(cnpj) {
  const digitos = apenasDigitos(cnpj);
  return digitos.length === 14 && !/^(\d)\1{13}$/.test(digitos);
}

function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

module.exports = { apenasDigitos, cpfValido, cnpjValido, emailValido };
