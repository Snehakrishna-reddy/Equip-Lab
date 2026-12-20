import httpClient from './httpClient'

export const listBookings = () => httpClient.get('/bookings')
export const createBooking = (details) => httpClient.post('/bookings', details)
export const checkAvailability = (params) => httpClient.get('/bookings/availability', { params })
export const approveBooking = (id) => httpClient.post(`/bookings/${id}/approve`)
export const rejectBooking = (id) => httpClient.post(`/bookings/${id}/reject`)
export const cancelBooking = (id) => httpClient.post(`/bookings/${id}/cancel`)
