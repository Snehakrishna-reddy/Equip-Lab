import httpClient from './httpClient'

export const getDashboardSummary = () => httpClient.get('/dashboard')
