const mongoose = require('mongoose');
const Equipment = require('../models/Equipment');
const ActivityLog = require('../models/ActivityLog');
const ConditionReport = require('../models/ConditionReport');
const Inspection = require('../models/Inspection');
const ApiError = require('../utils/ApiError');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function list({ search, category, availabilityStatus, page, limit }) {
  const filter = {};
  if (category) filter.category = category;
  if (availabilityStatus) filter.availabilityStatus = availabilityStatus;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { equipmentCode: pattern }, { description: pattern }];
  }

  const [items, total] = await Promise.all([
    Equipment.find(filter)
      .sort({ name: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Equipment.countDocuments(filter),
  ]);
  return { items, page, limit, total };
}

async function getById(id) {
  if (!mongoose.isValidObjectId(id)) throw new ApiError(400, 'Invalid equipment ID.');
  const equipment = await Equipment.findById(id);
  if (!equipment) throw new ApiError(404, 'Equipment not found.');
  return equipment;
}

async function getByCode(equipmentCode) {
  const equipment = await Equipment.findOne({ equipmentCode });
  if (!equipment) throw new ApiError(404, 'Equipment not found.');
  return equipment;
}

async function create(input, actorId) {
  let equipment;
  try {
    equipment = await Equipment.create(input);
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.equipmentCode) {
      throw new ApiError(409, 'An equipment item with this code already exists.');
    }
    throw error;
  }

  await ActivityLog.create({
    equipment: equipment._id,
    actor: actorId,
    action: 'equipment_created',
    details: { equipmentCode: equipment.equipmentCode, name: equipment.name },
  });
  return equipment;
}

async function update(id, updates, actorId) {
  const equipment = await Equipment.findById(id);
  if (!equipment) throw new ApiError(404, 'Equipment not found.');

  const changes = {};
  for (const [key, value] of Object.entries(updates)) {
    const previousValue = equipment.get(key);
    if (JSON.stringify(previousValue) !== JSON.stringify(value)) {
      changes[key] = { from: previousValue, to: value };
      equipment.set(key, value);
    }
  }

  if (Object.keys(changes).length === 0) return equipment;
  try {
    await equipment.save();
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.equipmentCode) {
      throw new ApiError(409, 'An equipment item with this code already exists.');
    }
    throw error;
  }

  await ActivityLog.create({
    equipment: equipment._id,
    actor: actorId,
    action: 'equipment_updated',
    details: { changes },
  });
  return equipment;
}

async function history(id) {
  const equipment = await getById(id);
  const [activity, reports, inspections] = await Promise.all([
    ActivityLog.find({ equipment: id }).lean(),
    ConditionReport.find({ equipment: id }).lean(),
    Inspection.find({ equipment: id }).lean(),
  ]);
  const entries = [
    ...activity.map((entry) => ({ ...entry, recordType: 'activity' })),
    ...reports.map((entry) => ({ ...entry, recordType: 'condition_report' })),
    ...inspections.map((entry) => ({ ...entry, recordType: 'inspection' })),
  ].sort((a, b) => new Date(a.timestamp || a.createdAt) - new Date(b.timestamp || b.createdAt));

  return { equipment, history: entries };
}

module.exports = { list, getById, getByCode, create, update, history };
