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
    const user = { ...student, passwordHash: 'hashed-password' };
    jest.spyOn(bcrypt, 'hash').mockResolvedValue('hashed-password');
    const create = jest.spyOn(User, 'create').mockResolvedValue(user);

    const result = await authService.register({
      name: 'Student',
      email: 'student@example.test',
      password: 'strong-password',
      department: 'Physics',
    });

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'student', passwordHash: 'hashed-password' }),
    );
    expect(jwt.verify(result.token, process.env.JWT_SECRET).sub).toBe(student._id.toString());
    expect(result.user).not.toHaveProperty('passwordHash');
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
      { session },
    );
    expect(notificationWrite).toHaveBeenCalledWith(
      [expect.objectContaining({ recipient: student._id, type: 'booking_approved' })],
      { session },
    );
    expect(session.endSession).toHaveBeenCalled();
  });
});
