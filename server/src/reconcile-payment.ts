import 'dotenv/config';
import mongoose from 'mongoose';
import { Payment } from './payment-model.js';
import { processCheckout } from './payments.js';

// Operator supplies an existing session from Stripe; never create a replacement.
try {
  const [paymentId, sessionId] = process.argv.slice(2);
  if (!mongoose.isObjectIdOrHexString(paymentId) || !sessionId?.startsWith('cs_test_')) throw new Error();
  await mongoose.connect(process.env.MONGODB_URI!);
  if (!await Payment.exists({ _id: paymentId })) throw new Error();
  // processCheckout verifies the session metadata, booking, amount and currency.
  const payment = await Payment.findById(paymentId);
  if (payment?.sessionId && payment.sessionId !== sessionId) throw new Error();
  // Require the supplied session to name this exact record before processing it.
  const { stripeClient } = await import('./payments.js');
  const checkout = await stripeClient().checkout.sessions.retrieve(sessionId);
  if (checkout.metadata?.paymentId !== paymentId) throw new Error();
  await processCheckout(sessionId);
  console.log('Existing session reconciled. Inspect the admin payment status.');
} catch {
  console.error('Reconciliation failed; no replacement session was created. Check the supplied records privately.');
  process.exitCode = 1;
} finally { await mongoose.disconnect(); }
