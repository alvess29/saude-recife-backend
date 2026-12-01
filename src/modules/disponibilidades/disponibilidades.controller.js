const { db } = require('../../config/firebase');
const { DISPONIBILIDADES, PROFISSIONAIS } = require('../../config/collections');
const { agoraNoFuso, horarioJaPassou } = require('../../utils/fusoHorario');

function paraMinutos(horario) {
  const [hora, minuto] = horario.split(':').map(Number);
  return hora * 60 + minuto;
}

function paraHorario(minutos) {
  const hora = String(Math.floor(minutos / 60)).padStart(2, '0');
  const minuto = String(minutos % 60).padStart(2, '0');
  return `${hora}:${minuto}`;
}

// Horários de profissionais excluídos ou desativados não devem aparecer para o paciente.
async function manterSomenteDeProfissionaisAtivos(itens) {
  const ids = [...new Set(itens.map((item) => item.profissionalId))];
  if (!ids.length) return itens;

  const docs = await db.getAll(...ids.map((id) => db.collection(PROFISSIONAIS).doc(id)));
  const ativos = new Set(docs.filter((doc) => doc.exists && doc.data().ativo !== false).map((doc) => doc.id));
  return itens.filter((item) => ativos.has(item.profissionalId));
}

async function apagarEmLotes(refs) {
  const TAMANHO_LOTE = 400;
  for (let i = 0; i < refs.length; i += TAMANHO_LOTE) {
    const lote = db.batch();
    refs.slice(i, i + TAMANHO_LOTE).forEach((ref) => lote.delete(ref));
    await lote.commit();
  }
}

async function cadastrar(req, res) {
  const { profissionalId, clinicaId, data, horaInicio, horaFim, duracaoMinutos } = req.body;

  if (!profissionalId || !clinicaId || !data || !horaInicio || !horaFim) {
    return res.status(400).json({ erro: 'profissionalId, clinicaId, data, horaInicio e horaFim são obrigatórios.' });
  }

  try {
    const profissionalDoc = await db.collection(PROFISSIONAIS).doc(profissionalId).get();
    if (!profissionalDoc.exists) {
      return res.status(404).json({ erro: 'O cadastro deste profissional não existe mais. Peça ao administrador para cadastrar o profissional novamente e criar um novo login.' });
    }

    const disponibilidade = {
      profissionalId,
      clinicaId,
      data,
      horaInicio,
      horaFim,
      duracaoMinutos: duracaoMinutos || 30,
      status: 'disponivel',
      criadoEm: new Date().toISOString(),
    };

    const ref = await db.collection(DISPONIBILIDADES).add(disponibilidade);
    res.status(201).json({ id: ref.id, ...disponibilidade });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao cadastrar disponibilidade.' });
  }
}

async function listar(req, res) {
  try {
    const { profissionalId, clinicaId, especialidadeId, status } = req.query;
    let query = db.collection(DISPONIBILIDADES);

    if (profissionalId) query = query.where('profissionalId', '==', profissionalId);
    if (clinicaId) query = query.where('clinicaId', '==', clinicaId);
    query = query.where('status', '==', status || 'disponivel');

    const snap = await query.get();
    let itens = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

    const hoje = agoraNoFuso().data;
    itens = itens.filter((item) => item.data >= hoje && !(item.status === 'disponivel' && horarioJaPassou(item)));

    if (req.usuario.tipoUsuario === 'paciente') {
      itens = await manterSomenteDeProfissionaisAtivos(itens);
    }

    if (especialidadeId) {
      const profissionaisSnap = await db
        .collection(PROFISSIONAIS)
        .where('especialidadeIds', 'array-contains', especialidadeId)
        .get();
      const idsPermitidos = new Set(profissionaisSnap.docs.map((d) => d.id));
      itens = itens.filter((item) => idsPermitidos.has(item.profissionalId));
    }

    itens.sort((a, b) => `${a.data}${a.horaInicio}`.localeCompare(`${b.data}${b.horaInicio}`));
    res.json(itens);
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao consultar horários disponíveis.' });
  }
}

async function remover(req, res) {
  try {
    const ref = db.collection(DISPONIBILIDADES).doc(req.params.id);
    const doc = await ref.get();
    if (!doc.exists) return res.status(404).json({ erro: 'Disponibilidade não encontrada.' });
    if (doc.data().status === 'reservado') {
      return res.status(409).json({ erro: 'Não é possível remover um horário já reservado.' });
    }
    await ref.delete();
    res.json({ mensagem: 'Disponibilidade removida.' });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao remover disponibilidade.' });
  }
}

async function removerLote(req, res) {
  const { ids, profissionalId } = req.body;
  const ehAdministrador = req.usuario.tipoUsuario === 'administrador';

  if (!Array.isArray(ids) && !profissionalId) {
    return res.status(400).json({ erro: 'Informe ids (lista de horários) ou profissionalId.' });
  }
  if (Array.isArray(ids) && ids.length > 2000) {
    return res.status(400).json({ erro: 'Máximo de 2000 horários por requisição.' });
  }

  try {
    let docs;
    if (Array.isArray(ids)) {
      const unicos = [...new Set(ids)];
      docs = unicos.length ? await db.getAll(...unicos.map((id) => db.collection(DISPONIBILIDADES).doc(id))) : [];
      docs = docs.filter((doc) => doc.exists);
    } else {
      const snap = await db.collection(DISPONIBILIDADES).where('profissionalId', '==', profissionalId).get();
      docs = snap.docs;
    }

    if (!ehAdministrador) {
      const proprio = req.usuario.profissionalId;
      if (docs.some((doc) => doc.data().profissionalId !== proprio)) {
        return res.status(403).json({ erro: 'Você só pode remover os seus próprios horários.' });
      }
    }

    const livres = docs.filter((doc) => doc.data().status !== 'reservado');
    await apagarEmLotes(livres.map((doc) => doc.ref));

    const ignorados = docs.length - livres.length;
    res.json({
      mensagem: `${livres.length} horário(s) removido(s).${ignorados ? ` ${ignorados} já reservado(s) foram mantidos.` : ''}`,
      removidos: livres.length,
      ignorados,
    });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao remover horários em lote.' });
  }
}

async function cadastrarLote(req, res) {
  const { profissionalId, clinicaId, dias, horaInicio, horaFim, duracaoMinutos } = req.body;

  if (!profissionalId || !clinicaId || !Array.isArray(dias) || !dias.length || !horaInicio || !horaFim) {
    return res.status(400).json({ erro: 'profissionalId, clinicaId, dias, horaInicio e horaFim são obrigatórios.' });
  }

  const duracao = duracaoMinutos || 30;
  const inicioMin = paraMinutos(horaInicio);
  const fimMin = paraMinutos(horaFim);

  if (fimMin - inicioMin < duracao) {
    return res.status(400).json({ erro: 'O intervalo informado é menor que a duração de cada horário.' });
  }

  try {
    const profissionalDoc = await db.collection(PROFISSIONAIS).doc(profissionalId).get();
    if (!profissionalDoc.exists) {
      return res.status(404).json({ erro: 'O cadastro deste profissional não existe mais. Peça ao administrador para cadastrar o profissional novamente e criar um novo login.' });
    }

    const lote = db.batch();
    let total = 0;

    dias.forEach((data) => {
      for (let minuto = inicioMin; minuto + duracao <= fimMin; minuto += duracao) {
        const ref = db.collection(DISPONIBILIDADES).doc();
        lote.set(ref, {
          profissionalId,
          clinicaId,
          data,
          horaInicio: paraHorario(minuto),
          horaFim: paraHorario(minuto + duracao),
          duracaoMinutos: duracao,
          status: 'disponivel',
          criadoEm: new Date().toISOString(),
        });
        total += 1;
      }
    });

    await lote.commit();
    res.status(201).json({ mensagem: `${total} horários criados.`, total });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao cadastrar horários em lote.' });
  }
}

module.exports = { cadastrar, listar, remover, removerLote, cadastrarLote, apagarEmLotes };
