import httpClient from './httpClient'

export const listNotifications = () => httpClient.get('/notifications')
export const markNotificationRead = (id) => httpClient.patch(`/notifications/${id}/read`)
