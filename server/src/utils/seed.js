const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDatabase = require('../config/database');
const User = require('../models/User');
const Equipment = require('../models/Equipment');
const ActivityLog = require('../models/ActivityLog');

const demoUsers = [
  {
    name: 'Equip Lab Admin',
    email: 'admin@equip-lab.local',
    password: 'AdminDemo123!',
    role: 'admin',
    department: 'Administration',
  },
  {
    name: 'Lab Incharge',
    email: 'incharge@equip-lab.local',
    password: 'InchargeDemo123!',
    role: 'incharge',
    department: 'Electronics',
  },
  {
    name: 'Aarav Student',
    email: 'aarav@equip-lab.local',
    password: 'StudentDemo123!',
    role: 'student',
    department: 'Electronics',
    rollNumber: 'EL-2026-001',
  },
  {
    name: 'Mira Student',
    email: 'mira@equip-lab.local',
    password: 'StudentDemo123!',
    role: 'student',
    department: 'Physics',
    rollNumber: 'PH-2026-014',
  },
];

const demoEquipment = [
  {
    equipmentCode: 'EQ-001',
    name: 'Digital Oscilloscope',
    category: 'Electronics',
    location: 'Electronics Lab - Bench 1',
    description: 'Four-channel digital oscilloscope for signal analysis.',
    availabilityStatus: 'available',
  },
  {
    equipmentCode: 'EQ-002',
    name: 'Bench Power Supply',
    category: 'Electronics',
    location: 'Electronics Lab - Bench 2',
    description: 'Adjustable dual-output DC bench supply.',
    availabilityStatus: 'returned_pending_inspection',
  },
  {
    equipmentCode: 'EQ-003',
    name: 'Digital Multimeter',
    category: 'Electronics',
    location: 'Electronics Lab - Cabinet A',
    description: 'True-RMS handheld digital multimeter.',
    availabilityStatus: 'available',
  },
  {
    equipmentCode: 'EQ-004',
    name: 'Optical Microscope',
    category: 'Optics',
    location: 'Physics Lab - Table 3',
    description: 'Binocular compound microscope with adjustable illumination.',
    availabilityStatus: 'maintenance',
  },
  {
    equipmentCode: 'EQ-005',
    name: 'Function Generator',
    category: 'Electronics',
    location: 'Electronics Lab - Bench 4',
    description: 'Arbitrary waveform generator for lab experiments.',
    availabilityStatus: 'available',
  },
];

function assertSafeToSeed(environment = process.env.NODE_ENV, allowProduction = process.env.SEED_ALLOW_PRODUCTION) {
  if (environment === 'production' && allowProduction !== 'true') {
    throw new Error('Refusing to seed production. Set SEED_ALLOW_PRODUCTION=true to explicitly opt in.');
  }
}

async function seed() {
  assertSafeToSeed();
  await connectDatabase();

  const usersByEmail = new Map();
  for (const user of demoUsers) {
    const passwordHash = await bcrypt.hash(user.password, 12);
    const { password, ...userFields } = user;
    const savedUser = await User.findOneAndUpdate(
      { email: user.email },
      { $set: { ...userFields, passwordHash } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    usersByEmail.set(user.email, savedUser);
  }

  const equipmentByCode = new Map();
  for (const item of demoEquipment) {
    const savedEquipment = await Equipment.findOneAndUpdate(
      { equipmentCode: item.equipmentCode },
      {
        $set: {
          ...item,
          studentReportedCondition:
            item.availabilityStatus === 'returned_pending_inspection' ? 'no_issue' : 'not_reported',
          inspectionStatus:
            item.availabilityStatus === 'returned_pending_inspection' ? 'pending' : 'verified',
        },
      },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    equipmentByCode.set(item.equipmentCode, savedEquipment);
  }

  for (const [equipmentCode, action, actorEmail, details] of [
    ['EQ-001', 'seeded_equipment', 'admin@equip-lab.local', { status: 'available' }],
    [
      'EQ-002',
      'seeded_pending_inspection',
      'aarav@equip-lab.local',
      { status: 'returned_pending_inspection' },
    ],
    ['EQ-004', 'seeded_maintenance', 'incharge@equip-lab.local', { status: 'maintenance' }],
    ['EQ-005', 'seeded_equipment', 'admin@equip-lab.local', { status: 'available' }],
  ]) {
    const seedKey = `${equipmentCode}:${action}`;
    const exists = await ActivityLog.exists({ 'details.seedKey': seedKey });
    if (!exists) {
      await ActivityLog.create({
        equipment: equipmentByCode.get(equipmentCode)._id,
        actor: usersByEmail.get(actorEmail)._id,
        action,
        details: { ...details, seedKey },
      });
    }
  }

  console.log('Demo accounts (change these passwords before any shared deployment):');
  for (const user of demoUsers) {
    console.log(`  ${user.role}: ${user.email} / ${user.password}`);
  }
}

if (require.main === module) {
  require('dotenv').config();
  seed()
    .catch((error) => {
      console.error('Failed to seed Equip Lab:', error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await mongoose.disconnect();
    });
}

module.exports = { assertSafeToSeed, seed };
