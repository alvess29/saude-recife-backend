require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const swaggerUi = require('swagger-ui-express');

const openapi = require('../openapi.json');
const { limiteGeral } = require('./middleware/limites');

const authRoutes = require('./modules/auth/auth.routes');
const clinicasRoutes = require('./modules/clinicas/clinicas.routes');
const especialidadesRoutes = require('./modules/especialidades/especialidades.routes');
const profissionaisRoutes = require('./modules/profissionais/profissionais.routes');
const disponibilidadesRoutes = require('./modules/disponibilidades/disponibilidades.routes');
const agendamentosRoutes = require('./modules/agendamentos/agendamentos.routes');
const triagemRoutes = require('./modules/triagem/triagem.routes');

const app = express();

const origensPermitidas = (process.env.CORS_ORIGINS || '').split(',').map((origem) => origem.trim()).filter(Boolean);

app.set('trust proxy', 1);
// A API só devolve JSON, e a CSP padrão do helmet bloquearia a página /api/docs.
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors(origensPermitidas.length ? { origin: origensPermitidas } : undefined));
app.use(express.json({ limit: '100kb' }));
app.use('/api', limiteGeral);

app.get('/api/saude', (req, res) => res.json({ status: 'ok', servico: 'Saude Recife API' }));

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'API Saude Recife' }));

app.use('/api/auth', authRoutes);
app.use('/api/clinicas', clinicasRoutes);
app.use('/api/especialidades', especialidadesRoutes);
app.use('/api/profissionais', profissionaisRoutes);
app.use('/api/disponibilidades', disponibilidadesRoutes);
app.use('/api/agendamentos', agendamentosRoutes);
app.use('/api/triagem', triagemRoutes);

app.use((req, res) => res.status(404).json({ erro: 'Rota nao encontrada.' }));

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON invalido no corpo da requisicao.' });
  console.error(err);
  res.status(500).json({ erro: 'Erro interno do servidor.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API Saude Recife rodando em http://localhost:${PORT}`));
