import httpClient from './httpClient'

export const listEquipment = (params) => httpClient.get('/equipment', { params })
export const getEquipment = (id) => httpClient.get(`/equipment/${id}`)
export const getEquipmentByCode = (code) => httpClient.get(`/equipment/code/${encodeURIComponent(code)}`)
export const createEquipment = (details) => httpClient.post('/equipment', details)
export const updateEquipment = (id, changes) => httpClient.patch(`/equipment/${id}`, changes)
export const getEquipmentHistory = (id) => httpClient.get(`/equipment/${id}/history`)
