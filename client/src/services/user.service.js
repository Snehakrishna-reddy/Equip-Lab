import httpClient from './httpClient'

export const getPendingStudents = () => httpClient.get('/users/pending')
export const updateStudentStatus = (id, accountStatus) =>
  httpClient.patch(`/users/${id}/status`, { accountStatus })
