const bcrypt = require('bcryptjs');
const User = require('../src/models/User');
const { signAccessToken } = require('../src/utils/jwt');

async function createUser({ role, department, email, weeklyOtCapHours = 12 }) {
  const passwordHash = await bcrypt.hash('Password@123', 10);
  const user = await User.create({
    name: `${role} user`,
    email,
    passwordHash,
    role,
    department,
    weeklyOtCapHours,
  });
  const token = signAccessToken(user);
  return { user, token };
}

module.exports = { createUser };
