process.env.JWT_SECRET = 'test-secret-with-sufficient-length';

const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const app = require('../app');
const User = require('../models/User');
const Equipment = require('../models/Equipment');
const Booking = require('../models/Booking');
const Transaction = require('../models/Transaction');
const ConditionReport = require('../models/ConditionReport');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const Inspection = require('../models/Inspection');
const authService = require('../services/auth.service');
const bookingService = require('../services/booking.service');
const transactionService = require('../services/transaction.service');
const inspectionService = require('../services/inspection.service');
const { checkoutSchema, returnSchema } = require('../validators/transaction.validator');

const ids = {
  studentA: new mongoose.Types.ObjectId(),
  studentB: new mongoose.Types.ObjectId(),
  incharge: new mongoose.Types.ObjectId(),
  admin: new mongoose.Types.ObjectId(),
  equipment: new mongoose.Types.ObjectId(),
  bookingA: new mongoose.Types.ObjectId(),
  bookingB: new mongoose.Types.ObjectId(),
  transactionA: new mongoose.Types.ObjectId(),
  transactionB: new mongoose.Types.ObjectId(),
  initialReport: new mongoose.Types.ObjectId(),
  returnReport: new mongoose.Types.ObjectId(),
};

const userById = {
  [ids.studentA]: {
    _id: ids.studentA,
    name: 'Student A',
    email: 'student-a@example.test',
    role: 'student',
  },
  [ids.studentB]: {
    _id: ids.studentB,
    name: 'Student B',
    email: 'student-b@example.test',
    role: 'student',
  },
  [ids.incharge]: {
    _id: ids.incharge,
    name: 'Incharge',
    email: 'incharge@example.test',
    role: 'incharge',
  },
  [ids.admin]: {
    _id: ids.admin,
    name: 'Admin',
    email: 'admin@example.test',
    role: 'admin',
  },
};

const times = {
  startA: new Date('2026-03-01T10:00:00.000Z'),
  endA: new Date('2026-03-01T11:00:00.000Z'),
  startB: new Date('2026-03-01T12:00:00.000Z'),
  endB: new Date('2026-03-01T13:00:00.000Z'),
};

describe('condition evidence validation', () => {
  test('accepts supported images and rejects unsupported or oversized evidence', () => {
    const evidenceImage = 'data:image/png;base64,AAAA';
    const checkout = checkoutSchema.safeParse({
      bookingId: ids.bookingA.toString(),
      initialReport: { hasIssue: false, evidenceImage },
    });
    const invalidMime = returnSchema.safeParse({
      transactionId: ids.transactionA.toString(),
      returnReport: { hasIssue: false, evidenceImage: 'data:image/svg+xml;base64,AAAA' },
    });
    const oversizedImage = returnSchema.safeParse({
      transactionId: ids.transactionA.toString(),
      returnReport: {
        hasIssue: false,
        evidenceImage: `data:image/png;base64,${Buffer.alloc(5 * 1024 * 1024 + 1).toString('base64')}`,
      },
    });

    expect(checkout.success).toBe(true);
    expect(invalidMime.success).toBe(false);
    expect(oversizedImage.success).toBe(false);
  });
});

function authToken(userId) {
  return jwt.sign({ sub: userId.toString() }, process.env.JWT_SECRET);
}

function sessionMock() {
  return {
    withTransaction: jest.fn(async (callback) => callback()),
    endSession: jest.fn().mockResolvedValue(undefined),
  };
}

function queryResult(value) {
  return {
    session: jest.fn().mockResolvedValue(value),
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
  };
}

function requestChain(value) {
  const chain = {
    select: jest.fn(() => chain),
    session: jest.fn().mockResolvedValue(value),
    sort: jest.fn(() => chain),
    limit: jest.fn(() => chain),
    populate: jest.fn(() => chain),
    lean: jest.fn().mockResolvedValue(value),
  };
  return chain;
}

beforeEach(() => {
  jest.spyOn(User, 'findById').mockImplementation(async (id) => userById[id.toString()] || null);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('requested auth coverage', () => {
  test('registers a student, rejects duplicate emails, rejects invalid login, and protects routes', async () => {
    const newUser = {
      _id: ids.studentA,
      name: 'Student A',
      email: 'student-a@example.test',
      role: 'student',
      accountStatus: 'pending',
      passwordHash: 'stored-hash',
    };
    jest.spyOn(bcrypt, 'hash').mockResolvedValue('stored-hash');
    const create = jest.spyOn(User, 'create').mockResolvedValue(newUser);
    jest.spyOn(User, 'find').mockReturnValue({
      select: jest.fn().mockResolvedValue([]),
    });
    const registerResponse = await request(app).post('/api/auth/register').send({
      name: 'Student A',
      email: 'student-a@example.test',
      password: 'password-A-123',
    });

    expect(registerResponse.status).toBe(201);
    expect(registerResponse.body.user).toMatchObject({
      role: 'student',
      accountStatus: 'pending',
      email: newUser.email,
    });
    expect(registerResponse.body.message).toBe(
      'Registration submitted. Please wait for admin approval before logging in.',
    );
    expect(registerResponse.body).not.toHaveProperty('token');
    expect(registerResponse.body.user).not.toHaveProperty('passwordHash');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'student',
        accountStatus: 'pending',
        passwordHash: 'stored-hash',
      }),
    );

    create.mockRejectedValueOnce({ code: 11000, keyPattern: { email: 1 } });
    const duplicateResponse = await request(app).post('/api/auth/register').send({
      name: 'Student A',
      email: 'student-a@example.test',
      password: 'password-A-123',
    });
    expect(duplicateResponse.status).toBe(409);

    const select = jest.fn().mockResolvedValue({
      ...newUser,
      passwordHash: 'stored-hash',
    });
    jest.spyOn(User, 'findOne').mockReturnValue({ select });
    jest.spyOn(bcrypt, 'compare').mockResolvedValue(false);
    const loginResponse = await request(app).post('/api/auth/login').send({
      email: newUser.email,
      password: 'incorrect-password',
    });
    expect(loginResponse.status).toBe(401);

    const protectedResponse = await request(app).get('/api/auth/me');
    expect(protectedResponse.status).toBe(401);

    const studentAdminResponse = await request(app)
      .post('/api/equipment')
      .set('Authorization', `Bearer ${authToken(ids.studentA)}`)
      .send({
        equipmentCode: 'EQ-NEW',
        name: 'Equipment',
        category: 'Physics',
        location: 'Lab',
      });
    expect(studentAdminResponse.status).toBe(403);
  });
});

describe('booking overlap API', () => {
  test('uses ordered session-bound creates for notifications to multiple staff', async () => {
    const session = sessionMock();
    const bookingId = new mongoose.Types.ObjectId();
    const staff = [{ _id: ids.incharge }, { _id: ids.admin }];
    jest.spyOn(mongoose, 'startSession').mockResolvedValue(session);
    jest.spyOn(Equipment, 'findOneAndUpdate').mockResolvedValue({
      _id: ids.equipment,
      name: 'Digital Oscilloscope',
      availabilityStatus: 'available',
    });
    jest.spyOn(Booking, 'findOne').mockReturnValue(queryResult(null));
    const createBooking = jest.spyOn(Booking, 'create').mockResolvedValue([
      { _id: bookingId },
    ]);
    const createActivity = jest.spyOn(ActivityLog, 'create').mockResolvedValue([]);
    jest.spyOn(User, 'find').mockReturnValue({
      select: jest.fn().mockReturnValue({
        session: jest.fn().mockResolvedValue(staff),
      }),
    });
    const createNotifications = jest.spyOn(Notification, 'create').mockResolvedValue([]);

    await bookingService.create(
      {
        equipment: ids.equipment,
        startTime: times.startA,
        endTime: times.endA,
        purpose: 'Lab session',
      },
      ids.studentA,
    );

    expect(createBooking).toHaveBeenCalledWith(
      [expect.objectContaining({ equipment: ids.equipment })],
      { session, ordered: true },
    );
    expect(createActivity).toHaveBeenCalledWith(
      [expect.objectContaining({ action: 'booking_created' })],
      { session, ordered: true },
    );
    expect(createNotifications).toHaveBeenCalledWith(
      expect.arrayContaining(staff.map(({ _id }) => expect.objectContaining({ recipient: _id }))),
      { session, ordered: true },
    );
    expect(createNotifications.mock.calls[0][0]).toHaveLength(2);
  });

  test('allows a new slot and non-overlapping slot but rejects overlap on the same equipment', async () => {
    let reservations = [];
    jest.spyOn(mongoose, 'startSession').mockImplementation(async () => sessionMock());
    jest.spyOn(Equipment, 'findOneAndUpdate').mockImplementation(async ({ _id }) => ({
      _id,
      name: 'Digital Oscilloscope',
      availabilityStatus: 'available',
    }));
    jest.spyOn(Booking, 'findOne').mockImplementation((filter) => {
      const overlap = reservations.find(
        (existing) =>
          existing.equipment.toString() === filter.equipment.toString() &&
          filter.status.$in.includes(existing.status) &&
          existing.startTime < filter.startTime.$lt &&
          existing.endTime > filter.endTime.$gt,
      );
      return queryResult(overlap || null);
    });
    jest.spyOn(Booking, 'create').mockImplementation(async ([input]) => {
      const booking = { ...input, _id: new mongoose.Types.ObjectId() };
      reservations.push(booking);
      return [booking];
    });
    jest.spyOn(ActivityLog, 'create').mockResolvedValue([]);
    jest.spyOn(User, 'find').mockReturnValue({
      select: jest.fn().mockReturnValue({ session: jest.fn().mockResolvedValue([]) }),
    });
    const first = await bookingService.create(
      {
        equipment: ids.equipment,
        startTime: times.startA,
        endTime: times.endA,
        purpose: 'First session',
      },
      ids.studentA,
    );
    expect(first).toHaveProperty('_id');

    await expect(
      bookingService.create(
        {
          equipment: ids.equipment,
          startTime: new Date('2026-03-01T10:30:00.000Z'),
          endTime: new Date('2026-03-01T11:30:00.000Z'),
          purpose: 'Overlapping session',
        },
        ids.studentB,
      ),
    ).rejects.toMatchObject({ statusCode: 409 });

    const nonOverlapping = await bookingService.create(
      {
        equipment: ids.equipment,
        startTime: times.startB,
        endTime: times.endB,
        purpose: 'Later session',
      },
      ids.studentB,
    );
    expect(nonOverlapping).toHaveProperty('_id');
    expect(reservations).toHaveLength(2);
  });
});

describe('dual condition verification flow', () => {
  test('submits a verified inspection without student condition reports', async () => {
    const session = sessionMock();
    const equipment = {
      _id: ids.equipment,
      name: 'Equipment without a student report',
      availabilityStatus: 'returned_pending_inspection',
    };
    const inspection = { _id: new mongoose.Types.ObjectId() };
    jest.spyOn(mongoose, 'startSession').mockResolvedValue(session);
    jest.spyOn(Equipment, 'findById').mockReturnValue(queryResult(equipment));
    const updateEquipment = jest.spyOn(Equipment, 'findOneAndUpdate').mockResolvedValue({
      ...equipment,
      availabilityStatus: 'available',
    });
    const createInspection = jest.spyOn(Inspection, 'create').mockResolvedValue([inspection]);
    const createActivity = jest.spyOn(ActivityLog, 'create').mockResolvedValue([]);
    const findReport = jest.spyOn(ConditionReport, 'findById');

    const result = await inspectionService.submit(
      { equipment: ids.equipment, outcome: 'verified' },
      ids.incharge,
    );

    expect(result).toBe(inspection);
    expect(createInspection).toHaveBeenCalledWith(
      [expect.objectContaining({
        equipment: ids.equipment,
        inspectedBy: ids.incharge,
        outcome: 'verified',
      })],
      { session, ordered: true },
    );
    expect(updateEquipment).toHaveBeenCalledWith(
      { _id: ids.equipment, availabilityStatus: { $ne: 'checked_out' } },
      { $set: { inspectionStatus: 'verified', availabilityStatus: 'available' } },
      { new: true, session, runValidators: true },
    );
    expect(createActivity).toHaveBeenCalledWith(
      [expect.objectContaining({ action: 'equipment_inspected', equipment: ids.equipment })],
      { session, ordered: true },
    );
    expect(findReport).not.toHaveBeenCalled();
  });

  test('preserves both student reports through return, acknowledged checkout failure, and inspection', async () => {
    const session = sessionMock();
    jest.spyOn(mongoose, 'startSession').mockResolvedValue(session);

    const bookingA = {
      _id: ids.bookingA,
      equipment: ids.equipment,
      endTime: times.endA,
    };
    const bookingB = {
      _id: ids.bookingB,
      equipment: ids.equipment,
      endTime: times.endB,
    };
    const bookingLookup = jest.spyOn(Booking, 'findOne').mockImplementation((filter) =>
      queryResult(filter._id.toString() === ids.bookingA.toString() ? bookingA : bookingB),
    );

    let equipmentState = {
      _id: ids.equipment,
      equipmentCode: 'EQ-001',
      name: 'Digital Oscilloscope',
      availabilityStatus: 'checked_out',
      requireInspectionBeforeCheckout: false,
      inspectionStatus: 'pending',
      studentReportedCondition: 'not_reported',
    };
    jest.spyOn(Equipment, 'findById').mockImplementation(() =>
      queryResult({ ...equipmentState }),
    );
    jest.spyOn(Equipment, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      if (filter.availabilityStatus?.$in) {
        if (!filter.availabilityStatus.$in.includes(equipmentState.availabilityStatus)) return null;
        if (
          filter.requireInspectionBeforeCheckout === false &&
          equipmentState.requireInspectionBeforeCheckout
        ) return null;
      } else if (filter.availabilityStatus?.$ne) {
        if (equipmentState.availabilityStatus === filter.availabilityStatus.$ne) return null;
      } else if (
        filter.availabilityStatus &&
        equipmentState.availabilityStatus !== filter.availabilityStatus
      ) {
        return null;
      }

      equipmentState = { ...equipmentState, ...update.$set };
      return { ...equipmentState };
    });

    const transactionA = {
      _id: ids.transactionA,
      equipment: ids.equipment,
      student: ids.studentA,
      status: 'active',
      save: jest.fn(),
    };
    const transactionB = {
      _id: ids.transactionB,
      equipment: ids.equipment,
      student: ids.studentB,
      status: 'active',
      save: jest.fn(),
    };
    const transactions = new Map([
      [ids.transactionA.toString(), transactionA],
      [ids.transactionB.toString(), transactionB],
    ]);
    const transactionUpdate = jest
      .spyOn(Transaction, 'findOneAndUpdate')
      .mockImplementation((filter, update) => {
        const found = transactions.get(filter._id.toString());
        if (!found || found.student.toString() !== filter.student.toString()) {
          return queryResult(null);
        }
        found.status = update.$set.status;
        found.returnedAt = update.$set.returnedAt;
        return queryResult(found);
      });

    const reports = [];
    const reportWrite = jest.spyOn(ConditionReport, 'create').mockImplementation(async ([doc]) => {
      const report = { ...doc, _id: new mongoose.Types.ObjectId(), createdAt: new Date() };
      reports.push(report);
      return [report];
    });
    jest.spyOn(ActivityLog, 'create').mockImplementation(async ([doc]) => {
      const log = { ...doc, timestamp: new Date() };
      chronology.push(log);
      return [log];
    });
    const chronology = [];
    jest.spyOn(Notification, 'create').mockResolvedValue([]);
    jest.spyOn(User, 'find').mockReturnValue({
      select: jest.fn().mockReturnValue({ session: jest.fn().mockResolvedValue([]) }),
    });
    jest.spyOn(Transaction, 'create').mockImplementation(async ([doc]) => {
      return [{ ...doc, _id: ids.transactionB, save: jest.fn() }];
    });

    const returned = await transactionService.returnEquipment(
      {
        transactionId: ids.transactionA,
        returnReport: { hasIssue: false, description: 'No issue found', checklistResults: [] },
      },
      ids.studentA,
    );
    expect(returned.status).toBe('returned');
    expect(equipmentState).toMatchObject({
      availabilityStatus: 'returned_pending_inspection',
      studentReportedCondition: 'no_issue',
      inspectionStatus: 'pending',
    });

    const reportAfterStudentAReturn = reports[0];
    const checkout = {
      bookingId: ids.bookingB,
      acknowledgePendingInspection: true,
      initialReport: {
        hasIssue: true,
        description: 'Damaged probe',
        checklistResults: [{ item: 'Probe', result: 'Damaged' }],
      },
    };
    const checkedOut = await transactionService.checkout(checkout, ids.studentB);
    expect(checkedOut._id).toEqual(ids.transactionB);
    expect(equipmentState.availabilityStatus).toBe('checked_out');

    await transactionService.returnEquipment(
      {
        transactionId: ids.transactionB,
        returnReport: {
          hasIssue: true,
          description: 'Damaged probe',
          checklistResults: [{ item: 'Probe', result: 'Damaged' }],
        },
      },
      ids.studentB,
    );
    expect(equipmentState).toMatchObject({
      availabilityStatus: 'inspection_required',
      studentReportedCondition: 'issue_reported',
      inspectionStatus: 'pending',
    });

    const secondCheckout = {
      _id: new mongoose.Types.ObjectId(),
      equipment: ids.equipment,
      endTime: times.endA,
    };
    bookingLookup.mockImplementation(() => queryResult(secondCheckout));
    const transactionCountBeforeBlockedCheckout = Transaction.create.mock.calls.length;
    await expect(
      transactionService.checkout(
        { ...checkout, acknowledgePendingInspection: true },
        ids.studentA,
      ),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(Transaction.create).toHaveBeenCalledTimes(transactionCountBeforeBlockedCheckout);

    const reportSnapshots = reports.map((report) => JSON.stringify(report));
    jest.spyOn(ConditionReport, 'findOne').mockImplementation((filter) =>
      queryResult(reports.find((report) => report._id.toString() === filter._id.toString())),
    );
    jest.spyOn(ConditionReport, 'findById').mockImplementation((id) => ({
      select: jest.fn().mockReturnValue({
        session: jest.fn().mockResolvedValue(
          reports.find((report) => report._id.toString() === id.toString()),
        ),
      }),
    }));
    jest.spyOn(Inspection, 'create').mockImplementation(async ([doc]) => [
      { ...doc, _id: new mongoose.Types.ObjectId() },
    ]);

    await inspectionService.submit(
      {
        equipment: ids.equipment,
        previousReport: reports[0]._id,
        currentReport: reports[2]._id,
        outcome: 'issue_confirmed',
        notes: 'Probe damaged during use',
      },
      ids.incharge,
    );

    expect(reportWrite).toHaveBeenCalledTimes(3);
    expect(JSON.stringify(reports[0])).toBe(reportSnapshots[0]);
    expect(JSON.stringify(reports[2])).toBe(reportSnapshots[2]);
    expect(equipmentState.availabilityStatus).toBe('inspection_required');
    expect(chronology.map((entry) => entry.action)).toEqual([
      'equipment_returned',
      'equipment_checked_out',
      'equipment_returned',
      'equipment_inspected',
    ]);
    expect(transactionUpdate).toHaveBeenCalledTimes(2);
  });
});
