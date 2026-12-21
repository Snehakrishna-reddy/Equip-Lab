const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../app');
const User = require('../models/User');
const Notification = require('../models/Notification');
const Booking = require('../models/Booking');
const Equipment = require('../models/Equipment');
const Transaction = require('../models/Transaction');
const ConditionReport = require('../models/ConditionReport');
const ActivityLog = require('../models/ActivityLog');
const transactionService = require('../services/transaction.service');
const inspectionService = require('../services/inspection.service');
const notificationService = require('../services/notification.service');
const dashboardService = require('../services/dashboard.service');
const { assertSafeToSeed } = require('../utils/seed');

process.env.JWT_SECRET = 'test-secret-with-sufficient-length';

const student = {
  _id: new mongoose.Types.ObjectId(),
  name: 'Student',
  email: 'student@example.test',
  role: 'student',
};

function tokenFor(user) {
  return jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET);
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('checkout and return API', () => {
  test('restricts active transaction listing to incharge and admin', async () => {
    jest.spyOn(User, 'findById').mockResolvedValue(student);

    const response = await request(app)
      .get('/api/transactions/active')
      .set('Authorization', `Bearer ${tokenFor(student)}`);

    expect(response.status).toBe(403);
  });

  test('does not mark an issue-free student return as officially inspected', () => {
    expect(transactionService.getReturnEquipmentState(false)).toEqual({
      availabilityStatus: 'returned_pending_inspection',
      studentReportedCondition: 'no_issue',
      inspectionStatus: 'pending',
    });
  });

  test('routes reported issues into inspection-required status', () => {
    expect(transactionService.getReturnEquipmentState(true)).toEqual({
      availabilityStatus: 'inspection_required',
      studentReportedCondition: 'issue_reported',
      inspectionStatus: 'pending',
    });
  });

  test('atomically checks out an approved booking and appends the initial report', async () => {
    const equipmentId = new mongoose.Types.ObjectId();
    const booking = {
      _id: new mongoose.Types.ObjectId(),
      equipment: equipmentId,
      endTime: new Date('2026-03-01T11:00:00.000Z'),
    };
    const session = {
      withTransaction: jest.fn(async (callback) => callback()),
      endSession: jest.fn().mockResolvedValue(undefined),
    };
    const transaction = { _id: new mongoose.Types.ObjectId(), save: jest.fn() };
    const report = { _id: new mongoose.Types.ObjectId() };
    jest.spyOn(mongoose, 'startSession').mockResolvedValue(session);
    jest.spyOn(Booking, 'findOne').mockReturnValue({
      session: jest.fn().mockResolvedValue(booking),
    });
    jest.spyOn(Equipment, 'findById').mockReturnValue({
      session: jest.fn().mockResolvedValue({ availabilityStatus: 'available' }),
    });
    const claimEquipment = jest.spyOn(Equipment, 'findOneAndUpdate').mockResolvedValue({
      _id: equipmentId,
    });
    jest.spyOn(Transaction, 'create').mockResolvedValue([transaction]);
    const reportWrite = jest.spyOn(ConditionReport, 'create').mockResolvedValue([report]);
    jest.spyOn(ActivityLog, 'create').mockResolvedValue([]);

    await transactionService.checkout(
      {
        bookingId: booking._id,
        acknowledgePendingInspection: false,
        initialReport: { hasIssue: false, checklistResults: [] },
      },
      student._id,
    );

    expect(claimEquipment).toHaveBeenCalledWith(
      expect.objectContaining({ availabilityStatus: { $in: ['available'] } }),
      { $set: { availabilityStatus: 'checked_out' } },
      expect.objectContaining({ session, runValidators: true }),
    );
    expect(reportWrite).toHaveBeenCalledWith(
      [expect.objectContaining({ reportType: 'initial', transaction: transaction._id })],
      { session, ordered: true },
    );
    expect(transaction.save).toHaveBeenCalledWith({ session });
  });

  test('atomically returns an issue report and notifies all incharge users', async () => {
    const equipmentId = new mongoose.Types.ObjectId();
    const transaction = {
      _id: new mongoose.Types.ObjectId(),
      equipment: equipmentId,
      save: jest.fn(),
    };
    const session = {
      withTransaction: jest.fn(async (callback) => callback()),
      endSession: jest.fn().mockResolvedValue(undefined),
    };
    jest.spyOn(mongoose, 'startSession').mockResolvedValue(session);
    const returnTransaction = jest
      .spyOn(Transaction, 'findOneAndUpdate')
      .mockResolvedValue(transaction);
    const updateEquipment = jest.spyOn(Equipment, 'findOneAndUpdate').mockResolvedValue({
      _id: equipmentId,
      name: 'Oscilloscope',
    });
    const report = { _id: new mongoose.Types.ObjectId(), hasIssue: true };
    jest.spyOn(ConditionReport, 'create').mockResolvedValue([report]);
    jest.spyOn(ActivityLog, 'create').mockResolvedValue([]);
    const incharges = [{ _id: new mongoose.Types.ObjectId() }];
    jest.spyOn(User, 'find').mockReturnValue({
      select: jest.fn().mockReturnValue({
        session: jest.fn().mockResolvedValue(incharges),
      }),
    });
    const notify = jest.spyOn(Notification, 'create').mockResolvedValue([]);

    await transactionService.returnEquipment(
      {
        transactionId: transaction._id,
        returnReport: { hasIssue: true, description: 'Damaged probe' },
      },
      student._id,
    );

    expect(returnTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        status: { $in: ['active', 'overdue'] },
        student: student._id,
      }),
      expect.objectContaining({
        $set: expect.objectContaining({ status: 'returned', returnedAt: expect.any(Date) }),
      }),
      expect.objectContaining({ new: true, session }),
    );
    expect(updateEquipment).toHaveBeenCalledWith(
      { _id: equipmentId, availabilityStatus: 'checked_out' },
      {
        $set: {
          availabilityStatus: 'inspection_required',
          studentReportedCondition: 'issue_reported',
          inspectionStatus: 'pending',
        },
      },
      expect.objectContaining({ session }),
    );
    expect(notify).toHaveBeenCalledWith(
      [expect.objectContaining({ recipient: incharges[0]._id, type: 'equipment_issue_reported' })],
      { session, ordered: true },
    );
  });
});

describe('inspection lifecycle', () => {
  test('maps inspection outcomes without modifying student report status', () => {
    expect(inspectionService.getEquipmentInspectionState('verified')).toEqual({
      inspectionStatus: 'verified',
      availabilityStatus: 'available',
    });
    expect(inspectionService.getEquipmentInspectionState('issue_confirmed')).toEqual({
      inspectionStatus: 'issue_confirmed',
      availabilityStatus: 'inspection_required',
    });
    expect(inspectionService.getEquipmentInspectionState('sent_to_maintenance')).toEqual({
      inspectionStatus: 'issue_confirmed',
      availabilityStatus: 'maintenance',
    });
  });

  test('restricts the inspection queue to incharge and admin', async () => {
    jest.spyOn(User, 'findById').mockResolvedValue(student);

    const response = await request(app)
      .get('/api/inspections/pending')
      .set('Authorization', `Bearer ${tokenFor(student)}`);

    expect(response.status).toBe(403);
  });
});

describe('notifications and dashboard', () => {
  test('only marks the recipient-owned notification as read', async () => {
    const notification = { _id: new mongoose.Types.ObjectId(), isRead: true };
    const update = jest.spyOn(Notification, 'findOneAndUpdate').mockResolvedValue(notification);
    await notificationService.markRead(notification._id, student._id);

    expect(update).toHaveBeenCalledWith(
      { _id: notification._id, recipient: student._id },
      { $set: { isRead: true } },
      { new: true, runValidators: true },
    );
  });

  test('returns a role-specific dashboard summary', async () => {
    const summary = jest.spyOn(dashboardService, 'summary').mockResolvedValue({ bookings: 2 });
    jest.spyOn(User, 'findById').mockResolvedValue(student);

    const response = await request(app)
      .get('/api/dashboard')
      .set('Authorization', `Bearer ${tokenFor(student)}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ role: 'student', summary: { bookings: 2 } });
    expect(summary).toHaveBeenCalledWith(expect.objectContaining({ role: 'student' }));
  });
});

describe('demo seed safeguards', () => {
  test('refuses production seeding without explicit opt-in', () => {
    expect(() => assertSafeToSeed('production', undefined)).toThrow(
      'Refusing to seed production',
    );
    expect(() => assertSafeToSeed('production', 'true')).not.toThrow();
    expect(() => assertSafeToSeed('development', undefined)).not.toThrow();
  });
});
