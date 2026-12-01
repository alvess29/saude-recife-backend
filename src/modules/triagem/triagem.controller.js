const { db } = require('../../config/firebase');
const { ESPECIALIDADES } = require('../../config/collections');

const MODELO = process.env.GEMINI_MODEL || 'gemini-3.6-flash';
const MODELO_RESERVA = process.env.GEMINI_MODEL_RESERVA || 'gemini-3.1-flash-lite';
const MODELOS = [MODELO, MODELO_RESERVA];
const TEMPO_LIMITE_MS = 10000;
const RODADAS = 2;
const DURACAO_CACHE_MS = 5 * 60 * 1000;
const LIMITE_HISTORICO = 8;

let cacheEspecialidades = { itens: [], expiraEm: 0 };

// Especialidades novas podem levar até 5 minutos para aparecer na triagem.
async function listarEspecialidadesAtivas() {
  if (Date.now() < cacheEspecialidades.expiraEm) return cacheEspecialidades.itens;

  const snap = await db.collection(ESPECIALIDADES).get();
  const itens = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((e) => e.ativo !== false);

  cacheEspecialidades = { itens, expiraEm: Date.now() + DURACAO_CACHE_MS };
  return itens;
}

async function chamarModelo(modelo, systemPrompt, mensagens, sinal) {
  // Colar a chave de uma página web pode trazer caracteres invisíveis que o fetch rejeita.
  const chave = process.env.GEMINI_API_KEY.replace(/[^\x21-\x7E]/g, '');

  const resposta = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
    {
      method: 'POST',
      signal: sinal,
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': chave,
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: mensagens.slice(-LIMITE_HISTORICO).map((m) => ({
          role: m.papel === 'assistente' ? 'model' : 'user',
          parts: [{ text: m.texto }],
        })),
        generationConfig: {
          maxOutputTokens: 800,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: 'low' },
        },
      }),
    }
  );

  if (!resposta.ok) {
    const detalhe = await resposta.text();
    throw new Error(`${modelo} respondeu ${resposta.status}: ${detalhe.replace(/\s+/g, ' ').slice(0, 200)}`);
  }
  return resposta.json();
}

// Os modelos são chamados em paralelo e vale a primeira resposta válida,
// porque o Gemini oscila e um único modelo pode demorar dezenas de segundos para falhar.
async function tentarModelos(systemPrompt, mensagens) {
  const controle = new AbortController();
  const limite = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);

  try {
    return await Promise.any(
      MODELOS.map((modelo) => chamarModelo(modelo, systemPrompt, mensagens, controle.signal))
    );
  } finally {
    clearTimeout(limite);
    controle.abort();
  }
}

async function chamarGemini(systemPrompt, mensagens) {
  let ultimoErro;

  for (let rodada = 1; rodada <= RODADAS; rodada++) {
    try {
      return await tentarModelos(systemPrompt, mensagens);
    } catch (erro) {
      ultimoErro = erro;
      const motivos = erro.errors ? erro.errors.map((e) => e.message) : [erro.message];
      console.error(`Gemini falhou na rodada ${rodada}:`, motivos.join(' | '));
    }
  }

  throw ultimoErro;
}

const PROMPT_BASE = `Você é o assistente de pré-triagem do Saúde Recife, um sistema de agendamento de consultas médicas.

Sua função é fazer poucas perguntas objetivas sobre os sintomas do paciente (no máximo 4 perguntas, uma de cada vez) e, ao final, recomendar qual especialidade da lista abaixo é a mais indicada para o caso. Você não faz diagnóstico nem prescreve tratamento, apenas ajuda a direcionar o paciente para o profissional certo.

Especialidades disponíveis neste sistema:
{{ESPECIALIDADES}}

Regras importantes:
- Se os sintomas descritos sugerirem uma emergência (dor forte no peito, falta de ar grave, sangramento intenso, sinais de AVC, perda de consciência, ideação suicida, entre outros), interrompa a triagem, oriente o paciente a procurar atendimento de emergência imediatamente (SAMU 192 ou o pronto-socorro mais próximo), e marque "emergencia" como true.
- Recomende sempre um nome de especialidade EXATAMENTE como está na lista acima. Se nenhuma for claramente adequada, recomende "Clínica Geral" caso ela exista na lista, ou deixe especialidadeRecomendada como null.
- Quando "concluido" for true e não houver emergência, a "resposta" deve dizer explicitamente, em linguagem natural, qual especialidade da lista o paciente deve procurar (ex.: "Pelo que você me contou, recomendo que você procure um(a) Cardiologista."). Não deixe essa recomendação subentendida.
- Seja breve, acolhedor e direto, sem jargão médico complexo. A "resposta" deve ter no máximo 2 frases curtas.
- "concluido" só deve ser true quando você já tiver informação suficiente para recomendar uma especialidade, ou ao identificar uma emergência. Enquanto ainda estiver perguntando, "concluido" deve ser false e "especialidadeRecomendada" deve ser null.

Responda SEMPRE e SOMENTE com um JSON válido, sem nenhum texto fora dele, no formato exato:
{"resposta": "texto que será mostrado ao paciente", "concluido": true ou false, "especialidadeRecomendada": "nome exato da especialidade ou null", "emergencia": true ou false}`;

async function conversar(req, res) {
  const { mensagens } = req.body;

  if (!Array.isArray(mensagens) || !mensagens.length) {
    return res.status(400).json({ erro: 'mensagens é obrigatório e deve ser uma lista.' });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ erro: 'A pré-triagem por IA não está configurada neste servidor.' });
  }

  try {
    const especialidadesAtivas = await listarEspecialidadesAtivas();

    const systemPrompt = PROMPT_BASE.replace(
      '{{ESPECIALIDADES}}',
      especialidadesAtivas.map((e) => `- ${e.nome}`).join('\n')
    );

    let dados;
    try {
      dados = await chamarGemini(systemPrompt, mensagens);
    } catch {
      return res.status(502).json({ erro: 'Não foi possível falar com o assistente de triagem agora.' });
    }

    const texto = dados.candidates[0].content.parts.map((p) => p.text || '').join('');
    const resultado = JSON.parse(texto);

    const nomeRecomendado = (resultado.especialidadeRecomendada || '').toLowerCase();
    const especialidade = especialidadesAtivas.find((e) => e.nome.toLowerCase() === nomeRecomendado);

    res.json({
      resposta: resultado.resposta,
      concluido: Boolean(resultado.concluido),
      emergencia: Boolean(resultado.emergencia),
      especialidadeRecomendada: especialidade ? especialidade.nome : null,
      especialidadeId: especialidade ? especialidade.id : null,
    });
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: 'Erro ao processar a pré-triagem.' });
  }
}

module.exports = { conversar };
