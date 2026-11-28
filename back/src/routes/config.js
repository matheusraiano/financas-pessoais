import { Router } from 'express';
import { verificarSenha, alterarSenha } from '../controllers/configController.js';

const router = Router();

router.get('/senha', verificarSenha);
router.put('/senha', alterarSenha);

export default router;
