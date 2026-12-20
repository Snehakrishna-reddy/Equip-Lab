import httpClient from './httpClient'

export const getPendingInspections = () => httpClient.get('/inspections/pending')
export const submitInspection = (details) => httpClient.post('/inspections', details)
