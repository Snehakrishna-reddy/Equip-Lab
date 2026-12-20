const request = require('supertest');
const app = require('../app');
const User = require('../models/User');
const Equipment = require('../models/Equipment');
const Booking = require('../models/Booking');
const ConditionReport = require('../models/ConditionReport');
const Inspection = require('../models/Inspection');
const ActivityLog = require('../models/ActivityLog');

describe('backend HTTP foundation', () => {
  test('serves the health check', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  test('returns a consistent not-found response', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: { message: 'Route not found: GET /api/does-not-exist' },
    });
  });
});

describe('domain model constraints', () => {
  test('validates user roles and keeps the password hash out of default queries', async () => {
    const user = new User({
      name: 'Student',
      email: 'student@example.test',
      passwordHash: 'hashed',
      role: 'guest',
    });

    await expect(user.validate()).rejects.toMatchObject({
      errors: { role: expect.anything() },
    });
    expect(User.schema.path('passwordHash').options.select).toBe(false);
    expect(User.schema.path('email').options.unique).toBe(true);
  });

  test('keeps equipment status dimensions as distinct enum fields', async () => {
    const equipment = new Equipment({
      equipmentCode: 'EQ-001',
      name: 'Microscope',
      category: 'Optics',
      location: 'Lab A',
      availabilityStatus: 'checked_out',
      studentReportedCondition: 'issue_reported',
      inspectionStatus: 'pending',
    });

    await expect(equipment.validate()).resolves.toBeUndefined();
    expect(equipment.availabilityStatus).toBe('checked_out');
    expect(equipment.studentReportedCondition).toBe('issue_reported');
    expect(equipment.inspectionStatus).toBe('pending');
    expect(Equipment.schema.path('equipmentCode').options.unique).toBe(true);
  });

  test('rejects bookings whose end time is not after their start time', async () => {
    const booking = new Booking({
      equipment: new Equipment()._id,
      student: new User()._id,
      startTime: new Date('2026-01-02T10:00:00Z'),
      endTime: new Date('2026-01-02T10:00:00Z'),
      purpose: 'Experiment',
    });

    await expect(booking.validate()).rejects.toMatchObject({
      errors: { endTime: expect.anything() },
    });
    expect(Booking.schema.indexes().map(([fields]) => fields)).toContainEqual({
      equipment: 1,
      startTime: 1,
      endTime: 1,
    });
  });

  test('stores student reports and inspections in separate collections', () => {
    expect(ConditionReport.modelName).toBe('ConditionReport');
    expect(Inspection.modelName).toBe('Inspection');
    expect(ConditionReport.schema.path('reportedBy').options.ref).toBe('User');
    expect(Inspection.schema.path('inspectedBy').options.ref).toBe('User');
    expect(ConditionReport.schema.path('reportType').enumValues).toEqual([
      'initial',
      'return',
      'issue',
    ]);
  });

  test('prevents condition reports, inspections, and activity logs from being updated', async () => {
    const appendOnlyModels = [ConditionReport, Inspection, ActivityLog];

    await Promise.all(
      appendOnlyModels.map((Model) =>
        expect(Model.updateOne({}, { $set: { action: 'changed' } }).exec()).rejects.toThrow(
          'records are append-only',
        ),
      ),
    );
  });

  test('keeps activity trail records timestamped and indexed by equipment', () => {
    expect(ActivityLog.schema.path('timestamp')).toBeDefined();
    expect(ActivityLog.schema.indexes().map(([fields]) => fields)).toContainEqual({
      equipment: 1,
      timestamp: -1,
    });
  });
});
