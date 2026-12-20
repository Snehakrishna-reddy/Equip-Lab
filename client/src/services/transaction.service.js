import httpClient from './httpClient'

export const checkoutEquipment = (details) => httpClient.post('/transactions/checkout', details)
export const returnEquipment = (details) => httpClient.post('/transactions/return', details)
export const getMyTransactions = () => httpClient.get('/transactions/my')
export const getActiveTransactions = () => httpClient.get('/transactions/active')
