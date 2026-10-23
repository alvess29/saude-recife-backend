const express = require('express');
const router = express.Router();
const { autenticar, permitir } = require('../../middleware/auth');
const { limiteTriagem } = require('../../middleware/limites');
const ctrl = require('./triagem.controller');

router.post('/', autenticar, permitir('paciente'), limiteTriagem, ctrl.conversar);

module.exports = router;
