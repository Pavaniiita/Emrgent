import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../app';
import { resetConfigForTest } from '../config/env';
import { setDbForTest } from '../db/connection';
import { initializeSchema } from '../db/schema';
import { seedDatabaseIfEmpty } from '../db/seed';

let baseUrl = '';
let server: import('node:http').Server;

test.before(async () => {
  process.env.NODE_ENV = 'test';
  resetConfigForTest();
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  initializeSchema(db);
  seedDatabaseIfEmpty(db);
  setDbForTest(db);

  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test('security headers and health endpoint work properly', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-powered-by'), null);
  const body = (await res.json()) as { status: string; userCount: number };
  assert.equal(body.status, 'ok');
  assert.ok(body.userCount >= 5);
});

test('CSRF protection blocks state-changing requests without custom header', async () => {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'aarav.mehta@example.com', password: 'CoLiving@2026!' })
  });
  assert.equal(res.status, 403);
});

test('authentication, mutual-match messaging guard, XSS sanitization, and account deletion', async () => {
  // 1. Register a new user (with explicit consent required)
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'coliving-client'
    },
    body: JSON.stringify({
      email: 'test.resident@example.com',
      password: 'StrongPass123!',
      fullName: '<script>alert(1)</script>Priya Sharma',
      city: 'Bengaluru',
      preferredLocality: 'Whitefield',
      occupation: 'Intern',
      consentGiven: true
    })
  });
  assert.equal(regRes.status, 201);
  const cookieHeader = regRes.headers.get('set-cookie');
  assert.ok(cookieHeader && cookieHeader.includes('HttpOnly'));
  const sessionCookie = cookieHeader.split(';')[0];
  const regBody = (await regRes.json()) as { user: { id: string; fullName: string } };
  assert.ok(!regBody.user.fullName.includes('<script>'));

  // 2. Private messaging without mutual match must return 403
  const msgBlockedRes = await fetch(`${baseUrl}/api/roommates/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'coliving-client',
      Cookie: sessionCookie
    },
    body: JSON.stringify({ receiverId: 'u-ananya', body: 'Hello without match' })
  });
  assert.equal(msgBlockedRes.status, 403);

  // 3. Unauthenticated profile access must return 401
  const unauthProfile = await fetch(`${baseUrl}/api/profile`);
  assert.equal(unauthProfile.status, 401);

  // 4. Delete account removes data and invalidates session
  const delRes = await fetch(`${baseUrl}/api/auth/account`, {
    method: 'DELETE',
    headers: {
      'X-Requested-With': 'coliving-client',
      Cookie: sessionCookie
    }
  });
  assert.equal(delRes.status, 200);

  const afterDel = await fetch(`${baseUrl}/api/profile`, {
    headers: { Cookie: sessionCookie }
  });
  assert.equal(afterDel.status, 401);
});

test('agentic AI assistant exposes tool declarations, clarifies missing slots, and executes multi-step trace', async () => {
  const toolsRes = await fetch(`${baseUrl}/api/assistant/tools`);
  assert.equal(toolsRes.status, 200);
  const toolsBody = (await toolsRes.json()) as { tools: Array<{ name: string }> };
  assert.ok(toolsBody.tools.some((t) => t.name === 'search_properties'));
  assert.ok(toolsBody.tools.some((t) => t.name === 'evaluate_group_graph'));

  // Turn 1: Vague request triggers clarification turn and creates session
  const turn1Res = await fetch(`${baseUrl}/api/assistant/query`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'coliving-client'
    },
    body: JSON.stringify({
      query: 'I need a quiet place with two clean roommates next month'
    })
  });
  assert.equal(turn1Res.status, 200);
  const turn1 = (await turn1Res.json()) as {
    sessionId: string;
    status: string;
    clarifyingQuestions: string[];
  };
  assert.equal(turn1.status, 'needs_clarification');
  assert.ok(turn1.clarifyingQuestions.length >= 1);

  // Turn 2: Follow-up merges session constraints and runs full tool-calling loop
  const turn2Res = await fetch(`${baseUrl}/api/assistant/query`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'coliving-client'
    },
    body: JSON.stringify({
      sessionId: turn1.sessionId,
      query: 'Bengaluru Whitefield around ₹12,000, morning person'
    })
  });
  assert.equal(turn2Res.status, 200);
  const body = (await turn2Res.json()) as {
    status: string;
    parsedIntent: { prefersQuiet: boolean; prefersClean: boolean; roommatesNeeded: number };
    recommendedProperties: unknown[];
    recommendedRoommates: unknown[];
    trace: Array<{ tool: string }>;
    costBreakdown: { totalMonthlyEstimate: number } | null;
  };
  assert.equal(body.status, 'completed');
  assert.equal(body.parsedIntent.prefersQuiet, true);
  assert.equal(body.parsedIntent.prefersClean, true);
  assert.equal(body.parsedIntent.roommatesNeeded, 2);
  assert.ok(body.recommendedProperties.length > 0);
  assert.ok(body.recommendedRoommates.length === 2);
  assert.ok(body.costBreakdown && body.costBreakdown.totalMonthlyEstimate > 0);
  assert.ok(body.trace.some((s) => s.tool === 'search_properties'));
  assert.ok(body.trace.some((s) => s.tool === 'evaluate_group_graph'));
});

test('roommate matching delivers live persistent notifications and enforces RBAC', async () => {
  // Login as Aarav
  const loginA = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'coliving-client' },
    body: JSON.stringify({ email: 'aarav.mehta@example.com', password: 'CoLiving@2026!' })
  });
  assert.equal(loginA.status, 200);
  const cookieA = loginA.headers.get('set-cookie')!.split(';')[0];

  // Login as Rohan
  const loginB = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'coliving-client' },
    body: JSON.stringify({ email: 'rohan.kapoor@example.com', password: 'CoLiving@2026!' })
  });
  assert.equal(loginB.status, 200);
  const cookieB = loginB.headers.get('set-cookie')!.split(';')[0];

  // Aarav sends match request to Rohan
  const matchRes = await fetch(`${baseUrl}/api/roommates/matches`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'coliving-client',
      Cookie: cookieA
    },
    body: JSON.stringify({ toUserId: 'u-rohan', introNote: 'Interested in 3BHK in Whitefield' })
  });
  assert.equal(matchRes.status, 201);
  const { id: matchId } = (await matchRes.json()) as { id: string };

  // Rohan checks notifications and sees the incoming match_request
  const notifBRes = await fetch(`${baseUrl}/api/notifications`, {
    headers: { Cookie: cookieB }
  });
  assert.equal(notifBRes.status, 200);
  const notifB = (await notifBRes.json()) as {
    unreadCount: number;
    notifications: Array<{ id: string; type: string; related_id: string; is_read: number }>;
  };
  const incomingNotif = notifB.notifications.find(
    (n) => n.type === 'match_request' && n.related_id === matchId
  );
  assert.ok(incomingNotif, 'Recipient Rohan should receive a match_request notification');
  assert.equal(incomingNotif.is_read, 0);

  // RBAC: Aarav cannot mark Rohan's notification as read
  const hijackRes = await fetch(`${baseUrl}/api/notifications/${incomingNotif.id}/read`, {
    method: 'PATCH',
    headers: { 'X-Requested-With': 'coliving-client', Cookie: cookieA }
  });
  assert.equal(hijackRes.status, 403);

  // Rohan accepts the match request
  const acceptRes = await fetch(`${baseUrl}/api/roommates/matches/${matchId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'coliving-client',
      Cookie: cookieB
    },
    body: JSON.stringify({ status: 'accepted' })
  });
  assert.equal(acceptRes.status, 200);

  // Aarav gets a match_accepted notification
  const notifARes = await fetch(`${baseUrl}/api/notifications`, {
    headers: { Cookie: cookieA }
  });
  const notifA = (await notifARes.json()) as {
    notifications: Array<{ type: string; related_id: string }>;
  };
  assert.ok(
    notifA.notifications.some((n) => n.type === 'match_accepted' && n.related_id === matchId),
    'Sender Aarav should receive a match_accepted notification'
  );

  // Aarav sends a message -> Rohan receives a new_message notification -> reading with markRead=1 clears it
  const sendMsgRes = await fetch(`${baseUrl}/api/roommates/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'coliving-client',
      Cookie: cookieA
    },
    body: JSON.stringify({ receiverId: 'u-rohan', body: 'Hello Rohan!' })
  });
  assert.equal(sendMsgRes.status, 201);

  const rohanUnreadRes = await fetch(`${baseUrl}/api/notifications`, {
    headers: { Cookie: cookieB }
  });
  const rohanUnread = (await rohanUnreadRes.json()) as {
    notifications: Array<{ type: string }>;
  };
  assert.ok(rohanUnread.notifications.some((n) => n.type === 'new_message'));

  // Rohan reads the chat with markRead=1
  const readChatRes = await fetch(`${baseUrl}/api/roommates/messages/u-aarav?markRead=1`, {
    headers: { Cookie: cookieB }
  });
  assert.equal(readChatRes.status, 200);

  const rohanAfterReadRes = await fetch(`${baseUrl}/api/notifications`, {
    headers: { Cookie: cookieB }
  });
  const rohanAfterRead = (await rohanAfterReadRes.json()) as {
    notifications: Array<{ type: string }>;
  };
  assert.equal(
    rohanAfterRead.notifications.some((n) => n.type === 'new_message'),
    false,
    'Unread message notifications should disappear once read'
  );

  // Clean up test match
  const delMatch = await fetch(`${baseUrl}/api/roommates/matches/${matchId}`, {
    method: 'DELETE',
    headers: { 'X-Requested-With': 'coliving-client', Cookie: cookieA }
  });
  assert.equal(delMatch.status, 200);
});

test('authentication blocks duplicate names, email alias tricks, weak passwords, brute-force, and unauthenticated household data', async () => {
  // 1. Weak password without special char is rejected
  const weakRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'coliving-client' },
    body: JSON.stringify({
      email: 'weak.user@example.com',
      password: 'Password123',
      fullName: 'Unique Person',
      consentGiven: true
    })
  });
  assert.equal(weakRes.status, 400);

  // 2. Duplicate fullName with a different email is blocked (prevents impersonation / same-name duplicate)
  const dupNameRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'coliving-client' },
    body: JSON.stringify({
      email: 'impersonator@example.com',
      password: 'StrongPass123!',
      fullName: '  aarav   mehta ',
      consentGiven: true
    })
  });
  assert.equal(dupNameRes.status, 409);

  // 3. Email alias (+tag) or case duplicate is blocked
  const dupAliasRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'coliving-client' },
    body: JSON.stringify({
      email: 'Aarav.Mehta+clone@example.com',
      password: 'StrongPass123!',
      fullName: 'Completely Different Name',
      consentGiven: true
    })
  });
  assert.equal(dupAliasRes.status, 409);

  // 4. Unauthenticated access to household expenses, chores, and verified_only roommate profiles is blocked
  const unauthExp = await fetch(`${baseUrl}/api/expenses`);
  assert.equal(unauthExp.status, 401);

  const unauthChores = await fetch(`${baseUrl}/api/chores`);
  assert.equal(unauthChores.status, 401);

  const unauthDiscover = await fetch(`${baseUrl}/api/roommates/discover`);
  assert.equal(unauthDiscover.status, 200);
  const discBody = (await unauthDiscover.json()) as { roommates: unknown[] };
  assert.equal(discBody.roommates.length, 0);

  // 5. Brute-force login lockout after 5 failed attempts on a test account
  const lockReg = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'coliving-client' },
    body: JSON.stringify({
      email: 'locktest@example.com',
      password: 'StrongPass123!',
      fullName: 'Lock Test User',
      consentGiven: true
    })
  });
  assert.equal(lockReg.status, 201);

  for (let i = 0; i < 5; i++) {
    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'coliving-client' },
      body: JSON.stringify({ email: 'locktest@example.com', password: 'WrongPassword1!' })
    });
    assert.equal(badLogin.status, 401);
  }

  // 6th attempt even with right password should be locked (429)
  const lockedLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'coliving-client' },
    body: JSON.stringify({ email: 'locktest@example.com', password: 'StrongPass123!' })
  });
  assert.equal(lockedLogin.status, 429);
});
