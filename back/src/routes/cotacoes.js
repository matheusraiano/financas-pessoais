import { Router } from 'express';
import {
    listarCotacoes,
    historicoAtivo,
    taxaCdi,
    resumoCarteira,
    projecaoRendaPassiva,
    vsCdi
} from '../controllers/cotacoesController.js';

const router = Router();

router.get('/cdi', taxaCdi);
router.get('/resumo-carteira', resumoCarteira);
router.get('/renda-passiva', projecaoRendaPassiva);
router.get('/', listarCotacoes);
router.get('/:ticker/historico', historicoAtivo);
router.get('/:ticker/vs-cdi', vsCdi);

export default router;
