// Disposable fixtures only. Never log response bodies, cookies or connection errors.
import "dotenv/config";
import mongoose from "mongoose";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
const run = "review-" + Date.now();
const base = "http://localhost:4199";
process.env.BETTER_AUTH_URL = base;
process.env.PORT = "4199";
let child;
const userIds = [];
const eventIds = [];
const results = [];
async function check(name, work) {
  try {
    await work();
    results.push([name, "PASS"]);
  } catch {
    results.push([name, "FAIL"]);
    throw new Error(name);
  }
}
async function start() {
  child = spawn(process.execPath, ["dist/local.js"], {
    env: { ...process.env, CRON_SECRET: run },
    stdio: "ignore",
  });
  for (let i = 0; i < 100; i++) {
    await new Promise((resolve) => setTimeout(resolve, 200));
    try {
      if ((await fetch(base + "/health")).ok) return;
    } catch {}
  }
  throw new Error("Test API startup");
}
async function stop() {
  if (!child || child.exitCode !== null) return;
  await new Promise((resolve) => {
    child.once("exit", resolve);
    child.kill();
  });
}
async function request(path, user, method = "GET", body, tokenOverride) {
  const headers = {
    "content-type": "application/json",
    origin: process.env.CLIENT_URL,
  };
  if (user) {
    headers.cookie = user.cookie;
    if (path.startsWith("/api/private")) {
      const tokenResponse = await fetch(base + "/api/auth/token", { headers });
      const tokenData = await tokenResponse.json();
      headers.authorization = "Bearer " + (tokenOverride || tokenData.token);
    }
  }
  const response = await fetch(base + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    status: response.status,
    data: await response.json(),
    cookies: response.headers.getSetCookie(),
  };
}
async function register(label) {
  const email = `${run}-${label}@example.com`;
  const password = `Review!${run}password`;
  const response = await request("/api/auth/sign-up/email", null, "POST", {
    email,
    password,
    name: run,
  });
  assert.equal(response.status, 200);
  const id = response.data.user.id;
  userIds.push(id);
  return {
    id,
    email,
    password,
    cookie: response.cookies.map((value) => value.split(";")[0]).join("; "),
  };
}
async function event(user, capacity = 1) {
  const input = {
    title: run,
    description: "Integration fixture",
    category: run,
    location: "Test",
    date: new Date(Date.now() + 86400000).toISOString(),
    priceCents: 100,
    capacity,
  };
  const response = await request("/api/private/events", user, "POST", input);
  assert.equal(response.status, 201);
  eventIds.push(response.data._id);
  return { ...response.data, input };
}
try {
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
  });
  const db = mongoose.connection.db;
  await check("MongoDB reachable and transaction commit", async () => {
    await db.collection("review_probes").insertOne({ _id: run });
    await mongoose.connection.transaction(async (session) => {
      await db
        .collection("review_probes")
        .updateOne({ _id: run }, { $set: { transaction: true } }, { session });
    });
    assert.equal(
      (await db.collection("review_probes").findOne({ _id: run })).transaction,
      true,
    );
  });
  await start();
  const a = await register("a"),
    b = await register("b"),
    organizer = await register("organizer"),
    other = await register("other");
  for (const user of [organizer, other])
    await db
      .collection("profiles")
      .updateOne(
        { userId: user.id },
        { $set: { role: "organizer", blocked: false } },
        { upsert: true },
      );
  await check('Admin authorization, self-protection and immediate block enforcement', async () => {
    assert.equal((await request('/api/private/admin/users', a)).status, 403);
    assert.equal((await request('/api/private/admin/payments', organizer)).status, 403);
    assert.equal((await request('/api/private/admin/users/' + b.id, a, 'PATCH', {role:'admin',blocked:false})).status, 403);
    const admin = await register('admin');
    await db.collection('profiles').updateOne({userId:admin.id},{$set:{role:'admin',blocked:false}},{upsert:true});
    assert.equal((await request('/api/private/admin/users', admin)).status, 200);
    assert.equal((await request('/api/private/admin/users/' + admin.id, admin, 'PATCH', {role:'attendee',blocked:false})).status, 409);
    assert.equal((await request('/api/private/admin/users/' + b.id, admin, 'PATCH', {role:'attendee',blocked:true})).status, 200);
    assert.equal((await request('/api/private/me', b)).status, 403);
    assert.equal((await request('/api/private/admin/users/' + b.id, admin, 'PATCH', {role:'attendee',blocked:false})).status, 200);
  });
  await check('Combined title search, category, price sort and pagination', async () => {
    for (let i=0;i<12;i++) {
      const fixture = await event(organizer, 10);
      await db.collection('events').updateOne({_id:new mongoose.Types.ObjectId(fixture._id)},{$set:{category:run,priceCents:100+i}});
    }
    const query='/api/events?search='+encodeURIComponent(run)+'&category='+encodeURIComponent(run)+'&sort=-priceCents';
    const first=await request(query+'&page=1');const second=await request(query+'&page=2');
    assert.equal(first.status,200);assert.equal(first.data.total,12);assert.equal(first.data.events.length,10);assert.equal(second.data.events.length,2);
    assert.equal(first.data.events[0].priceCents,111);assert.equal(second.data.events[1].priceCents,100);
    assert.equal((await request(query+'&sort=invalid')).status,400);
  });
  const one = await event(organizer);
  let winner, booking;
  await check(
    "Simultaneous last seat: one success and one conflict",
    async () => {
      const responses = await Promise.all(
        [a, b].map((user) =>
          request("/api/private/bookings", user, "POST", {
            eventId: one._id,
            quantity: 1,
          }),
        ),
      );
      assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
      const index = responses.findIndex((r) => r.status === 201);
      winner = [a, b][index];
      booking = responses[index].data;
      assert.equal(
        (
          await db
            .collection("events")
            .findOne({ _id: new mongoose.Types.ObjectId(one._id) })
        ).reservedSeats,
        1,
      );
    },
  );
  await check(
    "Ownership, capacity reduction and active event deletion",
    async () => {
      const stranger = winner.id === a.id ? b : a;
      for (const [method, suffix, body] of [
        ["GET", "", undefined],
        ["PATCH", "", { quantity: 1 }],
        ["POST", "/cancel", {}],
        ["DELETE", "", undefined],
      ]) {
        assert.ok(
          (
            await request(
              "/api/private/bookings/" + booking._id + suffix,
              stranger,
              method,
              body,
            )
          ).status >= 400,
        );
      }
      assert.equal(
        (
          await request(
            "/api/private/events/" + one._id,
            other,
            "PUT",
            one.input,
          )
        ).status,
        409,
      );
      assert.equal(
        (await request("/api/private/events/" + one._id, other, "DELETE"))
          .status,
        409,
      );
      const two = await event(organizer, 3);
      const hold = await request("/api/private/bookings", a, "POST", {
        eventId: two._id,
        quantity: 2,
      });
      assert.equal(hold.status, 201);
      assert.equal(
        (
          await request("/api/private/events/" + two._id, organizer, "PUT", {
            ...two.input,
            capacity: 1,
          })
        ).status,
        409,
      );
      assert.equal(
        (await request("/api/private/events/" + one._id, organizer, "DELETE"))
          .status,
        409,
      );
    },
  );
  await check("Quantity, cancellation, permanent deletion", async () => {
    const three = await event(organizer, 3);
    const hold = await request("/api/private/bookings", a, "POST", {
      eventId: three._id,
      quantity: 1,
    });
    assert.equal(hold.status, 201);
    const path = "/api/private/bookings/" + hold.data._id;
    assert.equal(
      (await request(path, a, "PATCH", { quantity: 2 })).status,
      200,
    );
    assert.equal(
      (await request(path, a, "PATCH", { quantity: 4 })).status,
      409,
    );
    assert.equal((await request(path, a, "DELETE")).status, 409);
    assert.equal((await request(path + "/cancel", a, "POST", {})).status, 200);
    assert.equal((await request(path + "/cancel", a, "POST", {})).status, 409);
    assert.equal(
      (
        await db
          .collection("events")
          .findOne({ _id: new mongoose.Types.ObjectId(three._id) })
      ).reservedSeats,
      0,
    );
    assert.equal((await request(path, a, "DELETE")).status, 200);
    assert.equal((await request(path, a)).status, 404);
    assert.equal(
      (await request("/api/private/events/" + three._id, organizer, "DELETE"))
        .status,
      200,
    );
  });
  await check(
    "A booking request reconciles expired holds after restart; scheduled cleanup is safe to repeat",
    async () => {
      await stop();
      await db
        .collection("bookings")
        .updateOne(
          { _id: new mongoose.Types.ObjectId(booking._id) },
          { $set: { expiresAt: new Date(Date.now() - 1000) } },
        );
      await start();
      assert.equal((await fetch(base + "/api/cron/cleanup")).status, 401);
      assert.equal(
        (await request("/api/private/bookings/" + booking._id, winner)).data.status,
        "expired",
      );
      const idleHold = await request("/api/private/bookings", winner, "POST", {
        eventId: one._id,
        quantity: 1,
      });
      assert.equal(idleHold.status, 201);
      await db.collection("bookings").updateOne(
        { _id: new mongoose.Types.ObjectId(idleHold.data._id) },
        { $set: { expiresAt: new Date(Date.now() - 1000) } },
      );
      const cleanup = () => fetch(base + "/api/cron/cleanup", {
        headers: { authorization: "Bearer " + run },
      });
      for (const response of await Promise.all([cleanup(), cleanup()])) {
        assert.equal(response.status, 200);
      }
      assert.equal(
        (await db.collection("bookings").findOne({ _id: new mongoose.Types.ObjectId(idleHold.data._id) })).status,
        "expired",
      );
      assert.equal(
        (
          await db
            .collection("bookings")
            .findOne({ _id: new mongoose.Types.ObjectId(booking._id) })
        ).status,
        "expired",
      );
      assert.equal(
        (
          await db
            .collection("events")
            .findOne({ _id: new mongoose.Types.ObjectId(one._id) })
        ).reservedSeats,
        0,
      );
      await stop();
      await start();
      assert.equal(
        (
          await db
            .collection("events")
            .findOne({ _id: new mongoose.Types.ObjectId(one._id) })
        ).reservedSeats,
        0,
      );
    },
  );
  await check("Multiple-session JWT binding and logout", async () => {
    const login = await request("/api/auth/sign-in/email", null, "POST", {
      email: a.email,
      password: a.password,
    });
    assert.equal(login.status, 200);
    const second = {
      ...a,
      cookie: login.cookies.map((c) => c.split(";")[0]).join("; "),
    };
    const token = await request("/api/auth/token", a);
    assert.equal((await request("/api/private/me", a)).status, 200);
    assert.equal(
      (
        await request(
          "/api/private/me",
          second,
          "GET",
          undefined,
          token.data.token,
        )
      ).status,
      401,
    );
    assert.equal(
      (await request("/api/auth/sign-out", a, "POST", {})).status,
      200,
    );
    assert.equal(
      (await request("/api/private/me", a, "GET", undefined, token.data.token))
        .status,
      401,
    );
    assert.equal((await request("/api/private/me", second)).status, 200);
  });
  console.log("Google login: NOT RUN (requires interactive OAuth)");
} catch {
  console.log("Integration run stopped; no sensitive error details displayed.");
  process.exitCode = 1;
} finally {
  await stop();
  if (mongoose.connection.readyState === 1) {
    const db = mongoose.connection.db;
    const ids = eventIds.map((id) => new mongoose.Types.ObjectId(id));
    await db.collection("bookings").deleteMany({ eventId: { $in: ids } });
    await db.collection("events").deleteMany({ _id: { $in: ids } });
    await db.collection("profiles").deleteMany({ userId: { $in: userIds } });
    for (const collection of ["session", "account"])
      await db
        .collection(collection)
        .deleteMany({
          userId: { $in: userIds.map((id) => new mongoose.Types.ObjectId(id)) },
        });
    await db
      .collection("user")
      .deleteMany({
        _id: { $in: userIds.map((id) => new mongoose.Types.ObjectId(id)) },
      });
    await db.collection("review_probes").deleteMany({ _id: run });
    await mongoose.disconnect();
  }
  for (const [name, status] of results) console.log(`${status}: ${name}`);
}
