require('dotenv').config();

const MODELOS = process.argv.slice(2);
const MENSAGEM = 'estou com dores no joelho';
const RODADAS = 3;
const TEMPO_LIMITE_MS = 30000;

const chave = (process.env.GEMINI_API_KEY || '').replace(/[^\x21-\x7E]/g, '');

async function medir(modelo) {
  const inicio = Date.now();
  const resposta = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
    {
      method: 'POST',
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
      headers: { 'content-type': 'application/json', 'x-goog-api-key': chave },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: 'Você é um assistente de triagem. Responda em JSON com o campo "resposta", em no máximo 2 frases.' }],
        },
        contents: [{ role: 'user', parts: [{ text: MENSAGEM }] }],
        generationConfig: {
          maxOutputTokens: 800,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: 'low' },
        },
      }),
    }
  );
  const texto = await resposta.text();
  return { status: resposta.status, ms: Date.now() - inicio, texto };
}

async function main() {
  if (!chave) {
    console.error('GEMINI_API_KEY não encontrada no .env');
    process.exit(1);
  }
  if (MODELOS.length === 0) {
    console.error('Uso: node scripts/medirGemini.js gemini-3.6-flash gemini-3.1-flash-lite');
    process.exit(1);
  }

  for (const modelo of MODELOS) {
    console.log(`\n${modelo}`);
    for (let i = 1; i <= RODADAS; i++) {
      const inicio = Date.now();
      try {
        const { status, ms, texto } = await medir(modelo);
        const motivo = status === 200 ? '' : ` | ${texto.replace(/\s+/g, ' ').slice(0, 150)}`;
        console.log(`  tentativa ${i}: status ${status}, ${ms} ms${motivo}`);
      } catch {
        console.log(`  tentativa ${i}: sem resposta em ${Date.now() - inicio} ms`);
      }
    }
  }
}

main();
