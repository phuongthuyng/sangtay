import { withdrawalInputSchema } from '@sangtay/shared';
import { Router } from 'express';
import { me, requireAuth } from '../lib/auth';
import { parse } from '../lib/http';
import { getWallet, requestWithdrawal } from '../lib/wallet';

export const walletRouter = Router();
walletRouter.use(requireAuth);

walletRouter.get('/', async (req, res) => {
  res.json(await getWallet(me(req).id));
});

walletRouter.post('/withdrawals', async (req, res) => {
  await requestWithdrawal(me(req).id, parse(withdrawalInputSchema, req.body));
  res.status(201).json(await getWallet(me(req).id));
});
