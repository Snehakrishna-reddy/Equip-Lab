import httpClient from './httpClient'

export const login = (credentials) => httpClient.post('/auth/login', credentials)
export const register = (details) => httpClient.post('/auth/register', details)
export const getCurrentUser = () => httpClient.get('/auth/me')
