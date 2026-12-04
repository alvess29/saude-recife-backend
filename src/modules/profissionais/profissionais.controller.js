const criarCrud = require('../../utils/crudFactory');
const { db, auth } = require('../../config/firebase');
const { PROFISSIONAIS, DISPONIBILIDADES, USUARIOS } = require('../../config/collections');
const { cpfValido, emailValido } = require('../../utils/validacoes');
const { apagarEmLotes } = require('../disponibilidades/disponibilidades.controller');

function validarDados({ cpf, email }) {
  if (cpf && !cpfValido(cpf)) return 'CPF invalido. Informe os 11 digitos.';
  if (email && !emailValido(email)) return 'E-mail invalido.';
  return null;
}

const crud = criarCrud(PROFISSIONAIS, {
  camposObrigatorios: ['nome', 'cpf', 'registroProfissional', 'conselho'],
  validarDados,
});

// Ao excluir o profissional, os horários livres e o login dele são apagados junto, para não ficarem órfãos.
// Horários já reservados são mantidos para preservar o histórico das consultas.
async function removerDefinitivo(req, res) {
  try {
    const profissionalDoc = await db.collection(PROFISSIONAIS).doc(req.params.id).get();
    const uid = profissionalDoc.exists ? profissionalDoc.data().uid : null;
    if (uid) {
      try {
        await auth.deleteUser(uid);
      } catch (erro) {
        if (erro.code !== 'auth/user-not-found') throw erro;
      }
      await db.collection(USUARIOS).doc(uid).delete();
    }

    const snap = await db.collection(DISPONIBILIDADES).where('profissionalId', '==', req.params.id).get();
    const livres = snap.docs.filter((doc) => doc.data().status !== 'reservado');
    await apagarEmLotes(livres.map((doc) => doc.ref));
  } catch (erro) {
    console.error(erro);
    return res.status(500).json({ erro: 'Erro ao remover o login e os horários do profissional.' });
  }
  return crud.removerDefinitivo(req, res);
}

module.exports = { ...crud, removerDefinitivo };
