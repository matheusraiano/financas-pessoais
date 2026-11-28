import { Router } from 'express';
import { listar, totalTransacoes, resumo, resumoComparativo, criar, deletar, atualizar, fluxoPorMes, gastosPorCategoria, receitasPorCategoria, exportarCsv, exportarPdf } from '../controllers/transacoesController.js';

const router = Router();

router.get('/resumo-comparativo', resumoComparativo);
router.get('/resumo', resumo);
router.get('/total', totalTransacoes);
router.get('/exportar-csv', exportarCsv);
router.get('/exportar-pdf', exportarPdf);
router.get('/', listar);
router.post('/', criar);
router.delete('/:id', deletar);
router.put('/:id', atualizar);
router.get('/fluxo', fluxoPorMes);
router.get('/categorias-gastos', gastosPorCategoria);
router.get('/receitas-categorias', receitasPorCategoria);

export default router;