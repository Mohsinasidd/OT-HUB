require('dotenv').config();
const bcrypt = require('bcryptjs');
const { connectDB } = require('./src/config/db');
const User = require('./src/models/User');
const Slot = require('./src/models/Slot');
const Signup = require('./src/models/Signup');
const AuditLog = require('./src/models/AuditLog');
const { combineDateTimeIST, getISTWeekRange } = require('./src/utils/dateUtils');
const { IST_OFFSET_MINUTES } = require('./src/utils/constants');

function dateStrFromInstant(instant) {
  const shifted = new Date(instant.getTime() + IST_OFFSET_MINUTES * 60 * 1000);
  return shifted.toISOString().slice(0, 10);
}

function addDays(dateStr, days) {
  const base = combineDateTimeIST(dateStr, '00:00');
  return dateStrFromInstant(new Date(base.getTime() + days * 24 * 60 * 60 * 1000));
}

async function makeSlot({ title, department, date, startTime, endTime, headcountRequired, createdBy }) {
  const startAt = combineDateTimeIST(date, startTime);
  const endAt = combineDateTimeIST(date, endTime);
  return Slot.create({
    title,
    department,
    date,
    startTime,
    endTime,
    startAt,
    endAt,
    headcountRequired,
    createdBy,
  });
}

async function approveSignup({ slot, employee, manager }) {
  const signup = await Signup.create({ slot: slot._id, employee: employee._id, status: 'pending' });
  signup.status = 'approved';
  signup.decidedBy = manager._id;
  signup.decidedAt = new Date();
  await signup.save();

  slot.approvedCount += 1;
  if (slot.approvedCount >= slot.headcountRequired) {
    slot.status = 'filled';
  }
  await slot.save();

  await AuditLog.create({
    action: 'SIGNUP_APPROVED',
    actor: manager._id,
    targetType: 'Signup',
    targetId: signup._id,
    previousValue: { status: 'pending' },
    newValue: { status: 'approved' },
  });

  return signup;
}

async function run() {
  await connectDB(process.env.MONGO_URI);

  await Promise.all([
    User.deleteMany({}),
    Slot.deleteMany({}),
    Signup.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash('Password@123', 10);

  const admin = await User.create({
    name: 'HR Admin',
    email: 'admin@othub.com',
    passwordHash,
    role: 'admin',
  });

  const managerMachining = await User.create({
    name: 'Deepak Nair',
    email: 'manager.machining@othub.com',
    passwordHash,
    role: 'manager',
    department: 'Machining',
  });

  const managerAssembly = await User.create({
    name: 'Kavita Rao',
    email: 'manager.assembly@othub.com',
    passwordHash,
    role: 'manager',
    department: 'Assembly',
  });

  const [ravi, suresh, amit, vikram] = await User.insertMany([
    { name: 'Ravi Kumar', email: 'ravi@othub.com', passwordHash, role: 'employee', department: 'Machining', weeklyOtCapHours: 12 },
    { name: 'Suresh Yadav', email: 'suresh@othub.com', passwordHash, role: 'employee', department: 'Machining', weeklyOtCapHours: 12 },
    { name: 'Amit Singh', email: 'amit@othub.com', passwordHash, role: 'employee', department: 'Machining', weeklyOtCapHours: 12 },
    { name: 'Vikram Rao', email: 'vikram@othub.com', passwordHash, role: 'employee', department: 'Machining', weeklyOtCapHours: 12 },
  ]);

  const [priya, neha, sanjay, pooja] = await User.insertMany([
    { name: 'Priya Sharma', email: 'priya@othub.com', passwordHash, role: 'employee', department: 'Assembly', weeklyOtCapHours: 12 },
    { name: 'Neha Gupta', email: 'neha@othub.com', passwordHash, role: 'employee', department: 'Assembly', weeklyOtCapHours: 12 },
    { name: 'Sanjay Mehta', email: 'sanjay@othub.com', passwordHash, role: 'employee', department: 'Assembly', weeklyOtCapHours: 12 },
    { name: 'Pooja Verma', email: 'pooja@othub.com', passwordHash, role: 'employee', department: 'Assembly', weeklyOtCapHours: 12 },
  ]);

  const previousCap = vikram.weeklyOtCapHours;
  vikram.weeklyOtCapHours = 15;
  await vikram.save();
  await AuditLog.create({
    action: 'CAP_CHANGED',
    actor: admin._id,
    targetType: 'User',
    targetId: vikram._id,
    previousValue: { weeklyOtCapHours: previousCap },
    newValue: { weeklyOtCapHours: 15 },
  });

  const todayStr = dateStrFromInstant(new Date());
  const { weekEnd: nextWeekStart } = getISTWeekRange(todayStr);
  const nextMondayStr = dateStrFromInstant(nextWeekStart);
  const nextWedStr = addDays(nextMondayStr, 2);
  const nextFriStr = addDays(nextMondayStr, 4);

  const mondaySlot = await makeSlot({
    title: 'Urgent export batch - Machining',
    department: 'Machining',
    date: nextMondayStr,
    startTime: '10:00',
    endTime: '14:00',
    headcountRequired: 1,
    createdBy: managerMachining._id,
  });
  await approveSignup({ slot: mondaySlot, employee: ravi, manager: managerMachining });

  const wedSlot = await makeSlot({
    title: 'Quality rework - Machining',
    department: 'Machining',
    date: nextWedStr,
    startTime: '09:00',
    endTime: '15:00',
    headcountRequired: 1,
    createdBy: managerMachining._id,
  });
  await approveSignup({ slot: wedSlot, employee: ravi, manager: managerMachining });

  const friSlot = await makeSlot({
    title: 'Weekend order push - Machining',
    department: 'Machining',
    date: nextFriStr,
    startTime: '18:00',
    endTime: '22:00',
    headcountRequired: 2,
    createdBy: managerMachining._id,
  });
  await Signup.create({ slot: friSlot._id, employee: ravi._id, status: 'pending' });

  const openMachiningSlot = await makeSlot({
    title: 'Line maintenance support',
    department: 'Machining',
    date: addDays(todayStr, 3),
    startTime: '19:00',
    endTime: '22:00',
    headcountRequired: 4,
    createdBy: managerMachining._id,
  });
  await Signup.create({ slot: openMachiningSlot._id, employee: suresh._id, status: 'pending' });

  const cancelledMachiningSlot = await makeSlot({
    title: 'Dispatch overflow (cancelled by manager)',
    department: 'Machining',
    date: addDays(todayStr, 7),
    startTime: '17:00',
    endTime: '20:00',
    headcountRequired: 2,
    createdBy: managerMachining._id,
  });
  const amitSignup = await Signup.create({
    slot: cancelledMachiningSlot._id,
    employee: amit._id,
    status: 'pending',
  });
  cancelledMachiningSlot.status = 'cancelled';
  await cancelledMachiningSlot.save();
  amitSignup.status = 'withdrawn';
  amitSignup.decidedBy = managerMachining._id;
  amitSignup.decidedAt = new Date();
  await amitSignup.save();
  await AuditLog.create({
    action: 'SLOT_CANCELLED',
    actor: managerMachining._id,
    targetType: 'Slot',
    targetId: cancelledMachiningSlot._id,
    previousValue: { status: 'open' },
    newValue: { status: 'cancelled' },
  });

  const assemblyPendingSlot = await makeSlot({
    title: 'New product line setup',
    department: 'Assembly',
    date: addDays(todayStr, 2),
    startTime: '18:00',
    endTime: '21:00',
    headcountRequired: 3,
    createdBy: managerAssembly._id,
  });
  await Signup.insertMany([
    { slot: assemblyPendingSlot._id, employee: priya._id, status: 'pending' },
    { slot: assemblyPendingSlot._id, employee: neha._id, status: 'pending' },
  ]);

  const assemblyFilledSlot = await makeSlot({
    title: 'Packing backlog clearance',
    department: 'Assembly',
    date: addDays(todayStr, 4),
    startTime: '09:00',
    endTime: '12:00',
    headcountRequired: 1,
    createdBy: managerAssembly._id,
  });
  await approveSignup({ slot: assemblyFilledSlot, employee: sanjay, manager: managerAssembly });

  await makeSlot({
    title: 'Festive season order ramp-up',
    department: 'Assembly',
    date: addDays(todayStr, 9),
    startTime: '18:00',
    endTime: '23:00',
    headcountRequired: 5,
    createdBy: managerAssembly._id,
  });

  console.log('Seed complete.');
  console.log('Login with password "Password@123" for every account below:');
  console.log('  admin:            admin@othub.com');
  console.log('  manager (Machining): manager.machining@othub.com');
  console.log('  manager (Assembly):  manager.assembly@othub.com');
  console.log('  employee (Machining): ravi@othub.com, suresh@othub.com, amit@othub.com, vikram@othub.com');
  console.log('  employee (Assembly):  priya@othub.com, neha@othub.com, sanjay@othub.com, pooja@othub.com');

  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
