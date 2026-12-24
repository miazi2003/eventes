import test from 'node:test';
import mongoose from 'mongoose';
import assert from 'node:assert/strict';
import { Event } from '../modules/event/event.model.js';
import { Booking } from '../modules/booking/booking.model.js';
test('models reject fractional monetary amounts, seats and quantities without a database', async () => {
  const event = new Event({ title: 'Test', description: 'Test', category: 'Test', location: 'Test', date: new Date(), organizerId: 'fixture', priceCents: 1.5, capacity: 2.5 });
  await assert.rejects(event.validate(), error => error instanceof mongoose.Error.ValidationError && !!error.errors.priceCents && !!error.errors.capacity);
  const booking = new Booking({ attendeeId: 'fixture', quantity: 1.5, unitPriceCents: -1 });
  await assert.rejects(booking.validate(), error => error instanceof mongoose.Error.ValidationError && !!error.errors.quantity && !!error.errors.unitPriceCents);
});

test('event schema retains an optional image link without a database', () => {
  const event = new Event({ imageUrl: ' https://example.com/photo.jpg ' });
  assert.equal(event.toObject().imageUrl, 'https://example.com/photo.jpg');
  assert.equal(new Event().toObject().imageUrl, '');
});
