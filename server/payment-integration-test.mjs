// Real MongoDB transactions with a simulated Stripe transport. No real payments.
import 'dotenv/config';
import mongoose from 'mongoose';
import assert from 'node:assert/strict';
import { Event } from './dist/modules/event/event.model.js';
import { Booking } from './dist/modules/booking/booking.model.js';
import { Payment, WebhookReceipt } from './dist/modules/payment/payment.model.js';
import { processCheckout, recoverPayments, startCheckout } from './dist/modules/payment/payment.service.js';
import { changeBooking, releaseExpiredBookings } from './dist/modules/booking/booking.service.js';
const run = 'payment-review-' + Date.now();
const eventIds = [], bookingIds = [], paymentIds = [];
let refunds = new Map();
const sessions = new Map();
const fakeStripe = {
  checkout: { sessions: { retrieve: async id => sessions.get(id) } },
  refunds: {
    create: async (body, options) => {
      if (!refunds.has(options.idempotencyKey)) refunds.set(options.idempotencyKey, { id: 're_' + refunds.size, status: 'succeeded' });
      return refunds.get(options.idempotencyKey);
    },
    retrieve: async id => [...refunds.values()].find(refund => refund.id === id)
  }
};
async function fixture(expired = false) {
  const event = await Event.create({title:run,description:run,category:run,location:'Test',date:new Date(Date.now()+86400000),priceCents:100,capacity:1,reservedSeats:1,organizerId:run});eventIds.push(event._id);
  const booking = await Booking.create({eventId:event._id,attendeeId:run,quantity:1,unitPriceCents:100,paymentStatus:'checkout',checkoutStarted:true,expiresAt:new Date(Date.now()+(expired?-1000:600000))});bookingIds.push(booking._id);
  const payment = await Payment.create({bookingId:booking._id,attendeeId:run,amountCents:100,quantity:1,unitPriceCents:100,title:run,checkoutExpiresAt:new Date(Date.now()+600000),sessionId:'cs_'+booking._id,state:'open'});paymentIds.push(payment._id);
  sessions.set(payment.sessionId,{id:payment.sessionId,livemode:false,status:'complete',payment_status:'paid',amount_total:100,currency:'usd',client_reference_id:String(booking._id),metadata:{paymentId:String(payment._id),bookingId:String(booking._id)},payment_intent:{id:'pi_'+booking._id,livemode:false,status:'succeeded',amount_received:100,currency:'usd',metadata:{paymentId:String(payment._id)}}});
  return {event,booking,payment};
}
try {
  await mongoose.connect(process.env.MONGODB_URI,{serverSelectionTimeoutMS:10000});
  await Payment.init();await WebhookReceipt.init();
  const first=await fixture();
  const savedKey = process.env.STRIPE_SECRET_KEY;
  process.env.STRIPE_SECRET_KEY = "sk_test_placeholder";
  await assert.rejects(startCheckout(String(first.booking._id), "different-user"), error => error.status === 404);
  if (savedKey === undefined) delete process.env.STRIPE_SECRET_KEY; else process.env.STRIPE_SECRET_KEY = savedKey;
  console.log("PASS: checkout rejects another user before any Stripe network call");
  await assert.rejects(changeBooking(String(first.booking._id),run,2));
  await assert.rejects(changeBooking(String(first.booking._id),run));
  console.log('PASS: unresolved checkout blocks quantity change and cancellation');
  await Promise.all([1,2].map(i=>processCheckout(first.payment.sessionId,{id:run+'-'+i,type:'checkout.session.completed'},fakeStripe)));
  await processCheckout(first.payment.sessionId,{id:run+'-1',type:'checkout.session.completed'},fakeStripe);
  assert.equal((await Booking.findById(first.booking._id)).status,'confirmed');
  assert.equal((await Event.findById(first.event._id)).reservedSeats,1);
  assert.equal(await Payment.countDocuments({bookingId:first.booking._id}),1);
  console.log('PASS: concurrent/repeated successful delivery confirms once without reserving twice');
  const late=await fixture(true);
  await releaseExpiredBookings();
  await Promise.all([1,2].map(i=>processCheckout(late.payment.sessionId,{id:run+'-late-'+i,type:'checkout.session.completed'},fakeStripe)));
  await processCheckout(late.payment.sessionId,undefined,fakeStripe);
  assert.equal((await Booking.findById(late.booking._id)).status,'expired');
  assert.equal((await Booking.findById(late.booking._id)).paymentStatus,'refunded');
  assert.equal((await Event.findById(late.event._id)).reservedSeats,0);
  assert.equal(refunds.size,1);
  console.log('PASS: late successful payment never confirms; one idempotent simulated refund');
  const requested = await fixture();
  const unrelated = await fixture();
  let lookups = 0;
  const pollingStripe = {
    ...fakeStripe,
    checkout: { sessions: { retrieve: async (id) => {
      lookups++;
      return sessions.get(id);
    } } },
  };
  const refresh = () => recoverPayments(String(requested.booking._id), pollingStripe);
  await Promise.all([refresh(), refresh()]);
  assert.equal(lookups, 1);
  assert.equal((await Booking.findById(requested.booking._id)).paymentStatus, 'paid');
  assert.equal((await Booking.findById(unrelated.booking._id)).paymentStatus, 'checkout');
  console.log('PASS: simultaneous booking refreshes claim one payment check and leave other bookings alone');
} catch {console.log('FAIL: payment database integration (sensitive details suppressed)');process.exitCode=1;}
finally {
  if(mongoose.connection.readyState===1){
    await WebhookReceipt.deleteMany({paymentId:{$in:paymentIds}});await Payment.deleteMany({_id:{$in:paymentIds}});await Booking.deleteMany({_id:{$in:bookingIds}});await Event.deleteMany({_id:{$in:eventIds}});
    await mongoose.disconnect();
  }
}
