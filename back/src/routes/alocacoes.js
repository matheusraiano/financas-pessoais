import { Router } from 'express';
import { listar, salvar, deletar, rebalanceamento } from '../controllers/alocacoesController.js';

const router = Router();

router.get('/rebalanceamento', rebalanceamento);
router.get('/', listar);
router.post('/', salvar);
router.delete('/:id', deletar);

export default router;
