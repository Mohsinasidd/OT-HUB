const request = require('supertest');
const createApp = require('../src/app');
const { startTestDB, stopTestDB, clearTestDB } = require('./setup');
const { createUser } = require('./helpers');
const { combineDateTimeIST, getISTWeekRange } = require('../src/utils/dateUtils');
const { IST_OFFSET_MINUTES } = require('../src/utils/constants');

let app;

function dateStrFromInstant(instant) {
  const shifted = new Date(instant.getTime() + IST_OFFSET_MINUTES * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

function addDays(dateStr, days) {
  const base = combineDateTimeIST(dateStr, '00:00');
  return dateStrFromInstant(new Date(base.getTime() + days * 24 * 60 * 60 * 1000));
}

async function createSlotApi(managerToken, overrides = {}) {
  const base = {
    title: 'Test slot',
    date: addDays(dateStrFromInstant(new Date()), 30),
    startTime: '10:00',
    endTime: '12:00',
    headcountRequired: 1,
  };
  const res = await request(app)
    .post('/api/slots')
    .set('Authorization', `Bearer ${managerToken}`)
    .send({ ...base, ...overrides });
  return res.body.slot;
}

async function signUp(employeeToken, slotId) {
  return request(app)
    .post(`/api/slots/${slotId}/signups`)
    .set('Authorization', `Bearer ${employeeToken}`)
    .send();
}

async function decide(managerToken, signupId, decision) {
  return request(app)
    .patch(`/api/signups/${signupId}/decision`)
    .set('Authorization', `Bearer ${managerToken}`)
    .send({ decision });
}

beforeAll(async () => {
  await startTestDB();
  app = createApp();
});

afterAll(async () => {
  await stopTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

describe('signup and approval business rules', () => {
  it('rejects approval once the headcount is reached', async () => {
    const { token: managerToken } = await createUser({
      role: 'manager',
      department: 'Machining',
      email: 'manager@example.com',
    });
    const { token: emp1Token } = await createUser({
      role: 'employee',
      department: 'Machining',
      email: 'emp1@example.com',
    });
    const { token: emp2Token } = await createUser({
      role: 'employee',
      department: 'Machining',
      email: 'emp2@example.com',
    });

    const futureDate = addDays(dateStrFromInstant(new Date()), 40);
    const slot = await createSlotApi(managerToken, { date: futureDate, headcountRequired: 1 });

    const signup1 = (await signUp(emp1Token, slot._id)).body.signup;
    const signup2 = (await signUp(emp2Token, slot._id)).body.signup;

    const approve1 = await decide(managerToken, signup1._id, 'approve');
    expect(approve1.status).toBe(200);

    const approve2 = await decide(managerToken, signup2._id, 'approve');
    expect(approve2.status).toBe(409);
  });

  it('rejects approval that would create an overlapping commitment', async () => {
    const { token: managerToken } = await createUser({
      role: 'manager',
      department: 'Machining',
      email: 'manager2@example.com',
    });
    const { token: empToken } = await createUser({
      role: 'employee',
      department: 'Machining',
      email: 'emp3@example.com',
    });

    const futureDate = addDays(dateStrFromInstant(new Date()), 50);
    const slotA = await createSlotApi(managerToken, {
      date: futureDate,
      startTime: '18:00',
      endTime: '21:00',
      headcountRequired: 2,
    });
    const slotB = await createSlotApi(managerToken, {
      date: futureDate,
      startTime: '20:00',
      endTime: '22:00',
      headcountRequired: 2,
    });

    const signupA = (await signUp(empToken, slotA._id)).body.signup;
    const signupB = (await signUp(empToken, slotB._id)).body.signup;

    const approveA = await decide(managerToken, signupA._id, 'approve');
    expect(approveA.status).toBe(200);

    const approveB = await decide(managerToken, signupB._id, 'approve');
    expect(approveB.status).toBe(409);
  });

  it('rejects approval that would breach the weekly OT cap', async () => {
    const { token: managerToken } = await createUser({
      role: 'manager',
      department: 'Machining',
      email: 'manager3@example.com',
    });
    const { token: empToken } = await createUser({
      role: 'employee',
      department: 'Machining',
      email: 'emp4@example.com',
      weeklyOtCapHours: 10,
    });

    const weekAnchor = addDays(dateStrFromInstant(new Date()), 60);
    const { weekStart } = getISTWeekRange(weekAnchor);
    const mondayStr = dateStrFromInstant(weekStart);
    const tuesdayStr = addDays(mondayStr, 1);

    const slotA = await createSlotApi(managerToken, {
      date: mondayStr,
      startTime: '08:00',
      endTime: '14:00',
      headcountRequired: 1,
    });
    const slotB = await createSlotApi(managerToken, {
      date: tuesdayStr,
      startTime: '08:00',
      endTime: '14:00',
      headcountRequired: 1,
    });

    const signupA = (await signUp(empToken, slotA._id)).body.signup;
    const signupB = (await signUp(empToken, slotB._id)).body.signup;

    const approveA = await decide(managerToken, signupA._id, 'approve');
    expect(approveA.status).toBe(200);

    const approveB = await decide(managerToken, signupB._id, 'approve');
    expect(approveB.status).toBe(409);
    expect(approveB.body.error.message).toMatch(/cap/i);
  });

  it('allows an employee to sign up only once for the same slot', async () => {
    const { token: managerToken } = await createUser({
      role: 'manager',
      department: 'Assembly',
      email: 'manager4@example.com',
    });
    const { token: empToken } = await createUser({
      role: 'employee',
      department: 'Assembly',
      email: 'emp5@example.com',
    });

    const futureDate = addDays(dateStrFromInstant(new Date()), 70);
    const slot = await createSlotApi(managerToken, { date: futureDate, headcountRequired: 3 });

    const first = await signUp(empToken, slot._id);
    expect(first.status).toBe(201);

    const second = await signUp(empToken, slot._id);
    expect(second.status).toBe(409);
  });
});
