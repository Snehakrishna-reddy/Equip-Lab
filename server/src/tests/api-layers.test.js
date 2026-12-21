process.env.JWT_SECRET = 'test-secret-with-sufficient-length';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const app = require('../app');
const User = require('../models/User');
const Equipment = require('../models/Equipment');
const Booking = require('../models/Booking');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const authService = require('../services/auth.service');
const equipmentService = require('../services/equipment.service');
const bookingService = require('../services/booking.service');
const userService = require('../services/user.service');
const inspectionService = require('../services/inspection.service');
const errorHandler = require('../middleware/errorHandler');

const student = {
  _id: new mongoose.Types.ObjectId(),
  name: 'Student',
  email: 'student@example.test',
  role: 'student',
};

function tokenFor(user = student) {
  return jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET);
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('error handler diagnostics', () => {
  test('returns the original server error message and logs its stack outside production', () => {
    const previousEnvironment = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    const error = new Error('Transaction numbers are only allowed on a replica set member or mongos');
    const response = {
      headersSent: false,
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});

    errorHandler(error, {}, response, jest.fn());

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({
      error: { message: error.message },
    });
    expect(log).toHaveBeenCalledWith(error.stack);
    process.env.NODE_ENV = previousEnvironment;
  });

  test('masks server errors in production', () => {
    const previousEnvironment = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const response = {
      headersSent: false,
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    jest.spyOn(console, 'error').mockImplementation(() => {});

    errorHandler(new Error('private database details'), {}, response, jest.fn());

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith({
      error: { message: 'Internal server error' },
    });
    process.env.NODE_ENV = previousEnvironment;
  });
});

describe('authentication API and service', () => {
  test('rejects a client-supplied role during registration', async () => {
    const register = jest.spyOn(authService, 'register');
    const response = await request(app).post('/api/auth/register').send({
      name: 'Student',
      email: 'student@example.test',
      password: 'strong-password',
      role: 'admin',
    });

    expect(response.status).toBe(400);
    expect(register).not.toHaveBeenCalled();
  });

  test('always creates a student and returns no password hash', async () => {
    const user = { ...student, accountStatus: 'pending', passwordHash: 'hashed-password' };
    jest.spyOn(bcrypt, 'hash').mockResolvedValue('hashed-password');
    const create = jest.spyOn(User, 'create').mockResolvedValue(user);
    jest.spyOn(User, 'find').mockReturnValue({ select: jest.fn().mockResolvedValue([]) });

    const result = await authService.register({
      name: 'Student',
      email: 'student@example.test',
      password: 'strong-password',
      department: 'Physics',
    });

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'student',
        accountStatus: 'pending',
        passwordHash: 'hashed-password',
      }),
    );
    expect(result.message).toBe(
      'Registration submitted. Please wait for admin approval before logging in.',
    );
    expect(result).not.toHaveProperty('token');
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  test('notifies every admin when a student registration is submitted', async () => {
    const user = { ...student, name: 'Student', accountStatus: 'pending' };
    const admins = [{ _id: new mongoose.Types.ObjectId() }, { _id: new mongoose.Types.ObjectId() }];
    jest.spyOn(bcrypt, 'hash').mockResolvedValue('hashed-password');
    jest.spyOn(User, 'create').mockResolvedValue(user);
    jest.spyOn(User, 'find').mockReturnValue({ select: jest.fn().mockResolvedValue(admins) });
    const notify = jest.spyOn(Notification, 'create').mockResolvedValue([]);

    await authService.register({
      name: user.name,
      email: user.email,
      password: 'strong-password',
    });

    expect(notify).toHaveBeenCalledWith(
      admins.map(({ _id }) => expect.objectContaining({
        recipient: _id,
        type: 'student_registration_pending',
      })),
    );
  });

  test.each([
    ['pending', 'Your account is pending admin approval.'],
    ['rejected', 'Your account registration was rejected.'],
  ])('blocks login for %s accounts with a clear message', async (accountStatus, message) => {
    jest.spyOn(User, 'findOne').mockReturnValue({
      select: jest.fn().mockResolvedValue({ ...student, accountStatus, passwordHash: 'hash' }),
    });
    jest.spyOn(bcrypt, 'compare').mockResolvedValue(true);

    await expect(authService.login({ email: student.email, password: 'password' }))
      .rejects.toMatchObject({ statusCode: 403, message });
  });

  test('requires a valid bearer token and attaches the database user for /me', async () => {
    const findById = jest.spyOn(User, 'findById').mockResolvedValue(student);

    const unauthenticated = await request(app).get('/api/auth/me');
    const authenticated = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenFor()}`);

    expect(unauthenticated.status).toBe(401);
    expect(authenticated.status).toBe(200);
    expect(authenticated.body.user).toMatchObject({ email: student.email, role: 'student' });
    expect(findById).toHaveBeenCalledWith(student._id.toString());
  });
});

describe('admin student approval API', () => {
  const admin = { ...student, role: 'admin' };

  test('restricts pending-registration listing to admins and returns pending students', async () => {
    jest.spyOn(User, 'findById').mockResolvedValue(admin);
    const pending = [{ _id: new mongoose.Types.ObjectId(), accountStatus: 'pending' }];
    const listPending = jest.spyOn(userService, 'listPending').mockResolvedValue(pending);
    const response = await request(app)
      .get('/api/users/pending')
      .set('Authorization', `Bearer ${tokenFor(admin)}`);

    expect(response.status).toBe(200);
    expect(response.body.users).toHaveLength(1);
    expect(listPending).toHaveBeenCalled();

    jest.spyOn(User, 'findById').mockResolvedValue(student);
    const forbidden = await request(app)
      .get('/api/users/pending')
      .set('Authorization', `Bearer ${tokenFor(student)}`);
    expect(forbidden.status).toBe(403);
  });

  test('validates user IDs and account status before applying an admin decision', async () => {
    jest.spyOn(User, 'findById').mockResolvedValue(admin);
    const updateStatus = jest.spyOn(userService, 'updateAccountStatus').mockResolvedValue({
      _id: new mongoose.Types.ObjectId(),
      accountStatus: 'approved',
    });
    const invalidId = await request(app)
      .patch('/api/users/not-an-object-id/status')
      .set('Authorization', `Bearer ${tokenFor(admin)}`)
      .send({ accountStatus: 'approved' });
    expect(invalidId.status).toBe(400);

    const invalidStatus = await request(app)
      .patch(`/api/users/${new mongoose.Types.ObjectId()}/status`)
      .set('Authorization', `Bearer ${tokenFor(admin)}`)
      .send({ accountStatus: 'pending' });
    expect(invalidStatus.status).toBe(400);
    expect(updateStatus).not.toHaveBeenCalled();

    const id = new mongoose.Types.ObjectId().toString();
    const response = await request(app)
      .patch(`/api/users/${id}/status`)
      .set('Authorization', `Bearer ${tokenFor(admin)}`)
      .send({ accountStatus: 'approved' });
    expect(response.status).toBe(200);
    expect(updateStatus).toHaveBeenCalledWith(id, 'approved', admin._id);
  });

  test('records an approval in ActivityLog and notifies the student', async () => {
    const session = {
      withTransaction: jest.fn(async (callback) => callback()),
      endSession: jest.fn().mockResolvedValue(undefined),
    };
    const target = {
      _id: new mongoose.Types.ObjectId(),
      role: 'student',
      accountStatus: 'pending',
      save: jest.fn().mockResolvedValue(undefined),
    };
    jest.spyOn(mongoose, 'startSession').mockResolvedValue(session);
    jest.spyOn(User, 'findById').mockReturnValue({
      session: jest.fn().mockResolvedValue(target),
    });
    const activityWrite = jest.spyOn(ActivityLog, 'create').mockResolvedValue([]);
    const notificationWrite = jest.spyOn(Notification, 'create').mockResolvedValue([]);
    const result = await userService.updateAccountStatus(
      target._id.toString(),
      'approved',
      admin._id,
    );

    expect(result.accountStatus).toBe('approved');
    expect(target.save).toHaveBeenCalledWith({ session });
    expect(activityWrite).toHaveBeenCalledWith(
      [expect.objectContaining({
        actor: admin._id,
        subjectUser: target._id,
        action: 'student_account_approved',
      })],
      { session, ordered: true },
    );
    expect(notificationWrite).toHaveBeenCalledWith(
      [expect.objectContaining({
        recipient: target._id,
        type: 'student_account_approved',
      })],
      { session, ordered: true },
    );
  });
});

describe('equipment API', () => {
  test('passes validated search and status filters to the list service', async () => {
    const list = jest.spyOn(equipmentService, 'list').mockResolvedValue({
      items: [],
      page: 2,
      limit: 5,
      total: 0,
    });

    const response = await request(app).get(
      '/api/equipment?search=scope&category=Optics&availabilityStatus=available&page=2&limit=5',
    );

    expect(response.status).toBe(200);
    expect(list).toHaveBeenCalledWith({
      search: 'scope',
      category: 'Optics',
      availabilityStatus: 'available',
      page: 2,
      limit: 5,
    });
  });

  test('restricts equipment creation to admins', async () => {
    jest.spyOn(User, 'findById').mockResolvedValue(student);
    const response = await request(app)
      .post('/api/equipment')
      .set('Authorization', `Bearer ${tokenFor()}`)
      .send({
        equipmentCode: 'EQ-001',
        name: 'Microscope',
        category: 'Optics',
        location: 'Lab A',
      });

    expect(response.status).toBe(403);
  });

  test('returns health history from the history service', async () => {
    const history = jest.spyOn(equipmentService, 'history').mockResolvedValue({
      equipment: { equipmentCode: 'EQ-001' },
      history: [{ recordType: 'condition_report' }],
    });
    const equipmentId = new mongoose.Types.ObjectId().toString();

    const response = await request(app).get(`/api/equipment/${equipmentId}/history`);

    expect(response.status).toBe(200);
    expect(response.body.history).toEqual([{ recordType: 'condition_report' }]);
    expect(history).toHaveBeenCalledWith(equipmentId);
  });
});

describe('booking API and overlap checks', () => {
  test('accepts ISO UTC booking fields and passes parsed dates to the booking service', async () => {
    jest.spyOn(User, 'findById').mockResolvedValue(student);
    const create = jest.spyOn(bookingService, 'create').mockResolvedValue({
      _id: new mongoose.Types.ObjectId(),
      status: 'pending',
    });
    const equipmentId = new mongoose.Types.ObjectId();
    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${tokenFor()}`)
      .send({
        equipment: equipmentId.toString(),
        startTime: '2026-03-01T10:00:00.000Z',
        endTime: '2026-03-01T11:00:00.000Z',
        purpose: 'Lab experiment',
      });

    expect(response.status).toBe(201);
    expect(create).toHaveBeenCalledWith(
      {
        equipment: equipmentId.toString(),
        startTime: new Date('2026-03-01T10:00:00.000Z'),
        endTime: new Date('2026-03-01T11:00:00.000Z'),
        purpose: 'Lab experiment',
      },
      student._id,
    );
  });

  test('returns field-specific validation details for invalid booking time ranges', async () => {
    jest.spyOn(User, 'findById').mockResolvedValue(student);
    const create = jest.spyOn(bookingService, 'create');
    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${tokenFor()}`)
      .send({
        equipment: new mongoose.Types.ObjectId().toString(),
        startTime: '2026-03-01T11:00:00.000Z',
        endTime: '2026-03-01T10:00:00.000Z',
        purpose: 'Lab experiment',
      });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toContainEqual(
      expect.objectContaining({ path: ['endTime'], message: 'endTime must be later than startTime.' }),
    );
    expect(create).not.toHaveBeenCalled();
  });

  test('requires authentication and student role to create a booking', async () => {
    const unauthenticated = await request(app).post('/api/bookings').send({});
    jest.spyOn(User, 'findById').mockResolvedValue({ ...student, role: 'incharge' });
    const nonStudent = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${tokenFor({ ...student, role: 'incharge' })}`)
      .send({});

    expect(unauthenticated.status).toBe(401);
    expect(nonStudent.status).toBe(403);
  });

  test('uses strict overlap boundaries when checking availability', async () => {
    const equipmentId = new mongoose.Types.ObjectId();
    const startTime = new Date('2026-03-01T10:00:00.000Z');
    const endTime = new Date('2026-03-01T11:00:00.000Z');
    jest.spyOn(Equipment, 'findById').mockResolvedValue({
      availabilityStatus: 'available',
    });
    jest.spyOn(Booking, 'find').mockReturnValue({
      select: jest.fn().mockResolvedValue([]),
    });

    await bookingService.checkAvailability(equipmentId, startTime, endTime);

    expect(Booking.find).toHaveBeenCalledWith({
      equipment: equipmentId,
      status: { $in: ['pending', 'approved'] },
      startTime: { $lt: endTime },
      endTime: { $gt: startTime },
    });
  });

  describe('inspection submission API', () => {
    test('accepts a verified inspection without student report references', async () => {
      const incharge = { ...student, role: 'incharge' };
      const equipmentId = new mongoose.Types.ObjectId().toString();
      const inspection = { _id: new mongoose.Types.ObjectId(), outcome: 'verified' };
      jest.spyOn(User, 'findById').mockResolvedValue(incharge);
      const submit = jest.spyOn(inspectionService, 'submit').mockResolvedValue(inspection);

      const response = await request(app)
        .post('/api/inspections')
        .set('Authorization', `Bearer ${tokenFor(incharge)}`)
        .send({
          equipment: equipmentId,
          previousReport: null,
          currentReport: null,
          outcome: 'verified',
        });

      expect(response.status).toBe(201);
      expect(submit).toHaveBeenCalledWith(
        {
          equipment: equipmentId,
          previousReport: null,
          currentReport: null,
          outcome: 'verified',
        },
        incharge._id,
      );
    });
  });

  test('blocks availability for equipment under maintenance', async () => {
    jest.spyOn(Equipment, 'findById').mockResolvedValue({
      availabilityStatus: 'maintenance',
    });
    const findBookings = jest.spyOn(Booking, 'find');

    await expect(
      bookingService.checkAvailability(
        new mongoose.Types.ObjectId(),
        new Date('2026-03-01T10:00:00.000Z'),
        new Date('2026-03-01T11:00:00.000Z'),
      ),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(findBookings).not.toHaveBeenCalled();
  });

  test('approves a pending booking and writes an activity entry and student notification', async () => {
    const equipmentId = new mongoose.Types.ObjectId();
    const booking = {
      _id: new mongoose.Types.ObjectId(),
      equipment: equipmentId,
      student: student._id,
      startTime: new Date('2026-03-01T10:00:00.000Z'),
      endTime: new Date('2026-03-01T11:00:00.000Z'),
      status: 'pending',
      save: jest.fn().mockResolvedValue(undefined),
    };
    const session = {
      withTransaction: jest.fn(async (callback) => callback()),
      endSession: jest.fn().mockResolvedValue(undefined),
    };
    jest.spyOn(mongoose, 'startSession').mockResolvedValue(session);
    jest.spyOn(Booking, 'findById').mockReturnValue({
      session: jest.fn().mockResolvedValue(booking),
    });
    jest.spyOn(Equipment, 'findOneAndUpdate').mockResolvedValue({
      availabilityStatus: 'available',
    });
    jest.spyOn(Booking, 'findOne').mockReturnValue({
      session: jest.fn().mockResolvedValue(null),
    });
    const activityWrite = jest.spyOn(ActivityLog, 'create').mockResolvedValue([]);
    const notificationWrite = jest.spyOn(Notification, 'create').mockResolvedValue([]);

    const result = await bookingService.decide(booking._id, 'approved', student._id);

    expect(result.status).toBe('approved');
    expect(booking.save).toHaveBeenCalledWith({ session });
    expect(activityWrite).toHaveBeenCalledWith(
      [expect.objectContaining({ action: 'booking_approved' })],
      { session, ordered: true },
    );
    expect(notificationWrite).toHaveBeenCalledWith(
      [expect.objectContaining({ recipient: student._id, type: 'booking_approved' })],
      { session, ordered: true },
    );
    expect(session.endSession).toHaveBeenCalled();
  });
});
