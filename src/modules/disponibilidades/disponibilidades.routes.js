const express = require('express');
const router = express.Router();
const { autenticar, permitir } = require('../../middleware/auth');
const ctrl = require('./disponibilidades.controller');

router.get('/', autenticar, ctrl.listar);

router.post('/', autenticar, permitir('administrador', 'profissional'), ctrl.cadastrar);
router.post('/lote', autenticar, permitir('administrador', 'profissional'), ctrl.cadastrarLote);
router.post('/remover-lote', autenticar, permitir('administrador', 'profissional'), ctrl.removerLote);
router.delete('/:id', autenticar, permitir('administrador', 'profissional'), ctrl.remover);

module.exports = router;
